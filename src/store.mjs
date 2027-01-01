import crypto from 'node:crypto';
import { DECK_MANIFEST, TECHNIQUES, getCard } from './decks.mjs';

const DEFAULT_ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const INVITE_TTL_MS = 15 * 60 * 1000;

const ALLOWED_ACTION_FIELDS = {
  configure_room: new Set(['mutationId', 'expectedRevision', 'type', 'techniqueId', 'deckId', 'prompt']),
  draw_private: new Set(['mutationId', 'expectedRevision', 'type', 'deckId', 'position']),
  place_open_card: new Set(['mutationId', 'expectedRevision', 'type', 'deckId', 'cardId', 'position', 'x', 'y']),
  reveal_private: new Set(['mutationId', 'expectedRevision', 'type', 'objectId', 'position', 'x', 'y']),
  move_shared: new Set(['mutationId', 'expectedRevision', 'type', 'objectId', 'position', 'x', 'y']),
  set_label: new Set(['mutationId', 'expectedRevision', 'type', 'objectId', 'label']),
  return_object: new Set(['mutationId', 'expectedRevision', 'type', 'objectId']),
  set_summary: new Set(['mutationId', 'expectedRevision', 'type', 'summary']),
  undo: new Set(['mutationId', 'expectedRevision', 'type']),
  redo: new Set(['mutationId', 'expectedRevision', 'type'])
};

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function cloneSharedSnapshot(obj) {
  return {
    id: obj.id,
    deckVersion: obj.deckVersion,
    deckId: obj.deckId,
    cardId: obj.cardId,
    owner: obj.owner,
    ownerParticipantId: obj.ownerParticipantId,
    visibility: 'shared',
    position: obj.position,
    x: obj.x,
    y: obj.y,
    scale: obj.scale,
    label: obj.label
  };
}

function updatePrevAuthorRevision(undoStack, objectId, pid, newRevision) {
  for (let i = undoStack.length - 1; i >= 0; i -= 1) {
    const item = undoStack[i];
    if (item.objectId === objectId && item.ownerParticipantId === pid) {
      item.atRevision = newRevision;
      break;
    }
  }
}

function updateNextAuthorRedoRevision(redoStack, objectId, pid, newRevision) {
  for (let i = redoStack.length - 1; i >= 0; i -= 1) {
    const item = redoStack[i];
    if (item.objectId === objectId && item.ownerParticipantId === pid) {
      item.undoneRevision = newRevision;
      break;
    }
  }
}

export class SessionStore {
  constructor({ roomTtlMs = DEFAULT_ROOM_TTL_MS, manifest = DECK_MANIFEST } = {}) {
    this.roomTtlMs = roomTtlMs;
    this.manifest = manifest;
    this.rooms = new Map();
    this.sessionsByTokenHash = new Map();
    this.subscribers = new Map();
  }

