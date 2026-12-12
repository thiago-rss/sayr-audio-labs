// @ts-check
/**
 * audioSignalChain.js — Cadeia Universal de Captura, Auto-Calibração & Rack Master
 * Sayr Audio Labs · Zero dependências externas, zero JSON.parse, CSP-safe.
 */

import { resolveInstrumentCaptureSettings } from "./instrumentAudioRegistry.js";

export const SIGNAL_CHAIN_STORAGE_KEY = "sayr_audio_signal_chain_v1";
const SYNC_CHANNEL_NAME = "sayr-audio-labs-sync";

/**
 * @typedef {{
 *   presetId: "FLAT" | "ACOUSTIC_MIC" | "PIEZO_DI" | "ELECTRIC_DI" | "VOCAL_AIR",
 *   trimGain: number,
 *   hpfHz: number,
 *   lpfHz: number,
 *   eqLowDb: number,
 *   eqMidDb: number,
 *   eqHighDb: number,
 *   compressorEnabled: boolean
 * }} CaptureChainConfig
 */

/**
 * @typedef {{
 *   presetId: "STUDIO_BALANCED" | "WARM_WOOD" | "STAGE_CLARITY" | "DRY_MONITOR",
 *   outputGain: number,
 *   eqLowDb: number,
 *   eqMidDb: number,
 *   eqHighDb: number,
 *   roomMix: number,
 *   limiterEnabled: boolean
 * }} MasterRackConfig
 */

/** @type {Readonly<Record<CaptureChainConfig["presetId"], Readonly<CaptureChainConfig>>>} */
export const CAPTURE_PRESETS = Object.freeze({
  FLAT: Object.freeze({
    presetId: "FLAT",
    trimGain: 1.0,
    hpfHz: 32,
    lpfHz: 4800,
    eqLowDb: 0,
    eqMidDb: 0,
    eqHighDb: 0,
    compressorEnabled: true
  }),
  ACOUSTIC_MIC: Object.freeze({
    presetId: "ACOUSTIC_MIC",
    trimGain: 1.15,
    hpfHz: 55,
    lpfHz: 3600,
    eqLowDb: -2.0,
    eqMidDb: 1.5,
    eqHighDb: 1.0,
    compressorEnabled: true
  }),
  PIEZO_DI: Object.freeze({
    presetId: "PIEZO_DI",
    trimGain: 1.35,
    hpfHz: 52,
    lpfHz: 2600,
    eqLowDb: 2.0,
    eqMidDb: -1.5,
    eqHighDb: -4.5,
    compressorEnabled: true
  }),
  ELECTRIC_DI: Object.freeze({
    presetId: "ELECTRIC_DI",
    trimGain: 1.25,
    hpfHz: 32,
    lpfHz: 2200,
    eqLowDb: 1.5,
    eqMidDb: 1.0,
    eqHighDb: -2.5,
    compressorEnabled: true
  }),
  VOCAL_AIR: Object.freeze({
    presetId: "VOCAL_AIR",
    trimGain: 1.10,
    hpfHz: 85,
    lpfHz: 4400,
    eqLowDb: -2.5,
    eqMidDb: 2.0,
    eqHighDb: 1.5,
    compressorEnabled: true
  })
});

/** @type {Readonly<Record<MasterRackConfig["presetId"], Readonly<MasterRackConfig>>>} */
export const MASTER_FX_PRESETS = Object.freeze({
  STUDIO_BALANCED: Object.freeze({
    presetId: "STUDIO_BALANCED",
    outputGain: 1.0,
    eqLowDb: 0,
    eqMidDb: 0,
    eqHighDb: 0,
    roomMix: 0.18,
    limiterEnabled: true
  }),
  WARM_WOOD: Object.freeze({
    presetId: "WARM_WOOD",
    outputGain: 1.0,
    eqLowDb: 2.0,
    eqMidDb: 0.5,
    eqHighDb: -2.0,
    roomMix: 0.26,
    limiterEnabled: true
  }),
  STAGE_CLARITY: Object.freeze({
    presetId: "STAGE_CLARITY",
    outputGain: 1.02,
    eqLowDb: -1.5,
    eqMidDb: 2.0,
    eqHighDb: 1.5,
    roomMix: 0.08,
    limiterEnabled: true
  }),
  DRY_MONITOR: Object.freeze({
    presetId: "DRY_MONITOR",
    outputGain: 1.0,
    eqLowDb: 0,
    eqMidDb: 0,
    eqHighDb: 0,
    roomMix: 0,
    limiterEnabled: true
  })
});

