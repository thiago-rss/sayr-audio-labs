// @ts-check
/**
 * studioRegistry.js — Registro canônico dos estúdios Sayr Audio Labs e codec de ponte #s=... (v1.1.0)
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
    repo: 'App-Oud-Visualizer',
    url: 'https://thiago-rss.github.io/app-oud-visualizer/',
    status: 'live',
    capabilities: ['24-TET', '53-TET', 'Karplus-Strong', 'AudioWorklet', 'Web MIDI/MPE', '.sayrpack']
  },
  {
    id: 'melograph',
    name: 'Sayr Melograph',
    repo: 'App-Sayr-Melograph',
    url: 'https://thiago-rss.github.io/app-sayr-melograph/',
    status: 'live',
    capabilities: ['24-TET', '53-TET', 'Scala .scl', 'Astrolábio 360°', 'AudioWorklet', 'Web MIDI/MPE', '.sayrpack']
  },
  {
    id: 'fretlab',
    name: 'Sayr FretLab',
    repo: 'app-sayr-fretlab',
    url: 'https://thiago-rss.github.io/app-sayr-fretlab/',
    status: 'live',
    capabilities: ['4–8 Cordas', 'Microtonal', 'CAGED/3NPS', 'AudioWorklet', 'Web MIDI/MPE', '.sayrpack']
  },
  {
    id: 'microlab',
    name: 'Sayr MicroLab',
    repo: 'app-sayr-microlab',
    url: 'https://thiago-rss.github.io/app-sayr-microlab/',
    status: 'roadmap',
    capabilities: ['Piano & Teclados', 'Temperamentos', 'Scala .scl/.kbm', 'USB & BLE MIDI', 'MPE / MTS', 'Batimentos Hz']
  },
  {
    id: 'iqa',
    name: "Sayr Iqa' Studio",
    repo: 'app-sayr-iqa',
    url: '',
    status: 'roadmap',
    capabilities: ['Roda Rítmica 360°', 'Zakhrafa', 'Taqsim Companion', 'Onset Mic']
  }
]);

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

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

  return {
    oud: SAYR_STUDIOS[0].url + oudHash,
    melograph: SAYR_STUDIOS[1].url + meloHash,
    fretlab: SAYR_STUDIOS[2].url + fretHash,
    microlab: SAYR_STUDIOS[3].url + microHash
  };
}
