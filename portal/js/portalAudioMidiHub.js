// @ts-check
/**
 * portalAudioMidiHub.js — Central Unificada de Calibração Áudio & MIDI do Portal Sayr Audio Labs (v2.3.0)
 * Reutiliza integralmente os módulos do sayr-core (audioSignalChain, instrumentAudioRegistry,
 * audioCalibrationPanel e bleMidiBridge). DOM API puro (zero innerHTML, zero emojis, CSP-safe).
 */
import {
  listInstrumentAudioProfiles,
  getInstrumentAudioProfile,
  resolveInstrumentCaptureSettings
} from '../../core/audio/instrumentAudioRegistry.js';
import {
  CAPTURE_PRESETS,
  MASTER_FX_PRESETS,
  normalizeCaptureConfig,
  normalizeMasterConfig,
  loadSavedSignalChainState,
  saveSignalChainState,
  analyzeNoiseFloorSamples
} from '../../core/audio/audioSignalChain.js';
import { mountAudioCalibrationPanel } from '../../core/ui/audioCalibrationPanel.js';
import { BLE_MIDI_SERVICE_UUID } from '../../core/audio/bleMidiBridge.js';

const PROFILE_STORAGE_KEY = 'sayr_portal_audio_profile_v1';

function mkEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  return el;
}

