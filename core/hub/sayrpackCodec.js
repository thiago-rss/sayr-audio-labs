// @ts-check
/**
 * sayrpackCodec.js — Codec Canônico SSOT para envelopes sayrpack/v1 e oudpack/v1 (sayr-core v2.2.0)
 * Zero dependências externas, zero parse JSON direto, zero innerHTML, zero emojis, CSP-safe.
 */

export const SAYRPACK_SCHEMA = 'sayrpack/v1';
export const LEGACY_OUDPACK_SCHEMA = 'oudpack/v1';
export const SAYRPACK_MAX_BYTES = 512 * 1024;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizePackText(raw, maxLen = 160) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function stripUnsafeKeys(value, depth = 0) {
  if (depth > 8 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 500).map((item) => stripUnsafeKeys(item, depth + 1));
  const out = Object.create(null);
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    out[k] = stripUnsafeKeys(v, depth + 1);
  }
  return out;
}

export function inferSayrpackStudio(appField) {
  const appRaw = sanitizePackText(appField, 48).toLowerCase();
  if (appRaw.includes('iqa') || appRaw.includes('drum') || appRaw.includes('rhythm')) return 'iqa';
  if (appRaw.includes('micro') || appRaw.includes('piano') || appRaw.includes('clavier')) return 'microlab';
  if (appRaw.includes('melo')) return 'melograph';
  if (appRaw.includes('fret') || appRaw.includes('string-atlas') || appRaw.includes('guitar')) return 'fretlab';
  return 'oud';
}

export function normalizeSayrpackContext(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const entityId = sanitizePackText(String(src.entityId || src.scaleId || 'rast').replace(/^maqam_/, ''), 48) || 'rast';
  const rootNum = Number(src.rootQ);
  const rootQ = Number.isFinite(rootNum) ? (((Math.trunc(rootNum) % 24) + 24) % 24) : 0;
  const a4Num = Number(src.a4Hz);
  const a4Hz = Number.isFinite(a4Num) ? Math.max(415, Math.min(446, Math.round(a4Num))) : 440;
  const temperamentId = sanitizePackText(src.temperamentId || '', 32);
  const rhythmId = sanitizePackText(src.rhythmId || '', 32);
  const bpmNum = Number(src.bpm);
  const bpm = Number.isFinite(bpmNum) ? Math.max(30, Math.min(260, Math.round(bpmNum))) : null;
  return { entityId, rootQ, a4Hz, temperamentId, ...(rhythmId ? { rhythmId } : {}), ...(bpm !== null ? { bpm } : {}) };
}

export function inspectSayrpackEnvelope(parsedOrRaw, opts = {}) {
  const maxBytes = Number.isFinite(Number(opts.maxBytes)) ? Number(opts.maxBytes) : SAYRPACK_MAX_BYTES;
  let parsed = parsedOrRaw;
  if (typeof parsedOrRaw === 'string') {
    if (typeof opts.parseJson !== 'function') return { ok: false, error: 'PARSER_REQUIRED' };
    parsed = opts.parseJson(parsedOrRaw, { maxBytes, fallback: null });
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, error: 'INVALID_JSON' };

  const safe = stripUnsafeKeys(parsed);
  const schema = sanitizePackText(safe.schema || '', 32);
  if (schema !== SAYRPACK_SCHEMA && schema !== LEGACY_OUDPACK_SCHEMA) return { ok: false, error: 'INVALID_SCHEMA' };

  const recommendedStudio = inferSayrpackStudio(safe.app || safe.meta?.app || '');
  const kindRaw = sanitizePackText(safe.kind || '', 32);
  const kind = safe.studentReport ? 'student-report' : safe.assignment ? 'teacher-assignment' : (kindRaw || 'session');

  const sess = safe.session && typeof safe.session === 'object' ? safe.session : {};
  const context = normalizeSayrpackContext({
    entityId: safe.assignment?.entityId || safe.assignment?.scaleId || sess.entityId || sess.scaleId,
    rootQ: safe.assignment?.rootQ ?? sess.rootQ,
    a4Hz: safe.assignment?.a4Hz ?? sess.a4Hz,
    temperamentId: safe.assignment?.temperamentId || sess.temperamentId,
    rhythmId: safe.assignment?.rhythmId || sess.rhythmId,
    bpm: safe.assignment?.bpm ?? sess.bpm
  });

  const title = sanitizePackText(safe.studentReport?.assignmentTitle || safe.assignment?.title || safe.meta?.title || safe.title || context.entityId, 80);
  const author = sanitizePackText(safe.studentReport?.studentName || safe.assignment?.teacher || safe.meta?.author || '', 60);
  const scorePct = safe.studentReport && Number.isFinite(Number(safe.studentReport.scorePct))
    ? Math.max(0, Math.min(100, Math.round(Number(safe.studentReport.scorePct))))
    : null;
  const stepsSummary = safe.studentReport
    ? Math.max(0, Math.trunc(Number(safe.studentReport.completedSteps) || 0)) + '/' + Math.max(0, Math.trunc(Number(safe.studentReport.totalSteps) || 0))
    : (Array.isArray(safe.assignment?.checklist) ? safe.assignment.checklist.length + ' steps' : '');
  const notes = sanitizePackText(safe.studentReport?.notes || safe.assignment?.instructions || safe.meta?.description || '', 240);

  return { ok: true, schema, kind, recommendedStudio, title, author, scorePct, stepsSummary, notes, context };
}

export function buildCanonicalSayrpackEnvelope(opts) {
  const safeOpts = opts && typeof opts === 'object' ? opts : { app: 'sayr-audio-labs' };
  const kind = safeOpts.kind === 'teacher-assignment' || safeOpts.kind === 'student-report' ? safeOpts.kind : 'session';
  const out = {
    schema: SAYRPACK_SCHEMA,
    app: sanitizePackText(safeOpts.app || 'sayr-audio-labs', 32) || 'sayr-audio-labs',
    kind,
    exportedAt: new Date().toISOString(),
    session: normalizeSayrpackContext(safeOpts.session || {})
  };
  if (safeOpts.meta && typeof safeOpts.meta === 'object') {
    out.meta = {
      title: sanitizePackText(safeOpts.meta.title || '', 80),
      author: sanitizePackText(safeOpts.meta.author || '', 60),
      description: sanitizePackText(safeOpts.meta.description || '', 240)
    };
  }
  if (safeOpts.assignment && typeof safeOpts.assignment === 'object') out.assignment = stripUnsafeKeys(safeOpts.assignment);
  if (safeOpts.studentReport && typeof safeOpts.studentReport === 'object') out.studentReport = stripUnsafeKeys(safeOpts.studentReport);
  if (safeOpts.data && typeof safeOpts.data === 'object') out.data = stripUnsafeKeys(safeOpts.data);
  return out;
}
