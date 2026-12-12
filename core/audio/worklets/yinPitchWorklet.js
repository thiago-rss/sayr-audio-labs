/**
 * yinPitchWorklet.js — Sayr Core Dedicated Audio Render Thread Ring-Buffer Capture
 * Runs off the main UI thread (100% CSP 'self' compliant) to reduce polling jitter on USB-DI, low & microtonal notes.
 */
if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  class SayrYinCaptureProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      const opts = options?.processorOptions || {};
      this.bufferSize = Math.max(1024, Math.min(8192, Number(opts.bufferSize) || 4096));
      this.hopSize = Math.max(256, Math.min(2048, Number(opts.hopSize) || 1024));
      this.ring = new Float32Array(this.bufferSize);
      this.writeIdx = 0;
      this.sinceLastPost = 0;
      this.active = true;

      this.port.onmessage = (ev) => {
        if (ev?.data?.type === 'stop') this.active = false;
      };
    }

    process(inputs) {
      if (!this.active) return false;
      const input = inputs[0];
      if (!input || !input.length) return true;
      const ch0 = input[0];
      if (!ch0 || !ch0.length) return true;

      const len = ch0.length;
      const size = this.bufferSize;
      for (let i = 0; i < len; i += 1) {
        this.ring[this.writeIdx] = ch0[i];
        this.writeIdx = (this.writeIdx + 1) % size;
      }

      this.sinceLastPost += len;
      if (this.sinceLastPost >= this.hopSize) {
        this.sinceLastPost = 0;
        const ordered = new Float32Array(size);
        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < size; i += 1) {
          const v = this.ring[(this.writeIdx + i) % size];
          ordered[i] = v;
          sumSq += v * v;
          const a = v < 0 ? -v : v;
          if (a > peak) peak = a;
        }
        const rms = Math.sqrt(sumSq / size);
        this.port.postMessage({ samples: ordered, rms, peak }, [ordered.buffer]);
      }

      return true;
    }
  }

  registerProcessor('sayr-yin-capture', SayrYinCaptureProcessor);
}
