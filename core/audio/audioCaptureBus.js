// @ts-check
/**
 * audioCaptureBus.js — Barramento Unico de Captura Acustica & DSP (sayr-core v2.6.0)
 * Centraliza:
 *  - Pre-condicionamento via audioSignalChain.js + perfis do instrumentAudioRegistry.js
 *  - Estimador YIN puro com interpolacao parabolica, protecao anti-NaN e suporte 16kHz HFP..96kHz
 *  - Analise espectral leve (RMS, pico, centroide zero-crossing)
 *  - Acoplamento paralelo de AudioWorklets ('sayr-yin-capture' e 'sayr-onset-detector') com fallback seguro
 */

import { createCaptureConditioner, normalizeCaptureConfig } from './audioSignalChain.js';
import { resolveInstrumentCaptureSettings } from './instrumentAudioRegistry.js';
import { attachLowLatencyWorklet } from './workletPitchBridge.js';
import { attachOnsetWorklet } from './workletOnsetBridge.js';

/**
 * Estimador fundamental YIN com interpolacao parabolica e blindagem anti-NaN/Infinity.
 * @param {Float32Array | number[]} buf
 * @param {number} sampleRate
 * @param {{ minFreqHz?: number, maxFreqHz?: number, rmsGate?: number, threshold?: number }} [opts]
 * @returns {{ freq: number | null, rms: number, peak: number, clarity: number }}
 */
export function estimatePitchYinCore(buf, sampleRate, opts = {}) {
  const n = buf && typeof buf.length === 'number' ? buf.length : 0;
  const sr = Number(sampleRate);
  if (n < 64 || !Number.isFinite(sr) || sr < 8000 || sr > 192000) {
    return { freq: null, rms: 0, peak: 0, clarity: 0 };
  }

  const minFreq = Math.max(20, Math.min(600, Number(opts.minFreqHz) || 34));
  const maxFreq = Math.max(minFreq + 40, Math.min(sr * 0.44, Number(opts.maxFreqHz) || 1480));
  const rmsGate = Math.max(0.0005, Math.min(0.5, Number(opts.rmsGate ?? 0.012)));
  const threshold = Math.max(0.05, Math.min(0.45, Number(opts.threshold ?? 0.14)));

  const clean = new Float32Array(n);
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    const raw = buf[i];
    const v = Number.isFinite(raw) ? raw : 0;
    clean[i] = v;
    sumSq += v * v;
    const a = v < 0 ? -v : v;
    if (a > peak) peak = a;
  }

  const rms = Math.sqrt(sumSq / n);
  if (!Number.isFinite(rms) || rms < rmsGate) {
    return { freq: null, rms: Number.isFinite(rms) ? rms : 0, peak, clarity: 0 };
  }

  const maxTau = Math.min(Math.floor(n / 2) - 2, Math.ceil(sr / minFreq));
  const minTau = Math.max(2, Math.floor(sr / maxFreq));
  if (maxTau <= minTau + 2) {
    return { freq: null, rms, peak, clarity: 0 };
  }

  const cmnd = new Float32Array(maxTau);
  cmnd[0] = 1;
  let runningSum = 0;
  const limit = n - maxTau;

  for (let tau = 1; tau < maxTau; tau += 1) {
    let s = 0;
    for (let i = 0; i < limit; i += 1) {
      const d = clean[i] - clean[i + tau];
      s += d * d;
    }
    runningSum += s;
    cmnd[tau] = runningSum > 0 ? (s * tau) / runningSum : 1;
  }

  let tauEstimate = -1;
  for (let tau = minTau; tau < maxTau - 1; tau += 1) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 < maxTau - 1 && cmnd[tau + 1] < cmnd[tau]) {
        tau += 1;
      }
      tauEstimate = tau;
      break;
    }
  }

  if (tauEstimate === -1) {
    return { freq: null, rms, peak, clarity: 0 };
  }

  const x0 = tauEstimate > 1 ? tauEstimate - 1 : tauEstimate;
  const x2 = tauEstimate + 1 < maxTau ? tauEstimate + 1 : tauEstimate;
  let betterTau = tauEstimate;
  if (x0 !== tauEstimate && x2 !== tauEstimate) {
    const s0 = cmnd[x0];
    const s1 = cmnd[tauEstimate];
    const s2 = cmnd[x2];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      betterTau = tauEstimate + (s2 - s0) / denom;
    }
  }

  const freq = sr / betterTau;
  if (!Number.isFinite(freq) || freq < minFreq || freq > maxFreq) {
    return { freq: null, rms, peak, clarity: 0 };
  }

  const clarity = Math.max(0, Math.min(1, 1 - cmnd[tauEstimate]));
  return { freq, rms, peak, clarity };
}

