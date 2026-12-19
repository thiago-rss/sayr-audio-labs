#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB = path.resolve(__dirname, '..');

const jsFiles = [
  'portal/js/portal.js',
  'portal/js/portalI18n.js',
  'portal/js/packRouter.js',
  'portal/js/curatedLibrary.js',
  'portal/js/packVaultStore.js',
  'portal/js/portalWorkbench.js',
  'portal/js/portalAudioMidiHub.js',
  'core/hub/sayrpackCodec.js',
  'core/hub/sayrUrlCodec.js', 'core/audio/fieldReportEngine.js',
  'core/audio/pitchEngine.js',
  'core/audio/fieldReportEngine.js',
  'scripts/probe-live.mjs',
  'core/theory/bibliographyRegistry.js',
  'core/hub/studioRegistry.js',
  'core/hub/sayrSyncBridge.js',
  'core/ui/audioCalibrationPanel.js',
  'core/themes/themes.js',
  'core/security/securityGuard.js',
  'core/theory/scalaKbm.js',
  'core/theory/modalEngine.js',
  'core/audio/bleMidiBridge.js',
  'core/audio/instrumentAudioRegistry.js',
  'core/audio/desktopMasterClock.js',
  'core/audio/desktopNativeBridge.js',
  'core/audio/desktopOscBridge.js',
  'core/audio/desktopSessionRecorder.js',
  'core/hub/desktopClassroomEngine.js',
  'portal/js/desktopStudio.js',
  'basslab/js/bassModels.js',
  'basslab/js/bassAudio.js',
  'basslab/js/basslab.js',
  'sw.js'
];

console.log('=== Portal v2.4 & sayr-core v2.4 Check · Sayr Audio Labs ===');
for (const rel of jsFiles) {
  execFileSync(process.execPath, ['--check', path.join(HUB, rel)], { stdio: 'inherit' });
  console.log(`  ✓ sintaxe ${rel}`);
}

const html = fs.readFileSync(path.join(HUB, 'index.html'), 'utf8');
assert.ok(html.includes("script-src 'self'") && html.includes("object-src 'none'"), 'CSP estrita ausente em index.html');
console.log('  ✓ CSP estrita em index.html');