/**
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 */
function clampRange(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * @param {Partial<CaptureChainConfig>} [patch]
 * @param {CaptureChainConfig} [base]
 * @returns {CaptureChainConfig}
 */
export function normalizeCaptureConfig(patch = {}, base = CAPTURE_PRESETS.FLAT) {
  const rawPreset = String(patch?.presetId || base?.presetId || "FLAT").toUpperCase();
  const presetId = /** @type {CaptureChainConfig["presetId"]} */ (
    Object.prototype.hasOwnProperty.call(CAPTURE_PRESETS, rawPreset) ? rawPreset : "FLAT"
  );
  return {
    presetId,
    trimGain: Number(clampRange(patch?.trimGain ?? base.trimGain, 0.25, 4.0, 1.0).toFixed(2)),
    hpfHz: Math.round(clampRange(patch?.hpfHz ?? base.hpfHz, 24, 300, 32)),
    lpfHz: Math.round(clampRange(patch?.lpfHz ?? base.lpfHz, 600, 12000, 4800)),
    eqLowDb: Number(clampRange(patch?.eqLowDb ?? base.eqLowDb, -12, 12, 0).toFixed(1)),
    eqMidDb: Number(clampRange(patch?.eqMidDb ?? base.eqMidDb, -12, 12, 0).toFixed(1)),
    eqHighDb: Number(clampRange(patch?.eqHighDb ?? base.eqHighDb, -12, 12, 0).toFixed(1)),
    compressorEnabled: patch?.compressorEnabled !== undefined ? Boolean(patch.compressorEnabled) : Boolean(base.compressorEnabled)
  };
}

/**
 * @param {Partial<MasterRackConfig>} [patch]
 * @param {MasterRackConfig} [base]
 * @returns {MasterRackConfig}
 */
export function normalizeMasterConfig(patch = {}, base = MASTER_FX_PRESETS.STUDIO_BALANCED) {
  const rawPreset = String(patch?.presetId || base?.presetId || "STUDIO_BALANCED").toUpperCase();
  const presetId = /** @type {MasterRackConfig["presetId"]} */ (
    Object.prototype.hasOwnProperty.call(MASTER_FX_PRESETS, rawPreset) ? rawPreset : "STUDIO_BALANCED"
  );
  return {
    presetId,
    outputGain: Number(clampRange(patch?.outputGain ?? base.outputGain, 0.2, 1.25, 1.0).toFixed(2)),
    eqLowDb: Number(clampRange(patch?.eqLowDb ?? base.eqLowDb, -12, 12, 0).toFixed(1)),
    eqMidDb: Number(clampRange(patch?.eqMidDb ?? base.eqMidDb, -12, 12, 0).toFixed(1)),
    eqHighDb: Number(clampRange(patch?.eqHighDb ?? base.eqHighDb, -12, 12, 0).toFixed(1)),
    roomMix: Number(clampRange(patch?.roomMix ?? base.roomMix, 0, 0.65, 0.18).toFixed(2)),
    limiterEnabled: patch?.limiterEnabled !== undefined ? Boolean(patch.limiterEnabled) : Boolean(base.limiterEnabled)
  };
}

/**
 * Serialização plana determinística (zero JSON.parse, imune a Prototype Pollution).
 * @param {{ capture: CaptureChainConfig, master: MasterRackConfig }} state
 * @returns {string}
 */
export function serializeSignalChainState(state) {
  const c = normalizeCaptureConfig(state?.capture);
  const m = normalizeMasterConfig(state?.master);
  return [
    "v=1",
    `cp=${c.presetId}`,
    `cg=${c.trimGain}`,
    `ch=${c.hpfHz}`,
    `cl=${c.lpfHz}`,
    `cL=${c.eqLowDb}`,
    `cM=${c.eqMidDb}`,
    `cH=${c.eqHighDb}`,
    `cc=${c.compressorEnabled ? 1 : 0}`,
    `mp=${m.presetId}`,
    `mg=${m.outputGain}`,
    `mL=${m.eqLowDb}`,
    `mM=${m.eqMidDb}`,
    `mH=${m.eqHighDb}`,
    `mr=${m.roomMix}`,
    `ml=${m.limiterEnabled ? 1 : 0}`
  ].join(";");
}

/**
 * Parser determinístico da serialização plana (zero JSON.parse).
 * @param {string} raw
 * @returns {{ capture: CaptureChainConfig, master: MasterRackConfig }}
 */
export function parseSignalChainState(raw) {
  /** @type {Record<string, string>} */
  const kv = Object.create(null);
  if (typeof raw === "string" && raw.length > 0 && raw.length < 1024) {
    for (const part of raw.split(";")) {
      const eqIdx = part.indexOf("=");
      if (eqIdx <= 0) continue;
      const k = part.slice(0, eqIdx).trim();
      const v = part.slice(eqIdx + 1).trim();
      if (/^[A-Za-z0-9_]{1,4}$/.test(k) && v.length <= 32) {
        kv[k] = v;
      }
    }
  }
  return {
    capture: normalizeCaptureConfig({
      presetId: /** @type {any} */ (kv.cp),
      trimGain: kv.cg !== undefined ? Number(kv.cg) : undefined,
      hpfHz: kv.ch !== undefined ? Number(kv.ch) : undefined,
      lpfHz: kv.cl !== undefined ? Number(kv.cl) : undefined,
      eqLowDb: kv.cL !== undefined ? Number(kv.cL) : undefined,
      eqMidDb: kv.cM !== undefined ? Number(kv.cM) : undefined,
      eqHighDb: kv.cH !== undefined ? Number(kv.cH) : undefined,
      compressorEnabled: kv.cc !== undefined ? kv.cc === "1" : undefined
    }),
    master: normalizeMasterConfig({
      presetId: /** @type {any} */ (kv.mp),
      outputGain: kv.mg !== undefined ? Number(kv.mg) : undefined,
      eqLowDb: kv.mL !== undefined ? Number(kv.mL) : undefined,
      eqMidDb: kv.mM !== undefined ? Number(kv.mM) : undefined,
      eqHighDb: kv.mH !== undefined ? Number(kv.mH) : undefined,
      roomMix: kv.mr !== undefined ? Number(kv.mr) : undefined,
      limiterEnabled: kv.ml !== undefined ? kv.ml === "1" : undefined
    })
  };
}

/**
 * @returns {{ capture: CaptureChainConfig, master: MasterRackConfig }}
 */
export function loadSavedSignalChainState() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(SIGNAL_CHAIN_STORAGE_KEY);
      if (raw) return parseSignalChainState(raw);
    }
  } catch {}
  return {
    capture: normalizeCaptureConfig(),
    master: normalizeMasterConfig()
  };
}

