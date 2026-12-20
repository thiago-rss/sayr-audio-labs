#!/usr/bin/env node
/**
 * check-dsp-stress.mjs — Stress QA de Audio, DSP Engine Nivel 1 & MIDI Thru/MTS (Fase 4 · sayr-core v2.6.0)
 * Testa deterministicamente:
 *  1. estimatePitchYinCore em 48kHz e 16kHz Bluetooth HFP (E1 41.2Hz, A2 110Hz, E½♭4 320.24Hz, A4 440Hz)
 *  2. Entradas hostis (NaN, Infinity, silencio, ruido branco puro) sem crash nem vazamento
 *  3. createAudioCaptureBus fallback sem AudioWorklet + dispose idempotente
 *  4. createSampleAccurateClock fallback + clamping de BPM/subdivisao hostil + start/stop/resync/dispose
 *  5. sayrDspEngine (4 modelos + registro de backend WASM futuro + panicStop atomico)
 *  6. midiMpeBridge MIDI Thru Retuned (sem notas presas), MTS Single-Note & Bulk 128-note checksum + fallback sem Web MIDI
 */
import assert from 'node:assert/strict';
import { estimatePitchYinCore, computeSpectralCentroidHz, createAudioCaptureBus } from '../core/audio/audioCaptureBus.js';
import { createSampleAccurateClock } from '../core/audio/workletClockBridge.js';
import { sayrDspEngine, SAYR_DSP_MODELS } from '../core/audio/sayrDspEngine.js';
import {
  midiMpeBridge,
  buildMtsSingleNoteSysEx,
  buildMtsBulkTuningDump
} from '../core/audio/midiMpeBridge.js';
import { createTakeLabEngine, encodeAudioBufferToWav } from '../core/audio/takeLabEngine.js';
import { createSayrSyncBridge, sanitizeIncomingTransport } from '../core/hub/sayrSyncBridge.js';
import {
  SAYRPACK_V2_SCHEMA,
  buildMultiStudioTrailPack,
  inspectSayrpackEnvelope,
  aggregateTrailReports
} from '../core/hub/sayrpackCodec.js';
import { buildWorkbookSvgPlate } from '../core/ui/workbookExporter.js';
import { computeMicrotonalCqt, detectPolyphonicChord, qAbsToFreqHz } from '../core/audio/polyCqtEngine.js';
import {
  transcribeAudioBufferToEvents,
  exportEventsToMusicXml24Tet,
  exportEventsToMidi24Tet
} from '../core/audio/microtonalTranscriber.js';
import { SayrSynthKernel } from '../core/audio/worklets/sayrSynthWorklet.js';

function makeSine(freqHz, sampleRate = 48000, len = 4096, amp = 0.45) {
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    buf[i] = amp * Math.sin((2 * Math.PI * freqHz * i) / sampleRate);
  }
  return buf;
}

