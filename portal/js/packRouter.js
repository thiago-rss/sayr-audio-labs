// @ts-check
/**
 * packRouter.js — Validação segura e roteamento de pacotes .sayrpack / .oudpack no Portal (v1.1.0)
 */
import { MAX_PACK_BYTES, safeParseUntrustedJson, sanitizeTextField } from '../../core/security/securityGuard.js';

export const MAX_PORTAL_PACK_BYTES = MAX_PACK_BYTES;

export function inspectSayrpackForPortal(rawText) {
  const parsed = safeParseUntrustedJson(rawText, { maxBytes: MAX_PORTAL_PACK_BYTES, fallback: null });
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'INVALID_JSON' };
  }
  const schema = sanitizeTextField(parsed.schema || '', 32);
  if (schema !== 'sayrpack/v1' && schema !== 'oudpack/v1') {
    return { ok: false, error: 'INVALID_SCHEMA' };
  }

  const appRaw = sanitizeTextField(parsed.app || '', 32).toLowerCase();
  const recommendedStudio = appRaw.includes('iqa') || appRaw.includes('drum')
    ? 'iqa'
    : appRaw.includes('micro') || appRaw.includes('piano')
    ? 'microlab'
    : appRaw.includes('melo')
      ? 'melograph'
      : appRaw.includes('fret') || appRaw.includes('string-atlas')
        ? 'fretlab'
        : 'oud';

  const kindRaw = sanitizeTextField(parsed.kind || '', 32);
  const kind = parsed.studentReport
    ? 'student-report'
    : parsed.assignment
      ? 'teacher-assignment'
      : (kindRaw || 'session');

  const sess = parsed.session && typeof parsed.session === 'object' ? parsed.session : {};
  const entityId = sanitizeTextField(
    String(parsed.assignment?.entityId || parsed.assignment?.scaleId || sess.entityId || sess.scaleId || 'rast').replace(/^maqam_/, ''),
    48
  ) || 'rast';
  const rootQ = Number.isFinite(Number(parsed.assignment?.rootQ ?? sess.rootQ))
    ? (((Math.trunc(Number(parsed.assignment?.rootQ ?? sess.rootQ)) % 24) + 24) % 24)
    : 0;
  const a4Hz = Number.isFinite(Number(sess.a4Hz))
    ? Math.max(415, Math.min(446, Math.round(Number(sess.a4Hz))))
    : 440;
  const temperamentId = sanitizeTextField(parsed.assignment?.temperamentId || sess.temperamentId || '', 32);

  const title = sanitizeTextField(
    parsed.studentReport?.assignmentTitle || parsed.assignment?.title || parsed.meta?.title || parsed.title || entityId,
    80
  );
  const author = sanitizeTextField(
    parsed.studentReport?.studentName || parsed.assignment?.teacher || parsed.meta?.author || '',
    60
  );
  const scorePct = parsed.studentReport && Number.isFinite(Number(parsed.studentReport.scorePct))
    ? Math.max(0, Math.min(100, Math.round(Number(parsed.studentReport.scorePct))))
    : null;
  const stepsSummary = parsed.studentReport
    ? Math.max(0, Math.trunc(Number(parsed.studentReport.completedSteps) || 0)) + '/' + Math.max(0, Math.trunc(Number(parsed.studentReport.totalSteps) || 0))
    : (Array.isArray(parsed.assignment?.checklist) ? parsed.assignment.checklist.length + ' steps' : '');
  const notes = sanitizeTextField(parsed.studentReport?.notes || parsed.assignment?.instructions || parsed.meta?.description || '', 240);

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
    context: { entityId, rootQ, a4Hz, temperamentId }
  };
}