/**
 * @param {{ capture: CaptureChainConfig, master: MasterRackConfig }} state
 * @param {{ broadcast?: boolean }} [opts]
 */
export function saveSignalChainState(state, opts = {}) {
  const serialized = serializeSignalChainState(state);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(SIGNAL_CHAIN_STORAGE_KEY, serialized);
    }
  } catch {}
  if (opts.broadcast && typeof BroadcastChannel === "function") {
    try {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type: "SAYR_AUDIO_CHAIN_SYNC", payload: serialized });
      ch.close();
    } catch {}
  }
  return parseSignalChainState(serialized);
}

/**
 * Analisa uma série de leituras RMS do ambiente/interface e calcula Noise Gate + Trim recomendados.
 * @param {number[]} rmsSamples
 */
export function analyzeNoiseFloorSamples(rmsSamples) {
  const clean = Array.isArray(rmsSamples)
    ? rmsSamples.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v >= 0 && v <= 2.0).sort((a, b) => a - b)
    : [];
  if (clean.length === 0) {
    return {
      noiseFloorRms: 0.002,
      p90Rms: 0.003,
      peakRms: 0.004,
      suggestedGate: 0.008,
      recommendedTrimGain: 1.0,
      quality: /** @type {"SILENT" | "CLEAN" | "NOISY" | "HOT_CLIP"} */ ("CLEAN")
    };
  }
  const median = clean[Math.floor(clean.length * 0.5)];
  const p90 = clean[Math.min(clean.length - 1, Math.floor(clean.length * 0.9))];
  const peak = clean[clean.length - 1];

  const rawGate = Math.max(0.004, p90 * 1.9 + 0.0025);
  const suggestedGate = Number(clampRange(rawGate, 0.004, 0.055, 0.008).toFixed(4));

  /** @type {"SILENT" | "CLEAN" | "NOISY" | "HOT_CLIP"} */
  let quality = "CLEAN";
  let recommendedTrimGain = 1.0;

  if (peak >= 0.45 || p90 >= 0.14) {
    quality = "HOT_CLIP";
    recommendedTrimGain = 0.65;
  } else if (p90 >= 0.022) {
    quality = "NOISY";
    recommendedTrimGain = 0.85;
  } else if (p90 <= 0.0012) {
    quality = "SILENT";
    recommendedTrimGain = 1.35;
  }

  return {
    noiseFloorRms: Number(median.toFixed(5)),
    p90Rms: Number(p90.toFixed(5)),
    peakRms: Number(peak.toFixed(5)),
    suggestedGate,
    recommendedTrimGain,
    quality
  };
}

