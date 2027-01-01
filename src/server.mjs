import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DECK_MANIFEST, TECHNIQUES } from './decks.mjs';
import { SessionStore } from './store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const HOST = '127.0.0.1';
const DEFAULT_PORT = Number(process.env.PORT || 3141);

const STATIC_ASSETS = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['app.js', 'application/javascript; charset=utf-8'],
  ['styles.css', 'text/css; charset=utf-8']
]);

function parseCookiesStrict(req) {
  const header = req.headers.cookie;
  const out = new Map();
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!/^[A-Za-z0-9_]+$/.test(name)) continue;
    try {
      out.set(name, decodeURIComponent(val));
    } catch {
      continue;
    }
  }
  return out;
}

function checkHostAndOrigin(req, boundPort) {
  const hostHeader = req.headers.host;
  if (!hostHeader) return false;
  const allowedHosts = new Set([`127.0.0.1:${boundPort}`, `localhost:${boundPort}`]);
  if (!allowedHosts.has(hostHeader)) return false;

  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const u = new URL(origin);
    if (u.protocol !== 'http:') return false;
    const port = u.port || '80';
    return (u.hostname === '127.0.0.1' || u.hostname === 'localhost') && Number(port) === Number(boundPort);
  } catch {
    return false;
  }
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function streamRegularFile(res, filePath, contentType) {
  try {
    const st = fs.lstatSync(filePath);
    if (st.isSymbolicLink() || !st.isFile()) {
      return sendJson(res, 404, { error: 'not_found' });
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) sendJson(res, 500, { error: 'read_error' });
      else res.destroy();
    });
    return stream.pipe(res);
  } catch {
    return sendJson(res, 404, { error: 'not_found' });
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) reject(new Error('payload_too_large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return reject(new Error('invalid_json'));
        }
        resolve(parsed);
      } catch {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

function roleCookieName(roomId, role) {
  return `opc_${role}_${roomId.replace(/-/g, '')}`;
}

export function createServer({ roomTtlMs, sweepIntervalMs = 5000, manifest = DECK_MANIFEST } = {}) {
  const store = new SessionStore({ roomTtlMs, manifest });
  const sweepTimer = setInterval(() => store.purgeExpired(), sweepIntervalMs);
  sweepTimer.unref();

  const server = http.createServer(async (req, res) => {
    const boundPort = server.address()?.port || DEFAULT_PORT;
    if (!checkHostAndOrigin(req, boundPort)) {
      return sendJson(res, 403, { error: 'invalid_host_or_origin' });
    }

    const url = new URL(req.url, `http://${HOST}:${boundPort}`);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname.startsWith('/assets/decks/museum_horizons/')) {
      const filename = path.basename(pathname);
      const entry = manifest.validatedMuseumFiles?.get(filename);
      if (!entry) {
        return sendJson(res, 404, { error: 'not_found' });
      }
      return streamRegularFile(res, entry.filePath, entry.mime);
    }

    if (req.method === 'GET' && pathname.startsWith('/assets/decks')) {
      return sendJson(res, 404, { error: 'not_found' });
    }

    if (req.method === 'GET' && pathname === '/') {
      return streamRegularFile(res, path.join(PUBLIC_DIR, 'index.html'), STATIC_ASSETS.get('index.html'));
    }

    if (req.method === 'GET' && pathname.startsWith('/assets/')) {
      const rel = pathname.slice('/assets/'.length);
      if (rel.includes('/') || rel.includes('\\')) {
        return sendJson(res, 404, { error: 'not_found' });
      }
      const mime = STATIC_ASSETS.get(rel);
      if (!mime) {
        return sendJson(res, 404, { error: 'not_found' });
      }
      return streamRegularFile(res, path.join(PUBLIC_DIR, rel), mime);
    }

    if (req.method === 'GET' && pathname === '/api/catalog') {
      return sendJson(res, 200, {
        manifest: {
          schemaVersion: manifest.schemaVersion,
          deckVersion: manifest.deckVersion,
          author: manifest.author,
          license: manifest.license
        },
        deckNotice: manifest.deckNotice || null,
        techniques: TECHNIQUES,
        decks: Object.fromEntries(
          Object.entries(manifest.decks).map(([id, d]) => [
            id,
            {
              id: d.id,
              title: d.title,
              type: d.type,
              cards: d.cards.map((c) => ({
                id: c.id,
                number: c.number,
                type: c.type,
                text: c.text || null,
                alt: c.alt,
                captionLabel: c.captionLabel || null,
                svg: c.svg || null,
                src: c.src || null,
                author: c.author || null,
                license: c.license || null
              }))
            }
          ])
        )
      });
    }

    const cookies = parseCookiesStrict(req);

    if (req.method === 'GET' && pathname === '/api/session/current') {
      for (const [name, token] of cookies.entries()) {
        const m = name.match(/^opc_(host|client)_([0-9a-fA-F]+)$/);
        if (!m) continue;
        const role = m[1];
        const auth = store.authenticateSession(token);
        if (auth && auth.role === role) {
          return sendJson(res, 200, {
            roomId: auth.room.id,
            role: auth.role,
            snapshot: store.snapshotForActor(auth.room.id, auth)
          });
        }
      }
      return sendJson(res, 401, { error: 'no_active_session' });
    }

    if (req.method === 'POST' && pathname === '/api/rooms') {
      try {
        const body = await readBody(req);
        const { room, hostToken, invite } = store.createRoom(body);
        const cookie = `${roleCookieName(room.id, 'host')}=${encodeURIComponent(hostToken)}; HttpOnly; SameSite=Lax; Path=/`;
        return sendJson(
          res,
          201,
          {
            roomId: room.id,
            locale: room.locale,
            expiresAt: room.expiresAt,
            inviteToken: invite.token,
            inviteExpiresAt: invite.expiresAt
          },
          { 'Set-Cookie': cookie }
        );
      } catch {
        return sendJson(res, 400, { error: 'bad_request' });
      }
    }

    const roomMatch = pathname.match(/^\/api\/rooms\/([0-9a-fA-F-]+)(\/.*)?$/);
    if (!roomMatch) {
      return sendJson(res, 404, { error: 'not_found' });
    }
    const roomId = roomMatch[1];
    const sub = roomMatch[2] || '';

    if (req.method === 'POST' && sub === '/join') {
      try {
        const body = await readBody(req);
        const out = store.requestClientJoin({
          roomId,
          inviteToken: body.inviteToken,
          alias: body.alias,
          consentAccepted: Boolean(body.consentAccepted)
        });
        if (out.error) return sendJson(res, out.status, { error: out.error });
        return sendJson(res, 202, out);
      } catch {
        return sendJson(res, 400, { error: 'bad_request' });
      }
    }

    if (req.method === 'POST' && sub === '/join/status') {
      try {
        const body = await readBody(req);
        const pendingToken = String(req.headers['x-pending-token'] || body.pendingToken || '');
        const out = store.checkPendingStatus(roomId, pendingToken);
        if (out.error) return sendJson(res, out.status, { error: out.error });
        const headers = {};
        if (out.state === 'approved' && out.clientToken) {
          headers['Set-Cookie'] = `${roleCookieName(roomId, 'client')}=${encodeURIComponent(out.clientToken)}; HttpOnly; SameSite=Lax; Path=/`;
        }
        return sendJson(res, 200, { state: out.state }, headers);
      } catch {
        return sendJson(res, 400, { error: 'bad_request' });
      }
    }

    const requestedRole = url.searchParams.get('role') === 'client' ? 'client' : 'host';
    const token = cookies.get(roleCookieName(roomId, requestedRole)) || '';
    const auth = store.authenticateSession(token);
    if (!auth || auth.room.id !== roomId || auth.role !== requestedRole) {
      return sendJson(res, 401, { error: 'unauthorized' });
    }

    if (req.method === 'GET' && sub === '/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store',
        'Connection': 'keep-alive',
        'X-Content-Type-Options': 'nosniff'
      });
      const snap = store.snapshotForActor(roomId, auth);
      res.write(`event: state\ndata: ${JSON.stringify(snap)}\n\n`);
      store.subscribe(roomId, auth.participantId, res);
      return;
    }

    if (req.method === 'GET' && sub === '/state') {
      return sendJson(res, 200, store.snapshotForActor(roomId, auth));
    }

    if (req.method === 'POST' && sub === '/invite/rotate') {
      const out = store.issueInvite(roomId, auth);
      if (out.error) return sendJson(res, out.status, { error: out.error });
      return sendJson(res, 200, out.invite);
    }

    if (req.method === 'POST' && sub === '/join/decide') {
      const body = await readBody(req);
      const out = store.decideClientJoin(roomId, auth, Boolean(body.approve));
      if (out.error) return sendJson(res, out.status, { error: out.error });
      return sendJson(res, 200, out);
    }

    if (req.method === 'POST' && sub === '/locale') {
      const body = await readBody(req);
      const out = store.setLocale(roomId, auth, body.locale);
      if (out.error) return sendJson(res, out.status, { error: out.error });
      return sendJson(res, 200, out);
    }

    if (req.method === 'POST' && sub === '/pause') {
      const body = await readBody(req);
      const out = store.setPause(roomId, auth, Boolean(body.paused));
      if (out.error) return sendJson(res, out.status, { error: out.error });
      return sendJson(res, 200, out);
    }

    if (req.method === 'POST' && sub === '/close') {
      const out = store.closeRoom(roomId, auth);
      if (out.error) return sendJson(res, out.status, { error: out.error });
      return sendJson(res, 200, out);
    }

    if (req.method === 'POST' && sub === '/leave') {
      const out = store.leaveClient(roomId, auth);
      if (out.error) return sendJson(res, out.status, { error: out.error });
      const clearCookie = `${roleCookieName(roomId, 'client')}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
      return sendJson(res, 200, out, { 'Set-Cookie': clearCookie });
    }

    if (req.method === 'POST' && sub === '/actions') {
      try {
        const body = await readBody(req);
        const out = store.applyAction(roomId, auth, body);
        if (out.error) return sendJson(res, out.status, out);
        return sendJson(res, 200, out);
      } catch {
        return sendJson(res, 400, { error: 'bad_request' });
      }
    }

    return sendJson(res, 404, { error: 'not_found' });
  });

  server.store = store;
  server.on('close', () => clearInterval(sweepTimer));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(DEFAULT_PORT, HOST, () => {
    console.log(`Open Practice Cards MVP v0.1.9-alpha listening on http://${HOST}:${DEFAULT_PORT}`);
  });
}
