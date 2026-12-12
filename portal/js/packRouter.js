// @ts-check
/**
 * packRouter.js — Validação segura e roteamento de pacotes .sayrpack / .oudpack no Portal
 */

export const MAX_PORTAL_PACK_BYTES = 512 * 1024;
const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function sanitizeStr(val, maxLen = 120) {
  return String(val ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function safeParseJson(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim() || rawText.length > MAX_PORTAL_PACK_BYTES) {
    return null;
  }
  try {
    return JSON.parse(rawText, (key, value) => (FORBIDDEN_KEYS.has(key) ? undefined : value));
  } catch {
    return null;
  }
}

/**
 * Inspeciona um arquivo .sayrpack / .oudpack e retorna metadados seguros + estúdio recomendado.
 * @param {string} rawText
 */
export function inspectSayrpackForPortal(rawText) {
  const parsed = safeParseJson(rawText);
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'INVALID_JSON' };
  }
  const schema = sanitizeStr(parsed.schema || '', 32);
  if (schema !== 'sayrpack/v1' && schema !== 'oudpack/v1') {
    return { ok: false, error: 'INVALID_SCHEMA' };
  }

  const appRaw = sanitizeStr(parsed.app || '', 32).toLowerCase();
  const recommendedStudio = appRaw.includes('melo')
    ? 'melograph'
    : appRaw.includes('fret') || appRaw.includes('string-atlas')
      ? 'fretlab'
      : 'oud';

  const kindRaw = sanitizeStr(parsed.kind || '', 32);
  const kind = parsed.studentReport
    ? 'student-report'
    : parsed.assignment
      ? 'teacher-assignment'
      : (kindRaw || 'session');

  const sess = parsed.session && typeof parsed.session === 'object' ? parsed.session : {};
  const entityId = sanitizeStr(
    String(parsed.assignment?.entityId || parsed.assignment?.scaleId || sess.entityId || sess.scaleId || 'rast').replace(/^maqam_/, ''),
    48
  ) || 'rast';
  const rootQ = Number.isFinite(Number(parsed.assignment?.rootQ ?? sess.rootQ))
    ? (((Math.trunc(Number(parsed.assignment?.rootQ ?? sess.rootQ)) % 24) + 24) % 24)
    : 0;
  const a4Hz = Number.isFinite(Number(sess.a4Hz))
    ? Math.max(415, Math.min(446, Math.round(Number(sess.a4Hz))))
    : 440;

  const title = sanitizeStr(
    parsed.studentReport?.assignmentTitle || parsed.assignment?.title || parsed.meta?.title || parsed.title || entityId,
    80
  );
  const author = sanitizeStr(
    parsed.studentReport?.studentName || parsed.assignment?.teacher || parsed.meta?.author || '',
    60
  );
  const scorePct = parsed.studentReport && Number.isFinite(Number(parsed.studentReport.scorePct))
    ? Math.max(0, Math.min(100, Math.round(Number(parsed.studentReport.scorePct))))
    : null;
  const stepsSummary = parsed.studentReport
    ? `${Math.max(0, Math.trunc(Number(parsed.studentReport.completedSteps) || 0))}/${Math.max(0, Math.trunc(Number(parsed.studentReport.totalSteps) || 0))}`
    : (Array.isArray(parsed.assignment?.checklist) ? `${parsed.assignment.checklist.length} steps` : '');
  const notes = sanitizeStr(parsed.studentReport?.notes || parsed.assignment?.instructions || parsed.meta?.description || '', 240);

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
    context: { entityId, rootQ, a4Hz }
  };
}