/**
 * Mede o piso de ruído ambiente ao vivo a partir de um AnalyserNode ativo.
 * @param {AnalyserNode | null} analyserNode
 * @param {{ durationMs?: number, intervalMs?: number }} [opts]
 */
export async function runLiveNoiseFloorCalibration(analyserNode, opts = {}) {
  if (!analyserNode || typeof analyserNode.getFloatTimeDomainData !== "function") {
    return analyzeNoiseFloorSamples([]);
  }
  const durationMs = Math.round(clampRange(opts.durationMs ?? 750, 200, 3000, 750));
  const intervalMs = Math.round(clampRange(opts.intervalMs ?? 40, 20, 120, 40));
  const buf = new Float32Array(analyserNode.fftSize || 2048);
  /** @type {number[]} */
  const samples = [];
  const deadline = Date.now() + durationMs;

  while (Date.now() < deadline) {
    analyserNode.getFloatTimeDomainData(buf);
    let sumSq = 0;
    for (let i = 0; i < buf.length; i++) sumSq += buf[i] * buf[i];
    samples.push(Math.sqrt(sumSq / buf.length));
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return analyzeNoiseFloorSamples(samples);
}

/**
 * Gera uma resposta ao impulso estéreo decorrelacionada e leve para o Room universal.
 * @param {BaseAudioContext} ctx
 * @param {number} [durationSec=1.35]
 * @param {number} [decay=2.8]
 */
function createProceduralRoomImpulse(ctx, durationSec = 1.35, decay = 2.8) {
  const sr = ctx.sampleRate || 48000;
  const len = Math.max(256, Math.floor(sr * durationSec));
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let seed = ch === 0 ? 1337 : 7919;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 1073741823.5) - 1;
      const env = Math.pow(1 - i / len, decay);
      lp = lp * 0.62 + white * 0.38;
      data[i] = lp * env * 0.65;
    }
  }
  return buf;
}

/**
 * Cadeia universal de condicionamento de captura Web Audio:
 * input(trimGain) -> hpf -> eqLow -> eqMid -> eqHigh -> lpf -> compressor -> output
 * @param {AudioContext} ctx
 * @param {Partial<CaptureChainConfig>} [initialConfig]
 */
