// @ts-check
/**
 * securityGuard.js — Fronteira Canônica de Segurança Zero-Dependência (sayr-core v2.0.0)
 * - Anti-Prototype Pollution (__proto__, constructor, prototype) + limite de profundidade/tamanho JSON
 * - Validação de uploads (.scl <= 64 KB, .kbm <= 16 KB, .sayrpack <= 512 KB, sem bytes nulos)
 * - Sanitização de deep-link (#s=... / #sa=...), células CSV, nomes de arquivo, HTML e URLs HTTPS
 */

export const MAX_SCL_BYTES = 64 * 1024;
export const MAX_SCL_LINES = 400;
export const MAX_KBM_BYTES = 16 * 1024;
export const MAX_KBM_LINES = 256;
export const DEFAULT_MAX_JSON_BYTES = 128 * 1024;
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
  const maxBytes = Number.isFinite(opts.maxBytes) ? Number(opts.maxBytes) : DEFAULT_MAX_JSON_BYTES;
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

export function validateImportedFile(file, policy = {}) {
  if (!file || typeof file !== 'object') {
    const msg = 'Nenhum arquivo selecionado.';
    return { ok: false, reason: msg, error: msg };
  }
  const maxBytes = Number.isFinite(policy.maxBytes) ? Number(policy.maxBytes) : DEFAULT_MAX_JSON_BYTES;
  const allowedExts = Array.isArray(policy.allowedExts)
    ? policy.allowedExts.map((e) => String(e).toLowerCase())
    : [];
  const name = String(file.name || '').trim().toLowerCase();
  const size = Number(file.size);
  if (!Number.isFinite(size) || size <= 0) {
    const msg = 'Arquivo vazio ou inválido.';
    return { ok: false, reason: msg, error: msg };
  }
  if (size > maxBytes) {
    const kb = Math.round(maxBytes / 1024);
    const msg = 'Arquivo excede o limite de segurança (' + kb + ' KB).';
    return { ok: false, reason: msg, error: msg };
  }
  if (allowedExts.length > 0 && !allowedExts.some((ext) => name.endsWith(ext))) {
    const msg = 'Extensão não suportada. Use: ' + allowedExts.join(', ');
    return { ok: false, reason: msg, error: msg };
  }
  return { ok: true, reason: '', error: '' };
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
  const normalized = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  const lines = normalized.split('\n');
  if (lines.length > MAX_SCL_LINES) return { ok: false, text: '', error: 'LINE_LIMIT' };
  return { ok: true, text: lines.map((l) => l.slice(0, 240)).join('\n') };
}

export function sanitizeKbmText(raw) {
  if (typeof raw !== 'string') return { ok: false, text: '', error: 'INVALID_TYPE' };
  if (raw.length === 0 || raw.length > MAX_KBM_BYTES) return { ok: false, text: '', error: 'SIZE_LIMIT' };
  if (raw.includes('\u0000')) return { ok: false, text: '', error: 'NULL_BYTE' };
  const normalized = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  const lines = normalized.split('\n');
  if (lines.length > MAX_KBM_LINES) return { ok: false, text: '', error: 'LINE_LIMIT' };
  return { ok: true, text: normalized };
}

export function guardDeepLinkHash(hash) {
  if (typeof hash !== 'string' || !hash) {
    return { ok: false, prefix: '', encoded: '', hash: '', error: 'INVALID_TYPE' };
  }
  if (hash.length > MAX_HASH_CHARS) {
    return { ok: false, prefix: '', encoded: '', hash: '', error: 'HASH_TOO_LONG' };
  }
  if (/[\u0000-\u001f\u007f<>"]/.test(hash)) {
    return { ok: false, prefix: '', encoded: '', hash: '', error: 'INVALID_CHARS' };
  }
  /** @type {'#s=' | '#sa=' | ''} */
  let prefix = '';
  let encoded = '';
  if (hash.startsWith('#s=')) {
    prefix = '#s=';
    encoded = hash.slice(3);
  } else if (hash.startsWith('#sa=')) {
    prefix = '#sa=';
    encoded = hash.slice(4);
  } else {
    return { ok: false, prefix: '', encoded: '', hash: '', error: 'INVALID_PREFIX' };
  }
  if (!encoded || !/^[A-Za-z0-9\-_=%+/.]+$/.test(encoded)) {
    return { ok: false, prefix: '', encoded: '', hash: '', error: 'INVALID_CHARS' };
  }
  return { ok: true, prefix, encoded, hash };
}

export function safeExternalHref(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol === 'https:') return u.toString();
    if (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) return u.toString();
    return null;
  } catch {
    return null;
  }
}

export function sanitizeCsvCell(val) {
  let s = String(val ?? '').replace(/[\r\n]+/g, ' ').slice(0, 240);
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;
  if (/[",;]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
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
    .replace(/\.{2,}/g, '.')
    .replace(/^[.-]+|-+$/g, '')
    .slice(0, 80);
  return clean || fallback;
}
