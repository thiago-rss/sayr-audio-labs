// @ts-check
/**
 * sayrDspEngine.js — Sayr DSP Engine Nivel 1 (Web Audio + AudioWorklet SSOT · sayr-core v2.6.0)
 * Consolida os 4 motores modulares guiados pelo instrumentAudioRegistry.js com contrato
 * desacoplado pronto para futura aceleracao WASM (Nivel 2) sem alterar a UI dos 5 estudios:
 *  1. plucked-waveguide (cordas dedilhadas + formantes de corpo)
 *  2. modal-percussion (peles e metais: D, T, K, P)
 *  3. harmonic-keyboard (banco aditivo de parciais alinhado a curva Plomp-Levelt)
 *  4. continuous-drone (formantes continuos com rampa suave e stop idempotente)
 */

import { getInstrumentAudioProfile } from './instrumentAudioRegistry.js';
import { createSampleAccurateClock } from './workletClockBridge.js';

export const SAYR_DSP_ENGINE_VERSION = '1.0.0';
export const SAYR_DSP_MODELS = Object.freeze([
  'plucked-waveguide',
  'modal-percussion',
  'harmonic-keyboard',
  'continuous-drone'
]);

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

class SayrDspEngine {
  constructor() {
    this.activeBackendId = 'webaudio-worklet-v1';
    /** @type {Map<string, Record<string, any>>} */
    this.backends = new Map([['webaudio-worklet-v1', { id: 'webaudio-worklet-v1', tier: 1, wasm: false }]]);
    /** @type {Set<() => void>} */
    this._activeStoppers = new Set();
    /** @type {Set<{ stop: () => void }>} */
    this._activeClocks = new Set();
    /** @type {WeakMap<AudioContext, AudioBuffer>} */
    this._noiseCache = new WeakMap();
  }

  registerBackend(id, impl) {
    const cleanId = String(id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!cleanId || !impl || typeof impl !== 'object') return false;
    this.backends.set(cleanId, { id: cleanId, ...impl });
    return true;
  }

  setActiveBackend(id) {
    const cleanId = String(id || '').trim().toLowerCase();
    if (!this.backends.has(cleanId)) return false;
    this.activeBackendId = cleanId;
    return true;
  }

  getInfo() {
    return {
      version: SAYR_DSP_ENGINE_VERSION,
      activeBackendId: this.activeBackendId,
      backends: Array.from(this.backends.keys()),
      models: [...SAYR_DSP_MODELS],
      activeVoices: this._activeStoppers.size,
      activeClocks: this._activeClocks.size
    };
  }

  _trackVoice(stopFn) {
    const wrapped = () => {
      this._activeStoppers.delete(wrapped);
      try { stopFn(); } catch {}
    };
    this._activeStoppers.add(wrapped);
    return wrapped;
  }