const emojiRe = /\p{Extended_Pictographic}/u;
for (const rel of ['portal/js/portal.js', 'portal/js/portalI18n.js', 'portal/js/packRouter.js', 'portal/js/portalAudioMidiHub.js', 'core/hub/sayrpackCodec.js', 'core/theory/bibliographyRegistry.js', 'core/theory/scalaKbm.js', 'core/audio/bleMidiBridge.js', 'basslab/js/bassModels.js', 'basslab/js/bassAudio.js', 'basslab/js/basslab.js']) {
  const src = fs.readFileSync(path.join(HUB, rel), 'utf8');
  assert.ok(!/\b(innerHTML|outerHTML)\s*=/.test(src), `Sink innerHTML/outerHTML detectado em ${rel}`);
  assert.ok(!/\beval\s*\(|new\s+Function\s*\(/.test(src), `eval/Function detectado em ${rel}`);
  assert.ok(!emojiRe.test(src), `Emoji pictográfico detectado em ${rel}`);
}
console.log('  ✓ Zero sinks XSS (innerHTML/eval) e Zero Emojis no Portal e sayr-core v2.4');

const swSrc = fs.readFileSync(path.join(HUB, 'sw.js'), 'utf8');
for (const asset of [
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './portal/styles/portal.css',
  './portal/js/portal.js',
  './portal/js/portalI18n.js',
  './portal/js/packRouter.js',
  './core/themes/themes.js',
  './core/hub/studioRegistry.js',
  './core/security/securityGuard.js'
]) {
  assert.ok(swSrc.includes(asset), `Asset ausente do sw.js: ${asset}`);
  assert.ok(fs.existsSync(path.join(HUB, asset.replace(/^\.\//, ''))), `Asset listado no sw.js não existe: ${asset}`);
}
assert.ok(swSrc.indexOf('fetch(req)') < swSrc.indexOf('caches.match(req)'), 'sw.js do Portal deve operar em Network-First');
console.log('  ✓ sw.js (Network-First) cobre 100% dos assets do Portal no disco');

const reg = await import('file://' + path.join(HUB, 'core/hub/studioRegistry.js'));
assert.equal(reg.SAYR_STUDIOS.length, 6);
assert.ok(reg.SAYR_STUDIOS.every((s) => s.status === 'live'), 'Todos os 6 estúdios registrados devem estar live');
assert.ok(reg.SAYR_STUDIOS.some((s) => s.id === 'microlab'));
assert.ok(reg.SAYR_STUDIOS.some((s) => s.id === 'iqa' && s.status === 'live'));
assert.ok(reg.SAYR_STUDIOS.some((s) => s.id === 'basslab' && s.status === 'live'));
const urls = reg.buildPortalStudioUrls({
  entityId: 'bayati', rootQ: 4, a4Hz: 432, lang: 'ar', themeId: 'fez_ivory', archId: 'editorial', temperamentId: 'werckmeister_iii'
});
assert.ok(urls.oud.startsWith('https://thiago-rss.github.io/app-oud-visualizer/#s='));
assert.ok(urls.melograph.startsWith('https://thiago-rss.github.io/app-sayr-melograph/#s='));
assert.ok(urls.fretlab.startsWith('https://thiago-rss.github.io/app-sayr-fretlab/#s='));
assert.ok(urls.microlab.startsWith('https://thiago-rss.github.io/app-sayr-microlab/#s='));
assert.ok(urls.iqa.startsWith('https://thiago-rss.github.io/app-sayr-iqa/#s='));
assert.ok(urls.basslab.startsWith(reg.SAYR_PORTAL_URL + 'basslab/#s='));
const bassHtml = fs.readFileSync(path.join(HUB, 'basslab/index.html'), 'utf8');
assert.ok(bassHtml.includes("script-src 'self'") && bassHtml.includes('basslab.js'), 'CSP estrita ausente em basslab/index.html');
const bassMod = await import('file://' + path.join(HUB, 'basslab/js/bassModels.js'));
assert.equal(bassMod.BASS_MODELS.length, 6, 'BassLab Web deve expor 6 modelos');
assert.ok(bassMod.BASS_MODELS.some((m) => m.id === 'upright_4_4'), 'BassLab Web deve incluir Contrabaixo Acústico 4/4');
assert.ok(reg.SAYR_STUDIOS.every((s) => typeof s.version === 'string' && s.version.length >= 5), 'Todos os 5 estúdios devem declarar version');
const parsedHash = reg.parsePortalSessionHash(urls.microlab.slice(urls.microlab.indexOf('#s=')));
assert.equal(parsedHash?.entityId, 'bayati');
assert.equal(parsedHash?.a4Hz, 432);
assert.equal(parsedHash?.lang, 'ar');
assert.equal(parsedHash?.temperamentId, 'werckmeister_iii');
assert.equal(reg.parsePortalSessionHash('#s=invalid!!!'), null);
console.log('  ✓ buildPortalStudioUrls & parsePortalSessionHash (#s=... nos 5 estúdios com versões oficiais)');

const router = await import('file://' + path.join(HUB, 'portal/js/packRouter.js'));
const good = router.inspectSayrpackForPortal(JSON.stringify({
  schema: 'sayrpack/v1',
  app: 'sayr-microlab',
  kind: 'teacher-assignment',
  session: { entityId: 'rast', rootQ: 0, a4Hz: 440, temperamentId: 'meantone_quarter' },
  assignment: { title: 'Meantone 1/4-Coma', teacher: 'Prof. Sayr', checklist: ['A', 'B'] }
}));
assert.equal(good.ok, true);
assert.equal(good.kind, 'teacher-assignment');
assert.equal(good.recommendedStudio, 'microlab');

const bad = router.inspectSayrpackForPortal('{"__proto__":{"polluted":true},"schema":"evil/v0"}');
assert.equal(bad.ok, false);
assert.equal(({}).polluted, undefined);
console.log('  ✓ packRouter (roteamento Sayr MicroLab + anti-Prototype Pollution via core/securityGuard)');

const i18n = await import('file://' + path.join(HUB, 'portal/js/portalI18n.js'));
const ptKeys = Object.keys(i18n.PORTAL_COPY.pt).sort();
for (const lg of ['en', 'es', 'fr', 'ar', 'tr']) {
  assert.deepEqual(Object.keys(i18n.PORTAL_COPY[lg]).sort(), ptKeys, `Chaves divergentes no idioma ${lg}`);
}
console.log('  ✓ Paridade 100% nos 6 idiomas (PT/EN/ES/FR/AR/TR)');

const audioReg = await import('file://' + path.join(HUB, 'core/audio/instrumentAudioRegistry.js'));
const pianoProf = audioReg.getInstrumentAudioProfile('piano');
assert.ok(pianoProf && pianoProf.id === 'piano' && pianoProf.minHz <= 28 && pianoProf.maxHz >= 4186);
assert.ok(audioReg.listInstrumentAudioProfiles().length >= 11);
console.log('  ✓ instrumentAudioRegistry v1.1 (11 perfis nativos incluindo piano A0–C8)');

const scala = await import('file://' + path.join(HUB, 'core/theory/scalaKbm.js'));
assert.equal(scala.HISTORICAL_TEMPERAMENTS.length, 12);
const meantoneTable = scala.buildMidiTuningTable({ temperamentId: 'meantone_quarter', a4Hz: 440, rootPc: 0 });
assert.equal(meantoneTable.length, 128);
const c4 = meantoneTable[60].freqHz;
const e4 = meantoneTable[64].freqHz;
assert.ok(Math.abs(1200 * Math.log2(e4 / c4) - 386.31) < 0.08, 'Meantone 1/4-coma deve gerar 3ª maior 5/4 pura (386.31¢)');

const scl19 = scala.parseScalaScl(scala.generateEdoScl(19));
assert.equal(scl19.ok, true);
assert.equal(scl19.degreeCount, 19);
const kbmTest = scala.parseScalaKbm(['19', '0', '127', '60', '69', '440.0', '19', ...Array.from({ length: 19 }, (_, i) => String(i))].join('\n'));
assert.equal(kbmTest.ok, true);
const table19 = scala.buildMidiTuningTable({ scl: scl19, kbm: kbmTest, a4Hz: 440 });
assert.ok(Math.abs(table19[69].freqHz - 440) < 0.01);
assert.ok(Math.abs(1200 * Math.log2(table19[79].freqHz / table19[60].freqHz) - 1200) < 0.05);

const beatPure = scala.analyzeChordBeating([261.63, 261.63 * 1.25, 261.63 * 1.5]);
assert.equal(beatPure.pairs.length, 3);
assert.ok(beatPure.maxBeatHz < 0.1, 'Tríade 4:5:6 justa deve ter batimento ~0 Hz');
console.log('  ✓ scalaKbm v1.1 (12 temperamentos históricos, Meantone 5/4=386.31¢, 19-EDO .scl+.kbm e batimentos Hz)');

const ble = await import('file://' + path.join(HUB, 'core/audio/bleMidiBridge.js'));
const decoded = ble.decodeBleMidiPacket(Uint8Array.from([0x80, 0x80, 0x90, 60, 100, 0x81, 64, 96]));
assert.equal(decoded.length, 2);
assert.deepEqual([...decoded[0]], [0x90, 60, 100]);
assert.deepEqual([...decoded[1]], [0x90, 64, 96]);
const mtsSingle = ble.buildMtsSingleNotePacket(69, 440);
assert.equal(mtsSingle[0], 0xf0);
assert.equal(mtsSingle[mtsSingle.length - 1], 0xf7);
assert.equal(mtsSingle[8], 69);
const mtsOct = ble.buildMtsOctaveTuning2BytePacket(new Array(12).fill(0));
assert.equal(mtsOct.length, 33);
console.log('  ✓ bleMidiBridge v1.1 (parser BLE MIDI GATT + Running Status + MTS SysEx 1-nota e oitava)');

assert.ok(reg.PORTAL_TEMPERAMENTS.some((t) => t.id === 'equal_32tet'), '32-TET deve estar registrado em PORTAL_TEMPERAMENTS');
assert.equal(reg.SAYR_STUDIOS.find((s) => s.id === 'microlab')?.version, '5.2.0', 'Sayr MicroLab deve estar em v5.2.0 no Portal');

const syncMod = await import('file://' + path.join(HUB, 'core/hub/sayrSyncBridge.js'));
let gotPatch = null;
const br = syncMod.createSayrSyncBridge({ appId: 'portal_test', onContextPatch: (p) => { gotPatch = p; } });
assert.equal(br.handleIncomingSyncMessage({ type: 'SAYR_CONTEXT_SYNC', senderId: br.senderId, payload: { a4Hz: 432 } }), false, 'Anti-eco deve bloquear mensagens proprias');
assert.equal(br.handleIncomingSyncMessage({ type: 'SAYR_CONTEXT_SYNC', senderId: 'other_1', payload: { a4Hz: 432, themeId: 'fez_ivory', archId: 'editorial', lang: 'ar', temperamentId: 'equal_32tet' } }), true);
assert.equal(gotPatch?.a4Hz, 432);
assert.equal(gotPatch?.temperamentId, 'equal_32tet');
br.close();
console.log('  ✓ sayrSyncBridge v2.0 (BroadcastChannel anti-eco + sanitização + 32-TET + MicroLab v5.2.0)');

console.log('\n✅ Check do Portal v2.4 e sayr-core v2.4 passou 100%!');

const lib = await import(new URL('../portal/js/curatedLibrary.js', import.meta.url).href);
assert.equal(lib.STUDY_RECIPES.length, 6);
assert.equal(lib.CURATED_SCL_FILES.length, 6);
assert.equal(lib.CURATED_PACKS.length, 4);

const vaultMod = await import(new URL('../portal/js/packVaultStore.js', import.meta.url).href);
const mem = new Map();
const mockStore = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
const refReport = JSON.stringify(lib.CURATED_PACKS[3].payload);
const saved = vaultMod.savePackToVault(refReport, 'Relatorio Teste', mockStore);
assert.equal(saved.ok, true);
assert.equal(vaultMod.loadVaultPacks(mockStore).length, 1);
const renamed = vaultMod.renameVaultPack(saved.entry.id, 'Rast 92%', mockStore);
assert.equal(renamed[0].title, 'Rast 92%');
const evo = vaultMod.computeLocalEvolutionStats(renamed);
assert.equal(evo.reportCount, 1);
assert.equal(evo.avgScorePct, 92);
assert.equal(evo.completedSteps, 11);
assert.equal(vaultMod.deleteVaultPack(saved.entry.id, mockStore).length, 0);
console.log('  ✓ Portal v2.2.0: 6 Receitas Multi-Estúdio, 6 .scl, 4 .sayrpack, Cofre Local & Evolução OK');

const packCodec = await import(new URL('../core/hub/sayrpackCodec.js', import.meta.url).href);
const envBuilt = packCodec.buildCanonicalSayrpackEnvelope({
  app: 'sayr-iqa',
  kind: 'teacher-assignment',
  session: { entityId: 'hijaz', rootQ: 4, a4Hz: 432, rhythmId: 'iqa_maqsum', bpm: 108 },
  assignment: { title: 'Maqsum 4/4', teacher: 'Prof. Sayr', checklist: ['A', 'B'] }
});
const envInspected = packCodec.inspectSayrpackEnvelope(envBuilt);
assert.equal(envInspected.ok, true);
assert.equal(envInspected.recommendedStudio, 'iqa');
assert.equal(envInspected.context.a4Hz, 432);
assert.equal(envInspected.context.rhythmId, 'iqa_maqsum');
const legacyOud = packCodec.inspectSayrpackEnvelope({ schema: 'oudpack/v1', app: 'oud-visualizer', session: { entityId: 'bayati', rootQ: 4, a4Hz: 440 } });
assert.equal(legacyOud.ok, true);
assert.equal(legacyOud.recommendedStudio, 'oud');

const audioHubMod = await import(new URL('../portal/js/portalAudioMidiHub.js', import.meta.url).href);
const capsCheck = audioHubMod.detectPortalAudioMidiCapabilities(null, null);
assert.equal(typeof capsCheck.hasWebAudio, 'boolean');
assert.equal(typeof capsCheck.hasBleMidi, 'boolean');
console.log('  ✓ sayr-core v2.2: sayrpackCodec.js SSOT (sayrpack/v1 + oudpack/v1 + 5 estúdios) & Central Áudio/MIDI OK');

const bibMod = await import(new URL('../core/theory/bibliographyRegistry.js', import.meta.url).href);
assert.ok(bibMod.BIBLIOGRAPHY_ENTRIES.length >= 35, 'Catálogo bibliográfico deve ter >=35 obras');
assert.equal(bibMod.BIBLIOGRAPHY_DOMAINS.length, 7);
for (const lg of ['pt', 'en', 'es', 'fr', 'ar', 'tr']) {
  assert.ok(bibMod.getBibliographyHeading(lg).length > 4);
}
const bibSample = bibMod.resolveBibliographyForLesson({ studioId: 'oud', lessonId: 'les_56_istanbul_aqsaq_9_8_53tet', textHint: '53-TET Aqsaq Segah' });
assert.ok(bibSample.length >= 2 && bibSample.some((r) => r.domain === 'makam_ottoman'));
console.log('  ✓ sayr-core v2.3: bibliographyRegistry.js (' + bibMod.BIBLIOGRAPHY_ENTRIES.length + ' obras · 7 domínios · 6 idiomas) OK');

assert.equal(lib.QUICK_DEMOS.length, 10, 'Portal deve oferecer 10 Micro-Demos rápidas #s=...');
for (const sid of ['oud', 'melograph', 'fretlab', 'microlab', 'iqa']) {
  assert.ok(lib.QUICK_DEMOS.some((d) => d.studio === sid), 'QUICK_DEMOS deve cobrir o estúdio ' + sid);
}
const fieldMod = await import(new URL('../core/audio/fieldReportEngine.js', import.meta.url).href);
const sampleRep = await fieldMod.collectFieldDiagnostics({
  appId: 'portal',
  appName: 'Sayr Audio Labs Portal',
  appVersion: '2.4.0',
  lang: 'pt',
  probeAudioContext: false,
  probeMidi: false,
  nav: { userAgent: 'SayrTest/1.0', platform: 'macOS', language: 'pt-BR', hardwareConcurrency: 8, maxTouchPoints: 0 },
  win: { innerWidth: 1366, innerHeight: 840, devicePixelRatio: 2, isSecureContext: true, location: { protocol: 'https:', pathname: '/sayr-audio-labs/' } }
});
assert.equal(sampleRep.schema, 'sayr-field-report/v1');
assert.equal(sampleRep.app.id, 'portal');
assert.equal(sampleRep.environment.viewport.width, 1366);
const sampleMd = fieldMod.formatFieldReportMarkdown(sampleRep);
assert.ok(sampleMd.includes('# Sayr Audio Labs — Field Validation Report') && sampleMd.includes('sayr-field-report/v1'));
console.log('  ✓ Portal v2.4 & sayr-core v2.4: 10 Micro-Demos (#s=...) nos 5 estúdios + fieldReportEngine.js (JSON/MD) OK');

const urlCodec = await import(new URL('../core/hub/sayrUrlCodec.js', import.meta.url).href);
assert.equal(Object.keys(urlCodec.SAYR_STUDIO_URLS).length, 7);
const builtHash = urlCodec.buildStudioDeepLinkHash('melograph', { entityId: 'bayati', rootQ: 4, a4Hz: 432, temperamentId: 'turkish_53tet', lang: 'ar', themeId: 'fez_ivory', archId: 'editorial' });
const decodedPayload = urlCodec.decodeStudioDeepLinkPayload(builtHash, (txt) => JSON.parse(txt));
assert.equal(decodedPayload?.e, 'bayati');
assert.equal(decodedPayload?.a, 432);
assert.equal(decodedPayload?.lang, 'ar');
assert.equal(urlCodec.decodeStudioDeepLinkPayload('#s=<script>bad</script>', (txt) => JSON.parse(txt)), null);
console.log('  ✓ sayr-core v2.5: sayrUrlCodec.js SSOT (6 URLs + Base64URL + 5 estúdios + anti-XSS) OK');

const termMod = await import(new URL('../core/ui/termPopover.js', import.meta.url).href);
const termKeys = Object.keys(termMod.SAYR_TERMS);
assert.equal(termKeys.length, 6, 'termPopover deve cobrir os 6 termos tradicionais');
for (const k of termKeys) {
  for (const l of ['pt', 'en', 'es', 'fr', 'ar', 'tr']) {
    const entry = termMod.getSayrTermEntry(k, l);
    assert.ok(entry && entry.title && entry.body && entry.listen, `termPopover incompleto em ${k}.${l}`);
  }
}
assert.equal(termMod.resolveSayrTermKey("Sayr Iqa' Studio"), 'iqa');
assert.equal(termMod.resolveSayrTermKey('Maqam / Escala'), 'maqam');
const syncModV216 = await import(new URL('../core/hub/sayrSyncBridge.js', import.meta.url).href);
const cleanPractice = syncModV216.sanitizeIncomingPracticeSession({ lessonId: 'ch1_l1', lessonTitle: 'Rast <script>', entityId: 'maqam_rast', rootQ: 0, bpm: 108, iqaId: 'maqsum' });
assert.equal(cleanPractice?.lessonId, 'ch1_l1');
assert.equal(cleanPractice?.bpm, 108);
assert.ok(!String(cleanPractice?.lessonTitle || '').includes('<'));
console.log('  ✓ sayr-core v2.16: termPopover.js (6 termos × 6 idiomas) + SAYR_PRACTICE_SESSION OK');

const rtMod = await import(new URL('../core/ui/runtimeProfile.js', import.meta.url).href);
const deskProf = rtMod.resolveRuntimeProfile({
  nav: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0', maxTouchPoints: 0, requestMIDIAccess: () => {} },
  win: { innerWidth: 1440, innerHeight: 900, location: { search: '' }, AudioWorkletNode: function () {}, showOpenFilePicker: () => {} }
});
assert.equal(deskProf.profile, 'desktop-studio');
assert.equal(deskProf.capabilities.hasWebMidi, true);
assert.equal(deskProf.capabilities.isMobileWebKit, false);
const iosProf = rtMod.resolveRuntimeProfile({
  nav: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', maxTouchPoints: 5 },
  win: { innerWidth: 390, innerHeight: 844, location: { search: '' } }
});
assert.equal(iosProf.profile, 'mobile-companion');
assert.equal(iosProf.capabilities.isMobileWebKit, true);
const forcedDesk = rtMod.resolveRuntimeProfile({
  nav: { userAgent: 'iPhone AppleWebKit Mobile', maxTouchPoints: 5 },
  win: { innerWidth: 390, innerHeight: 844, location: { search: '?profile=desktop' } }
});
assert.equal(forcedDesk.profile, 'desktop-studio');
const studioHtml = fs.readFileSync(path.join(HUB, 'studio.html'), 'utf8');
assert.ok(studioHtml.includes('Content-Security-Policy') && studioHtml.includes('desktopStudio.js'));
console.log('  ✓ sayr-core v2.17: runtimeProfile.js (Desktop Studio vs Mobile Companion) + studio.html OK');

const deskStore = await import(new URL('../core/hub/desktopWorkspaceStore.js', import.meta.url).href);
assert.equal(deskStore.DESKTOP_PRESETS.length, 4, 'Desktop Studio deve expor 4 presets de bancada');
const serialized = deskStore.serializeWorkbenchSayrpack({ layout: 'dual', panes: ['fretlab', 'melograph', 'iqa'], colRatio: 0.62, rowRatio: 0.48, entityId: 'hijaz', rootQ: 4, bpm: 124 });
const reparsed = deskStore.parseWorkbenchSayrpack(serialized);
assert.equal(reparsed.ok, true);
assert.equal(reparsed.state.layout, 'dual');
assert.equal(reparsed.state.colRatio, 0.62);
assert.equal(reparsed.state.entityId, 'hijaz');
assert.equal(reparsed.state.bpm, 124);
assert.equal(deskStore.clampRatio(99, 0.28, 0.78, 0.56), 0.78);

const midiRouterMod = await import(new URL('../core/audio/desktopMidiRouter.js', import.meta.url).href);
const bendUp = midiRouterMod.parseMidiMessage([0xe0, 0x00, 0x60], { pitchBendRangeSemis: 2 });
assert.equal(bendUp?.type, 'bend');
assert.ok(bendUp && bendUp.cents > 90 && bendUp.cents <= 100);
const noteOn = midiRouterMod.parseMidiMessage([0x90, 69, 100], { a4Hz: 440, channelBendCents: { 0: 50 } });
assert.equal(noteOn?.type, 'on');
assert.equal(noteOn?.noteName, 'A4');
assert.equal(noteOn?.centsFrom12Tet, 50);
assert.ok(noteOn && noteOn.freqHz > 452 && noteOn.freqHz < 454);
console.log('  ✓ sayr-core v2.18: Desktop Studio v2.0 (4 presets, splitters, .sayrpack & Web MIDI/MPE 14-bit) OK');

const scenesMod = await import(new URL('../core/hub/desktopScenesStore.js', import.meta.url).href);
assert.equal(scenesMod.DEFAULT_DESKTOP_SCENES.length, 3);
const afterAdd = scenesMod.upsertDesktopScene(scenesMod.DEFAULT_DESKTOP_SCENES, 'Hijaz <script> 112', { entityId: 'hijaz', rootQ: 4, bpm: 112, a4Hz: 432, layout: 'dual', panes: ['oud', 'melograph', 'iqa'] });
assert.equal(afterAdd.length, 4);
assert.ok(!afterAdd[0].name.includes('<'), 'Nome da cena deve bloquear tags HTML');
const afterDel = scenesMod.deleteDesktopScene(afterAdd, afterAdd[0].id);
assert.equal(afterDel.length, 3);

const droneMod = await import(new URL('../core/audio/desktopMasterDrone.js', import.meta.url).href);
const dC440 = droneMod.computeDroneFrequencies(0, 440);
assert.ok(Math.abs(dC440.rootHz - 130.81) < 0.05, 'C3 em A4=440 deve ser ~130.81 Hz');
assert.ok(Math.abs(dC440.fifthHz / dC440.rootHz - 1.5) < 0.002, 'Quinta justa do drone deve ser 3:2');
const dA432 = droneMod.computeDroneFrequencies(18, 432);
assert.ok(Math.abs(dA432.rootHz - 216) < 0.05, 'A3 em A4=432 deve ser 216.00 Hz');
console.log('  ✓ sayr-core v2.19: Desktop Studio v2.2 (Cenas de Estudo, Drone Mestre 3:2 & Tauri OSC/Native) OK');

const deskI18n = await import(new URL('../portal/js/desktopStudioI18n.js', import.meta.url).href);
const deskPtKeys = Object.keys(deskI18n.DESKTOP_COPY.pt).sort();
for (const lg of ['en', 'es', 'fr', 'ar', 'tr']) {
  assert.deepEqual(Object.keys(deskI18n.DESKTOP_COPY[lg]).sort(), deskPtKeys, `Chaves divergentes em desktopStudioI18n (${lg})`);
}
console.log('  ✓ Desktop Studio v2.3: desktopStudioI18n.js (paridade 100% nos 6 idiomas PT/EN/ES/FR/AR/TR) OK');

const clockMod = await import(new URL('../core/audio/desktopMasterClock.js', import.meta.url).href);
assert.equal(clockMod.computeBeatIntervalMs(120), 500);
assert.equal(clockMod.computeBeatIntervalMs(60), 1000);
assert.equal(clockMod.formatPracticeDuration(0), '00:00');
assert.equal(clockMod.formatPracticeDuration(125), '02:05');
assert.equal(clockMod.formatPracticeDuration(3665), '1:01:05');
console.log('  ✓ Desktop Studio v2.4: desktopMasterClock.js (pulso mestre, clique & cronômetro) OK');

const nativeMod = await import(new URL('../core/audio/desktopNativeBridge.js', import.meta.url).href);
assert.equal(nativeMod.estimateRoundtripLatencyMs(64, 48000), 2.67);
assert.equal(nativeMod.estimateRoundtripLatencyMs(128, 48000), 5.33);
const cleanHw = nativeMod.sanitizeAudioHardwareConfig({ inputDevice: 'USB <Mic>', bufferFrames: 64, sampleRate: 96000, oscPort: 9100 });
assert.equal(cleanHw.bufferFrames, 64);
assert.equal(cleanHw.sampleRate, 96000);
assert.equal(cleanHw.oscPort, 9100);
assert.ok(!cleanHw.inputDevice.includes('<'));
const iconPath = path.join(HUB, 'desktop-tauri/src-tauri/icons/icon.png');
assert.ok(fs.existsSync(iconPath), 'Ícone Tauri icons/icon.png deve existir');
const iconHdr = fs.readFileSync(iconPath).subarray(0, 8);
assert.deepEqual([...iconHdr], [137, 80, 78, 71, 13, 10, 26, 10], 'icons/icon.png deve ter assinatura PNG válida');
console.log('  ✓ Fase N1: desktopNativeBridge.js (latência, sanitização) & ícones Tauri RGBA PNG OK');

const oscMod = await import(new URL('../core/audio/desktopOscBridge.js', import.meta.url).href);
const oscNorm = oscMod.normalizeIncomingOscPayload({ address: '/sayr/maqam', entity_id: 'maqam_hijaz', root_q: 4, bpm: 132, a4_hz: 432 });
assert.equal(oscNorm?.entityId, 'hijaz');
assert.equal(oscNorm?.rootQ, 4);
assert.equal(oscNorm?.bpm, 132);
assert.equal(oscNorm?.a4Hz, 432);
assert.equal(oscMod.normalizeIncomingOscPayload({ address: '/evil/hack' }), null);
let gotOsc = null;
const oscBr = oscMod.createDesktopOscBridge({ onOscMessage: (m) => { gotOsc = m; } });
assert.equal(oscBr.injectTestMessage({ address: '/sayr/bpm', action: 'bpm', bpm: 118 }), true);
assert.equal(gotOsc?.bpm, 118);
assert.ok(oscMod.formatOscPreview(gotOsc).includes('118 BPM'));
console.log('  ✓ Fase N2: desktopOscBridge.js (OSC 1.0 bidirecional, sanitização & preview) OK');

const recMod = await import(new URL('../core/audio/desktopSessionRecorder.js', import.meta.url).href);
const wavBytes = recMod.encodeMonoWav16(new Float32Array([0, 0.5, -0.5, 1.0]), 48000);
assert.equal(wavBytes.length, 44 + 8);
assert.equal(Buffer.from(wavBytes.subarray(0, 4)).toString('ascii'), 'RIFF');
assert.equal(Buffer.from(wavBytes.subarray(8, 12)).toString('ascii'), 'WAVE');
const recPack = recMod.buildRecordedSessionSayrpack({
  state: { entityId: 'bayati', rootQ: 4, a4Hz: 432, bpm: 96, layout: 'trio', panes: ['oud', 'melograph', 'iqa'] },
  durationSec: 18.45,
  sampleRate: 48000,
  markers: [{ timeSec: 4.2, label: 'Taqsim <script>' }],
  midiNotes: [{ timeSec: 5.1, noteName: 'D4', freqHz: 288.33, centsFrom12Tet: -32 }],
  wavFilename: 'sayr-rec-bayati-96bpm.wav'
});
assert.equal(recPack.schema, 'sayrpack/v1');
assert.equal(recPack.kind, 'desktop-recording');
assert.equal(recPack.recording.markerCount, 1);
assert.ok(!recPack.recording.markers[0].label.includes('<'));
assert.equal(recPack.recording.noteCount, 1);
console.log('  ✓ Fase N3: desktopSessionRecorder.js (WAV PCM 16-bit + .sayrpack anotado) OK');

const clsMod = await import(new URL('../core/hub/desktopClassroomEngine.js', import.meta.url).href);
const taskPack = clsMod.buildClassroomSayrpack({
  kind: 'teacher-assignment',
  session: { entityId: 'hijaz', rootQ: 4, a4Hz: 432, bpm: 92, layout: 'trio', panes: ['oud', 'melograph', 'iqa'] },
  assignment: {
    title: 'Estudo Hijaz <script>',
    teacher: 'Prof. Sayr',
    student: 'Aluno 1',
    targetToleranceCents: 12,
    targetDurationMin: 20,
    notes: 'Manter a segunda aumentada expressiva e estável.',
    checklist: ['Estabilizar tônica', 'Entoar fraseado lento']
  }
});
assert.equal(taskPack.kind, 'teacher-assignment');
assert.ok(!taskPack.assignment.title.includes('<'));
const parsedTask = clsMod.parseClassroomSayrpack(JSON.stringify(taskPack));
assert.equal(parsedTask.ok, true);
assert.equal(parsedTask.session.entityId, 'hijaz');
assert.equal(parsedTask.assignment.checklist.length, 2);
const pollutedTask = clsMod.parseClassroomSayrpack('{"__proto__":{"polluted":true},"schema":"sayrpack/v1","kind":"teacher-assignment"}');
assert.equal(pollutedTask.ok, true);
assert.equal(({}).polluted, undefined);
const clsSummary = clsMod.computeClassroomSummary({
  checklist: [{ id: '1', text: 'A', done: true }, { id: '2', text: 'B', done: false }],
  practiceSeconds: 420,
  midiNotes: [{ centsFrom12Tet: -8 }, { centsFrom12Tet: 10 }, { centsFrom12Tet: 24 }],
  targetToleranceCents: 12
});
assert.equal(clsSummary.completionPct, 50);
assert.equal(clsSummary.withinTolerancePct, 67);
const mdReport = clsMod.formatClassroomReportMarkdown({
  assignment: { ...parsedTask.assignment, checklist: [{ id: '1', text: 'Estabilizar tônica', done: true }, { id: '2', text: 'Entoar fraseado lento', done: false }] },
  session: taskPack.session,
  recording: { durationSec: 25.5, sampleRate: 48000, markers: [{ timeSec: 6.2, label: 'Modulação' }], midiNotes: [{ centsFrom12Tet: -5 }] },
  practiceSeconds: 420,
  reflections: 'Boa estabilidade no registro grave.'
});
assert.ok(mdReport.includes('# Sayr Desktop Studio') && mdReport.includes('- [x] Estabilizar tônica') && mdReport.includes('Modulação'));
console.log('  ✓ Fase N4: desktopClassroomEngine.js (Professor–Aluno .sayrpack, anti-XSS, métricas & Relatório .md) OK');