  purgeExpired(now = Date.now()) {
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.expiresAt <= now) {
        this.closeRoomInternal(roomId, 'expired');
      }
    }
  }

  revokeParticipant(room, participantId, reason = 'replaced') {
    if (!participantId) return;
    room.privatePoolsByParticipant.delete(participantId);
    room.historiesByParticipant.delete(participantId);
    room.localesByParticipant.delete(participantId);

    for (const [hash, entry] of this.sessionsByTokenHash.entries()) {
      if (entry.roomId === room.id && entry.participantId === participantId) {
        this.sessionsByTokenHash.delete(hash);
      }
    }
    const key = `${room.id}:${participantId}`;
    const set = this.subscribers.get(key);
    if (set) {
      for (const res of set) {
        try {
          res.write(`event: room_closed\ndata: ${JSON.stringify({ reason })}\n\n`);
          res.end();
        } catch {}
      }
      set.clear();
      this.subscribers.delete(key);
    }
  }

  createRoom({ hostName = 'Host', locale = 'ru', techniqueId = 'free_association', deckId = 'life', prompt = '' }) {
    this.purgeExpired();
    const tech = TECHNIQUES[techniqueId] ? techniqueId : 'free_association';
    const deck = this.manifest.decks[deckId]?.type === 'image' ? deckId : 'life';
    const loc = locale === 'en' ? 'en' : 'ru';
    const now = Date.now();
    const roomId = crypto.randomUUID();
    const hostId = crypto.randomUUID();
    const hostToken = randomToken(24);

    const room = {
      id: roomId,
      host: hostId,
      hostAlias: String(hostName || 'Host').slice(0, 40),
      locale: loc,
      localesByParticipant: new Map([[hostId, loc]]),
      createdAt: now,
      expiresAt: now + this.roomTtlMs,
      state: 'active',
      techniqueId: tech,
      deckId: deck,
      prompt: String(prompt || TECHNIQUES[tech].defaultPrompt[loc]).slice(0, 300),
      sharedRevision: 0,
      sharedObjects: new Map(),
      sharedSummary: '',
      pendingClient: null,
      client: null,
      invites: new Map(),
      privatePoolsByParticipant: new Map([[hostId, new Map()]]),
      historiesByParticipant: new Map([[hostId, { undoStack: [], redoStack: [] }]]),
      seenMutations: new Set()
    };

    this.rooms.set(roomId, room);
    this.sessionsByTokenHash.set(sha256(hostToken), { roomId, role: 'host', participantId: hostId });

    const invite = this.issueInviteInternal(roomId);
    return { room, hostToken, invite };
  }

  issueInviteInternal(roomId) {
    const room = this.rooms.get(roomId);
    if (!room || room.state === 'closed') return null;
    for (const inv of room.invites.values()) {
      inv.revoked = true;
    }
    const rawToken = randomToken(24);
    const now = Date.now();
    room.invites.set(sha256(rawToken), {
      expiresAt: now + INVITE_TTL_MS,
      usedCount: 0,
      revoked: false
    });
    return { token: rawToken, expiresAt: now + INVITE_TTL_MS };
  }

  issueInvite(roomId, actor) {
    this.purgeExpired();
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (actor.role !== 'host') return { error: 'forbidden', status: 403 };
    if (room.state === 'closed') return { error: 'room_closed', status: 409 };
    return { ok: true, invite: this.issueInviteInternal(roomId) };
  }

  authenticateSession(rawToken) {
    this.purgeExpired();
    if (!rawToken) return null;
    const entry = this.sessionsByTokenHash.get(sha256(rawToken));
    if (!entry) return null;
    const room = this.rooms.get(entry.roomId);
    if (!room || room.state === 'closed') return null;
    if (entry.role === 'client') {
      if (!room.client || room.client.participantId !== entry.participantId || room.client.revokedAt) {
        return null;
      }
    }
    return { room, role: entry.role, participantId: entry.participantId };
  }

  requestClientJoin({ roomId, inviteToken, alias, consentAccepted }) {
    this.purgeExpired();
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (room.state === 'closed') return { error: 'room_closed', status: 409 };
    if (!consentAccepted) return { error: 'consent_required', status: 400 };
    if (!inviteToken) return { error: 'invalid_invite', status: 401 };

    const inv = room.invites.get(sha256(inviteToken));
    const now = Date.now();
    if (!inv || inv.revoked || inv.expiresAt <= now || inv.usedCount >= 1) {
      return { error: 'invite_invalid_or_used', status: 401 };
    }
    inv.usedCount += 1;
    inv.revoked = true;

    const participantId = crypto.randomUUID();
    const cleanAlias = String(alias || '').trim().slice(0, 32) || 'Guest';
    const pendingToken = randomToken(24);
    room.pendingClient = {
      participantId,
      alias: cleanAlias,
      consentAt: now,
      pendingTokenHash: sha256(pendingToken),
      status: 'pending'
    };

    this.broadcastRoom(roomId);
    return { ok: true, participantId, pendingToken, status: 'pending_host_approval' };
  }

  checkPendingStatus(roomId, pendingToken) {
    this.purgeExpired();
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (room.state === 'closed') return { error: 'room_closed', status: 410 };
    const pending = room.pendingClient;
    if (!pendingToken || !pending || pending.pendingTokenHash !== sha256(pendingToken)) {
      return { error: 'not_pending', status: 404 };
    }
    if (pending.status === 'rejected') {
      room.pendingClient = null;
      return { ok: true, state: 'rejected' };
    }
    if (pending.status !== 'approved') {
      return { ok: true, state: 'pending' };
    }
    const clientToken = randomToken(24);
    const participantId = room.client.participantId;
    this.sessionsByTokenHash.set(sha256(clientToken), { roomId, role: 'client', participantId });
    room.pendingClient = null;
    return { ok: true, state: 'approved', clientToken };
  }

  decideClientJoin(roomId, actor, approve) {
    this.purgeExpired();
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (actor.role !== 'host') return { error: 'forbidden', status: 403 };
    if (!room.pendingClient) return { error: 'no_pending_client', status: 404 };

    if (!approve) {
      room.pendingClient.status = 'rejected';
      this.broadcastRoom(roomId);
      return { ok: true, approved: false };
    }

    if (room.client) {
      this.revokeParticipant(room, room.client.participantId, 'replaced');
    }

    const pid = room.pendingClient.participantId;
    room.client = {
      participantId: pid,
      alias: room.pendingClient.alias,
      consentAt: room.pendingClient.consentAt,
      revokedAt: null,
      connected: true
    };
    room.privatePoolsByParticipant.set(pid, new Map());
    room.historiesByParticipant.set(pid, { undoStack: [], redoStack: [] });
    room.localesByParticipant.set(pid, room.locale);
    room.pendingClient.status = 'approved';
    this.broadcastRoom(roomId);
    return { ok: true, approved: true };
  }

  setLocale(roomId, actor, locale) {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (locale !== 'ru' && locale !== 'en') return { error: 'invalid_locale', status: 400 };
    room.localesByParticipant.set(actor.participantId, locale);
    this.sendToParticipant(roomId, actor.participantId, 'state', this.snapshotForActor(roomId, actor));
    return { ok: true, locale };
  }

  setPause(roomId, actor, paused) {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (actor.role !== 'host') return { error: 'forbidden', status: 403 };
    if (room.state === 'closed') return { error: 'room_closed', status: 409 };
    room.state = paused ? 'paused' : 'active';
    this.broadcastRoom(roomId);
    return { ok: true, state: room.state };
  }

  closeRoom(roomId, actor) {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (actor.role !== 'host') return { error: 'forbidden', status: 403 };
    this.closeRoomInternal(roomId, 'closed_by_host');
    return { ok: true };
  }

  leaveClient(roomId, actor) {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };
    if (actor.role !== 'client') return { error: 'forbidden', status: 403 };
    const oldPid = room.client?.participantId;
    room.client = null;
    if (oldPid) this.revokeParticipant(room, oldPid, 'client_left');
    this.broadcastRoom(roomId);
    return { ok: true };
  }

  closeRoomInternal(roomId, reason) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const pids = [room.host, ...(room.client ? [room.client.participantId] : [])];
    room.state = 'closed';
    room.sharedObjects.clear();
    room.privatePoolsByParticipant.clear();
    room.historiesByParticipant.clear();
    room.sharedSummary = '';
    for (const pid of pids) {
      this.revokeParticipant(room, pid, reason);
    }
    this.rooms.delete(roomId);
  }

  getHistory(room, participantId) {
    if (!room.historiesByParticipant.has(participantId)) {
      room.historiesByParticipant.set(participantId, { undoStack: [], redoStack: [] });
    }
    return room.historiesByParticipant.get(participantId);
  }

  getPrivatePool(room, participantId) {
    if (!room.privatePoolsByParticipant.has(participantId)) {
      room.privatePoolsByParticipant.set(participantId, new Map());
    }
    return room.privatePoolsByParticipant.get(participantId);
  }

  applyAction(roomId, actor, payload) {
    this.purgeExpired();
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'room_not_found', status: 404 };

    const { mutationId, type, expectedRevision } = payload || {};
    if (typeof mutationId !== 'string' || !mutationId.trim()) {
      return { error: 'missing_mutation_id', status: 400 };
    }
    if (typeof type !== 'string' || !ALLOWED_ACTION_FIELDS[type]) {
      return { error: 'unknown_event', status: 400 };
    }
    const allowed = ALLOWED_ACTION_FIELDS[type];
    for (const key of Object.keys(payload)) {
      if (!allowed.has(key)) {
        return { error: 'unknown_field', status: 400 };
      }
    }

    const scopedMutationKey = `${actor.participantId}:${mutationId}`;
    if (room.seenMutations.has(scopedMutationKey)) {
      return { ok: true, deduplicated: true, revision: room.sharedRevision };
    }

    if (room.state === 'closed') return { error: 'room_closed', status: 409 };
    if (room.state === 'paused') return { error: 'room_paused', status: 409 };

    if (expectedRevision !== undefined && (typeof expectedRevision !== 'number' || !Number.isInteger(expectedRevision) || expectedRevision !== room.sharedRevision)) {
      return { error: 'revision_conflict', status: 409, revision: room.sharedRevision };
    }

    const role = actor.role;
    const pid = actor.participantId;
    const privMap = this.getPrivatePool(room, pid);
    const history = this.getHistory(room, pid);

    switch (type) {
      case 'configure_room': {
        if (role !== 'host') return { error: 'forbidden', status: 403 };
        if (payload.techniqueId !== undefined && !TECHNIQUES[payload.techniqueId]) return { error: 'invalid_technique', status: 400 };
        if (payload.deckId !== undefined && this.manifest.decks[payload.deckId]?.type !== 'image') return { error: 'invalid_deck', status: 400 };
        if (payload.prompt !== undefined && typeof payload.prompt !== 'string') return { error: 'invalid_prompt', status: 400 };
        if (payload.techniqueId) room.techniqueId = payload.techniqueId;
        if (payload.deckId) room.deckId = payload.deckId;
        if (typeof payload.prompt === 'string') room.prompt = payload.prompt.slice(0, 300);
        room.sharedRevision += 1;
        break;
      }

      case 'draw_private': {
        const deckId = payload.deckId === 'words'
          ? 'words'
          : (this.manifest.decks[payload.deckId]?.type === 'image' ? payload.deckId : room.deckId);
        const deck = this.manifest.decks[deckId];
        const idx = crypto.randomInt(0, deck.cards.length);
        const card = deck.cards[idx];
        const objId = crypto.randomUUID();
        const rec = {
          id: objId,
          deckVersion: this.manifest.deckVersion,
          deckId,
          cardId: card.id,
          owner: role,
          ownerParticipantId: pid,
          position: typeof payload.position === 'string' ? payload.position : 'free',
          x: 80,
          y: 80
        };
        privMap.set(objId, rec);
        room.seenMutations.add(scopedMutationKey);
        this.sendToParticipant(roomId, pid, 'private_update', { privateItems: this.serializePrivate(room, pid) });
        return { ok: true, privateObjectId: objId, revision: room.sharedRevision };
      }

      case 'place_open_card': {
        const deckId = payload.deckId && this.manifest.decks[payload.deckId] ? payload.deckId : room.deckId;
        const card = getCard(deckId, payload.cardId, this.manifest);
        if (!card) return { error: 'invalid_card', status: 400 };
        const objId = crypto.randomUUID();
        const nextRev = room.sharedRevision + 1;
        const obj = {
          id: objId,
          deckVersion: this.manifest.deckVersion,
          deckId,
          cardId: card.id,
          owner: role,
          ownerParticipantId: pid,
          visibility: 'shared',
          position: typeof payload.position === 'string' ? payload.position : 'free',
          x: clampCoord(payload.x, 120),
          y: clampCoord(payload.y, 120),
          scale: 1,
          zIndex: nextRev,
          label: '',
          revision: nextRev
        };
        room.sharedObjects.set(objId, obj);
        room.sharedRevision = nextRev;
        history.undoStack.push({
          kind: 'place_shared',
          objectId: objId,
          ownerParticipantId: pid,
          snapshot: cloneSharedSnapshot(obj),
          atRevision: nextRev
        });
        history.redoStack.length = 0;
        room.seenMutations.add(scopedMutationKey);
        this.broadcastRoom(roomId);
        return { ok: true, objectId: objId, revision: room.sharedRevision };
      }

      case 'reveal_private': {
        const privRec = privMap.get(payload.objectId);
        if (!privRec) return { error: 'not_found_or_forbidden', status: 404 };
        privMap.delete(payload.objectId);
        const nextRev = room.sharedRevision + 1;
        const sharedObj = {
          id: privRec.id,
          deckVersion: privRec.deckVersion,
          deckId: privRec.deckId,
          cardId: privRec.cardId,
          owner: role,
          ownerParticipantId: pid,
          visibility: 'shared',
          position: typeof payload.position === 'string' ? payload.position : privRec.position,
          x: clampCoord(payload.x, privRec.x),
          y: clampCoord(payload.y, privRec.y),
          scale: 1,
          zIndex: nextRev,
          label: '',
          revision: nextRev
        };
        room.sharedObjects.set(sharedObj.id, sharedObj);
        room.sharedRevision = nextRev;
        history.undoStack.push({ kind: 'reveal_locked', objectId: sharedObj.id, ownerParticipantId: pid });
        history.redoStack.length = 0;
        room.seenMutations.add(scopedMutationKey);
        this.sendToParticipant(roomId, pid, 'private_update', { privateItems: this.serializePrivate(room, pid) });
        this.broadcastRoom(roomId);
        return { ok: true, sharedObjectId: sharedObj.id, revision: room.sharedRevision };
      }

      case 'move_shared': {
        const obj = room.sharedObjects.get(payload.objectId);
        if (!obj) return { error: 'object_not_found', status: 404 };
        if (obj.ownerParticipantId !== pid) return { error: 'forbidden_owner', status: 403 };
        const prev = { x: obj.x, y: obj.y, position: obj.position };
        const nextRev = room.sharedRevision + 1;
        obj.x = clampCoord(payload.x, obj.x);
        obj.y = clampCoord(payload.y, obj.y);
        if (typeof payload.position === 'string') obj.position = payload.position;
        obj.zIndex = nextRev;
        obj.revision = nextRev;
        room.sharedRevision = nextRev;
        history.undoStack.push({
          kind: 'move_shared',
          objectId: obj.id,
          ownerParticipantId: pid,
          prev,
          next: { x: obj.x, y: obj.y, position: obj.position },
          atRevision: nextRev
        });
        history.redoStack.length = 0;
        break;
      }

      case 'set_label': {
        const obj = room.sharedObjects.get(payload.objectId);
        if (!obj) return { error: 'object_not_found', status: 404 };
        if (obj.ownerParticipantId !== pid) return { error: 'forbidden_owner', status: 403 };
        if (typeof payload.label !== 'string') return { error: 'invalid_label', status: 400 };
        const prevLabel = obj.label;
        const nextLabel = payload.label.slice(0, 120);
        const nextRev = room.sharedRevision + 1;
        obj.label = nextLabel;
        obj.revision = nextRev;
        room.sharedRevision = nextRev;
        history.undoStack.push({
          kind: 'set_label',
          objectId: obj.id,
          ownerParticipantId: pid,
          prevLabel,
          nextLabel,
          atRevision: nextRev
        });
        history.redoStack.length = 0;
        break;
      }

      case 'return_object': {
        if (privMap.has(payload.objectId)) {
          privMap.delete(payload.objectId);
          room.seenMutations.add(scopedMutationKey);
          this.sendToParticipant(roomId, pid, 'private_update', { privateItems: this.serializePrivate(room, pid) });
          return { ok: true, revision: room.sharedRevision };
        }
        const obj = room.sharedObjects.get(payload.objectId);
        if (!obj) return { error: 'object_not_found', status: 404 };
        if (obj.ownerParticipantId !== pid) return { error: 'forbidden_owner', status: 403 };
        room.sharedObjects.delete(payload.objectId);
        room.sharedRevision += 1;
        break;
      }

      case 'set_summary': {
        if (role !== 'host') return { error: 'forbidden', status: 403 };
        if (typeof payload.summary !== 'string') return { error: 'invalid_summary', status: 400 };
        room.sharedSummary = payload.summary.slice(0, 1500);
        room.sharedRevision += 1;
        break;
      }

      case 'undo': {
        const entry = history.undoStack.at(-1);
        if (!entry) return { error: 'nothing_to_undo', status: 409 };
        if (entry.ownerParticipantId !== pid) return { error: 'conflict_undo_forbidden', status: 409 };
        if (entry.kind === 'reveal_locked') {
          return { error: 'reveal_cannot_be_undone', status: 409 };
        }

        const obj = room.sharedObjects.get(entry.objectId);
        if (!obj) return { error: 'object_not_found', status: 409 };
        if (obj.ownerParticipantId !== pid) return { error: 'conflict_undo_forbidden', status: 409 };
        if (obj.revision !== entry.atRevision) return { error: 'conflict_modified_by_other', status: 409 };

        if (entry.kind === 'place_shared') {
          entry.snapshot = cloneSharedSnapshot(obj);
          room.sharedObjects.delete(entry.objectId);
          history.undoStack.pop();
          history.redoStack.push(entry);
          room.sharedRevision += 1;
          break;
        }

        const nextRev = room.sharedRevision + 1;
        if (entry.kind === 'move_shared') {
          obj.x = entry.prev.x;
          obj.y = entry.prev.y;
          obj.position = entry.prev.position;
        } else if (entry.kind === 'set_label') {
          obj.label = entry.prevLabel;
        } else {
          return { error: 'nothing_to_undo', status: 409 };
        }

        obj.revision = nextRev;
        entry.undoneRevision = nextRev;
        history.undoStack.pop();
        history.redoStack.push(entry);
        updatePrevAuthorRevision(history.undoStack, entry.objectId, pid, nextRev);
        room.sharedRevision = nextRev;
        break;
      }

      case 'redo': {
        const entry = history.redoStack.at(-1);
        if (!entry) return { error: 'nothing_to_redo', status: 409 };
        if (entry.ownerParticipantId !== pid) return { error: 'conflict_redo', status: 409 };

        if (entry.kind === 'place_shared') {
          if (room.sharedObjects.has(entry.objectId)) {
            return { error: 'conflict_redo', status: 409 };
          }
          const snap = entry.snapshot;
          if (!snap || snap.ownerParticipantId !== pid || !getCard(snap.deckId, snap.cardId, this.manifest)) {
            return { error: 'conflict_redo', status: 409 };
          }
          const nextRev = room.sharedRevision + 1;
          const restored = {
            id: snap.id,
            deckVersion: snap.deckVersion,
            deckId: snap.deckId,
            cardId: snap.cardId,
            owner: snap.owner,
            ownerParticipantId: snap.ownerParticipantId,
            visibility: 'shared',
            position: snap.position,
            x: snap.x,
            y: snap.y,
            scale: snap.scale,
            zIndex: nextRev,
            label: snap.label,
            revision: nextRev
          };
          room.sharedObjects.set(restored.id, restored);
          entry.atRevision = nextRev;
          history.redoStack.pop();
          history.undoStack.push(entry);
          // Symmetric causal link for subsequent redo entries on the same object & author.
          updateNextAuthorRedoRevision(history.redoStack, entry.objectId, pid, nextRev);
          room.sharedRevision = nextRev;
          break;
        }

        const obj = room.sharedObjects.get(entry.objectId);
        if (!obj || obj.ownerParticipantId !== pid || obj.revision !== entry.undoneRevision) {
          return { error: 'conflict_redo', status: 409 };
        }
        const nextRev = room.sharedRevision + 1;
        if (entry.kind === 'move_shared') {
          obj.x = entry.next.x;
          obj.y = entry.next.y;
          obj.position = entry.next.position;
        } else if (entry.kind === 'set_label') {
          obj.label = entry.nextLabel;
        } else {
          return { error: 'conflict_redo', status: 409 };
        }
        obj.revision = nextRev;
        entry.atRevision = nextRev;
        history.redoStack.pop();
        history.undoStack.push(entry);
        updateNextAuthorRedoRevision(history.redoStack, entry.objectId, pid, nextRev);
        room.sharedRevision = nextRev;
        break;
      }

      default:
        return { error: 'unknown_event', status: 400 };
    }

    room.seenMutations.add(scopedMutationKey);
    this.broadcastRoom(roomId);
    return { ok: true, revision: room.sharedRevision };
  }

  serializePrivate(room, participantId) {
    const map = this.getPrivatePool(room, participantId);
    const locale = room.localesByParticipant.get(participantId) || room.locale;
    return Array.from(map.values()).map((item) => {
      const card = getCard(item.deckId, item.cardId, this.manifest);
      return {
        id: item.id,
        deckId: item.deckId,
        cardId: item.cardId,
        position: item.position,
        alt: card?.alt?.[locale] || '',
        svg: card?.svg || '',
        src: card?.src || '',
        text: card?.text?.[locale] || ''
      };
    });
  }

  snapshotForActor(roomId, actor) {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const locale = room.localesByParticipant.get(actor.participantId) || room.locale;
    const sharedObjects = Array.from(room.sharedObjects.values()).map((o) => {
      const card = getCard(o.deckId, o.cardId, this.manifest);
      return {
        id: o.id,
        deckVersion: o.deckVersion,
        deckId: o.deckId,
        cardId: o.cardId,
        owner: o.owner,
        isOwner: o.ownerParticipantId === actor.participantId,
        visibility: 'shared',
        position: o.position,
        x: o.x,
        y: o.y,
        scale: o.scale,
        zIndex: o.zIndex,
        label: o.label,
        revision: o.revision,
        alt: card?.alt?.[locale] || '',
        svg: card?.svg || '',
        src: card?.src || '',
        text: card?.text?.[locale] || ''
      };
    });

    return {
      roomId: room.id,
      locale,
      roomLocale: room.locale,
      state: room.state,
      expiresAt: room.expiresAt,
      techniqueId: room.techniqueId,
      deckId: room.deckId,
      prompt: room.prompt,
      sharedRevision: room.sharedRevision,
      sharedObjects,
      sharedSummary: room.sharedSummary,
      client: room.client
        ? { alias: room.client.alias, connected: room.client.connected && !room.client.revokedAt }
        : null,
      pendingClient: actor.role === 'host' && room.pendingClient && room.pendingClient.status === 'pending'
        ? { alias: room.pendingClient.alias, consentAt: room.pendingClient.consentAt }
        : null,
      privateNotice: {
        ru: 'Выбор идёт из независимого личного пула; совпадения карт возможны.',
        en: 'Draws come from an independent private pool; matching cards are possible.'
      },
      privateItems: this.serializePrivate(room, actor.participantId)
    };
  }

  subscribe(roomId, participantId, res) {
    const key = `${roomId}:${participantId}`;
    if (!this.subscribers.has(key)) this.subscribers.set(key, new Set());
    this.subscribers.get(key).add(res);
    res.on('close', () => {
      this.subscribers.get(key)?.delete(res);
    });
  }

  sendToParticipant(roomId, participantId, eventName, data) {
    const set = this.subscribers.get(`${roomId}:${participantId}`);
    if (!set) return;
    const body = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) {
      try { res.write(body); } catch {}
    }
  }

  broadcastRoom(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const actors = [{ role: 'host', participantId: room.host }];
    if (room.client) actors.push({ role: 'client', participantId: room.client.participantId });
    for (const actor of actors) {
      const snap = this.snapshotForActor(roomId, actor);
      if (snap) this.sendToParticipant(roomId, actor.participantId, 'state', snap);
    }
  }
}

function clampCoord(val, fallback) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(720, Math.round(val)));
}
