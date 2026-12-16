// @ts-check
/**
 * packRouter.js — Validação segura e roteamento de pacotes .sayrpack / .oudpack no Portal (v2.3.0)
 * Delegado ao SSOT core/hub/sayrpackCodec.js + core/security/securityGuard.js.
 */
import { MAX_PACK_BYTES, safeParseUntrustedJson } from '../../core/security/securityGuard.js';
import { inspectSayrpackEnvelope } from '../../core/hub/sayrpackCodec.js';

export const MAX_PORTAL_PACK_BYTES = MAX_PACK_BYTES;

export function inspectSayrpackForPortal(rawText) {
  return inspectSayrpackEnvelope(rawText, {
    parseJson: safeParseUntrustedJson,
    maxBytes: MAX_PORTAL_PACK_BYTES
  });
}
