import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_MUSEUM_DIR = path.join(__dirname, 'public', 'decks', 'museum_horizons');

const LIFE_MOTIFS = [
  { key: 'archway', ru: 'Каменная арка над тропой', en: 'Stone arch over a path', draw: '<path d="M36 160 V94 A44 44 0 0 1 124 94 V160" fill="none" stroke="#2b3035" stroke-width="3"/><line x1="20" y1="160" x2="140" y2="160" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'bridge', ru: 'Однопролётный мост над водой', en: 'Single-span bridge over water', draw: '<path d="M22 128 Q80 74 138 128" fill="none" stroke="#2b3035" stroke-width="3"/><path d="M18 150 Q50 142 80 150 T142 150" fill="none" stroke="#8c6d3f" stroke-width="2"/>' },
  { key: 'window', ru: 'Окно с двумя створками', en: 'Two-pane window frame', draw: '<rect x="36" y="54" width="88" height="104" fill="none" stroke="#2b3035" stroke-width="3"/><line x1="80" y1="54" x2="80" y2="158" stroke="#2b3035" stroke-width="2"/><line x1="36" y1="106" x2="124" y2="106" stroke="#8c6d3f" stroke-width="2"/>' },
  { key: 'bench', ru: 'Скамейка под кроной', en: 'Bench beneath a canopy', draw: '<line x1="32" y1="128" x2="128" y2="128" stroke="#2b3035" stroke-width="4"/><line x1="46" y1="128" x2="46" y2="158" stroke="#2b3035" stroke-width="3"/><line x1="114" y1="128" x2="114" y2="158" stroke="#2b3035" stroke-width="3"/><path d="M40 82 Q80 48 120 82" fill="none" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'lighthouse', ru: 'Маяк и луч', en: 'Lighthouse and beam', draw: '<polygon points="66,158 94,158 86,74 74,74" fill="none" stroke="#2b3035" stroke-width="2.5"/><polygon points="86,84 144,58 144,108" fill="#e6dcc8" opacity="0.75"/><circle cx="80" cy="66" r="8" fill="#8c6d3f"/>' },
  { key: 'table', ru: 'Стол и два стула', en: 'Table and two chairs', draw: '<line x1="34" y1="116" x2="126" y2="116" stroke="#2b3035" stroke-width="3.5"/><line x1="80" y1="116" x2="80" y2="158" stroke="#2b3035" stroke-width="3"/><rect x="20" y="128" width="16" height="30" fill="none" stroke="#8c6d3f" stroke-width="2"/><rect x="124" y="128" width="16" height="30" fill="none" stroke="#8c6d3f" stroke-width="2"/>' },
  { key: 'stairs', ru: 'Ступени вверх', en: 'Ascending steps', draw: '<path d="M28 158 H56 V134 H84 V110 H112 V86 H136" fill="none" stroke="#2b3035" stroke-width="3"/><line x1="56" y1="158" x2="136" y2="86" stroke="#8c6d3f" stroke-width="1.5" stroke-dasharray="4 4"/>' },
  { key: 'harbor', ru: 'Причал и парус', en: 'Pier and sail', draw: '<line x1="20" y1="146" x2="140" y2="146" stroke="#2b3035" stroke-width="3"/><polygon points="84,54 84,132 126,132" fill="#e6dcc8" stroke="#2b3035" stroke-width="2"/><line x1="84" y1="54" x2="84" y2="146" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'lantern', ru: 'Подвесной фонарь', en: 'Hanging lantern', draw: '<line x1="80" y1="36" x2="80" y2="70" stroke="#2b3035" stroke-width="2.5"/><rect x="60" y="70" width="40" height="62" rx="8" fill="#e6dcc8" stroke="#2b3035" stroke-width="2.5"/><circle cx="80" cy="101" r="10" fill="#8c6d3f"/>' },
  { key: 'crossroads', ru: 'Перекрёсток дорог', en: 'Crossroads', draw: '<path d="M80 42 V170 M24 106 H136" stroke="#2b3035" stroke-width="3"/><circle cx="80" cy="106" r="14" fill="#f4efe6" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'envelope', ru: 'Конверт и печать', en: 'Envelope and seal', draw: '<rect x="28" y="68" width="104" height="76" rx="4" fill="none" stroke="#2b3035" stroke-width="2.5"/><polyline points="28,70 80,114 132,70" fill="none" stroke="#2b3035" stroke-width="2.5"/><circle cx="80" cy="116" r="11" fill="#8c6d3f"/>' },
  { key: 'compass', ru: 'Компас и шкала', en: 'Compass dial', draw: '<circle cx="80" cy="108" r="46" fill="none" stroke="#2b3035" stroke-width="2.5"/><polygon points="80,70 92,108 80,146 68,108" fill="#e6dcc8" stroke="#8c6d3f" stroke-width="2"/>' }
];

const ABSTRACT_MOTIFS = [
  { key: 'rings', ru: 'Концентрические кольца', en: 'Concentric rings', draw: '<circle cx="80" cy="108" r="48" fill="none" stroke="#2b3035" stroke-width="2"/><circle cx="80" cy="108" r="30" fill="none" stroke="#8c6d3f" stroke-width="2.5"/><circle cx="80" cy="108" r="12" fill="#2b3035"/>' },
  { key: 'split', ru: 'Диагональное деление', en: 'Diagonal split', draw: '<polygon points="24,52 136,52 24,164" fill="#e6dcc8" stroke="#2b3035" stroke-width="2"/><line x1="24" y1="164" x2="136" y2="52" stroke="#8c6d3f" stroke-width="3"/>' },
  { key: 'weave', ru: 'Пересечение лент', en: 'Intersecting bands', draw: '<rect x="22" y="88" width="116" height="22" fill="#e6dcc8" stroke="#2b3035" stroke-width="2"/><rect x="69" y="50" width="22" height="116" fill="#f4efe6" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'grid', ru: 'Матрица 3x3', en: '3x3 grid', draw: '<rect x="36" y="64" width="88" height="88" fill="none" stroke="#2b3035" stroke-width="2.5"/><path d="M65 64 V152 M95 64 V152 M36 93 H124 M36 123 H124" stroke="#8c6d3f" stroke-width="2"/>' },
  { key: 'pendulum', ru: 'Маятник и дуга', en: 'Pendulum arc', draw: '<path d="M34 148 A58 58 0 0 1 126 148" fill="none" stroke="#2b3035" stroke-width="2" stroke-dasharray="5 4"/><line x1="80" y1="54" x2="112" y2="128" stroke="#2b3035" stroke-width="2.5"/><circle cx="112" cy="128" r="10" fill="#8c6d3f"/>' },
  { key: 'chevron', ru: 'Сдвоенный шеврон', en: 'Twin chevrons', draw: '<polyline points="34,126 80,76 126,126" fill="none" stroke="#2b3035" stroke-width="3"/><polyline points="34,154 80,104 126,154" fill="none" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'orbit', ru: 'Эллипсы со смещением', en: 'Offset ellipses', draw: '<ellipse cx="70" cy="108" rx="42" ry="24" fill="none" stroke="#2b3035" stroke-width="2.5"/><ellipse cx="94" cy="108" rx="34" ry="44" fill="none" stroke="#8c6d3f" stroke-width="2"/>' },
  { key: 'prism', ru: 'Треугольник и луч', en: 'Prism and ray', draw: '<polygon points="80,62 124,142 36,142" fill="none" stroke="#2b3035" stroke-width="2.5"/><line x1="16" y1="112" x2="62" y2="112" stroke="#8c6d3f" stroke-width="2.5"/><line x1="102" y1="104" x2="146" y2="86" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'spiral', ru: 'Ступенчатая спираль', en: 'Stepped spiral', draw: '<path d="M80 108 h16 v16 h-32 v-32 h48 v48 h-64 v-64" fill="none" stroke="#2b3035" stroke-width="2.5"/>' },
  { key: 'clusters', ru: 'Группа точек', en: 'Point cluster', draw: '<circle cx="52" cy="84" r="7" fill="#2b3035"/><circle cx="84" cy="74" r="11" fill="#8c6d3f"/><circle cx="112" cy="102" r="6" fill="#2b3035"/><circle cx="68" cy="126" r="12" fill="#e6dcc8" stroke="#2b3035" stroke-width="2"/><circle cx="102" cy="136" r="8" fill="#8c6d3f"/>' },
  { key: 'frame', ru: 'Вложенный контур', en: 'Nested frame', draw: '<rect x="34" y="62" width="92" height="92" fill="none" stroke="#2b3035" stroke-width="2.5"/><rect x="56" y="84" width="48" height="48" transform="rotate(45 80 108)" fill="#e6dcc8" stroke="#8c6d3f" stroke-width="2"/>' },
  { key: 'horizon', ru: 'Линия горизонта и шар', en: 'Horizon and sphere', draw: '<line x1="20" y1="126" x2="140" y2="126" stroke="#2b3035" stroke-width="2.5"/><circle cx="80" cy="96" r="28" fill="#e6dcc8" stroke="#8c6d3f" stroke-width="2.5"/>' }
];

const RESOURCE_MOTIFS = [
  { key: 'root', ru: 'Корневая опора', en: 'Root anchor', draw: '<line x1="80" y1="54" x2="80" y2="112" stroke="#2b3035" stroke-width="3.5"/><path d="M80 112 L48 156 M80 112 L80 160 M80 112 L112 156" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'vault', ru: 'Свод защиты', en: 'Protective vault', draw: '<path d="M28 152 A52 52 0 0 1 132 152" fill="#e6dcc8" stroke="#2b3035" stroke-width="2.5"/><line x1="22" y1="152" x2="138" y2="152" stroke="#8c6d3f" stroke-width="3"/>' },
  { key: 'sprout', ru: 'Росток и лист', en: 'Sprout and leaf', draw: '<path d="M80 158 V96" stroke="#2b3035" stroke-width="3"/><path d="M80 104 Q48 74 44 108 Q64 118 80 104 Z" fill="#e6dcc8" stroke="#8c6d3f" stroke-width="2"/><path d="M80 92 Q114 62 116 96 Q98 108 80 92 Z" fill="#e6dcc8" stroke="#2b3035" stroke-width="2"/>' },
  { key: 'pillar', ru: 'Колонна и капитель', en: 'Pillar and capital', draw: '<rect x="38" y="56" width="84" height="14" fill="#8c6d3f"/><rect x="58" y="70" width="44" height="74" fill="none" stroke="#2b3035" stroke-width="2.5"/><rect x="34" y="144" width="92" height="14" fill="#2b3035"/>' },
  { key: 'nest', ru: 'Чаша равновесия', en: 'Balance bowl', draw: '<path d="M32 94 Q80 152 128 94" fill="none" stroke="#2b3035" stroke-width="3"/><circle cx="80" cy="92" r="14" fill="#e6dcc8" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'shield', ru: 'Геометрический щит', en: 'Geometric shield', draw: '<path d="M38 62 H122 V108 Q122 146 80 162 Q38 146 38 108 Z" fill="#e6dcc8" stroke="#2b3035" stroke-width="2.5"/>' },
  { key: 'sunbeam', ru: 'Лучи над линией', en: 'Rays over baseline', draw: '<line x1="22" y1="142" x2="138" y2="142" stroke="#2b3035" stroke-width="3"/><path d="M80 142 V56 M80 142 L42 82 M80 142 L118 82" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'knot', ru: 'Узел связи', en: 'Binding knot', draw: '<circle cx="64" cy="108" r="24" fill="none" stroke="#2b3035" stroke-width="3"/><circle cx="96" cy="108" r="24" fill="none" stroke="#8c6d3f" stroke-width="3"/>' },
  { key: 'step_stone', ru: 'Опорные камни', en: 'Stepping stones', draw: '<ellipse cx="44" cy="138" rx="20" ry="11" fill="#e6dcc8" stroke="#2b3035" stroke-width="2"/><ellipse cx="84" cy="116" rx="22" ry="12" fill="#e6dcc8" stroke="#8c6d3f" stroke-width="2"/><ellipse cx="118" cy="92" rx="18" ry="10" fill="#e6dcc8" stroke="#2b3035" stroke-width="2"/>' },
  { key: 'tent', ru: 'Укрытие', en: 'Shelter tent', draw: '<polygon points="80,58 26,152 134,152" fill="#e6dcc8" stroke="#2b3035" stroke-width="2.5"/><line x1="80" y1="112" x2="80" y2="152" stroke="#8c6d3f" stroke-width="2.5"/>' },
  { key: 'scale', ru: 'Весы покоя', en: 'Balanced beam', draw: '<line x1="80" y1="62" x2="80" y2="156" stroke="#2b3035" stroke-width="3"/><line x1="30" y1="96" x2="130" y2="96" stroke="#8c6d3f" stroke-width="3"/><circle cx="30" cy="112" r="10" fill="none" stroke="#2b3035" stroke-width="2"/><circle cx="130" cy="112" r="10" fill="none" stroke="#2b3035" stroke-width="2"/>' },
  { key: 'beacon', ru: 'Маяк-ориентир', en: 'Waypoint marker', draw: '<polygon points="80,52 108,118 80,160 52,118" fill="#e6dcc8" stroke="#2b3035" stroke-width="2.5"/><circle cx="80" cy="110" r="8" fill="#8c6d3f"/>' }
];

const EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

function detectMagicMime(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return 'image/png';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return 'image/webp';
  return null;
}

function isAcceptedLicense(lic) {
  return lic === 'CC0-1.0' || lic === 'CC0 1.0' || lic === 'Public Domain';
}

function buildImageDeck(id, title, prefix, motifs) {
  return {
    id,
    title,
    type: 'image',
    cards: motifs.map((m, i) => ({
      id: `${prefix}-${String(i + 1).padStart(2, '0')}`,
      number: i + 1,
      type: 'image',
      alt: { ru: m.ru, en: m.en },
      captionLabel: {
        ru: `Карта №${String(i + 1).padStart(2, '0')}`,
        en: `Card #${String(i + 1).padStart(2, '0')}`
      },
      svg: `<svg viewBox="0 0 160 212" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="148" height="200" rx="12" fill="#fbf8f3" stroke="#2b3035" stroke-width="2"/>${m.draw}<text x="80" y="192" text-anchor="middle" font-size="11" fill="#555c63" font-family="sans-serif">${m.key}</text></svg>`
    }))
  };
}

export function loadLocalMuseumDeck(dirPath = DEFAULT_MUSEUM_DIR, options = {}) {
  const fixtureMode = Boolean(options.fixtureMode);
  const minCards = fixtureMode ? 1 : 24;
  const maxCards = 36;

  const manifestPath = path.join(dirPath, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return {
      deck: null,
      validatedFiles: new Map(),
      notice: {
        ru: 'Локальная колода museum_horizons не установлена (запустите npm run fetch-deck).',
        en: 'Local deck museum_horizons is not installed (run npm run fetch-deck).'
      }
    };
  }

  try {
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!raw || raw.deckId !== 'museum_horizons' || !Array.isArray(raw.cards)) {
      throw new Error('invalid_manifest_shape');
    }
    if (raw.cards.length < minCards || raw.cards.length > maxCards) {
      throw new Error('invalid_manifest_count');
    }

    const seenIds = new Set();
    const seenHashes = new Set();
    const validCards = [];
    const validatedFiles = new Map();

    for (const c of raw.cards) {
      if (!c || typeof c.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(c.id) || seenIds.has(c.id)) {
        throw new Error('invalid_card_id');
      }
      if (!isAcceptedLicense(c.license)) {
        throw new Error('missing_or_disallowed_license');
      }
      if (typeof c.rightsUrl !== 'string' || !c.rightsUrl.startsWith('https://')) {
        throw new Error('invalid_rights_url');
      }
      if (typeof c.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(c.sha256)) {
        throw new Error('invalid_sha256');
      }
      if (!c.alt || typeof c.alt.ru !== 'string' || typeof c.alt.en !== 'string') {
        throw new Error('invalid_alt');
      }
      if (typeof c.src !== 'string' || !c.src.startsWith('/assets/decks/museum_horizons/')) {
        throw new Error('invalid_src');
      }
      const basename = path.basename(c.src);
      if (basename !== c.src.slice('/assets/decks/museum_horizons/'.length) || !/^[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/.test(basename)) {
        throw new Error('invalid_basename');
      }
      const ext = path.extname(basename).toLowerCase();
      const expectedMime = EXT_TO_MIME[ext];
      if (!expectedMime || (c.mime && c.mime !== expectedMime)) {
        throw new Error('mime_extension_mismatch');
      }

      const filePath = path.join(dirPath, basename);
      const st = fs.lstatSync(filePath);
      if (st.isSymbolicLink() || !st.isFile()) {
        throw new Error('symlink_or_not_file');
      }
      if (st.size <= 0 || st.size > 5 * 1024 * 1024) {
        throw new Error('invalid_file_size');
      }

      const buf = fs.readFileSync(filePath);
      const actualMime = detectMagicMime(buf);
      if (actualMime !== expectedMime) {
        throw new Error('magic_bytes_mismatch');
      }
      const actualHash = crypto.createHash('sha256').update(buf).digest('hex');
      if (actualHash !== c.sha256 || seenHashes.has(actualHash)) {
        throw new Error('hash_mismatch_or_duplicate');
      }

      seenIds.add(c.id);
      seenHashes.add(actualHash);
      validatedFiles.set(basename, { filePath, mime: actualMime });

      const num = Number(c.number) || validCards.length + 1;
      const numLabel = String(num).padStart(2, '0');
      const captionLabel = c.captionLabel && typeof c.captionLabel.ru === 'string' && typeof c.captionLabel.en === 'string'
        ? { ru: c.captionLabel.ru, en: c.captionLabel.en }
        : { ru: `Карта №${numLabel}`, en: `Card #${numLabel}` };

      validCards.push({
        id: c.id,
        number: num,
        type: 'image',
        src: c.src,
        alt: { ru: c.alt.ru, en: c.alt.en },
        captionLabel,
        title: typeof c.title === 'string' ? c.title : '',
        author: typeof c.author === 'string' && c.author.trim() ? c.author.trim() : 'Unknown',
        license: c.license,
        rightsUrl: c.rightsUrl
      });
    }

    return {
      deck: {
        id: 'museum_horizons',
        title: raw.title || { ru: 'Музейные горизонты (CC0)', en: 'Museum Horizons (CC0)' },
        type: 'image',
        cards: validCards
      },
      validatedFiles,
      notice: null
    };
  } catch {
    return {
      deck: null,
      validatedFiles: new Map(),
      notice: {
        ru: 'Манифест локальной колоды museum_horizons не прошёл проверку прав/целостности; колода отключена.',
        en: 'Local museum_horizons manifest failed rights/integrity verification; deck disabled.'
      }
    };
  }
}

export function buildDeckManifest({ museumDir = DEFAULT_MUSEUM_DIR, fixtureMode = false } = {}) {
  const decks = {
    life: buildImageDeck('life', { ru: 'Жизненные сюжеты', en: 'Life Scenes' }, 'life', LIFE_MOTIFS),
    abstract: buildImageDeck('abstract', { ru: 'Абстрактные образы', en: 'Abstract Forms' }, 'abs', ABSTRACT_MOTIFS),
    resources: buildImageDeck('resources', { ru: 'Ресурсы и опоры', en: 'Resources & Supports' }, 'res', RESOURCE_MOTIFS),
    words: {
      id: 'words',
      title: { ru: 'Нейтральные слова', en: 'Neutral Words' },
      type: 'word',
      cards: [
        { id: 'w-01', number: 1, type: 'word', text: { ru: 'Пауза', en: 'Pause' }, alt: { ru: 'Слово: Пауза', en: 'Word: Pause' } },
        { id: 'w-02', number: 2, type: 'word', text: { ru: 'Граница', en: 'Boundary' }, alt: { ru: 'Слово: Граница', en: 'Word: Boundary' } },
        { id: 'w-03', number: 3, type: 'word', text: { ru: 'Темп', en: 'Pace' }, alt: { ru: 'Слово: Темп', en: 'Word: Pace' } },
        { id: 'w-04', number: 4, type: 'word', text: { ru: 'Опора', en: 'Anchor' }, alt: { ru: 'Слово: Опора', en: 'Word: Anchor' } },
        { id: 'w-05', number: 5, type: 'word', text: { ru: 'Выбор', en: 'Choice' }, alt: { ru: 'Слово: Выбор', en: 'Word: Choice' } },
        { id: 'w-06', number: 6, type: 'word', text: { ru: 'Свет', en: 'Light' }, alt: { ru: 'Слово: Свет', en: 'Word: Light' } },
        { id: 'w-07', number: 7, type: 'word', text: { ru: 'Тишина', en: 'Quiet' }, alt: { ru: 'Слово: Тишина', en: 'Word: Quiet' } },
        { id: 'w-08', number: 8, type: 'word', text: { ru: 'Направление', en: 'Direction' }, alt: { ru: 'Слово: Направление', en: 'Word: Direction' } },
        { id: 'w-09', number: 9, type: 'word', text: { ru: 'Переход', en: 'Transition' }, alt: { ru: 'Слово: Переход', en: 'Word: Transition' } },
        { id: 'w-10', number: 10, type: 'word', text: { ru: 'Связь', en: 'Connection' }, alt: { ru: 'Слово: Связь', en: 'Word: Connection' } },
        { id: 'w-11', number: 11, type: 'word', text: { ru: 'Ясность', en: 'Clarity' }, alt: { ru: 'Слово: Ясность', en: 'Word: Clarity' } },
        { id: 'w-12', number: 12, type: 'word', text: { ru: 'Достаточно', en: 'Enough' }, alt: { ru: 'Слово: Enough', en: 'Word: Enough' } }
      ]
    }
  };

  const { deck: museumDeck, validatedFiles, notice } = loadLocalMuseumDeck(museumDir, { fixtureMode });
  if (museumDeck) {
    decks.museum_horizons = museumDeck;
  }

  return {
    schemaVersion: '0.1.9-local-decks',
    deckVersion: '0.1.9-demo',
    author: 'Open Practice Cards Project (Fictional Demo)',
    license: 'MIT (code) / CC0-1.0 (optional museum_horizons images)',
    allowDigitalDisplay: true,
    deckNotice: notice,
    validatedMuseumFiles: validatedFiles,
    decks
  };
}

export const DECK_MANIFEST = buildDeckManifest();

export const TECHNIQUES = {
  free_association: {
    id: 'free_association',
    title: { ru: '1. Свободная ассоциация', en: '1. Free Association' },
    pools: ['image'],
    positions: [{ id: 'free', label: { ru: 'Свободный стол', en: 'Free board' } }],
    defaultPrompt: {
      ru: 'Выберите карту открыто или вслепую. Посмотрите наедине и решите, хотите ли показать её.',
      en: 'Pick a card open or face-down. View privately first and decide whether to share.'
    }
  },
  image_and_word: {
    id: 'image_and_word',
    title: { ru: '2. Изображение + слово', en: '2. Image + Word' },
    pools: ['image', 'word'],
    positions: [
      { id: 'image_slot', label: { ru: 'Образ', en: 'Image' } },
      { id: 'word_slot', label: { ru: 'Слово', en: 'Word' } }
    ],
    defaultPrompt: {
      ru: 'Выберите образ из колоды изображений и слово из отдельного пула слов. Смысл задаёте вы.',
      en: 'Pick an image from the image deck and a word from the independent word pool. Meaning is yours.'
    }
  },
  situation_obstacle_resource: {
    id: 'situation_obstacle_resource',
    title: { ru: '3. Ситуация / препятствие / ресурс', en: '3. Situation / Obstacle / Resource' },
    pools: ['image', 'word'],
    positions: [
      { id: 'situation', label: { ru: 'Ситуация', en: 'Situation' } },
      { id: 'obstacle', label: { ru: 'Препятствие', en: 'Obstacle' } },
      { id: 'resource', label: { ru: 'Ресурс', en: 'Resource' } }
    ],
    defaultPrompt: {
      ru: 'Разместите карты в подписанных зонах. Любую позицию можно пропустить или заменить.',
      en: 'Place cards in the labeled zones. Any position can be skipped or replaced.'
    }
  }
};

export function getCard(deckId, cardId, manifest = DECK_MANIFEST) {
  const deck = manifest.decks[deckId];
  if (!deck) return null;
  return deck.cards.find((c) => c.id === cardId) || null;
}
