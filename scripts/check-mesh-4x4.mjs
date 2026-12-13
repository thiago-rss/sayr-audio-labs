#!/usr/bin/env node
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB  = path.resolve(__dirname, '..');
const DOCS = path.resolve(HUB, '..');

const reg       = await import('file://' + path.join(HUB, 'core/hub/studioRegistry.js'));
const oudCodec  = await import('file://' + path.join(DOCS, 'app-oud-visualizer/js/core/urlState.js'));
const meloCodec = await import('file://' + path.join(DOCS, 'app-sayr-melograph/js/core/stateCodec.js'));
const fretCodec = await import('file://' + path.join(DOCS, 'app-sayr-fretlab/js/core/sessionCodec.js'));
const microUrl  = await import('file://' + path.join(DOCS, 'app-sayr-microlab/js/core/urlState.js'));
const microSis  = await import('file://' + path.join(DOCS, 'app-sayr-microlab/js/core/sisterStudioLinks.js'));

const hashOf = (u) => {
  const i = String(u || '').indexOf('#s=');
  return i >= 0 ? String(u).slice(i) : '';
};
const tokenOf = (u) => hashOf(u).replace(/^#s=/, '');

const decode = {
  oud: (u) => ({
    s: oudCodec.decodeStateToken(tokenOf(u)),
    v: oudCodec.getVisualPrefsFromHash(hashOf(u))
  }),
  melograph: (u) => meloCodec.decodeSessionHash(hashOf(u)),
  fretlab: (u) => fretCodec.decodeSessionHash(hashOf(u)),
  microlab: (u) => microUrl.decodeSessionHash(hashOf(u))
};

console.log('=== Auditoria da Malha de Interoperabilidade 4x4 + Portal (#s=...) ===');

// 1. Portal -> 4 estúdios
const pUrls = reg.buildPortalStudioUrls({
  entityId: 'bayati', rootQ: 4, a4Hz: 432, lang: 'ar',
  themeId: 'fez_ivory', archId: 'editorial', temperamentId: 'werckmeister_iii'
});
const p2o = decode.oud(pUrls.oud);
assert.equal(p2o.s.e, 'bayati');
assert.equal(p2o.s.r, 4);
assert.equal(p2o.v.a4Hz, 432);
assert.equal(p2o.v.themeId, 'fez_ivory');
assert.equal(p2o.v.archId, 'editorial');

const p2m = decode.melograph(pUrls.melograph);
assert.equal(p2m.entityId, 'bayati');
assert.equal(p2m.rootQ, 4);
assert.equal(p2m.a4Hz, 432);
assert.equal(p2m.temperamentId, 'werckmeister_iii');
assert.equal(p2m.lang, 'ar');

const p2f = decode.fretlab(pUrls.fretlab);
assert.equal(p2f.s, 'maqam_bayati');
assert.equal(p2f.r, 4);
assert.equal(p2f.a4, 432);
assert.equal(p2f.th, 'fez_ivory');
assert.equal(p2f.arch, 'editorial');
assert.equal(p2f.lang, 'ar');

const p2u = decode.microlab(pUrls.microlab);
assert.equal(p2u.entityId, 'bayati');
assert.equal(p2u.rootPc, 2);
assert.equal(p2u.temperamentId, 'werckmeister_iii');
assert.equal(p2u.a4Hz, 432);
assert.equal(p2u.lang, 'ar');
console.log('  ✓ Portal -> 4 estúdios (Oud, Melograph, FretLab, MicroLab)');

// 2. Oud -> 3 irmãos
const oudLinks = oudCodec.buildSayrHubUrls(
  { mode: 'MAQAM', entityId: 'bayati', rootQ: 4, lang: 'ar' },
  { a4Hz: 432, themeId: 'fez_ivory', archId: 'editorial' }
);
assert.equal(decode.melograph(oudLinks.melograph).a4Hz, 432);
assert.equal(decode.melograph(oudLinks.melograph).themeId, 'fez_ivory');
assert.equal(decode.fretlab(oudLinks.fretlab).r, 4);
assert.equal(decode.fretlab(oudLinks.fretlab).a4, 432);
assert.equal(decode.microlab(oudLinks.microlab).rootPc, 2);
assert.equal(decode.microlab(oudLinks.microlab).a4Hz, 432);
console.log('  ✓ Oud Visualizer -> Melograph, FretLab e MicroLab');

// 3. Melograph -> 3 irmãos
const meloUrl = 'https://x/' + meloCodec.encodeSessionHash({
  mode: 'MAQAM', entityId: 'bayati', rootQ: 4, a4Hz: 432,
  lang: 'ar', themeId: 'fez_ivory', arch: 'editorial', temperamentId: 'werckmeister_iii'
});
assert.equal(decode.oud(meloUrl).v.a4Hz, 432);
assert.equal(decode.fretlab(meloUrl).a4, 432);
assert.equal(decode.microlab(meloUrl).temperamentId, 'werckmeister_iii');
assert.equal(decode.microlab(meloUrl).rootPc, 2);
console.log('  ✓ Sayr Melograph -> Oud, FretLab e MicroLab');

// 4. FretLab -> 3 irmãos
const fState = { scaleId: 'maqam_bayati', rootQ: 4, refA4Hz: 432, lang: 'ar', theme: 'fez_ivory', architectureShape: 'editorial' };
assert.equal(decode.oud(fretCodec.buildOudHubUrl(fState)).v.a4Hz, 432);
assert.equal(decode.melograph(fretCodec.buildMelographHubUrl(fState)).rootQ, 4);
assert.equal(decode.melograph(fretCodec.buildMelographHubUrl(fState)).a4Hz, 432);
assert.equal(decode.microlab(fretCodec.buildMicrolabHubUrl(fState)).rootPc, 2);
assert.equal(decode.microlab(fretCodec.buildMicrolabHubUrl(fState)).a4Hz, 432);
console.log('  ✓ Sayr FretLab -> Oud, Melograph e MicroLab');

// 5. MicroLab -> 3 irmãos (sisterStudioLinks + urlState)
const mState = {
  entityId: 'bayati', temperamentId: 'werckmeister_iii', rootPc: 2,
  a4Hz: 432, lang: 'ar', themeId: 'fez_ivory', archId: 'editorial'
};
const m2o = decode.oud(microSis.buildSisterStudioUrl('oud', mState));
assert.equal(m2o.s.e, 'bayati');
assert.equal(m2o.s.r, 4);
assert.equal(m2o.v.a4Hz, 432);
const m2m = decode.melograph(microSis.buildSisterStudioUrl('melograph', mState));
assert.equal(m2m.entityId, 'bayati');
assert.equal(m2m.temperamentId, 'werckmeister_iii');
assert.equal(m2m.rootQ, 4);
assert.equal(m2m.a4Hz, 432);
const m2f = decode.fretlab(microSis.buildSisterStudioUrl('fretlab', mState));
assert.equal(m2f.s, 'maqam_bayati');
assert.equal(m2f.r, 4);
assert.equal(m2f.a4, 432);

const mCross = microUrl.buildCrossStudioUrls(mState);
assert.equal(decode.melograph(mCross.melograph).temperamentId, 'werckmeister_iii');
assert.equal(decode.fretlab(mCross.fretlab).s, 'maqam_bayati');
console.log('  ✓ Sayr MicroLab (sisterStudioLinks + urlState) -> Oud, Melograph e FretLab');

console.log('\n✅ Malha 4x4 + Portal (#s=...) 100% íntegra em todos os 16 saltos!');
