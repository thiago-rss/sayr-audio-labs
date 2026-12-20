// @ts-check
/**
 * sayrpackCodec.js — Codec Canonico SSOT para envelopes sayrpack/v1, sayrpack/v2 (Trilhas Multi-Estudio) e oudpack/v1 (sayr-core v2.7.0)
 * Zero dependencias externas, zero parse JSON direto, zero innerHTML, zero emojis, CSP-safe.
 */

export const SAYRPACK_SCHEMA = 'sayrpack/v1';
export const SAYRPACK_V2_SCHEMA = 'sayrpack/v2';
export const SAYRPACK_V3_SCHEMA = 'sayrpack/v3';
export const SAYRPACK_MACOS_SCHEMA = 'sayrpack/1.0';
export const LEGACY_OUDPACK_SCHEMA = 'oudpack/v1';
export const SAYRPACK_MAX_BYTES = 512 * 1024;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_STUDIOS = new Set(['oud', 'melograph', 'fretlab', 'basslab', 'microlab', 'iqa']);
const SUPPORTED_SCHEMAS = new Set([
  SAYRPACK_SCHEMA,
  SAYRPACK_V2_SCHEMA,
  SAYRPACK_V3_SCHEMA,
  SAYRPACK_MACOS_SCHEMA,
  LEGACY_OUDPACK_SCHEMA
]);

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
  if (appRaw.includes('bass') || appRaw.includes('contrabaixo') || appRaw.includes('upright')) return 'basslab';
  if (appRaw.includes('fret') || appRaw.includes('string-atlas') || appRaw.includes('guitar')) return 'fretlab';
  return 'oud';
}

export function normalizeSayrpackContext(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const entityId = sanitizePackText(String(src.entityId || src.scaleId || src.maqamId || 'rast').replace(/^maqam_/, ''), 48) || 'rast';
  const rootNum = Number(src.rootQ ?? src.rootQuarterTone);
  const rootQ = Number.isFinite(rootNum) ? (((Math.trunc(rootNum) % 24) + 24) % 24) : 0;
  const a4Num = Number(src.a4Hz);
  const a4Hz = Number.isFinite(a4Num) ? Math.max(415, Math.min(446, Math.round(a4Num))) : 440;
  const temperamentId = sanitizePackText(src.temperamentId || src.temperament || '', 32);
  const rhythmId = sanitizePackText(src.rhythmId || src.iqaId || '', 32);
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
  const schema = sanitizePackText(safe.schema || safe.schemaVersion || '', 32);
  if (!SUPPORTED_SCHEMAS.has(schema)) {
    return { ok: false, error: 'INVALID_SCHEMA' };
  }

  const trailSteps = Array.isArray(safe.trail?.steps) ? safe.trail.steps.slice(0, 24) : [];
  const proj = safe.project && typeof safe.project === 'object' ? safe.project : {};
  const recommendedStudio = trailSteps.length && VALID_STUDIOS.has(String(trailSteps[0]?.studio || ''))
    ? String(trailSteps[0].studio)
    : inferSayrpackStudio(safe.app || safe.meta?.app || safe.source || safe.originPlatform || proj.timbre || '');

  const kindRaw = sanitizePackText(safe.kind || '', 32);
  const kind = trailSteps.length
    ? 'multi-studio-trail'
    : (safe.studentReport ? 'student-report' : safe.assignment ? 'teacher-assignment' : (kindRaw || 'session'));

  const sess = safe.session && typeof safe.session === 'object' ? safe.session : {};
  const context = normalizeSayrpackContext({
    entityId: safe.assignment?.entityId || safe.assignment?.scaleId || sess.entityId || sess.scaleId || proj.maqamId || safe.entityId,
    rootQ: safe.assignment?.rootQ ?? sess.rootQ ?? proj.rootQuarterTone ?? safe.rootQ,
    a4Hz: safe.assignment?.a4Hz ?? sess.a4Hz ?? proj.a4Hz ?? safe.a4Hz,
    temperamentId: safe.assignment?.temperamentId || sess.temperamentId || proj.temperament || safe.temperamentId,
    rhythmId: safe.assignment?.rhythmId || sess.rhythmId || proj.iqaId || safe.iqaId || safe.rhythmId,
    bpm: safe.assignment?.bpm ?? sess.bpm ?? proj.bpm ?? safe.bpm
  });

  const title = sanitizePackText(
    safe.trail?.title || safe.studentReport?.assignmentTitle || safe.assignment?.title || safe.meta?.title || safe.title || proj.title || context.entityId,
    80
  );
  const author = sanitizePackText(
    safe.trail?.teacher || safe.studentReport?.studentName || safe.assignment?.teacher || safe.meta?.author || safe.originPlatform || safe.source || '',
    60
  );
  const scorePct = safe.studentReport && Number.isFinite(Number(safe.studentReport.scorePct))
    ? Math.max(0, Math.min(100, Math.round(Number(safe.studentReport.scorePct))))
    : null;
  const stepsSummary = trailSteps.length
    ? trailSteps.length + ' steps'
    : (safe.studentReport
      ? Math.max(0, Math.trunc(Number(safe.studentReport.completedSteps) || 0)) + '/' + Math.max(0, Math.trunc(Number(safe.studentReport.totalSteps) || 0))
      : (Array.isArray(safe.assignment?.checklist) ? safe.assignment.checklist.length + ' steps' : ''));
  const notes = sanitizePackText(
    safe.trail?.description || safe.studentReport?.notes || safe.assignment?.instructions || safe.meta?.description || '',
    240
  );

  return {
    ok: true,
    schema,
    kind,
    recommendedStudio,
    title,
    author,
    scorePct,
    stepsSummary,
    notes,
    context,
    ...(trailSteps.length ? { trailSteps } : {})
  };
}