export function createCaptureConditioner(ctx, initialConfig) {
  let config = normalizeCaptureConfig(initialConfig);
  const nyquistSafe = Math.floor((ctx.sampleRate || 48000) * 0.44);

  const trimGain = ctx.createGain();
  const hpf = ctx.createBiquadFilter();
  hpf.type = "highpass";
  hpf.Q.value = 0.707;

  const eqLow = ctx.createBiquadFilter();
  eqLow.type = "lowshelf";
  eqLow.frequency.value = 140;

  const eqMid = ctx.createBiquadFilter();
  eqMid.type = "peaking";
  eqMid.frequency.value = 950;
  eqMid.Q.value = 1.1;

  const eqHigh = ctx.createBiquadFilter();
  eqHigh.type = "highshelf";
  eqHigh.frequency.value = 3200;

  const lpf = ctx.createBiquadFilter();
  lpf.type = "lowpass";
  lpf.Q.value = 0.707;

  const compressor = ctx.createDynamicsCompressor();
  compressor.attack.value = 0.008;
  compressor.release.value = 0.14;
  compressor.knee.value = 14;

  trimGain.connect(hpf);
  hpf.connect(eqLow);
  eqLow.connect(eqMid);
  eqMid.connect(eqHigh);
  eqHigh.connect(lpf);
  lpf.connect(compressor);

  /**
   * @param {Partial<CaptureChainConfig>} [patch]
   */
  function applyConfig(patch = {}) {
    config = normalizeCaptureConfig(patch, config);
    const now = ctx.currentTime;
    const safeLpf = Math.max(500, Math.min(config.lpfHz, nyquistSafe));
    const safeHpf = Math.max(24, Math.min(config.hpfHz, Math.floor(safeLpf * 0.25)));
    trimGain.gain.setTargetAtTime(config.trimGain, now, 0.015);
    hpf.frequency.setTargetAtTime(safeHpf, now, 0.015);
    lpf.frequency.setTargetAtTime(safeLpf, now, 0.015);
    eqLow.gain.setTargetAtTime(config.eqLowDb, now, 0.015);
    eqMid.gain.setTargetAtTime(config.eqMidDb, now, 0.015);
    eqHigh.gain.setTargetAtTime(config.eqHighDb, now, 0.015);
    compressor.threshold.setTargetAtTime(config.compressorEnabled ? -14 : 0, now, 0.02);
    compressor.ratio.setTargetAtTime(config.compressorEnabled ? 3.2 : 1.0, now, 0.02);
    return { ...config };
  }

  /** @param {CaptureChainConfig["presetId"]} presetId */
  function applyPreset(presetId) {
    const key = /** @type {CaptureChainConfig["presetId"]} */ (String(presetId || "FLAT").toUpperCase());
    const preset = CAPTURE_PRESETS[key] || CAPTURE_PRESETS.FLAT;
    return applyConfig(preset);
  }

  /** @param {string} instrumentId */
  function applyInstrumentProfile(instrumentId) {
    const resolved = resolveInstrumentCaptureSettings(instrumentId, ctx.sampleRate || 48000);
    return applyConfig({
      presetId: resolved.presetId,
      hpfHz: resolved.hpfHz,
      lpfHz: resolved.lpfHz,
      eqLowDb: resolved.eqLowDb,
      eqMidDb: resolved.eqMidDb,
      eqHighDb: resolved.eqHighDb
    });
  }

  function disconnect() {
    for (const node of [trimGain, hpf, eqLow, eqMid, eqHigh, lpf, compressor]) {
      try { node.disconnect(); } catch {}
    }
  }

  applyConfig(config);

  return {
    input: trimGain,
    output: compressor,
    applyConfig,
    applyPreset,
    applyInstrumentProfile,
    getConfig: () => ({ ...config }),
    disconnect
  };
}

/**
 * Rack universal de saída master Web Audio:
 * input -> eqLow -> eqMid -> eqHigh -> [dry + optional room] -> [optional limiter] -> outputGain -> output
 * @param {AudioContext} ctx
 * @param {Partial<MasterRackConfig>} [initialConfig]
 * @param {{ includeRoom?: boolean, includeLimiter?: boolean }} [options]
 */