  _getNoiseBuffer(ctx) {
    if (this._noiseCache.has(ctx)) return this._noiseCache.get(ctx);
    const len = Math.max(1024, Math.floor((ctx.sampleRate || 48000) * 0.14));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate || 48000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) ch[i] = Math.random() * 2 - 1;
    this._noiseCache.set(ctx, buf);
    return buf;
  }

  /**
   * 1. Motor plucked-waveguide guiado pelo perfil de instrumento (Oud, Guitarra, Baixo, Qanun, Baglama).
   */
  playPluckedWaveguide(ctx, dest, opts = {}) {
    if (!ctx || !dest) return { stop: () => {}, model: 'plucked-waveguide' };
    const profile = getInstrumentAudioProfile(opts.profileId || 'oud');
    const freqHz = clamp(opts.freqHz, 24, 6000, 220);
    const durationSec = clamp(opts.durationSec, 0.08, 6.0, 1.15);
    const velocity = clamp(opts.velocity, 0.02, 1.0, 0.55);
    const brightness = clamp(opts.brightness, 0.2, 1.0, 0.72);
    const now = clamp(opts.time, 0, 1e9, ctx.currentTime || 0);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = profile.excitationModel === 'waveguide' ? 'sawtooth' : 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freqHz, now);
    osc2.frequency.setValueAtTime(freqHz * 2, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const maxCut = Math.min((ctx.sampleRate || 48000) * 0.42, freqHz * (2.5 + brightness * 6.5));
    filter.frequency.setValueAtTime(Math.max(220, maxCut), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(140, freqHz * 1.45), now + durationSec * 0.85);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity * 0.42, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0006, now + durationSec);

    const mix2 = ctx.createGain();
    mix2.gain.value = 0.22 * brightness;

    let tailNode = filter;
    const bodyNodes = [];
    if (profile.bodyFormants && profile.bodyFormants.length) {
      const f0 = profile.bodyFormants[0];
      const formant = ctx.createBiquadFilter();
      formant.type = 'peaking';
      formant.frequency.value = clamp(f0.freqHz, 60, 4800, 220);
      formant.Q.value = clamp(f0.q, 0.5, 8, 2.0);
      formant.gain.value = clamp(f0.gainDb, -12, 12, 2.0);
      tailNode.connect(formant);
      tailNode = formant;
      bodyNodes.push(formant);
    }

    osc1.connect(filter);
    osc2.connect(mix2);
    mix2.connect(filter);
    tailNode.connect(env);
    env.connect(dest);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.03);
    osc2.stop(now + durationSec + 0.03);

    const stop = this._trackVoice(() => {
      try { osc1.stop(); } catch {}
      try { osc2.stop(); } catch {}
      try { osc1.disconnect(); osc2.disconnect(); mix2.disconnect(); filter.disconnect(); env.disconnect(); } catch {}
      bodyNodes.forEach((n) => { try { n.disconnect(); } catch {} });
    });
    osc1.onended = () => this._activeStoppers.delete(stop);

    return { stop, model: 'plucked-waveguide', profileId: profile.id, freqHz };
  }

  /**
   * 2. Motor modal-percussion (D = Dum, T = Tak, K = Ka, P = Poly/Rim).
   */
  playModalPercussion(ctx, dest, opts = {}) {
    if (!ctx || !dest) return { stop: () => {}, model: 'modal-percussion' };
    const stroke = String(opts.stroke || 'D').toUpperCase();
    const velocity = clamp(opts.velocity, 0.02, 1.0, 0.5);
    const pitchMult = clamp(opts.pitchMult, 0.5, 2.0, 1.0);
    const now = clamp(opts.time, 0, 1e9, ctx.currentTime || 0);
    const nodes = [];

    if (stroke === 'D') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148 * pitchMult, now);
      osc.frequency.exponentialRampToValueAtTime(62 * pitchMult, now + 0.14);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(velocity * 0.55, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.28);
      nodes.push(osc, gain);
    } else {
      const src = ctx.createBufferSource();
      src.buffer = this._getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((stroke === 'K' ? 3200 : stroke === 'P' ? 1400 : 2350) * pitchMult, now);
      bp.Q.value = stroke === 'K' ? 2.0 : 3.2;
      const gain = ctx.createGain();
      const dur = stroke === 'K' ? 0.045 : 0.075;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(velocity * (stroke === 'K' ? 0.24 : 0.38), now + 0.0018);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      src.start(now);
      src.stop(now + dur + 0.015);
      nodes.push(src, bp, gain);
    }

    const stop = this._trackVoice(() => {
      nodes.forEach((n) => {
        try { if (typeof n.stop === 'function') n.stop(); } catch {}
        try { n.disconnect(); } catch {}
      });
    });

    return { stop, model: 'modal-percussion', stroke };
  }

  /**
   * 3. Motor harmonic-keyboard (banco aditivo de parciais alinhado a Plomp-Levelt).
   */
  playHarmonicKeyboard(ctx, dest, opts = {}) {
    if (!ctx || !dest) return { stop: () => {}, model: 'harmonic-keyboard' };
    const freqHz = clamp(opts.freqHz, 27.5, 4200, 261.6256);
    const durationSec = clamp(opts.durationSec, 0.08, 6.0, 1.0);
    const velocity = clamp(opts.velocity, 0.02, 1.0, 0.5);
    const now = clamp(opts.time, 0, 1e9, ctx.currentTime || 0);
    const weights = Array.isArray(opts.partials) && opts.partials.length
      ? opts.partials.slice(0, 8)
      : [1.0, 0.48, 0.26, 0.14, 0.08, 0.04];
    const nyquist = (ctx.sampleRate || 48000) * 0.44;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity * 0.32, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0006, now + durationSec);
    env.connect(dest);

    const oscs = [];
    const gains = [];
    for (let i = 0; i < weights.length; i += 1) {
      const f = freqHz * (i + 1);
      const w = clamp(weights[i], 0, 1, 0);
      if (f >= nyquist || w <= 0.001) continue;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.value = w * 0.45;
      osc.connect(g);
      g.connect(env);
      osc.start(now);
      osc.stop(now + durationSec + 0.03);
      oscs.push(osc);
      gains.push(g);
    }

    const stop = this._trackVoice(() => {
      oscs.forEach((o) => { try { o.stop(); o.disconnect(); } catch {} });
      gains.forEach((g) => { try { g.disconnect(); } catch {} });
      try { env.disconnect(); } catch {}
    });
    if (oscs[0]) oscs[0].onended = () => this._activeStoppers.delete(stop);

    return { stop, model: 'harmonic-keyboard', freqHz, partialCount: oscs.length };
  }

  /**
   * 4. Motor continuous-drone (formantes continuos com rampa suave e stop idempotente).
   */
  createContinuousDrone(ctx, dest, opts = {}) {
    if (!ctx || !dest) return { stop: () => {}, setFrequency: () => {}, model: 'continuous-drone' };
    const freqHz = clamp(opts.freqHz, 32, 1200, 130.8128);
    const fifthHz = clamp(opts.fifthHz, 48, 1800, freqHz * 1.5);
    const volume = clamp(opts.volume, 0.01, 0.6, 0.16);
    const now = ctx.currentTime || 0;

    const oscRoot = ctx.createOscillator();
    const oscFifth = ctx.createOscillator();
    oscRoot.type = 'sawtooth';
    oscFifth.type = 'triangle';
    oscRoot.frequency.setValueAtTime(freqHz, now);
    oscFifth.frequency.setValueAtTime(fifthHz, now);

    const formant = ctx.createBiquadFilter();
    formant.type = 'lowpass';
    formant.frequency.setValueAtTime(clamp(opts.formantHz, 180, 2600, freqHz * 4.2), now);
    formant.Q.value = 1.6;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(volume, now + 0.18);

    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.42;

    oscRoot.connect(formant);
    oscFifth.connect(fifthGain);
    fifthGain.connect(formant);
    formant.connect(master);
    master.connect(dest);

    oscRoot.start(now);
    oscFifth.start(now);

    let stopped = false;
    const stop = this._trackVoice(() => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime || 0;
      try {
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value || volume), t);
        master.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      } catch {}
      try { oscRoot.stop(t + 0.09); } catch {}
      try { oscFifth.stop(t + 0.09); } catch {}
    });

    return {
      model: 'continuous-drone',
      setFrequency(nextRootHz, nextFifthHz = nextRootHz * 1.5) {
        if (stopped) return;
        const t = ctx.currentTime || 0;
        const r = clamp(nextRootHz, 32, 1200, freqHz);
        const f = clamp(nextFifthHz, 48, 1800, r * 1.5);
        oscRoot.frequency.setTargetAtTime(r, t, 0.03);
        oscFifth.frequency.setTargetAtTime(f, t, 0.03);
      },
      stop
    };
  }

  createClock(ctx, opts = {}) {
    const clock = createSampleAccurateClock(ctx, opts);
    this._activeClocks.add(clock);
    const origDispose = clock.dispose.bind(clock);
    clock.dispose = () => {
      this._activeClocks.delete(clock);
      origDispose();
    };
    return clock;
  }

  panicStop() {
    for (const clock of Array.from(this._activeClocks)) {
      try { clock.stop(); } catch {}
    }
    for (const stopFn of Array.from(this._activeStoppers)) {
      try { stopFn(); } catch {}
    }
    this._activeStoppers.clear();
  }
}

export const sayrDspEngine = new SayrDspEngine();
