/**
 * masterClockWorklet.js — Relogio Sample-Accurate no AudioWorklet (sayr-core v2.6.0)
 * Gera pulsos ritmicos com precisao de amostra na Audio Render Thread, eliminando
 * jitter de timers JS/GC na main thread em dispositivos moveis.
 */
if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  class SayrMasterClockProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      const opts = options?.processorOptions || {};
      this.bpm = Math.max(30, Math.min(260, Number(opts.bpm) || 110));
      this.subdivision = Math.max(1, Math.min(16, Math.round(Number(opts.subdivision) || 2)));
      this.running = false;
      this.stepIndex = 0;
      this.samplesUntilNext = 0;
      this.alive = true;

      this.port.onmessage = (ev) => {
        const d = ev?.data;
        if (!d) return;
        if (d.type === 'start') {
          this.running = true;
          this.stepIndex = 0;
          this.samplesUntilNext = 0;
        } else if (d.type === 'stop') {
          this.running = false;
          this.stepIndex = 0;
        } else if (d.type === 'resync') {
          this.samplesUntilNext = 0;
        } else if (d.type === 'config') {
          if (Number.isFinite(Number(d.bpm))) {
            this.bpm = Math.max(30, Math.min(260, Number(d.bpm)));
          }
          if (Number.isFinite(Number(d.subdivision))) {
            this.subdivision = Math.max(1, Math.min(16, Math.round(Number(d.subdivision))));
          }
        } else if (d.type === 'dispose') {
          this.running = false;
          this.alive = false;
        }
      };
    }

    _samplesPerStep() {
      const sr = typeof sampleRate === 'number' && sampleRate > 0 ? sampleRate : 48000;
      return Math.max(64, Math.round((sr * 60) / (this.bpm * this.subdivision)));
    }

    process(_inputs, outputs) {
      if (!this.alive) return false;
      const outCh = outputs?.[0]?.[0];
      const blockSize = outCh ? outCh.length : 128;
      if (!this.running) return true;

      const sr = typeof sampleRate === 'number' && sampleRate > 0 ? sampleRate : 48000;
      const stepSamples = this._samplesPerStep();
      let cursor = 0;

      while (cursor < blockSize) {
        if (this.samplesUntilNext <= 0) {
          const audioTime = currentTime + cursor / sr;
          this.port.postMessage({
            type: 'tick',
            step: this.stepIndex,
            audioTime,
            bpm: this.bpm,
            subdivision: this.subdivision,
            sampleFrame: currentFrame + cursor
          });
          this.stepIndex += 1;
          this.samplesUntilNext += stepSamples;
        }
        const adv = Math.min(blockSize - cursor, this.samplesUntilNext);
        this.samplesUntilNext -= adv;
        cursor += adv;
      }

      return true;
    }
  }

  registerProcessor('sayr-master-clock', SayrMasterClockProcessor);
}