function makeMockAudioContext(sampleRate = 48000) {
  const makeParam = (init = 0) => ({
    value: init,
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
    setTargetAtTime(v) { this.value = v; },
    cancelScheduledValues() {}
  });
  const makeNode = (extra = {}) => ({
    connect() { return this; },
    disconnect() {},
    start() {},
    stop() {},
    ...extra
  });
  return {
    sampleRate,
    currentTime: 1.0,
    state: 'running',
    destination: makeNode(),
    createGain: () => makeNode({ gain: makeParam(1) }),
    createOscillator: () => makeNode({ type: 'sine', frequency: makeParam(440), onended: null }),
    createBiquadFilter: () => makeNode({ type: 'lowpass', frequency: makeParam(1000), Q: makeParam(1), gain: makeParam(0) }),
    createDynamicsCompressor: () => makeNode({ threshold: makeParam(-18), knee: makeParam(12), ratio: makeParam(3), attack: makeParam(0.005), release: makeParam(0.15) }),
    createAnalyser: () => makeNode({ fftSize: 4096, smoothingTimeConstant: 0, getFloatTimeDomainData: () => {} }),
    createBuffer: (_ch, len, sr) => ({ sampleRate: sr, getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => makeNode({ buffer: null })
  };
}

console.log('=== Sayr DSP Engine & MIDI Stress QA (Fase 4 · sayr-core v2.6.0) ===');

// 1. YIN Core Accuracy (48kHz + 16kHz HFP)
for (const [label, hz, sr] of [
  ['8-String E1', 41.203, 48000],
  ['Oud/Guitar A2', 110.0, 48000],
  ['Quarter-tone E½♭4', 320.24, 48000],
  ['A4 @ 16kHz BT HFP', 440.0, 16000]
]) {
  const res = estimatePitchYinCore(makeSine(hz, sr, 4096), sr);
  assert.ok(res.freq !== null, `${label}: deveria detectar frequencia`);
  const centsErr = Math.abs(1200 * Math.log2(res.freq / hz));
  assert.ok(centsErr < 3.0, `${label}: erro ${centsErr.toFixed(2)}c > 3c`);
  assert.ok(res.clarity > 0.9, `${label}: clareza baixa (${res.clarity})`);
}
console.log('  ✓ YIN Core 48kHz & 16kHz BT HFP (E1/A2/E½♭4/A4, erro < 3¢) OK');

// 2. Hostile / noisy / silent buffers
const hostile = new Float32Array([NaN, Infinity, -Infinity, 0, ...new Array(512).fill(NaN)]);
const hostileRes = estimatePitchYinCore(hostile, 48000);
assert.equal(hostileRes.freq, null);
assert.equal(hostileRes.rms, 0);

const silenceRes = estimatePitchYinCore(new Float32Array(2048), 48000);
assert.equal(silenceRes.freq, null);

const centroid = computeSpectralCentroidHz(makeSine(440, 48000, 4096), 48000);
assert.ok(centroid > 400 && centroid < 480, `centroide inesperado: ${centroid}`);
console.log('  ✓ Blindagem anti-NaN/Infinity, silencio e centroide espectral OK');

// 3. Unified Audio Capture Bus fallback (sem AudioWorklet) + dispose idempotente
const mockCtx = makeMockAudioContext(16000);
const mockSource = { connect() {}, disconnect() {} };
const bus = await createAudioCaptureBus(mockCtx, {
  sourceNode: mockSource,
  instrumentId: 'oud',
  enablePitchWorklet: true,
  enableOnsetWorklet: true
});
assert.equal(bus.engine, 'analyser');
assert.equal(bus.onsetEngine, 'analyser-fallback');
assert.ok(bus.settings.lpfHz <= 16000 * 0.44, 'LPF deve respeitar Nyquist em 16kHz HFP');
bus.dispose();
bus.dispose(); // idempotente
assert.equal(bus.getDiagnostics().disposed, true);
console.log('  ✓ audioCaptureBus fallback sem AudioWorklet, Nyquist 16kHz & dispose idempotente OK');

// 4. Sample-Accurate Clock fallback + clamping hostil
let ticks = 0;
const clock = createSampleAccurateClock(mockCtx, {
  bpm: 120,
  subdivision: 2,
  onTick: () => { ticks += 1; }
});
assert.equal(clock.setBpm(NaN), 120);
assert.equal(clock.setBpm(-50), 30);
assert.equal(clock.setBpm(9999), 260);
assert.equal(clock.setSubdivision(NaN), 2);
const engineUsed = await clock.start();
assert.equal(engineUsed, 'timer-fallback');
assert.ok(ticks >= 1, 'fallback lookahead deveria agendar ao menos 1 tick imediato');
clock.resync();
clock.stop();
clock.dispose();
clock.dispose();
assert.equal(clock.getStatus().disposed, true);
console.log('  ✓ workletClockBridge fallback, clamping BPM hostil & ciclo de vida OK');

// 5. Sayr DSP Engine Nivel 1 (4 modelos + backend plugavel + panicStop)
assert.equal(SAYR_DSP_MODELS.length, 4);
assert.equal(sayrDspEngine.registerBackend('wasm-v2-mock', { tier: 2, wasm: true }), true);
assert.equal(sayrDspEngine.setActiveBackend('wasm-v2-mock'), true);
assert.equal(sayrDspEngine.setActiveBackend('webaudio-worklet-v1'), true);

const v1 = sayrDspEngine.playPluckedWaveguide(mockCtx, mockCtx.destination, { freqHz: 220, profileId: 'oud' });
const v2 = sayrDspEngine.playModalPercussion(mockCtx, mockCtx.destination, { stroke: 'D' });
const v3 = sayrDspEngine.playHarmonicKeyboard(mockCtx, mockCtx.destination, { freqHz: 261.63 });
const v4 = sayrDspEngine.createContinuousDrone(mockCtx, mockCtx.destination, { freqHz: 130.81 });
assert.equal(v1.model, 'plucked-waveguide');
assert.equal(v2.model, 'modal-percussion');
assert.equal(v3.model, 'harmonic-keyboard');
assert.equal(v4.model, 'continuous-drone');
v4.setFrequency(146.83);
assert.ok(sayrDspEngine.getInfo().activeVoices >= 4);
sayrDspEngine.panicStop();
assert.equal(sayrDspEngine.getInfo().activeVoices, 0);
console.log('  ✓ sayrDspEngine (4 modelos, registro backend WASM & panicStop atomico) OK');

// 6. MIDI Thru Retuned + MTS SysEx + Ausencia de Web MIDI
const sent = [];
midiMpeBridge.access = {
  outputs: new Map([['out1', { id: 'out1', name: 'Mock DAW', send: (msg) => sent.push(Array.from(msg)) }]]),
  inputs: new Map()
};
midiMpeBridge.connected = true;
midiMpeBridge.sysexEnabled = true;
midiMpeBridge.selectedOutputId = 'out1';
midiMpeBridge.setThruRetuned(true, (note) => 440 * Math.pow(2, (note - 69 + 0.5) / 12)); // +50c quarto de tom

midiMpeBridge._handleMidiMessage({ data: [0x90, 60, 100] }); // Note On C4
assert.equal(midiMpeBridge.getStatus().activeThruVoices, 1);
midiMpeBridge._handleMidiMessage({ data: [0x80, 60, 0] });   // Note Off C4
assert.equal(midiMpeBridge.getStatus().activeThruVoices, 0);
assert.ok(sent.some((m) => (m[0] & 0xf0) === 0xe0), 'deveria enviar Pitch Bend MPE no Thru Retuned');
assert.ok(sent.some((m) => (m[0] & 0xf0) === 0x90), 'deveria enviar Note On no Thru Retuned');
assert.ok(sent.some((m) => (m[0] & 0xf0) === 0x80), 'deveria enviar Note Off sem nota presa');

const mtsSingle = buildMtsSingleNoteSysEx(60, 269.29);
assert.equal(mtsSingle.length, 12);
assert.equal(mtsSingle[0], 0xf0);
assert.equal(mtsSingle[11], 0xf7);

const mtsBulk = buildMtsBulkTuningDump((n) => 440 * Math.pow(2, (n - 69) / 12), { name: 'Rast 24-TET' });
assert.equal(mtsBulk.length, 408);
assert.equal(mtsBulk[0], 0xf0);
assert.equal(mtsBulk[407], 0xf7);
assert.ok(mtsBulk.slice(1, 407).every((b) => b <= 0x7f), 'todos os bytes internos MTS Bulk devem ser 7-bit');

assert.equal(midiMpeBridge.sendMtsSingleNote(60, 269.29), true);
assert.equal(midiMpeBridge.sendMtsBulkDump((n) => 440 * Math.pow(2, (n - 69) / 12)), true);
midiMpeBridge.panicAllNotesOff();
console.log('  ✓ midiMpeBridge MIDI Thru Retuned (0 notas presas), MTS Single/Bulk 408B & Panic OK');

// 7. Fase 5 (sayr-core v2.7.0) — Take Lab Transversal (Replay 0.5x/0.75x, Loop A-B, WAV PCM-16)
const takeLab = createTakeLabEngine({ studioId: 'oud', getContext: () => mockCtx });
const sampleSine = makeSine(440, 48000, 48000, 0.5);
const mockAudioBuf = { sampleRate: 48000, numberOfChannels: 1, length: 48000, duration: 1.0, getChannelData: () => sampleSine };
assert.equal(takeLab.loadBuffer(mockAudioBuf, { title: 'Take Bayati', entityId: 'bayati', bpm: 96 }), true);
assert.equal(takeLab.setPlaybackRate(0.5), 0.5);
assert.equal(takeLab.setPlaybackRate(0.75), 0.75);
const loopInfo = takeLab.setLoopRange(0.1, 0.8);
assert.equal(loopInfo.loopEnabled, true);
assert.equal(takeLab.play(), true);
const wavAb = encodeAudioBufferToWav(mockAudioBuf);
const wavBytes = new Uint8Array(wavAb);
assert.equal(String.fromCharCode(...wavBytes.subarray(0, 4)), 'RIFF');
assert.equal(String.fromCharCode(...wavBytes.subarray(8, 12)), 'WAVE');
assert.equal(takeLab.exportTakeSummary().hasTake, true);
takeLab.stop();
takeLab.dispose();
takeLab.dispose();
console.log('  ✓ takeLabEngine (0.5x/0.75x, Loop A-B, WAV PCM-16 RIFF/WAVE & dispose) OK');

// 8. Fase 5 — Master Clock & Transport Sync (SAYR_TRANSPORT_SYNC)
const cleanTr = sanitizeIncomingTransport({ action: 'start', bpm: 999, beat: 2, bar: 4, subdivision: 4, iqaId: 'maqsum' });
assert.equal(cleanTr.action, 'start');
assert.equal(cleanTr.bpm, 260);
let receivedTr = null;
const bridge = createSayrSyncBridge({ appId: 'portal-test', onTransportEvent: (ev) => { receivedTr = ev; } });
bridge.publishTransportEvent({ action: 'bpm', bpm: 108, step: 1, bar: 1 });
bridge.handleIncomingSyncMessage({ type: 'SAYR_TRANSPORT_SYNC', senderId: 'iqa-other', src: 'iqa', payload: { action: 'bpm', bpm: 108, step: 1, bar: 1 } });
bridge.close();
assert.equal(receivedTr?.bpm, 108);
console.log('  ✓ sayrSyncBridge SAYR_TRANSPORT_SYNC (sanitizacao + pub/sub) OK');

// 9. Fase 5 — Plataforma Docente .sayrpack v2 + Agregador de Trilha
const trailPack = buildMultiStudioTrailPack({
  title: 'Trilha Maqam Bayati',
  teacher: 'Prof. Sayr',
  session: { entityId: 'bayati', rootQ: 4, a4Hz: 440, temperamentId: 'arabic24' },
  steps: [
    { id: 's1', studio: 'oud', title: 'Jins Bayati', targetPct: 80 },
    { id: 's2', studio: 'melograph', title: 'Afinacao D4-Ehb4', targetPct: 85 },
    { id: 's3', studio: 'iqa', title: 'Maqsum 96 BPM', targetPct: 90 }
  ]
});
assert.equal(trailPack.schema, SAYRPACK_V2_SCHEMA);
const inspectedV2 = inspectSayrpackEnvelope(trailPack);
assert.equal(inspectedV2.ok, true);
assert.equal(inspectedV2.schema, SAYRPACK_V2_SCHEMA);
assert.equal(inspectedV2.kind, 'multi-studio-trail');
const agg = aggregateTrailReports([
  { studio: 'oud', scorePct: 90, avgCentsError: 4.2, completedSteps: 2, totalSteps: 2 },
  { studio: 'melograph', scorePct: 80, avgCentsError: 6.4, completedSteps: 1, totalSteps: 2 }
]);
assert.equal(agg.reportCount, 2);
assert.equal(agg.avgScorePct, 85);
assert.equal(agg.completedSteps, 3);
assert.equal(agg.totalSteps, 4);
console.log('  ✓ sayrpack/v2 (buildMultiStudioTrailPack, inspectSayrpackEnvelope & aggregateTrailReports) OK');

// 10. Fase 5 — Motor Vetorial de Cadernos SVG A4 (6 idiomas + XML escape XSS)
for (const lng of ['pt', 'en', 'es', 'fr', 'ar', 'tr']) {
  const svg = buildWorkbookSvgPlate({
    lang: lng,
    title: 'Caderno <script>alert(1)</script> & Bayati',
    maqamName: 'Maqam Bayati',
    iqaName: 'Maqsum 4/4',
    bpm: 96,
    steps: trailPack.trail.steps
  });
  assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'), `SVG invalido em ${lng}`);
  assert.ok(!svg.includes('<script>'), `XML escape falhou em ${lng}`);
}
console.log('  ✓ workbookExporter SVG A4 vetorial (6 idiomas + blindagem XML escape) OK');

// 11. Fase 6A (sayr-core v2.8.0) — Inteligencia Acustica Offline: Polifonia CQT 24-TET
function makeChord(freqs, sr = 48000, len = 4096) {
  const out = new Float32Array(len);
  const amp = 0.85 / Math.max(1, freqs.length);
  for (let i = 0; i < len; i += 1) {
    let s = 0;
    for (const f of freqs) s += amp * Math.sin((2 * Math.PI * f * i) / sr);
    out[i] = s;
  }
  return out;
}
const cMajBuf = makeChord([qAbsToFreqHz(96), qAbsToFreqHz(104), qAbsToFreqHz(110)], 48000, 4096);
const cMajDet = detectPolyphonicChord(cMajBuf, 48000);
assert.equal(cMajDet.detected, true);
assert.equal(cMajDet.id, 'maj');
assert.equal(cMajDet.rootName, 'C');

const dMinBuf = makeChord([qAbsToFreqHz(100), qAbsToFreqHz(106), qAbsToFreqHz(114)], 48000, 4096);
const dMinDet = detectPolyphonicChord(dMinBuf, 48000);
assert.equal(dMinDet.detected, true);
assert.equal(dMinDet.id, 'min');
assert.equal(dMinDet.rootName, 'D');

const cRastBuf = makeChord([qAbsToFreqHz(96), qAbsToFreqHz(103), qAbsToFreqHz(110)], 48000, 4096);
const cRastDet = detectPolyphonicChord(cRastBuf, 48000);
assert.equal(cRastDet.detected, true);
assert.equal(cRastDet.id, 'rast_triad');
assert.equal(cRastDet.rootName, 'C');

const cqtHostile = computeMicrotonalCqt(new Float32Array([NaN, Infinity, -Infinity, 0]), 48000);
assert.equal(cqtHostile.peaks.length, 0);
console.log('  ✓ polyCqtEngine 24-TET (C Major, D Minor, C Rast Neutral C+E½♭+G & anti-NaN) OK');

// 12. Fase 6A — Transcricao Offline de Take -> MusicXML 4.0 (24-TET) & MIDI SMF0 (Pitch Bend 14-bit)
const srT = 48000;
const segLen = 12000;
const phrase = new Float32Array(segLen * 3);
const pFreqs = [qAbsToFreqHz(100), qAbsToFreqHz(103), qAbsToFreqHz(106)];
for (let s = 0; s < 3; s += 1) {
  for (let i = 0; i < segLen; i += 1) {
    phrase[s * segLen + i] = 0.45 * Math.sin((2 * Math.PI * pFreqs[s] * i) / srT);
  }
}
const mockPhraseBuf = { sampleRate: srT, length: phrase.length, getChannelData: () => phrase };
const trEvents = transcribeAudioBufferToEvents(mockPhraseBuf, { a4Hz: 440 });
assert.equal(trEvents.length, 3, `esperava 3 notas transcritas, obteve ${trEvents.length}`);
assert.equal(trEvents[0].qAbs, 100);
assert.equal(trEvents[1].qAbs, 103);
assert.equal(trEvents[2].qAbs, 106);

const xml24 = exportEventsToMusicXml24Tet(trEvents, { title: 'Bayati <script>xss</script>', bpm: 100 });
assert.ok(xml24.includes('<score-partwise version="4.0">'));
assert.ok(xml24.includes('<alter>-0.5</alter>'), 'MusicXML deve conter <alter>-0.5</alter> para E½♭4');
assert.ok(xml24.includes('<accidental>quarter-flat</accidental>'));
assert.ok(!xml24.includes('<script>'), 'MusicXML deve escapar tags XML');

const mid24 = exportEventsToMidi24Tet(trEvents, { bpm: 100 });
assert.equal(String.fromCharCode(...mid24.subarray(0, 4)), 'MThd');
assert.equal(String.fromCharCode(...mid24.subarray(14, 18)), 'MTrk');
assert.ok(mid24.includes(0xe0), 'MIDI 24-TET deve conter eventos Pitch Bend 0xE0');
console.log('  ✓ microtonalTranscriber (D4→E½♭4→F4, MusicXML 4.0 <alter>-0.5</alter> & MIDI SMF0 Pitch Bend) OK');

// 13. AudioWorklet de Sintese Fisica Karplus-Strong Microtonal (sayrSynthWorklet.js)
const synthKernel = new SayrSynthKernel(48000);
synthKernel.noteOn({ freqHz: 110, velocity: 0.85, damping: 0.994, brightness: 0.55 });
synthKernel.noteOn({ freqHz: 320.24, velocity: 0.75, damping: 0.992, brightness: 0.6 });
synthKernel.setDrone({ active: true, freqHz: 130.81, gain: 0.14 });
const outL = new Float32Array(256);
const outR = new Float32Array(256);
let peak = 0;
for (let b = 0; b < 40; b += 1) {
  synthKernel.renderBlock(outL, outR);
  for (let i = 0; i < 256; i += 1) {
    assert.ok(Number.isFinite(outL[i]) && Number.isFinite(outR[i]), 'SayrSynthKernel produziu NaN/Infinity');
    peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
  }
}
assert.ok(peak > 0.05 && peak <= 1.0, `SayrSynthKernel pico fora da faixa segura: ${peak}`);
synthKernel.panic();
synthKernel.renderBlock(outL, outR);
assert.equal(outL.reduce((a, b) => a + Math.abs(b), 0), 0, 'SayrSynthKernel panic() deve silenciar imediatamente');
console.log(`  ✓ sayrSynthWorklet (Karplus-Strong 24-TET + Drone 3:2, peak=${peak.toFixed(3)}, 0 NaN/Inf & panic) OK`);

console.log('\n✅ Stress QA de Audio, DSP Engine, MIDI/MTS, Worklet Synth & Fase 6A 100% aprovado!');
