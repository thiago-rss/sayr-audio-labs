import { encodeBase64UrlUtf8, decodeBase64UrlUtf8 } from './sayrUrlCodec.js';
// @ts-check
/**
 * studioRegistry.js — Registro canônico dos estúdios Sayr Audio Labs e codec de ponte #s=... (v1.4.0)
 */

export const SAYR_PORTAL_URL = 'https://thiago-rss.github.io/sayr-audio-labs/';

export const VALID_ARCH_IDS = Object.freeze(['fluid', 'faceted', 'editorial', 'monolith']);
export const VALID_LANG_IDS = Object.freeze(['pt', 'en', 'es', 'fr', 'ar', 'tr']);

export const PORTAL_MAQAMAT = Object.freeze([
  { id: 'rast', label: 'Maqam Rast', rootQ: 0 },
  { id: 'bayati', label: 'Maqam Bayati', rootQ: 4 },
  { id: 'hijaz', label: 'Maqam Hijaz', rootQ: 4 },
  { id: 'nahawand', label: 'Maqam Nahawand', rootQ: 0 },
  { id: 'kurd', label: 'Maqam Kurd', rootQ: 4 },
  { id: 'sikah', label: 'Maqam Sikah', rootQ: 7 },
  { id: 'saba', label: 'Maqam Saba', rootQ: 4 },
  { id: 'ajam', label: 'Maqam Ajam', rootQ: 20 }
]);

export const PORTAL_ROOTS = Object.freeze([
  { q: 0, label: 'C' },
  { q: 2, label: 'D♭' },
  { q: 4, label: 'D' },
  { q: 6, label: 'E♭' },
  { q: 7, label: 'E½♭ (Sikah)' },
  { q: 8, label: 'E' },
  { q: 10, label: 'F' },
  { q: 14, label: 'G' },
  { q: 18, label: 'A' },
  { q: 20, label: 'B♭' }
]);

export const PORTAL_TEMPERAMENTS = Object.freeze([
  { id: 'arabic_24tet', label: '24-TET (Maqam)' },
  { id: 'equal_32tet', label: '32-TET (Microtonal)' },
  { id: 'turkish_53tet', label: '53-TET (Otomano)' },
  { id: 'just_zalzal', label: 'Justo / Zalzal' },
  { id: 'equal_12tet', label: '12-TET (Igual)' },
  { id: 'pythagorean', label: 'Pitagórico (3/2)' },
  { id: 'meantone_quarter', label: 'Meantone 1/4-Coma' },
  { id: 'werckmeister_iii', label: 'Werckmeister III' },
  { id: 'kirnberger_iii', label: 'Kirnberger III' },
  { id: 'vallotti', label: 'Vallotti' },
  { id: 'just_5limit', label: 'Just Intonation 5-Limit' }
]);

export const SAYR_STUDIOS = Object.freeze([
  {
    id: 'oud',
    name: 'Oud Visualizer',
    version: '5.13.0',
    repo: 'App-Oud-Visualizer',
    url: 'https://thiago-rss.github.io/app-oud-visualizer/',
    status: 'live',
    capabilities: ['24-TET / 53-TET', 'Karplus-Strong', 'AudioWorklet', 'Web MIDI/MPE', 'Pedal BT/MIDI', '.sayrpack']
  },
  {
    id: 'melograph',
    name: 'Sayr Melograph',
    version: '4.0.0',
    repo: 'App-Sayr-Melograph',
    url: 'https://thiago-rss.github.io/app-sayr-melograph/',
    status: 'live',
    capabilities: ['24-TET / 53-TET', 'Scala .scl', 'Astrolábio 360°', 'AudioWorklet', 'Take Lab', '.sayrpack']
  },
  {
    id: 'fretlab',
    name: 'Sayr FretLab',
    version: '11.2.0',
    repo: 'app-sayr-fretlab',
    url: 'https://thiago-rss.github.io/app-sayr-fretlab/',
    status: 'live',
    capabilities: ['4–8 Cordas', 'Microtonal', 'CAGED/3NPS', 'AudioWorklet', 'Web MIDI/MPE', '.sayrpack']
  },
  {
    id: 'microlab',
    name: 'Sayr MicroLab',
    version: '5.2.0',
    repo: 'app-sayr-microlab',
    url: 'https://thiago-rss.github.io/app-sayr-microlab/',
    status: 'live',
    capabilities: ['16 Teclados Escultóricos', '12/24/32-TET & 53-TET', 'Scala .scl/.kbm', 'Série Harmônica & Tonnetz', 'SRS & Modo Professor', 'USB/BLE MIDI + MPE']
  }
,
  {
    id: 'iqa',
    name: "Sayr Iqa' Studio",
    version: '2.1.0',
    repo: 'app-sayr-iqa',
    url: 'https://thiago-rss.github.io/app-sayr-iqa/',
    status: 'live',
    capabilities: ['Roda 360° (60fps)', 'Bateria 8 Pistas', '19 Ritmos Culturais', 'Polirritmia LCM', 'Drone & Improviso', 'Onset AudioWorklet']
  },
  {
    id: 'basslab',
    name: 'Sayr BassLab',
    version: '1.0.0',
    repo: 'app-sayr-basslab',
    url: 'https://thiago-rss.github.io/app-sayr-basslab/',
    status: 'live',
    capabilities: ['6 Modelos (4/5/6c · 3/4 · 4/4)', 'Fretless 24-TET', 'Clave de Fá', 'Simandl 1-2-4', 'Grooves & Drone 3:2', 'SayrSync']
  }
]);