export function buildCanonicalSayrpackEnvelope(opts) {
  const safeOpts = opts && typeof opts === 'object' ? opts : { app: 'sayr-audio-labs' };
  const kind = safeOpts.kind === 'teacher-assignment' || safeOpts.kind === 'student-report' || safeOpts.kind === 'multi-studio-trail'
    ? safeOpts.kind
    : 'session';
  const out = {
    schema: kind === 'multi-studio-trail' ? SAYRPACK_V2_SCHEMA : SAYRPACK_SCHEMA,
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
  if (safeOpts.trail && typeof safeOpts.trail === 'object') out.trail = stripUnsafeKeys(safeOpts.trail);
  if (safeOpts.data && typeof safeOpts.data === 'object') out.data = stripUnsafeKeys(safeOpts.data);
  return out;
}

/**
 * Constroi um pacote docente multi-estudio sayrpack/v2 combinando tarefas em multiplos estudios.
 * @param {{
 *   title: string,
 *   teacher?: string,
 *   description?: string,
 *   session?: Record<string, any>,
 *   steps: Array<{ id?: string, studio: string, title: string, instructions?: string, targetPct?: number, context?: Record<string, any> }>
 * }} spec
 */
export function buildMultiStudioTrailPack(spec) {
  const safe = spec && typeof spec === 'object' ? spec : { title: 'Trilha Sayr', steps: [] };
  const baseSession = normalizeSayrpackContext(safe.session || {});
  const rawSteps = Array.isArray(safe.steps) ? safe.steps.slice(0, 24) : [];
  const steps = rawSteps.map((st, idx) => {
    const studioRaw = sanitizePackText(st?.studio || 'oud', 24).toLowerCase();
    const studio = VALID_STUDIOS.has(studioRaw) ? studioRaw : inferSayrpackStudio(studioRaw);
    return {
      id: sanitizePackText(st?.id || `step_${idx + 1}`, 32) || `step_${idx + 1}`,
      studio,
      title: sanitizePackText(st?.title || `Step ${idx + 1}`, 80),
      instructions: sanitizePackText(st?.instructions || '', 200),
      targetPct: Number.isFinite(Number(st?.targetPct)) ? Math.max(0, Math.min(100, Math.round(Number(st.targetPct)))) : 80,
      context: normalizeSayrpackContext({ ...baseSession, ...(st?.context || {}) })
    };
  });

  const title = sanitizePackText(safe.title || 'Trilha Multi-Estudio Sayr', 80);
  const teacher = sanitizePackText(safe.teacher || '', 60);
  const description = sanitizePackText(safe.description || '', 240);

  return buildCanonicalSayrpackEnvelope({
    app: 'sayr-audio-labs',
    kind: 'multi-studio-trail',
    session: baseSession,
    meta: { title, author: teacher, description },
    trail: { title, teacher, description, steps }
  });
}

/**
 * Consolida multiplos relatorios de aluno (.sayrpack) em metricas unificadas por estudio.
 * @param {Array<{ studio?: string, scorePct?: number, avgCentsError?: number, avgOnsetMs?: number, completedSteps?: number, totalSteps?: number }>} reports
 */
export function aggregateTrailReports(reports = []) {
  const list = Array.isArray(reports) ? reports.filter((r) => r && typeof r === 'object') : [];
  let scoreSum = 0;
  let scoreCount = 0;
  let centsSum = 0;
  let centsCount = 0;
  let onsetSum = 0;
  let onsetCount = 0;
  let completedSteps = 0;
  let totalSteps = 0;
  /** @type {Record<string, { count: number, avgScorePct: number, sum: number }>} */
  const byStudio = {};

  for (const r of list) {
    const st = inferSayrpackStudio(r.studio || 'oud');
    if (!byStudio[st]) byStudio[st] = { count: 0, avgScorePct: 0, sum: 0 };
    byStudio[st].count += 1;
    if (Number.isFinite(Number(r.scorePct))) {
      const sc = Math.max(0, Math.min(100, Number(r.scorePct)));
      scoreSum += sc;
      scoreCount += 1;
      byStudio[st].sum += sc;
    }
    if (Number.isFinite(Number(r.avgCentsError))) {
      centsSum += Math.abs(Number(r.avgCentsError));
      centsCount += 1;
    }
    if (Number.isFinite(Number(r.avgOnsetMs))) {
      onsetSum += Math.abs(Number(r.avgOnsetMs));
      onsetCount += 1;
    }
    completedSteps += Math.max(0, Math.trunc(Number(r.completedSteps) || 0));
    totalSteps += Math.max(0, Math.trunc(Number(r.totalSteps) || 0));
  }

  for (const st of Object.keys(byStudio)) {
    byStudio[st].avgScorePct = byStudio[st].count ? Math.round(byStudio[st].sum / byStudio[st].count) : 0;
    delete byStudio[st].sum;
  }

  return {
    reportCount: list.length,
    avgScorePct: scoreCount ? Math.round(scoreSum / scoreCount) : 0,
    avgCentsError: centsCount ? Math.round((centsSum / centsCount) * 10) / 10 : null,
    avgOnsetMs: onsetCount ? Math.round((onsetSum / onsetCount) * 10) / 10 : null,
    completedSteps,
    totalSteps,
    byStudio
  };
}