export function detectPortalAudioMidiCapabilities(nav = typeof navigator !== 'undefined' ? navigator : null, win = typeof window !== 'undefined' ? window : null) {
  const hasWebAudio = Boolean(win && (typeof win.AudioContext === 'function' || typeof win.webkitAudioContext === 'function'));
  const hasAudioWorklet = Boolean(win && typeof win.AudioWorkletNode === 'function');
  const hasMicApi = Boolean(nav && nav.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function');
  const hasWebMidi = Boolean(nav && typeof nav.requestMIDIAccess === 'function');
  const hasBleMidi = Boolean(BLE_MIDI_SERVICE_UUID && nav && nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
  return { hasWebAudio, hasAudioWorklet, hasMicApi, hasWebMidi, hasBleMidi };
}

export function createPortalAudioMidiHub({ onToast } = {}) {
  let selectedProfileId = 'oud';
  try {
    const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (saved && getInstrumentAudioProfile(saved)) selectedProfileId = saved;
  } catch {}

  let chainState = loadSavedSignalChainState();
  let micStream = null;
  let audioCtx = null;
  let analyser = null;
  let rafId = 0;
  let micActive = false;
  let lastNoiseSummary = '';
  let midiScan = { inputs: [], outputs: [], checked: false, error: '' };

  function persistAndBroadcast() {
    chainState = saveSignalChainState(chainState, { broadcast: true });
    return chainState;
  }

  function stopMicMonitor() {
    micActive = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (micStream) { for (const tr of micStream.getTracks()) { try { tr.stop(); } catch {} } micStream = null; }
    analyser = null;
    if (audioCtx) { try { audioCtx.close(); } catch {} audioCtx = null; }
  }

  function sampleLiveRms(durationMs = 1000) {
    return new Promise((resolve) => {
      if (!analyser) { resolve([]); return; }
      const buf = new Float32Array(analyser.fftSize);
      const samples = [];
      const start = performance.now();
      const tick = () => {
        if (!analyser || !micActive) { resolve(samples); return; }
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        samples.push(Math.sqrt(sum / buf.length));
        if (performance.now() - start >= durationMs) resolve(samples);
        else setTimeout(tick, 45);
      };
      tick();
    });
  }

  function renderInto(pane, copy, lang) {
    const frag = document.createDocumentFragment();
    const caps = detectPortalAudioMidiCapabilities();

    const capCard = mkEl('article', 'wb-card wb-audio-card');
    capCard.append(mkEl('h3', 'wb-card-title', copy.wbAudioCapsTitle));
    const capRow = mkEl('div', 'wb-actions-row');
    for (const [label, ok] of [
      ['Web Audio', caps.hasWebAudio],
      ['AudioWorklet', caps.hasAudioWorklet],
      ['Mic API', caps.hasMicApi],
      ['Web MIDI (USB)', caps.hasWebMidi],
      ['BLE MIDI', caps.hasBleMidi]
    ]) {
      capRow.append(mkEl('span', 'wb-badge' + (ok ? ' is-ok' : ''), label + ': ' + (ok ? copy.wbAudioReady : copy.wbAudioUnavailable)));
    }
    capCard.append(capRow);
    frag.append(capCard);

    const micCard = mkEl('article', 'wb-card wb-audio-card');
    micCard.append(mkEl('h3', 'wb-card-title', copy.wbAudioProfileTitle));

    const profRow = mkEl('div', 'wb-vault-toolbar');
    const profSel = mkEl('select', 'portal-select wb-audio-select');
    profSel.id = 'portal-audio-profile-select';
    profSel.setAttribute('aria-label', copy.wbAudioProfileTitle);
    for (const p of listInstrumentAudioProfiles()) {
      const opt = document.createElement('option');
      opt.value = p.id;
      const pName = lang === 'pt' ? (p.namePt || p.id) : (p.nameEn || p.namePt || p.id);
      opt.textContent = pName + ' (' + Math.round(p.minHz) + '–' + Math.round(p.maxHz) + ' Hz)';
      profSel.append(opt);
    }
    profSel.value = selectedProfileId;
    const profInfo = mkEl('span', 'portal-muted wb-audio-meta');
    const updateProfMeta = () => {
      const resolved = resolveInstrumentCaptureSettings(selectedProfileId, 48000);
      profInfo.textContent = 'HPF ' + Math.round(resolved.hpfHz) + ' Hz · LPF ' + Math.round(resolved.lpfHz) + ' Hz · Gate ' + Number(resolved.suggestedGate).toFixed(3);
    };
    updateProfMeta();
    profSel.addEventListener('change', () => {
      selectedProfileId = profSel.value;
      try { localStorage.setItem(PROFILE_STORAGE_KEY, selectedProfileId); } catch {}
      updateProfMeta();
    });
    profRow.append(profSel, profInfo);
    micCard.append(profRow);

    const vuRow = mkEl('div', 'wb-audio-vu-row');
    const vuMeter = document.createElement('meter');
    vuMeter.className = 'wb-vu-meter';
    vuMeter.min = 0; vuMeter.max = 100; vuMeter.low = 12; vuMeter.high = 78; vuMeter.optimum = 38; vuMeter.value = 0;
    vuMeter.setAttribute('aria-label', 'Microphone VU Level');
    const vuReadout = mkEl('span', 'wb-badge', micActive ? 'VU 0%' : copy.wbAudioMicIdle);
    vuRow.append(vuMeter, vuReadout);
    micCard.append(vuRow);

    const micActions = mkEl('div', 'wb-actions-row');
    const btnMic = mkEl('button', 'wb-btn is-primary', micActive ? copy.wbAudioMicStop : copy.wbAudioMicStart);
    btnMic.type = 'button';
    btnMic.id = 'btn-portal-mic-test';
    btnMic.addEventListener('click', async () => {
      if (micActive) { stopMicMonitor(); renderInto(pane, copy, lang); return; }
      if (!caps.hasMicApi || !caps.hasWebAudio) { onToast?.(copy.wbAudioUnavailable); return; }
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        });
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new Ctx();
        const srcNode = audioCtx.createMediaStreamSource(micStream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 2048;
        srcNode.connect(analyser);
        micActive = true;
        btnMic.textContent = copy.wbAudioMicStop;
        const buf = new Float32Array(analyser.fftSize);
        const loop = () => {
          if (!micActive || !analyser) return;
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          const rms = Math.sqrt(sum / buf.length);
          const pct = Math.min(100, Math.round(rms * 280));
          vuMeter.value = pct;
          vuReadout.textContent = 'VU ' + pct + '% · RMS ' + rms.toFixed(3);
          rafId = requestAnimationFrame(loop);
        };
        loop();
      } catch {
        stopMicMonitor();
        onToast?.(copy.wbAudioMicDenied);
      }
    });

    const btnCalibNoise = mkEl('button', 'wb-btn', copy.wbAudioAutoNoise);
    btnCalibNoise.type = 'button';
    btnCalibNoise.addEventListener('click', async () => {
      if (!micActive || !analyser) { onToast?.(copy.wbAudioNeedMic); return; }
      const samples = await sampleLiveRms(1000);
      const res = analyzeNoiseFloorSamples(samples);
      chainState = { ...chainState, capture: normalizeCaptureConfig({ trimGain: res.recommendedTrimGain }, chainState.capture) };
      persistAndBroadcast();
      lastNoiseSummary = 'Floor ' + res.noiseFloorRms.toFixed(4) + ' · Gate ' + res.suggestedGate.toFixed(3) + ' · ' + res.quality;
      onToast?.(lastNoiseSummary);
      renderInto(pane, copy, lang);
    });

    const btnBroadcast = mkEl('button', 'wb-btn', copy.wbAudioSyncNow);
    btnBroadcast.type = 'button';
    btnBroadcast.id = 'btn-portal-audio-broadcast';
    btnBroadcast.addEventListener('click', () => {
      persistAndBroadcast();
      onToast?.(copy.wbAudioSyncedToast);
    });

    micActions.append(btnMic, btnCalibNoise, btnBroadcast);
    micCard.append(micActions);
    if (lastNoiseSummary) micCard.append(mkEl('p', 'portal-muted', lastNoiseSummary));
    frag.append(micCard);

    const calibWrap = mkEl('div', 'wb-audio-calib-slot');
    calibWrap.id = 'portal-audio-calib-slot';
    mountAudioCalibrationPanel(calibWrap, {
      lang,
      showRoomControl: true,
      appId: 'portal',
      appName: 'Sayr Audio Labs Portal',
      appVersion: '2.4.0',
      getFieldContext: () => ({
        audioContext: audioCtx,
        instrumentProfileId: selectedProfileId,
        lastNoiseSummary,
        midiScan
      }),
      getCaptureConfig: () => ({ ...chainState.capture }),
      setCaptureConfig: (patch) => {
        chainState = { ...chainState, capture: normalizeCaptureConfig(patch, chainState.capture) };
        persistAndBroadcast();
        return { ...chainState.capture };
      },
      applyCapturePreset: (presetId) => {
        const preset = CAPTURE_PRESETS[String(presetId || 'FLAT').toUpperCase()] || CAPTURE_PRESETS.FLAT;
        chainState = { ...chainState, capture: normalizeCaptureConfig(preset) };
        persistAndBroadcast();
        return { ...chainState.capture };
      },
      getMasterConfig: () => ({ ...chainState.master }),
      setMasterConfig: (patch) => {
        chainState = { ...chainState, master: normalizeMasterConfig(patch, chainState.master) };
        persistAndBroadcast();
        return { ...chainState.master };
      },
      applyMasterPreset: (presetId) => {
        const preset = MASTER_FX_PRESETS[String(presetId || 'STUDIO_BALANCED').toUpperCase()] || MASTER_FX_PRESETS.STUDIO_BALANCED;
        chainState = { ...chainState, master: normalizeMasterConfig(preset) };
        persistAndBroadcast();
        return { ...chainState.master };
      },
      isListening: () => micActive,
      calibrateNoiseFloor: async () => {
        if (!micActive || !analyser) return null;
        const samples = await sampleLiveRms(900);
        const res = analyzeNoiseFloorSamples(samples);
        chainState = { ...chainState, capture: normalizeCaptureConfig({ trimGain: res.recommendedTrimGain }, chainState.capture) };
        persistAndBroadcast();
        return res;
      },
      onCalibrationResult: (res) => {
        if (!res) return;
        lastNoiseSummary = 'Floor ' + Number(res.noiseFloorRms).toFixed(4) + ' · Gate ' + Number(res.suggestedGate).toFixed(3) + ' · ' + res.quality;
      },
      onNotify: (msg) => onToast?.(msg)
    });
    const det = calibWrap.querySelector('details');
    if (det) det.open = true;
    frag.append(calibWrap);

    const midiCard = mkEl('article', 'wb-card wb-audio-card');
    midiCard.append(mkEl('h3', 'wb-card-title', copy.wbMidiTitle));
    const midiActions = mkEl('div', 'wb-actions-row');
    const btnScanMidi = mkEl('button', 'wb-btn is-primary', copy.wbMidiScanBtn);
    btnScanMidi.type = 'button';
    btnScanMidi.id = 'btn-portal-midi-scan';
    btnScanMidi.addEventListener('click', async () => {
      if (!caps.hasWebMidi) {
        midiScan = { inputs: [], outputs: [], checked: true, error: copy.wbAudioUnavailable };
        renderInto(pane, copy, lang);
        return;
      }
      try {
        const access = await navigator.requestMIDIAccess({ sysex: false });
        const inputs = [...access.inputs.values()].map((p) => p.name || p.id);
        const outputs = [...access.outputs.values()].map((p) => p.name || p.id);
        midiScan = { inputs, outputs, checked: true, error: '' };
      } catch {
        midiScan = { inputs: [], outputs: [], checked: true, error: copy.wbMidiDenied };
      }
      renderInto(pane, copy, lang);
    });
    midiActions.append(btnScanMidi);
    midiCard.append(midiActions);

    if (midiScan.error) {
      midiCard.append(mkEl('p', 'portal-muted', midiScan.error));
    } else if (midiScan.checked) {
      const inTxt = copy.wbMidiInputs + ': ' + (midiScan.inputs.length ? midiScan.inputs.join(', ') : copy.wbMidiNone);
      const outTxt = copy.wbMidiOutputs + ': ' + (midiScan.outputs.length ? midiScan.outputs.join(', ') : copy.wbMidiNone);
      midiCard.append(mkEl('p', 'portal-muted', inTxt), mkEl('p', 'portal-muted', outTxt));
    } else {
      midiCard.append(mkEl('p', 'portal-muted', copy.wbMidiHint));
    }
    frag.append(midiCard);

    pane.replaceChildren(frag);
  }

  return { renderInto, stop: stopMicMonitor };
}
