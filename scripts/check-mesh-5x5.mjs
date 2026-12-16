#!/usr/bin/env node
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB  = path.resolve(__dirname, '..');
const DOCS = path.resolve(HUB, '..');

const reg       = await import('file://' + path.join(HUB, 'core/hub/studioRegistry.js'));
const oudCodec  = await import('file://' + path.join(DOCS, 'App-Oud-Visualizer/js/core/urlState.js'));
const meloCodec = await import('file://' + path.join(DOCS, 'App-Sayr-Melograph/js/core/stateCodec.js'));
const fretCodec = await import('file://' + path.join(DOCS, 'app-sayr-fretlab/js/core/sessionCodec.js'));
const microExp  = await import('file://' + path.join(DOCS, 'app-sayr-microlab/js/theory/exportersV4.js'));
const microSis  = await import('file://' + path.join(DOCS, 'app-sayr-microlab/js/core/sisterStudioLinks.js'));
const iqaCodec  = await import('file://' + path.join(DOCS, 'app-sayr-iqa/js/core/iqaSessionCodec.js'));

const hashOf = (u) => { const i = String(u || '').indexOf('#s='); return i >= 0 ? String(u).slice(i) : ''; };
const tokenOf = (u) => hashOf(u).replace(/^#s=/, '');

const decode = {
  oud: (u) => ({ s: oudCodec.decodeStateToken(tokenOf(u)), v: oudCodec.getVisualPrefsFromHash(hashOf(u)) }),
  melograph: (u) => meloCodec.decodeSessionHash(hashOf(u)),
  fretlab: (u) => fretCodec.decodeSessionHash(hashOf(u)),
  microlab: (u) => microExp.decodeSessionHashV4(hashOf(u)),
  iqa: (u) => iqaCodec.decodeIqaSessionHash(hashOf(u))
};

console.log('=== Auditoria da Malha de Interoperabilidade 5x5 + Portal (#s=...) ===');
const pUrls = reg.buildPortalStudioUrls({
  entityId: 'bayati', rootQ: 4, a4Hz: 432, lang: 'ar',
  themeId: 'fez_ivory', archId: 'editorial', temperamentId: 'werckmeister_iii'
});
const p2o = decode.oud(pUrls.oud);
assert.equal(p2o.s.e, 'bayati'); assert.equal(p2o.s.r, 4); assert.equal(p2o.v.a4Hz, 432); assert.equal(p2o.v.themeId, 'fez_ivory'); assert.equal(p2o.v.archId, 'editorial');
const p2m = decode.melograph(pUrls.melograph);
assert.equal(p2m.entityId, 'bayati'); assert.equal(p2m.rootQ, 4); assert.equal(p2m.a4Hz, 432); assert.equal(p2m.temperamentId, 'werckmeister_iii'); assert.equal(p2m.lang, 'ar');
const p2f = decode.fretlab(pUrls.fretlab);
assert.equal(p2f.s, 'maqam_bayati'); assert.equal(p2f.r, 4); assert.equal(p2f.a4, 432); assert.equal(p2f.th, 'fez_ivory'); assert.equal(p2f.arch, 'editorial'); assert.equal(p2f.lang, 'ar');
const p2u = decode.microlab(pUrls.microlab);
assert.ok(p2u); assert.equal(p2u.rootPc, 2); assert.equal(p2u.temperamentId, 'werckmeister_iii'); assert.equal(p2u.a4Hz, 432); assert.equal(p2u.lang, 'ar');
const p2i = decode.iqa(pUrls.iqa);
assert.equal(p2i?.taqsimMaqamId, 'bayati'); assert.equal(p2i?.themeId, 'fez_ivory'); assert.equal(p2i?.archId, 'editorial'); assert.equal(p2i?.lang, 'ar');
console.log('  ✓ Portal -> 5 estúdios (Oud, Melograph, FretLab, MicroLab, Iqa Studio)');

const oudLinks = oudCodec.buildSayrHubUrls({ mode: 'MAQAM', entityId: 'bayati', rootQ: 4, lang: 'ar' }, { a4Hz: 432, themeId: 'fez_ivory', archId: 'editorial' });
assert.equal(decode.melograph(oudLinks.melograph).a4Hz, 432); assert.equal(decode.melograph(oudLinks.melograph).themeId, 'fez_ivory');
assert.equal(decode.fretlab(oudLinks.fretlab).r, 4); assert.equal(decode.fretlab(oudLinks.fretlab).a4, 432);
assert.equal(decode.microlab(oudLinks.microlab).rootPc, 2); assert.equal(decode.microlab(oudLinks.microlab).a4Hz, 432);
assert.equal(decode.iqa(oudLinks.iqa)?.taqsimMaqamId, 'bayati'); assert.equal(decode.iqa(oudLinks.iqa)?.themeId, 'fez_ivory');
console.log('  ✓ Oud Visualizer -> Melograph, FretLab, MicroLab e Iqa Studio');

const meloUrl = 'https://x/' + meloCodec.encodeSessionHash({ mode: 'MAQAM', entityId: 'bayati', rootQ: 4, a4Hz: 432, lang: 'ar', themeId: 'fez_ivory', arch: 'editorial', temperamentId: 'werckmeister_iii' });
assert.equal(decode.oud(meloUrl).v.a4Hz, 432); assert.equal(decode.fretlab(meloUrl).a4, 432);
assert.equal(decode.microlab(meloUrl).temperamentId, 'werckmeister_iii'); assert.equal(decode.microlab(meloUrl).rootPc, 2);
assert.equal(decode.iqa(meloUrl)?.taqsimMaqamId, 'bayati'); assert.equal(decode.iqa(meloUrl)?.lang, 'ar');
console.log('  ✓ Sayr Melograph -> Oud, FretLab, MicroLab e Iqa Studio');

const fState = { scaleId: 'maqam_bayati', rootQ: 4, refA4Hz: 432, lang: 'ar', theme: 'fez_ivory', architectureShape: 'editorial' };
assert.equal(decode.oud(fretCodec.buildOudHubUrl(fState)).v.a4Hz, 432);
assert.equal(decode.melograph(fretCodec.buildMelographHubUrl(fState)).rootQ, 4);
assert.equal(decode.melograph(fretCodec.buildMelographHubUrl(fState)).a4Hz, 432);
assert.equal(decode.microlab(fretCodec.buildMicrolabHubUrl(fState)).rootPc, 2);
assert.equal(decode.microlab(fretCodec.buildMicrolabHubUrl(fState)).a4Hz, 432);
assert.equal(decode.iqa(fretCodec.buildIqaHubUrl(fState))?.taqsimMaqamId, 'bayati');
assert.equal(decode.iqa(fretCodec.buildIqaHubUrl(fState))?.themeId, 'fez_ivory');
console.log('  ✓ Sayr FretLab -> Oud, Melograph, MicroLab e Iqa Studio');

const mState = { entityId: 'bayati', temperamentId: 'werckmeister_iii', rootPc: 2, a4Hz: 432, lang: 'ar', themeId: 'fez_ivory', archId: 'editorial' };
const m2o = decode.oud(microSis.buildSisterStudioUrl('oud', mState));
assert.equal(m2o.s.e, 'bayati'); assert.equal(m2o.s.r, 4); assert.equal(m2o.v.a4Hz, 432);
const m2m = decode.melograph(microSis.buildSisterStudioUrl('melograph', mState));
assert.equal(m2m.entityId, 'bayati'); assert.equal(m2m.temperamentId, 'werckmeister_iii'); assert.equal(m2m.rootQ, 4); assert.equal(m2m.a4Hz, 432);
const m2f = decode.fretlab(microSis.buildSisterStudioUrl('fretlab', mState));
assert.equal(m2f.s, 'maqam_bayati'); assert.equal(m2f.r, 4); assert.equal(m2f.a4, 432);
const m2i = decode.iqa(microSis.buildSisterStudioUrl('iqa', mState));
assert.equal(m2i?.taqsimMaqamId, 'bayati'); assert.equal(m2i?.themeId, 'fez_ivory');
console.log('  ✓ Sayr MicroLab -> Oud, Melograph, FretLab e Iqa Studio');

const iState = { taqsimMaqamId: 'bayati', themeId: 'fez_ivory', archId: 'editorial', lang: 'ar' };
assert.equal(decode.oud(iqaCodec.buildSisterStudioUrl('oud', iState)).s.e, 'bayati');
assert.equal(decode.melograph(iqaCodec.buildSisterStudioUrl('melograph', iState)).entityId, 'bayati');
assert.equal(decode.fretlab(iqaCodec.buildSisterStudioUrl('fretlab', iState)).s, 'maqam_bayati');
assert.ok(decode.microlab(iqaCodec.buildSisterStudioUrl('microlab', iState)));
console.log('  ✓ Sayr Iqa Studio -> Oud, Melograph, FretLab e MicroLab');

console.log('\n✅ Malha 5x5 + Portal (#s=...) 100% íntegra em todos os 25 saltos!');
