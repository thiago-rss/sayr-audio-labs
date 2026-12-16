/**
 * onsetDetectorWorklet.js — Detector de transientes/onsets percussivos fora da main thread (sayr-core v2.6.0)
 */
if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  class SayrOnsetDetectorProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      const opts = options?.processorOptions || {};
      this.hopSize = Math.max(128, Math.min(1024, Number(opts.hopSize) || 256));
      this.thresholdRatio = Number(opts.thresholdRatio) || 2.1;
      this.minEnergy = Number(opts.minEnergy) || 0.012;
      this.refractoryMs = Number(opts.refractoryMs) || 85;
      this.prevEnergy = 1e-5;
      this.lastOnsetTimeMs = -1e9;
      this.acc = new Float32Array(this.hopSize);
      this.idx = 0;
      this.active = true;
      this.port.onmessage = (ev) => {
        const d = ev?.data;
        if (!d) return;
        if (d.type === 'stop') this.active = false;
        if (d.type === 'config') {
          if (Number.isFinite(Number(d.minEnergy))) this.minEnergy = Math.max(0.003, Math.min(0.12, Number(d.minEnergy)));
          if (Number.isFinite(Number(d.thresholdRatio))) this.thresholdRatio = Math.max(1.3, Math.min(4.5, Number(d.thresholdRatio)));
          if (Number.isFinite(Number(d.refractoryMs))) this.refractoryMs = Math.max(30, Math.min(400, Number(d.refractoryMs)));
        }
      };
    }

    process(inputs) {
      if (!this.active) return false;
      const ch0 = inputs?.[0]?.[0];
      if (!ch0 || !ch0.length) return true;
      for (let i = 0; i < ch0.length; i += 1) {
        const raw = ch0[i];
        this.acc[this.idx++] = Number.isFinite(raw) ? raw : 0;
        if (this.idx >= this.hopSize) {
          let sumSq = 0;
          let peak = 0;
          for (let j = 0; j < this.hopSize; j += 1) {
            const v = this.acc[j];
            sumSq += v * v;
            const a = v < 0 ? -v : v;
            if (a > peak) peak = a;
          }
          const energy = Math.sqrt(sumSq / this.hopSize);
          const nowMs = currentTime * 1000;
          const flux = energy / Math.max(this.prevEnergy, 1e-5);
          if (energy >= this.minEnergy && flux >= this.thresholdRatio && (nowMs - this.lastOnsetTimeMs) >= this.refractoryMs) {
            this.lastOnsetTimeMs = nowMs;
            this.port.postMessage({ type: 'onset', timeMs: nowMs, energy, peak, flux });
          }
          this.prevEnergy = this.prevEnergy * 0.72 + energy * 0.28;
          this.idx = 0;
        }
      }
      return true;
    }
  }
  registerProcessor('sayr-onset-detector', SayrOnsetDetectorProcessor);
}
