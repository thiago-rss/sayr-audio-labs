// @ts-check
/**
 * securityGuard.js — Fronteira Canônica de Segurança Zero-Dependência (sayr-core v1.1.0)
 * - Anti-Prototype Pollution (__proto__, constructor, prototype) + limite de profundidade/tamanho JSON
 * - Validação de uploads (.scl <= 64 KB, .kbm <= 16 KB, .sayrpack <= 512 KB, sem bytes nulos)
 * - Sanitização de deep-link (#s=...), células CSV, nomes de arquivo, HTML e URLs HTTPS
 */

export const MAX_SCL_BYTES = 64 * 1024;
export const MAX_SCL_LINES = 400;
export const MAX_KBM_BYTES = 16 * 1024;
export const MAX_KBM_LINES = 256;
export const MAX_PACK_BYTES = 512 * 1024;
export const MAX_HASH_CHARS = 2048;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function stripDangerousKeys(value, maxDepth = 8, depth = 0) {
  if (depth > maxDepth) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 512).map((item) => stripDangerousKeys(item, maxDepth, depth + 1));
  }
  const clean = Object.create(null);
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(value[key], maxDepth, depth + 1);
  }
  return Object.assign({}, clean);
}

export function safeParseUntrustedJson(raw, opts = {}) {
  const maxBytes = Number.isFinite(opts.maxBytes) ? Number(opts.maxBytes) : MAX_PACK_BYTES;
  const maxDepth = Number.isFinite(opts.maxDepth) ? Number(opts.maxDepth) : 8;
  const fallback = Object.prototype.hasOwnProperty.call(opts, 'fallback') ? opts.fallback : null;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  if (raw.length > maxBytes || raw.includes('\u0000')) return fallback;
  try {
    const parsed = JSON.parse(raw, (key, val) => (FORBIDDEN_KEYS.has(key) ? undefined : val));
    return stripDangerousKeys(parsed, maxDepth, 0);
  } catch {
    return fallback;
  }
}

export function sanitizeTextField(value, maxLen = 120) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, Math.max(0, Math.trunc(maxLen)));
}

export function sanitizeSclText(raw) {
  if (typeof raw !== 'string') return { ok: false, text: '', error: 'INVALID_TYPE' };
  if (raw.length === 0 || raw.length > MAX_SCL_BYTES) return { ok: false, text: '', error: 'SIZE_LIMIT' };
  if (raw.includes('\u0000')) return { ok: false, text: '', error: 'NULL_BYTE' };
  const normalized = raw.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > MAX_SCL_LINES) return { ok: false, text: '', error: 'LINE_LIMIT' };
  return { ok: true, text: normalized };
}

export function sanitizeKbmText(raw) {
  if (typeof raw !== 'string') return { ok: false, text: '', error: 'INVALID_TYPE' };
  if (raw.length === 0 || raw.length > MAX_KBM_BYTES) return { ok: false, text: '', error: 'SIZE_LIMIT' };
  if (raw.includes('\u0000')) return { ok: false, text: '', error: 'NULL_BYTE' };
  const normalized = raw.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > MAX_KBM_LINES) return { ok: false, text: '', error: 'LINE_LIMIT' };
  return { ok: true, text: normalized };
}

export function guardDeepLinkHash(hash) {
  if (typeof hash !== 'string') return { ok: false, hash: '', error: 'INVALID_TYPE' };
  if (hash.length > MAX_HASH_CHARS) return { ok: false, hash: '', error: 'HASH_TOO_LONG' };
  if (/[\u0000-\u001f\u007f<>"]/.test(hash)) return { ok: false, hash: '', error: 'INVALID_CHARS' };
  return { ok: true, hash };
}

export function safeExternalHref(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol === 'https:') return u.toString();
    if (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) return u.toString();
    return '';
  } catch {
    return '';
  }
}

export function sanitizeCsvCell(val) {
  let s = sanitizeTextField(val, 240);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilename(name, fallback = 'sayr-export') {
  const clean = String(name ?? '')
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || fallback;
}