function toBase64Url(str) { return encodeBase64UrlUtf8(str); }

export function buildPortalStudioUrls(opts = {}) {
  const entityId = String(opts.entityId || 'rast').replace(/^maqam_/, '').trim().slice(0, 48) || 'rast';
  const rootQ = ((Math.trunc(Number(opts.rootQ) || 0) % 24) + 24) % 24;
  const a4Hz = Math.max(415, Math.min(446, Math.round(Number(opts.a4Hz) || 440)));
  const lang = VALID_LANG_IDS.includes(opts.lang || '') ? opts.lang : 'pt';
  const th = String(opts.themeId || 'damascus_oud').trim().slice(0, 32);
  const arch = VALID_ARCH_IDS.includes(opts.archId || '') ? opts.archId : 'fluid';
  const temperamentId = String(opts.temperamentId || 'arabic_24tet').trim().slice(0, 32);

  const oudHash = '#s=' + toBase64Url(JSON.stringify({
    v: 1, m: 'MAQAM', e: entityId, r: rootQ, a: a4Hz, l: lang, lang, th, arch
  }));
  const meloHash = '#s=' + toBase64Url(JSON.stringify({
    v: 1, m: 'MAQAM', e: entityId, r: rootQ, j: 'ALL', t: temperamentId, c: '', a: a4Hz, i: 'oud', tol: 8, l: lang, lang, th, arch
  }));
  const fretHash = '#s=' + toBase64Url(JSON.stringify({
    v: 1, e: 'maqam_' + entityId, r: rootQ, a: a4Hz, l: lang, lang, th, arch
  }));
  const microHash = '#s=' + toBase64Url(JSON.stringify({
    v: 1, e: entityId, r: rootQ, t: temperamentId, a: a4Hz, l: lang, lang, th, arch
  }));

  const iqaHash = '#s=' + toBase64Url(JSON.stringify({
    v: 1, app: 'iqa', e: entityId, th, arch, l: lang, lang
  }));

  const bassHash = '#s=' + toBase64Url(JSON.stringify({
    v: 1, m: 'MAQAM', e: entityId, r: rootQ, a: a4Hz, l: lang, lang, th, arch
  }));

  return {
    oud: SAYR_STUDIOS[0].url + oudHash,
    melograph: SAYR_STUDIOS[1].url + meloHash,
    fretlab: SAYR_STUDIOS[2].url + fretHash,
    microlab: SAYR_STUDIOS[3].url + microHash,
    iqa: SAYR_STUDIOS[4].url + iqaHash,
    basslab: SAYR_STUDIOS[5].url + bassHash
  };
}

function fromBase64Url(b64u) { return decodeBase64UrlUtf8(b64u); }

/**
 * Decodifica e sanitiza um hash #s=... aberto diretamente no Portal.
 * @param {string} hashStr
 */
export function parsePortalSessionHash(hashStr) {
  const raw = String(hashStr || '').trim();
  const idx = raw.indexOf('#s=');
  if (idx < 0) return null;
  const token = raw.slice(idx + 3).split('&')[0].trim();
  if (!token || token.length > 2048) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(token));
    if (!parsed || typeof parsed !== 'object' || Object.prototype.hasOwnProperty.call(parsed, '__proto__')) {
      return null;
    }
    const entityId = String(parsed.e || '').replace(/^maqam_/, '').trim().slice(0, 48);
    const rootQ = Number.isFinite(Number(parsed.r))
      ? (((Math.trunc(Number(parsed.r)) % 24) + 24) % 24)
      : null;
    const a4Hz = Number.isFinite(Number(parsed.a))
      ? Math.max(415, Math.min(446, Math.round(Number(parsed.a))))
      : null;
    const langCandidate = String(parsed.lang || parsed.l || '').trim();
    const lang = VALID_LANG_IDS.includes(langCandidate) ? langCandidate : null;
    const themeId = typeof parsed.th === 'string' ? parsed.th.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : null;
    const archCandidate = String(parsed.arch || '').trim();
    const archId = VALID_ARCH_IDS.includes(archCandidate) ? archCandidate : null;
    const tempCandidate = typeof parsed.t === 'string' ? parsed.t.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : '';
    const temperamentId = PORTAL_TEMPERAMENTS.some((tp) => tp.id === tempCandidate) ? tempCandidate : null;
    return {
      entityId: PORTAL_MAQAMAT.some((m) => m.id === entityId) ? entityId : null,
      rootQ: rootQ !== null && PORTAL_ROOTS.some((r) => r.q === rootQ) ? rootQ : null,
      a4Hz,
      lang,
      themeId: themeId || null,
      archId,
      temperamentId
    };
  } catch {
    return null;
  }
}
