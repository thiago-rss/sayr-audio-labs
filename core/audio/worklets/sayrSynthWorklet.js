/**
 * sayrSynthWorklet.js — Sintese Fisica Karplus-Strong Microtonal Zero-GC (sayr-core v2.18.0)
 * Motor de corda pincada (8 vozes polifonicas) + drone harmonico 3:2 na audio thread.
 * 100% offline-first, zero dependencias externas, deterministico (PRNG LCG fixo para excitacao).
 */

const MAX_VOICES = 8;
const MAX_DELAY_SAMPLES = 4096;

class SayrPluckVoice {
  constructor() {
    this.buf = new Float32Array(MAX_DELAY_SAMPLES);
    this.active = false;
    this.length = 256;
    this.index = 0;
    this.damping = 0.994;
    this.brightness = 0.5;
    this.gain = 0.7;
    this.lpState = 0;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.age = 0;
    this.energy = 0;
  }

  trigger(freqHz, velocity, damping, brightness, sampleRate, prngSeed) {
    const clampedFreq = Math.max(27.5, Math.min(4186, Number(freqHz) || 220));
    const len = Math.max(16, Math.min(MAX_DELAY_SAMPLES - 1, Math.round(sampleRate / clampedFreq)));
    this.length = len;
    this.index = 0;
    this.damping = Math.max(0.95, Math.min(0.9992, Number(damping) || 0.994));
    this.brightness = Math.max(0.1, Math.min(0.9, Number(brightness) || 0.55));
    this.gain = Math.max(0.05, Math.min(1.0, Number(velocity) || 0.8));
    this.lpState = 0;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.age = 0;
    this.energy = 1.0;

    let seed = (prngSeed >>> 0) || 0x9e3779b9;
    let mean = 0;
    for (let i = 0; i < len; i += 1) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const white = ((seed / 0xffffffff) * 2 - 1);
      // Envoltorio suave de palheta (Risha/dedo) para reduzir transiente duro
      const env = Math.sin((Math.PI * i) / len);
      const val = white * (0.45 + 0.55 * env);
      this.buf[i] = val;
      mean += val;
    }
    mean /= len;
    for (let i = 0; i < len; i += 1) {
      this.buf[i] -= mean;
    }
    this.active = true;
  }

  nextSample() {
    if (!this.active) return 0;
    const i = this.index;
    const nextIdx = (i + 1) >= this.length ? 0 : (i + 1);
    const s0 = this.buf[i];
    const s1 = this.buf[nextIdx];
    const avg = (s0 * this.brightness) + (s1 * (1 - this.brightness));
    const filtered = this.damping * (0.5 * avg + 0.5 * this.lpState);
    this.lpState = filtered;
    this.buf[i] = filtered;
    this.index = nextIdx;

    // Filtro DC-blocker (evita deriva em graves profundos / Oud / BassLab)
    const y = s0 - this.dcX1 + 0.995 * this.dcY1;
    this.dcX1 = s0;
    this.dcY1 = y;

    this.age += 1;
    this.energy = 0.999 * this.energy + 0.001 * Math.abs(y);
    if (this.age > 2400 && this.energy < 1e-4) {
      this.active = false;
    }
    return y * this.gain;
  }
}

export class SayrSynthKernel {
  constructor(sampleRate = 48000) {
    this.sampleRate = sampleRate;
    this.voices = Array.from({ length: MAX_VOICES }, () => new SayrPluckVoice());
    this.voiceCursor = 0;
    this.prngCounter = 1;
    this.droneActive = false;
    this.droneFreq = 110;
    this.droneGain = 0.14;
    this.dronePhase1 = 0;
    this.dronePhase2 = 0;
  }

  noteOn({ freqHz = 220, velocity = 0.8, damping = 0.994, brightness = 0.55 } = {}) {
    let target = this.voices.find((v) => !v.active);
    if (!target) {
      target = this.voices[this.voiceCursor];
      this.voiceCursor = (this.voiceCursor + 1) % MAX_VOICES;
    }
    this.prngCounter = (this.prngCounter + 1) >>> 0;
    target.trigger(freqHz, velocity, damping, brightness, this.sampleRate, 0x243f6a88 ^ (this.prngCounter * 2654435761));
  }

  setDrone({ active = false, freqHz = 110, gain = 0.14 } = {}) {
    this.droneActive = Boolean(active);
    this.droneFreq = Math.max(32, Math.min(880, Number(freqHz) || 110));
    this.droneGain = Math.max(0, Math.min(0.4, Number(gain) || 0.14));
  }

  panic() {
    for (let i = 0; i < MAX_VOICES; i += 1) {
      this.voices[i].active = false;
    }
    this.droneActive = false;
  }

  renderBlock(outL, outR) {
    const frames = outL.length;
    const invSr = 1 / this.sampleRate;
    const twoPi = Math.PI * 2;

    for (let n = 0; n < frames; n += 1) {
      let mixL = 0;
      let mixR = 0;
      for (let v = 0; v < MAX_VOICES; v += 1) {
        if (!this.voices[v].active) continue;
        const s = this.voices[v].nextSample();
        const pan = 0.42 + (v / (MAX_VOICES - 1)) * 0.16;
        mixL += s * (1 - pan);
        mixR += s * pan;
      }

      if (this.droneActive && this.droneGain > 0) {
        const d1 = Math.sin(this.dronePhase1) * 0.65 + Math.sin(this.dronePhase1 * 2) * 0.2;
        const d2 = Math.sin(this.dronePhase2) * 0.35;
        const drone = (d1 + d2) * this.droneGain;
        mixL += drone;
        mixR += drone;
        this.dronePhase1 = (this.dronePhase1 + twoPi * this.droneFreq * invSr) % twoPi;
        this.dronePhase2 = (this.dronePhase2 + twoPi * (this.droneFreq * 1.5) * invSr) % twoPi;
      }

      // Soft clip tanh-like mantendo [-1, 1] sem alocacoes
      outL[n] = Math.tanh(mixL * 0.85);
      if (outR) outR[n] = Math.tanh(mixR * 0.85);
    }
  }
}

if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  class SayrSynthWorkletProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.kernel = new SayrSynthKernel(sampleRate);
      this.port.onmessage = (ev) => {
        const msg = ev.data || {};
        if (msg.type === 'noteOn') this.kernel.noteOn(msg);
        else if (msg.type === 'drone') this.kernel.setDrone(msg);
        else if (msg.type === 'panic') this.kernel.panic();
      };
    }

    process(_inputs, outputs) {
      const output = outputs[0];
      if (!output || !output[0]) return true;
      this.kernel.renderBlock(output[0], output[1] || null);
      return true;
    }
  }

  registerProcessor('sayr-synth-processor', SayrSynthWorkletProcessor);
}
