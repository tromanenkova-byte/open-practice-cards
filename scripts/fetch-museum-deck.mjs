import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DECKS_DIR = path.join(__dirname, '..', 'src', 'public', 'decks');
const DECK_ROOT = path.join(DECKS_DIR, 'museum_horizons');
const STAGING_DIR = path.join(DECKS_DIR, '.museum_horizons_staging');
const BACKUP_DIR = path.join(DECKS_DIR, '.museum_horizons_prev');
const FINAL_MANIFEST = path.join(DECK_ROOT, 'manifest.json');

const ALLOWED_API_HOSTS = new Set(['collectionapi.metmuseum.org']);
const ALLOWED_IMAGE_HOSTS = new Set(['images.metmuseum.org', 'images2.metmuseum.org']);
const ALLOWED_RIGHTS_HOSTS = new Set(['www.metmuseum.org', 'metmuseum.org']);

const MIN_CARDS = 24;
const MAX_CARDS = 36;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MIN_IMAGE_BYTES = 4096;
const REQUEST_TIMEOUT_MS = 15000;
const REQUEST_DELAY_MS = 160;

const CURATED_CANDIDATES = [
  { objectID: 435772, category: 'relations' },
  { objectID: 438779, category: 'relations' },
  { objectID: 437939, category: 'relations' },
  { objectID: 435716, category: 'relations' },

  { objectID: 436653, category: 'path' },
  { objectID: 437436, category: 'path' },
  { objectID: 437685, category: 'path' },
  { objectID: 437847, category: 'path' },

  { objectID: 437474, category: 'crossing' },
  { objectID: 437680, category: 'crossing' },
  { objectID: 437935, category: 'crossing' },
  { objectID: 437643, category: 'crossing' },

  { objectID: 436321, category: 'interior' },
  { objectID: 437591, category: 'interior' },
  { objectID: 436806, category: 'interior' },
  { objectID: 436675, category: 'interior' },

  { objectID: 438849, category: 'nature' },
  { objectID: 435684, category: 'nature' },
  { objectID: 436229, category: 'nature' },
  { objectID: 436451, category: 'nature' },

  { objectID: 436177, category: 'garden' },
  { objectID: 437301, category: 'garden' },
  { objectID: 437462, category: 'garden' },
  { objectID: 438010, category: 'garden' },

  { objectID: 439343, category: 'water' },
  { objectID: 435673, category: 'water' },
  { objectID: 437886, category: 'water' },
  { objectID: 438100, category: 'water' },

  { objectID: 437979, category: 'uncertainty' },
  { objectID: 441933, category: 'uncertainty' },
  { objectID: 788905, category: 'uncertainty' },
  { objectID: 436535, category: 'uncertainty' }
];

