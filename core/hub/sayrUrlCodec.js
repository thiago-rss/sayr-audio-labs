// @ts-check
/**
 * sayrUrlCodec.js — Codec Canônico SSOT de Deep-Links (#s=... / #sa=...) e URLs da Suíte Sayr Audio Labs (sayr-core v2.5.0)
 * Zero dependências externas, zero JSON.parse direto, zero innerHTML, zero emojis, CSP-safe.
 */

const SAYR_PORTAL_BASE = 'https://thiago-rss.github.io/sayr-audio-labs/';

export const SAYR_STUDIO_URLS = Object.freeze({
  portal: SAYR_PORTAL_BASE,
  oud: 'https://thiago-rss.github.io/app-oud-visualizer/',
  melograph: 'https://thiago-rss.github.io/app-sayr-melograph/',
  fretlab: 'https://thiago-rss.github.io/app-sayr-fretlab/',
  microlab: 'https://thiago-rss.github.io/app-sayr-microlab/',
  iqa: 'https://thiago-rss.github.io/app-sayr-iqa/',
  basslab: 'https://thiago-rss.github.io/app-sayr-basslab/'
});

export const VALID_SAYR_LANGS = Object.freeze(['pt', 'en', 'es', 'fr', 'ar', 'tr']);
export const VALID_SAYR_ARCHS = Object.freeze(['fluid', 'faceted', 'editorial', 'monolith']);
export const SAYR_HASH_MAX_LEN = 2048;

/** @param {string} str */
export function encodeBase64UrlUtf8(str) {
  const bytes = new TextEncoder().encode(String(str ?? ''));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/** @param {any} obj */
export function encodeBase64UrlJson(obj) {
  return encodeBase64UrlUtf8(JSON.stringify(obj));
}

/** @param {string} b64url */
export function decodeBase64UrlUtf8(b64url) {
  const norm = String(b64url || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const bin = atob(norm + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Extrai e valida o token Base64URL de um hash #s=... ou legado #sa=...
 * @param {string} hashStr
 * @returns {{ ok: boolean, key: string, token: string }}
 */
export function extractSayrHashToken(hashStr) {
  if (typeof hashStr !== 'string') return { ok: false, key: '', token: '' };
  const trimmed = hashStr.trim();
  const m = trimmed.match(/^#?(s|sa)=([A-Za-z0-9_-]{4,2048})(?:&|$)/);
  if (!m || m[2].length > SAYR_HASH_MAX_LEN) return { ok: false, key: '', token: '' };
  return { ok: true, key: m[1], token: m[2] };
}

/**
 * Decodifica um hash #s=... usando o parser JSON seguro fornecido pelo chamador (evita JSON.parse direto).
 * @param {string} hashStr
 * @param {(jsonText: string) => any} parseJsonFn
 */
export function decodeStudioDeepLinkPayload(hashStr, parseJsonFn) {
  if (typeof parseJsonFn !== 'function') return null;
  const ex = extractSayrHashToken(hashStr);
  if (!ex.ok) return null;
  try {
    const jsonText = decodeBase64UrlUtf8(ex.token);
    const parsed = parseJsonFn(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (Object.prototype.hasOwnProperty.call(parsed, '__proto__')) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Sanitiza um campo textual curto para payload de URL #s=...
 * @param {unknown} raw
 * @param {number} [maxLen]
 * @param {string} [fallback]
 */
function cleanSlug(raw, maxLen = 48, fallback = '') {
  const s = String(raw ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return s || fallback;
}

/**
 * Monta o hash #s=... canônico para qualquer estúdio da suíte Sayr Audio Labs.
 * @param {'portal' | 'oud' | 'melograph' | 'fretlab' | 'microlab' | 'iqa'} targetStudio
 * @param {Record<string, any>} [ctx]
 */
export function buildStudioDeepLinkHash(targetStudio, ctx = {}) {
  const rawEntity = cleanSlug(String(ctx.entityId || ctx.scaleId || 'rast').replace(/^maqam_/, ''), 48, 'rast');
  const rootNum = Number.isFinite(Number(ctx.rootQ))
    ? Math.trunc(Number(ctx.rootQ))
    : (Number.isFinite(Number(ctx.rootPc)) ? Math.trunc(Number(ctx.rootPc)) * 2 : 0);
  const rootQ = ((rootNum % 24) + 24) % 24;
  const a4Hz = Math.max(415, Math.min(446, Math.round(Number(ctx.a4Hz ?? ctx.refA4Hz) || 440)));
  const langCand = String(ctx.lang || 'pt').trim().slice(0, 4);
  const lang = VALID_SAYR_LANGS.includes(langCand) ? langCand : 'pt';
  const th = cleanSlug(ctx.themeId || ctx.theme || 'damascus_oud', 32, 'damascus_oud');
  const archCand = String(ctx.archId || ctx.arch || ctx.architectureShape || 'fluid').trim();
  const arch = VALID_SAYR_ARCHS.includes(archCand) ? archCand : 'fluid';
  const temp = cleanSlug(ctx.temperamentId || 'arabic_24tet', 32, 'arabic_24tet');
  const src = cleanSlug(ctx.src || '', 24, '');
  const mode = ctx.mode === 'JINS' || ctx.mode === 'SCALE' ? ctx.mode : 'MAQAM';

  if (targetStudio === 'iqa') {
    return '#s=' + encodeBase64UrlJson({
      v: 1, ...(src ? { src } : {}), app: 'iqa', e: rawEntity, th, arch, l: lang, lang
    });
  }
  if (targetStudio === 'fretlab') {
    return '#s=' + encodeBase64UrlJson({
      v: 1, ...(src ? { src } : {}), m: mode, e: 'maqam_' + rawEntity, t: temp, r: rootQ, a: a4Hz, th, arch, l: lang, lang
    });
  }
  if (targetStudio === 'melograph') {
    return '#s=' + encodeBase64UrlJson({
      v: 1, ...(src ? { src } : {}), m: mode, e: ctx.keepPrefix ? ('maqam_' + rawEntity) : rawEntity,
      r: rootQ, j: ctx.jinsFilter || 'ALL', t: temp, c: '', a: a4Hz,
      i: cleanSlug(ctx.instrumentProfileId || 'oud', 24, 'oud'), tol: 8, th, arch, l: lang, lang
    });
  }
  if (targetStudio === 'microlab') {
    return '#s=' + encodeBase64UrlJson({
      v: 1, ...(src ? { src } : {}), m: mode, e: rawEntity, r: rootQ, t: temp, a: a4Hz, th, arch, l: lang, lang
    });
  }
  return '#s=' + encodeBase64UrlJson({
    v: 1, ...(src ? { src } : {}), m: mode, e: rawEntity, r: rootQ, t: temp, a: a4Hz, th, arch, l: lang, lang
  });
}

/**
 * Monta a URL HTTPS completa com #s=... para um estúdio da suíte.
 * @param {'portal' | 'oud' | 'melograph' | 'fretlab' | 'microlab' | 'iqa'} targetStudio
 * @param {Record<string, any>} [ctx]
 */
export function buildStudioDeepLinkUrl(targetStudio, ctx = {}) {
  const base = SAYR_STUDIO_URLS[targetStudio];
  if (!base) return '';
  return base + buildStudioDeepLinkHash(targetStudio, ctx);
}
