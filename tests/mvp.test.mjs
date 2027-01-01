import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { buildDeckManifest } from '../src/decks.mjs';
import { createServer } from '../src/server.mjs';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function buildValidPng(width = 4, height = 4) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rawRows = [];
  for (let y = 0; y < height; y += 1) {
    rawRows.push(Buffer.from([0]));
    rawRows.push(Buffer.alloc(width * 3, 0x7a));
  }
  const idat = zlib.deflateSync(Buffer.concat(rawRows));
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0))
  ]);
}

function extractCookiePair(res, prefix) {
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(new RegExp(`(${prefix}[A-Za-z0-9_]+=[^;]+)`));
  return m ? m[1] : '';
}

function openBufferedSse(base, roomId, role, cookieJar) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const events = [];
    const req = http.request(`${base}/api/rooms/${roomId}/events?role=${role}`, {
      headers: { Cookie: cookieJar }
    }, (res) => {
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        buffer += chunk;
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          const evMatch = frame.match(/^event:\s*(.+)$/m);
          const dataMatch = frame.match(/^data:\s*(.+)$/m);
          if (evMatch && dataMatch) {
            events.push({ event: evMatch[1].trim(), data: JSON.parse(dataMatch[1]) });
          }
        }
      });
      resolve({
        res,
        events,
        close: () => {
          try { req.destroy(); } catch {}
          try { res.destroy(); } catch {}
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function setupRoomAndClient(base, techniqueId = 'image_and_word', deckId = 'life') {
  const createRes = await fetch(`${base}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locale: 'ru', techniqueId, deckId })
  });
  assert.equal(createRes.status, 201);
  const hostJar = extractCookiePair(createRes, 'opc_host_');
  const room = await createRes.json();

  const joinRes = await fetch(`${base}/api/rooms/${room.roomId}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inviteToken: room.inviteToken, alias: 'GuestA', consentAccepted: true })
  });
  assert.equal(joinRes.status, 202);
  const pending = await joinRes.json();

  await fetch(`${base}/api/rooms/${room.roomId}/join/decide?role=host`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: hostJar },
    body: JSON.stringify({ approve: true })
  });
  const statusRes = await fetch(`${base}/api/rooms/${room.roomId}/join/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Pending-Token': pending.pendingToken },
    body: JSON.stringify({})
  });
  const clientJar = extractCookiePair(statusRes, 'opc_client_');
  return { room, hostJar, clientJar };
}

test('1. reveal barrier and private isolation between roles', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const sseHandles = [];
  try {
    const { room, hostJar, clientJar } = await setupRoomAndClient(base, 'free_association');
    const sseHost = await openBufferedSse(base, room.roomId, 'host', hostJar);
    sseHandles.push(sseHost);

    const draw = await (await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'r1-d', type: 'draw_private', deckId: 'life' })
    })).json();

    const hostSnapBefore = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=host`, { headers: { Cookie: hostJar } })).json();
    assert.equal(hostSnapBefore.privateItems.length, 0);
    assert.ok(!hostSnapBefore.sharedObjects.some((o) => o.id === draw.privateObjectId));

    const rev = await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'r1-rev', type: 'reveal_private', objectId: draw.privateObjectId })
    });
    assert.equal(rev.status, 200);

    const undoReveal = await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'r1-u', type: 'undo' })
    });
    assert.equal(undoReveal.status, 409);
    const errBody = await undoReveal.json();
    assert.equal(errBody.error, 'reveal_cannot_be_undone');
  } finally {
    for (const h of sseHandles) h.close();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('2. sequential open/undo/redo preserves foreign objects and history', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const { room, hostJar, clientJar } = await setupRoomAndClient(base, 'image_and_word');
    const placed = await (await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'r2-p', type: 'place_open_card', deckId: 'words', cardId: 'w-01', x: 100, y: 100 })
    })).json();

    assert.equal((await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'r2-u', type: 'undo' })
    })).status, 200);

    const foreignRedo = await fetch(`${base}/api/rooms/${room.roomId}/actions?role=host`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: hostJar },
      body: JSON.stringify({ mutationId: 'r2-fr', type: 'redo' })
    });
    assert.equal(foreignRedo.status, 409);

    const clientRedo = await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'r2-cr', type: 'redo' })
    });
    assert.equal(clientRedo.status, 200);
    const snap = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=host`, { headers: { Cookie: hostJar } })).json();
    assert.ok(snap.sharedObjects.some((o) => o.id === placed.objectId));
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('3. strict origin, guest replacement, and real TTL timer expiry', async () => {
  const server = createServer({ roomTtlMs: 120, sweepIntervalMs: 30 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const sseHandles = [];
  try {
    const badOrigin = await fetch(`${base}/api/catalog`, { headers: { Origin: 'http://127.0.0.1:9999' } });
    assert.equal(badOrigin.status, 403);

    const { room, hostJar, clientJar } = await setupRoomAndClient(base, 'free_association');
    const sseA = await openBufferedSse(base, room.roomId, 'client', clientJar);
    sseHandles.push(sseA);

    await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'r3-d', type: 'draw_private', deckId: 'life' })
    });

    const leaveRes = await fetch(`${base}/api/rooms/${room.roomId}/leave?role=client`, {
      method: 'POST',
      headers: { Cookie: clientJar }
    });
    assert.equal(leaveRes.status, 200);
    await new Promise((r) => setTimeout(r, 40));
    assert.ok(sseA.events.some((e) => e.event === 'room_closed'));

    await new Promise((r) => setTimeout(r, 220));
    const afterTtl = await fetch(`${base}/api/rooms/${room.roomId}/state?role=host`, { headers: { Cookie: hostJar } });
    assert.equal(afterTtl.status, 401);
  } finally {
    for (const h of sseHandles) h.close();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('4. causal history: place -> move -> label -> undo x3 -> redo x3 with dual snapshots and SSE', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const sseHandles = [];
  try {
    const { room, hostJar, clientJar } = await setupRoomAndClient(base, 'image_and_word');
    const sseHost = await openBufferedSse(base, room.roomId, 'host', hostJar);
    const sseClient = await openBufferedSse(base, room.roomId, 'client', clientJar);
    sseHandles.push(sseHost, sseClient);

    const act = (mutationId, body) =>
      fetch(`${base}/api/rooms/${room.roomId}/actions?role=host`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: hostJar },
        body: JSON.stringify({ mutationId, ...body })
      });

    const p = await (await act('m-place', { type: 'place_open_card', deckId: 'life', cardId: 'life-01', x: 100, y: 100 })).json();
    assert.equal((await act('m-move', { type: 'move_shared', objectId: p.objectId, x: 260, y: 180 })).status, 200);
    assert.equal((await act('m-label', { type: 'set_label', objectId: p.objectId, label: 'Точка' })).status, 200);

    assert.equal((await act('m-u1', { type: 'undo' })).status, 200);
    assert.equal((await act('m-u2', { type: 'undo' })).status, 200);
    assert.equal((await act('m-u3', { type: 'undo' })).status, 200);

    assert.equal((await act('m-r1', { type: 'redo' })).status, 200);
    assert.equal((await act('m-r2', { type: 'redo' })).status, 200);
    assert.equal((await act('m-r3', { type: 'redo' })).status, 200);

    const hSnap = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=host`, { headers: { Cookie: hostJar } })).json();
    const cSnap = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=client`, { headers: { Cookie: clientJar } })).json();
    assert.equal(hSnap.sharedObjects.length, 1);
    assert.equal(hSnap.sharedObjects[0].id, p.objectId);
    assert.equal(hSnap.sharedObjects[0].x, 260);
    assert.equal(hSnap.sharedObjects[0].y, 180);
    assert.equal(hSnap.sharedObjects[0].label, 'Точка');
    assert.equal(cSnap.sharedObjects[0].label, 'Точка');

    await new Promise((r) => setTimeout(r, 40));
    assert.ok(sseHost.events.some((e) => e.event === 'state' && e.data.sharedRevision === hSnap.sharedRevision));
    assert.ok(sseClient.events.some((e) => e.event === 'state' && e.data.sharedRevision === cSnap.sharedRevision));
  } finally {
    for (const h of sseHandles) h.close();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('5. decodable PNG fixture deck: captionLabel in catalog, initial deck, open/draw/reveal isolation', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'opc-png-fixture-'));
  const pngBuf = buildValidPng(4, 4);
  const sha256 = crypto.createHash('sha256').update(pngBuf).digest('hex');
  await fs.writeFile(path.join(tmpDir, 'mh-201.png'), pngBuf);
  await fs.writeFile(
    path.join(tmpDir, 'manifest.json'),
    JSON.stringify({
      deckId: 'museum_horizons',
      title: { ru: 'Фикстура', en: 'Fixture' },
      cards: [{
        id: 'mh-201',
        number: 1,
        src: '/assets/decks/museum_horizons/mh-201.png',
        mime: 'image/png',
        sha256,
        alt: { ru: 'Фикстура 201', en: 'Fixture 201' },
        captionLabel: { ru: 'Карта №01', en: 'Card #01' },
        author: 'Synthetic PNG',
        license: 'CC0-1.0',
        rightsUrl: 'https://www.metmuseum.org/art/collection/search/201'
      }]
    })
  );

  const manifest = buildDeckManifest({ museumDir: tmpDir, fixtureMode: true });
  assert.ok(manifest.decks.museum_horizons);

  const server = createServer({ manifest });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const cat = await (await fetch(`${base}/api/catalog`)).json();
    assert.equal(cat.decks.museum_horizons.cards[0].captionLabel.ru, 'Карта №01');

    const imgRes = await fetch(`${base}/assets/decks/museum_horizons/mh-201.png`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/png');

    const { room, hostJar, clientJar } = await setupRoomAndClient(base, 'free_association', 'museum_horizons');
    const hostSnapInit = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=host`, { headers: { Cookie: hostJar } })).json();
    const clientSnapInit = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=client`, { headers: { Cookie: clientJar } })).json();
    assert.equal(hostSnapInit.deckId, 'museum_horizons');
    assert.equal(clientSnapInit.deckId, 'museum_horizons');

    const draw = await (await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'f-d', type: 'draw_private', deckId: 'museum_horizons' })
    })).json();

    const hostSnapPriv = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=host`, { headers: { Cookie: hostJar } })).json();
    const serialized = JSON.stringify(hostSnapPriv);
    assert.equal(serialized.includes('mh-201.png'), false);
    assert.equal(serialized.includes('Фикстура 201'), false);
    assert.equal(serialized.includes(draw.privateObjectId), false);

    assert.equal((await fetch(`${base}/api/rooms/${room.roomId}/actions?role=client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: clientJar },
      body: JSON.stringify({ mutationId: 'f-rev', type: 'reveal_private', objectId: draw.privateObjectId })
    })).status, 200);

    const hostSnapShared = await (await fetch(`${base}/api/rooms/${room.roomId}/state?role=host`, { headers: { Cookie: hostJar } })).json();
    assert.ok(hostSnapShared.sharedObjects.some((o) => o.id === draw.privateObjectId && o.src === '/assets/decks/museum_horizons/mh-201.png'));
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('6. GET /assets/decks returns 404 and server remains alive', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const dirRes = await fetch(`${base}/assets/decks`);
    assert.equal(dirRes.status, 404);

    const slashDirRes = await fetch(`${base}/assets/decks/`);
    assert.equal(slashDirRes.status, 404);

    const catRes = await fetch(`${base}/api/catalog`);
    assert.equal(catRes.status, 200);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('7. invalid museum manifest disables deck cleanly with notice', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'opc-bad-manifest-'));
  await fs.writeFile(
    path.join(tmpDir, 'manifest.json'),
    JSON.stringify({
      deckId: 'museum_horizons',
      cards: [{ id: 'mh-1', src: '/assets/decks/museum_horizons/mh-1.png', license: 'UNKNOWN' }]
    })
  );
  const manifest = buildDeckManifest({ museumDir: tmpDir, fixtureMode: true });
  assert.equal(manifest.decks.museum_horizons, undefined);
  assert.ok(manifest.deckNotice?.ru);
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('8. a private draw survives reconnect during pause and reaches the host only on reveal', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  let reconnected;
  t.after(async () => {
    reconnected?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const { room, hostJar, clientJar } = await setupRoomAndClient(base, 'free_association');
  const post = async (path, cookie, body) => {
    const res = await fetch(base + '/api/rooms/' + room.roomId + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(body)
    });
    assert.equal(res.status, 200);
    return res.json();
  };
  const current = async (cookie, state) => {
    const res = await fetch(base + '/api/session/current', { headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    const { snapshot } = await res.json();
    assert.equal(snapshot.state, state);
    return snapshot;
  };

  const stream = await openBufferedSse(base, room.roomId, 'client', clientJar);
  let id;
  try {
    const draw = await post('/actions?role=client', clientJar, {
      type: 'draw_private', mutationId: 'draw', deckId: 'life'
    });
    id = draw.privateObjectId;
    assert.ok(id);
  } finally {
    stream.close();
  }

  for (const paused of [true, false]) {
    await post('/pause?role=host', hostJar, { paused });
    const state = paused ? 'paused' : 'active';
    if (paused) {
      reconnected = await openBufferedSse(base, room.roomId, 'client', clientJar);
    }
    // Wait for a complete SSE frame, accounting for frames already buffered on connect.
    const findState = () => reconnected.events.find((e) => e.event === 'state' && e.data.state === state);
    const signal = AbortSignal.timeout(3000);
    while (!findState()) await once(reconnected.res, 'data', { signal });
    const restored = findState().data;
    assert.deepEqual(restored.privateItems.map((item) => item.id), [id]);
    assert.deepEqual(restored.sharedObjects, []);

    const client = await current(clientJar, state);
    assert.deepEqual(client.privateItems.map((item) => item.id), [id]);
    assert.deepEqual(client.sharedObjects, []);
    const host = await current(hostJar, state);
    assert.deepEqual(host.privateItems, []);
    assert.deepEqual(host.sharedObjects, []);
  }

  await post('/actions?role=client', clientJar, {
    type: 'reveal_private', mutationId: 'reveal', objectId: id
  });
  for (const cookie of [clientJar, hostJar]) {
    const view = await current(cookie, 'active');
    assert.deepEqual(view.privateItems, []);
    assert.deepEqual(view.sharedObjects.map((item) => item.id), [id]);
  }
});
