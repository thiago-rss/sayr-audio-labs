// @ts-check
/**
 * desktopNativeBridge.js — Ponte Unificada Áudio/MIDI Nativo (Tauri cpal/midir) + Web Desktop
 * Fase N1 · Zero-Build ESM · Strict CSP · 100% compatível com navegador aberto e Tauri v2
 */

export const AUDIO_HW_STORAGE_KEY = 'sayr_desktop_audio_hw_v1';
export const BUFFER_SIZES = Object.freeze([64, 128, 256, 512, 1024]);
export const SAMPLE_RATES = Object.freeze([44100, 48000, 96000]);

export const DEFAULT_AUDIO_HW_CONFIG = Object.freeze({
  inputDevice: 'default',
  outputDevice: 'default',
  midiInput: 'all',
  bufferFrames: 128,
  sampleRate: 48000,
  oscPort: 9000,
  oscListenPort: 9001
});

export function estimateRoundtripLatencyMs(bufferFrames = 128, sampleRate = 48000) {
  const buf = BUFFER_SIZES.includes(Number(bufferFrames)) ? Number(bufferFrames) : 128;
  const sr = SAMPLE_RATES.includes(Number(sampleRate)) ? Number(sampleRate) : 48000;
  return Math.round(((2 * buf) / sr) * 1000 * 100) / 100;
}

export function sanitizeAudioHardwareConfig(raw = {}) {
  const safeStr = (v, fb) => {
    const s = String(v ?? '').replace(/[<>]/g, '').trim().slice(0, 120);
    return s || fb;
  };
  const buf = Number(raw?.bufferFrames);
  const sr = Number(raw?.sampleRate);
  const port = Math.round(Number(raw?.oscPort));
  const listenPort = Math.round(Number(raw?.oscListenPort));
  return {
    inputDevice: safeStr(raw?.inputDevice, DEFAULT_AUDIO_HW_CONFIG.inputDevice),
    outputDevice: safeStr(raw?.outputDevice, DEFAULT_AUDIO_HW_CONFIG.outputDevice),
    midiInput: safeStr(raw?.midiInput, DEFAULT_AUDIO_HW_CONFIG.midiInput),
    bufferFrames: BUFFER_SIZES.includes(buf) ? buf : DEFAULT_AUDIO_HW_CONFIG.bufferFrames,
    sampleRate: SAMPLE_RATES.includes(sr) ? sr : DEFAULT_AUDIO_HW_CONFIG.sampleRate,
    oscPort: Number.isFinite(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_AUDIO_HW_CONFIG.oscPort,
    oscListenPort: Number.isFinite(listenPort) && listenPort >= 1024 && listenPort <= 65535 ? listenPort : DEFAULT_AUDIO_HW_CONFIG.oscListenPort
  };
}

export function loadAudioHardwareConfig(storage = globalThis?.localStorage) {
  try {
    const raw = storage?.getItem?.(AUDIO_HW_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_HW_CONFIG };
    return sanitizeAudioHardwareConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AUDIO_HW_CONFIG };
  }
}

export function saveAudioHardwareConfig(cfg, storage = globalThis?.localStorage) {
  const clean = sanitizeAudioHardwareConfig(cfg);
  try {
    storage?.setItem?.(AUDIO_HW_STORAGE_KEY, JSON.stringify(clean));
  } catch {}
  return clean;
}

function getTauriInvoke() {
  const fn = /** @type {any} */ (globalThis)?.__TAURI__?.core?.invoke;
  return typeof fn === 'function' ? fn : null;
}

export async function probeDesktopAudioMidiDevices() {
  const invoke = getTauriInvoke();
  if (invoke) {
    try {
      const native = await invoke('sayr_list_native_devices', {});
      if (native && typeof native === 'object' && native.native_audio_compiled) {
        return {
          backend: native.backend || 'cpal+midir',
          nativeAudioCompiled: true,
          audioInputs: Array.isArray(native.audio_inputs) ? native.audio_inputs : [],
          audioOutputs: Array.isArray(native.audio_outputs) ? native.audio_outputs : [],
          midiInputs: Array.isArray(native.midi_inputs) ? native.midi_inputs : [],
          midiOutputs: Array.isArray(native.midi_outputs) ? native.midi_outputs : []
        };
      }
    } catch {}
  }

  /** @type {string[]} */
  const audioInputs = [];
  /** @type {string[]} */
  const audioOutputs = [];
  /** @type {string[]} */
  const midiInputs = [];
  /** @type {string[]} */
  const midiOutputs = [];

  try {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices();
      devices.forEach((d, idx) => {
        if (d.kind === 'audioinput') {
          audioInputs.push(d.label || `Audio Input ${idx + 1}`);
        } else if (d.kind === 'audiooutput') {
          audioOutputs.push(d.label || `Audio Output ${idx + 1}`);
        }
      });
    }
  } catch {}

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function') {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      access.inputs.forEach((inp) => {
        if (inp.name) midiInputs.push(inp.name);
      });
      access.outputs.forEach((out) => {
        if (out.name) midiOutputs.push(out.name);
      });
    }
  } catch {}

  return {
    backend: invoke ? 'tauri-webview' : 'web-desktop',
    nativeAudioCompiled: false,
    audioInputs,
    audioOutputs,
    midiInputs,
    midiOutputs
  };
}

export async function applyDesktopAudioConfig(cfg) {
  const clean = saveAudioHardwareConfig(cfg);
  const invoke = getTauriInvoke();
  if (invoke) {
    try {
      const res = await invoke('sayr_apply_audio_config', {
        config: {
          input_device: clean.inputDevice,
          output_device: clean.outputDevice,
          midi_input: clean.midiInput,
          buffer_frames: clean.bufferFrames,
          sample_rate: clean.sampleRate,
          osc_port: clean.oscPort
        }
      });
      if (res && typeof res === 'object') {
        return {
          ...clean,
          backend: res.backend || 'cpal+midir',
          roundtripMs: Number(res.roundtrip_ms) || estimateRoundtripLatencyMs(clean.bufferFrames, clean.sampleRate)
        };
      }
    } catch {}
  }
  return {
    ...clean,
    backend: invoke ? 'tauri-webview' : 'web-desktop',
    roundtripMs: estimateRoundtripLatencyMs(clean.bufferFrames, clean.sampleRate)
  };
}