export function createMasterOutputRack(ctx, initialConfig, options = {}) {
  let config = normalizeMasterConfig(initialConfig);
  const includeRoom = options.includeRoom !== false;
  const includeLimiter = options.includeLimiter !== false;

  const input = ctx.createGain();
  const eqLow = ctx.createBiquadFilter();
  eqLow.type = "lowshelf";
  eqLow.frequency.value = 140;

  const eqMid = ctx.createBiquadFilter();
  eqMid.type = "peaking";
  eqMid.frequency.value = 1050;
  eqMid.Q.value = 1.0;

  const eqHigh = ctx.createBiquadFilter();
  eqHigh.type = "highshelf";
  eqHigh.frequency.value = 3600;

  const dryGain = ctx.createGain();
  const mixBus = ctx.createGain();
  const outputGain = ctx.createGain();

  /** @type {ConvolverNode | null} */
  let convolver = null;
  /** @type {GainNode | null} */
  let wetGain = null;
  /** @type {DynamicsCompressorNode | null} */
  let limiter = null;

  input.connect(eqLow);
  eqLow.connect(eqMid);
  eqMid.connect(eqHigh);
  eqHigh.connect(dryGain);
  dryGain.connect(mixBus);

  if (includeRoom && typeof ctx.createConvolver === "function") {
    convolver = ctx.createConvolver();
    convolver.buffer = createProceduralRoomImpulse(ctx);
    wetGain = ctx.createGain();
    eqHigh.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(mixBus);
  }

  if (includeLimiter && typeof ctx.createDynamicsCompressor === "function") {
    limiter = ctx.createDynamicsCompressor();
    limiter.knee.value = 10;
    limiter.attack.value = 0.008;
    limiter.release.value = 0.16;
    mixBus.connect(limiter);
    limiter.connect(outputGain);
  } else {
    mixBus.connect(outputGain);
  }

  /**
   * @param {Partial<MasterRackConfig>} [patch]
   */
  function applyConfig(patch = {}) {
    config = normalizeMasterConfig(patch, config);
    const now = ctx.currentTime;
    eqLow.gain.setTargetAtTime(config.eqLowDb, now, 0.02);
    eqMid.gain.setTargetAtTime(config.eqMidDb, now, 0.02);
    eqHigh.gain.setTargetAtTime(config.eqHighDb, now, 0.02);
    outputGain.gain.setTargetAtTime(config.outputGain, now, 0.02);
    if (wetGain) {
      wetGain.gain.setTargetAtTime(config.roomMix, now, 0.03);
      dryGain.gain.setTargetAtTime(1.0 - config.roomMix * 0.25, now, 0.03);
    } else {
      dryGain.gain.setTargetAtTime(1.0, now, 0.02);
    }
    if (limiter) {
      limiter.threshold.setTargetAtTime(config.limiterEnabled ? -6 : 0, now, 0.02);
      limiter.ratio.setTargetAtTime(config.limiterEnabled ? 4.0 : 1.0, now, 0.02);
    }
    return { ...config };
  }

  /** @param {MasterRackConfig["presetId"]} presetId */
  function applyPreset(presetId) {
    const key = /** @type {MasterRackConfig["presetId"]} */ (String(presetId || "STUDIO_BALANCED").toUpperCase());
    const preset = MASTER_FX_PRESETS[key] || MASTER_FX_PRESETS.STUDIO_BALANCED;
    return applyConfig(preset);
  }

  function disconnect() {
    for (const node of [input, eqLow, eqMid, eqHigh, dryGain, mixBus, outputGain, convolver, wetGain, limiter]) {
      if (!node) continue;
      try { node.disconnect(); } catch {}
    }
  }

  applyConfig(config);

  return {
    input,
    output: outputGain,
    applyConfig,
    applyPreset,
    getConfig: () => ({ ...config }),
    disconnect
  };
}