/**
 * Estima brilho espectral rapido via taxa de cruzamento por zero (Hz aproximado).
 * @param {Float32Array | number[]} buf
 * @param {number} sampleRate
 * @returns {number}
 */
export function computeSpectralCentroidHz(buf, sampleRate) {
  const n = buf && typeof buf.length === 'number' ? buf.length : 0;
  const sr = Number(sampleRate);
  if (n < 16 || !Number.isFinite(sr) || sr < 8000) return 0;
  let crossings = 0;
  let prev = Number.isFinite(buf[0]) ? buf[0] : 0;
  for (let i = 1; i < n; i += 1) {
    const cur = Number.isFinite(buf[i]) ? buf[i] : 0;
    if ((prev >= 0 && cur < 0) || (prev < 0 && cur >= 0)) crossings += 1;
    prev = cur;
  }
  return Math.round((crossings * sr) / (2 * n));
}

/**
 * Cria um barramento unificado de captura (conditioner + HPF/LPF Nyquist-safe + Analyser + Pitch/Onset Worklets).
 * @param {AudioContext} ctx
 * @param {{
 *   sourceNode: AudioNode,
 *   instrumentId?: string,
 *   captureConfig?: Record<string, any>,
 *   enablePitchWorklet?: boolean,
 *   enableOnsetWorklet?: boolean,
 *   bufferSize?: number,
 *   hopSize?: number,
 *   onPitchFrame?: (frame: { samples: Float32Array, rms: number, peak: number }) => void,
 *   onOnset?: (ev: { timeMs: number, energy: number, peak: number, flux: number }) => void
 * }} opts
 */
export async function createAudioCaptureBus(ctx, opts) {
  const sourceNode = opts?.sourceNode;
  if (!ctx || !sourceNode) {
    return {
      engine: 'unavailable',
      onsetEngine: 'unavailable',
      analyser: null,
      conditioner: null,
      settings: resolveInstrumentCaptureSettings(opts?.instrumentId || 'oud', 48000),
      getDiagnostics: () => ({ engine: 'unavailable', onsetEngine: 'unavailable', sampleRate: 0 }),
      dispose: () => {}
    };
  }

  const settings = resolveInstrumentCaptureSettings(opts.instrumentId || 'oud', ctx.sampleRate || 48000);
  const cfg = normalizeCaptureConfig(opts.captureConfig || { presetId: settings.presetId });
  const conditioner = createCaptureConditioner(ctx, cfg);

  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.value = settings.hpfHz;

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.value = settings.lpfHz;

  const analyser = ctx.createAnalyser();
  analyser.fftSize = Math.max(1024, Math.min(8192, Number(opts.bufferSize) || 4096));
  analyser.smoothingTimeConstant = 0;

  sourceNode.connect(conditioner.input);
  conditioner.output.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(analyser);

  let pitchHandle = { engine: 'analyser', node: null, dispose: () => {} };
  if (opts.enablePitchWorklet !== false) {
    pitchHandle = await attachLowLatencyWorklet(ctx, {
      sourceNode: lpf,
      bufferSize: analyser.fftSize,
      hopSize: Number(opts.hopSize) || 1024,
      onFrame: opts.onPitchFrame
    });
  }

  let onsetHandle = { engine: 'disabled', node: null, updateConfig: () => {}, dispose: () => {} };
  if (opts.enableOnsetWorklet) {
    onsetHandle = await attachOnsetWorklet(ctx, {
      sourceNode: conditioner.output,
      minEnergy: settings.suggestedGate,
      onOnset: opts.onOnset
    });
  }

  let disposed = false;

  return {
    engine: pitchHandle.engine,
    onsetEngine: onsetHandle.engine,
    analyser,
    conditioner,
    settings,
    updateOnsetConfig(patch) {
      if (!disposed) onsetHandle.updateConfig(patch);
    },
    getDiagnostics() {
      return {
        engine: pitchHandle.engine,
        onsetEngine: onsetHandle.engine,
        profileId: settings.profileId,
        sampleRate: ctx.sampleRate || 0,
        hpfHz: settings.hpfHz,
        lpfHz: settings.lpfHz,
        fftSize: analyser.fftSize,
        disposed
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      try { pitchHandle.dispose(); } catch {}
      try { onsetHandle.dispose(); } catch {}
      try { sourceNode.disconnect(conditioner.input); } catch {}
      try { conditioner.disconnect(); } catch {}
      try { hpf.disconnect(); } catch {}
      try { lpf.disconnect(); } catch {}
      try { analyser.disconnect(); } catch {}
    }
  };
}