const FALLBACK_CANDIDATES = [
  { objectID: 437280, category: 'fallback' },
  { objectID: 440568, category: 'fallback' },
  { objectID: 626692, category: 'fallback' },
  { objectID: 437586, category: 'fallback' },
  { objectID: 435810, category: 'fallback' },
  { objectID: 436555, category: 'fallback' },
  { objectID: 437684, category: 'fallback' },
  { objectID: 435973, category: 'fallback' },
  { objectID: 436814, category: 'fallback' },
  { objectID: 437096, category: 'fallback' }
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function detectImageFormat(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function assertStrictOfficialUrl(rawUrl, allowedHosts) {
  if (typeof rawUrl !== 'string') throw new Error('URL must be a string');
  const u = new URL(rawUrl);
  if (u.protocol !== 'https:') throw new Error('Protocol must be https');
  if (u.username || u.password) throw new Error('Userinfo forbidden');
  if (u.port !== '' && u.port !== '443') throw new Error('Non-standard port forbidden');
  if (!allowedHosts.has(u.hostname)) throw new Error(`Host not allowed: ${u.hostname}`);
  return u.toString();
}

async function fetchWithSharedSignal(rawUrl, allowedHosts, maxBytes, timeoutMs) {
  let currentUrl = assertStrictOfficialUrl(rawUrl, allowedHosts);
  for (let hop = 0; hop < 2; hop += 1) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let reader = null;
    try {
      const res = await fetch(currentUrl, { redirect: 'manual', signal: ctrl.signal });
      if (res.status >= 300 && res.status < 400) {
        if (hop === 1) throw new Error('Redirect limit exceeded');
        const loc = res.headers.get('location');
        if (!loc) throw new Error('Missing Location header');
        currentUrl = assertStrictOfficialUrl(new URL(loc, currentUrl).toString(), allowedHosts);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const cl = Number(res.headers.get('content-length') || '0');
      if (Number.isFinite(cl) && cl > maxBytes) throw new Error('Content-Length exceeds limit');
      if (!res.body) throw new Error('Missing response body');

      reader = res.body.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        total += step.value.byteLength;
        if (total > maxBytes) {
          await reader.cancel('byte_limit_exceeded');
          throw new Error('Stream exceeded maxBytes');
        }
        chunks.push(Buffer.from(step.value));
      }
      return { buf: Buffer.concat(chunks, total), finalUrl: currentUrl };
    } catch (err) {
      if (reader) {
        try { await reader.cancel('fetch_error'); } catch {}
      }
      ctrl.abort();
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Unexpected fetch loop exit');
}

async function main() {
  await fs.rm(STAGING_DIR, { recursive: true, force: true });
  await fs.mkdir(STAGING_DIR, { recursive: true });

  const candidates = [...CURATED_CANDIDATES, ...FALLBACK_CANDIDATES];
  const cards = [];
  const seenHashes = new Set();
  const seenIds = new Set();

  for (const item of candidates) {
    if (cards.length >= MAX_CARDS) break;
    if (seenIds.has(item.objectID)) continue;
    try {
      const sourceUrl = `https://collectionapi.metmuseum.org/public/collection/v1/objects/${item.objectID}`;
      const { buf: objBuf } = await fetchWithSharedSignal(
        sourceUrl,
        ALLOWED_API_HOSTS,
        2 * 1024 * 1024,
        REQUEST_TIMEOUT_MS
      );
      const obj = JSON.parse(objBuf.toString('utf8'));
      if (obj.isPublicDomain !== true) continue;
      if (typeof obj.primaryImageSmall !== 'string' || !obj.primaryImageSmall.trim()) continue;

      const rightsUrl = assertStrictOfficialUrl(obj.objectURL, ALLOWED_RIGHTS_HOSTS);
      const initialUrl = assertStrictOfficialUrl(obj.primaryImageSmall, ALLOWED_IMAGE_HOSTS);
      const { buf, finalUrl: imageUrl } = await fetchWithSharedSignal(
        initialUrl,
        ALLOWED_IMAGE_HOSTS,
        MAX_IMAGE_BYTES,
        REQUEST_TIMEOUT_MS
      );
      if (buf.length < MIN_IMAGE_BYTES) continue;

      const fmt = detectImageFormat(buf);
      if (!fmt) continue;

      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      if (seenHashes.has(sha256)) continue;

      const cardId = `mh-${item.objectID}`;
      const filename = `${cardId}.${fmt.ext}`;
      await fs.writeFile(path.join(STAGING_DIR, filename), buf);

      seenIds.add(item.objectID);
      seenHashes.add(sha256);

      const num = cards.length + 1;
      const numLabel = String(num).padStart(2, '0');
      const title = String(obj.title || '').trim() || `Object ${item.objectID}`;
      const creditLine = String(obj.creditLine || '').trim() || 'The Metropolitan Museum of Art';
      const author = String(obj.artistDisplayName || '').trim() || 'Unknown artist';

      cards.push({
        id: cardId,
        objectID: item.objectID,
        number: num,
        type: 'image',
        category: item.category,
        src: `/assets/decks/museum_horizons/${filename}`,
        mime: fmt.mime,
        sizeBytes: buf.length,
        sha256,
        alt: {
          ru: `${title} — ${author}`,
          en: `${title} — ${author}`
        },
        captionLabel: {
          ru: `Карта №${numLabel}`,
          en: `Card #${numLabel}`
        },
        title,
        creditLine,
        source: 'The Metropolitan Museum of Art Open Access',
        sourceUrl,
        imageUrl,
        author,
        license: 'CC0-1.0',
        rightsUrl
      });
      console.log(`[OK] ${filename} [${item.category}] ${title}`);
    } catch (err) {
      console.warn(`[SKIP] object ${item.objectID}: ${err.message}`);
    }
    await sleep(REQUEST_DELAY_MS);
  }

  if (cards.length < MIN_CARDS || cards.length > MAX_CARDS) {
    await fs.rm(STAGING_DIR, { recursive: true, force: true });
    throw new Error(`Card count out of range [${MIN_CARDS}..${MAX_CARDS}]: got ${cards.length}. Existing deck untouched.`);
  }

  const manifest = {
    schemaVersion: '0.1.9-local-deck',
    deckId: 'museum_horizons',
    title: { ru: 'Музейные горизонты (CC0)', en: 'Museum Horizons (CC0)' },
    type: 'image',
    license: 'CC0-1.0',
    sourcePolicy: 'Curated Met Open Access objects with isPublicDomain=true verified at fetch time',
    allowDigitalDisplay: true,
    count: cards.length,
    cards
  };

  const tmpManifest = path.join(STAGING_DIR, 'manifest.json.tmp');
  const stagedManifest = path.join(STAGING_DIR, 'manifest.json');
  await fs.writeFile(tmpManifest, JSON.stringify(manifest, null, 2), 'utf8');
  await fs.rename(tmpManifest, stagedManifest);

  await fs.rm(BACKUP_DIR, { recursive: true, force: true });
  let hadExisting = false;
  try {
    await fs.rename(DECK_ROOT, BACKUP_DIR);
    hadExisting = true;
  } catch {}

  try {
    await fs.rename(STAGING_DIR, DECK_ROOT);
    await fs.rm(BACKUP_DIR, { recursive: true, force: true });
  } catch (err) {
    if (hadExisting) {
      try { await fs.rename(BACKUP_DIR, DECK_ROOT); } catch {}
    }
    await fs.rm(STAGING_DIR, { recursive: true, force: true });
    throw new Error(`Swap failed, rolled back: ${err.message}`);
  }

  console.log(`Installed ${cards.length} verified cards in ${FINAL_MANIFEST}`);
}

main().catch((err) => {
  console.error(`[FAIL] ${err.message}`);
  process.exit(1);
});
