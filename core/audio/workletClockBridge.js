// @ts-check
/**
 * workletClockBridge.js — Ponte do Relogio Sample-Accurate AudioWorklet com fallback lookahead (sayr-core v2.6.0)
 */
const CLOCK_WORKLET_URL = './js/audio/worklets/masterClockWorklet.js';
/** @type {WeakSet<AudioContext>} */
const loadedClockContexts = new WeakSet();

function clampBpm(val, fallback = 110) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(30, Math.min(260, n));
}

function clampSubdivision(val, fallback = 2) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(16, Math.round(n)));
}

/**
 * Cria um relogio ritmico sample-accurate (AudioWorklet 'sayr-master-clock') com fallback
 * transparente para agendador lookahead baseado em AudioContext.currentTime.
 * @param {AudioContext | null} ctx
 * @param {{
 *   bpm?: number,
 *   subdivision?: number,
 *   lookaheadSec?: number,
 *   onTick?: (ev: { step: number, audioTime: number, bpm: number, subdivision: number, engine: string }) => void
 * }} [opts]
 */
export function createSampleAccurateClock(ctx, opts = {}) {
  let bpm = clampBpm(opts.bpm, 110);
  let subdivision = clampSubdivision(opts.subdivision, 2);
  const lookaheadSec = Math.max(0.04, Math.min(0.25, Number(opts.lookaheadSec) || 0.12));
  const onTick = typeof opts.onTick === 'function' ? opts.onTick : () => {};

  let running = false;
  let disposed = false;
  let engine = 'timer-fallback';
  /** @type {AudioWorkletNode | null} */
  let workletNode = null;
  /** @type {GainNode | null} */
  let silentSink = null;
  /** @type {ReturnType<typeof setInterval> | null} */
  let timerId = null;
  let fallbackStep = 0;
  let nextNoteTime = 0;

  function stopFallbackTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function runFallbackScheduler() {
    if (!running || disposed) return;
    if (!ctx || ctx.state !== 'running') return;
    if (nextNoteTime < ctx.currentTime - 0.28) {
      nextNoteTime = ctx.currentTime + 0.03;
    }
    const stepDur = 60 / bpm / subdivision;
    while (nextNoteTime < ctx.currentTime + lookaheadSec) {
      onTick({
        step: fallbackStep,
        audioTime: nextNoteTime,
        bpm,
        subdivision,
        engine: 'timer-fallback'
      });
      fallbackStep += 1;
      nextNoteTime += stepDur;
    }
  }

  async function tryAttachWorklet() {
    if (disposed || workletNode) return Boolean(workletNode);
    if (!ctx || !ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return false;
    try {
      if (!loadedClockContexts.has(ctx)) {
        await ctx.audioWorklet.addModule(CLOCK_WORKLET_URL);
        loadedClockContexts.add(ctx);
      }
      if (disposed) return false;
      const node = new AudioWorkletNode(ctx, 'sayr-master-clock', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        processorOptions: { bpm, subdivision }
      });
      const sink = ctx.createGain();
      sink.gain.value = 0;
      node.connect(sink);
      sink.connect(ctx.destination);
      node.port.onmessage = (ev) => {
        const d = ev?.data;
        if (!running || disposed || !d || d.type !== 'tick') return;
        onTick({
          step: d.step,
          audioTime: Number.isFinite(d.audioTime) ? d.audioTime : (ctx?.currentTime || 0),
          bpm: d.bpm || bpm,
          subdivision: d.subdivision || subdivision,
          engine: 'audioworklet'
        });
      };
      workletNode = node;
      silentSink = sink;
      engine = 'audioworklet';
      return true;
    } catch {
      engine = 'timer-fallback';
      return false;
    }
  }

  return {
    async start() {
      if (disposed) return engine;
      running = true;
      fallbackStep = 0;
      stopFallbackTimer();

      const attached = await tryAttachWorklet();
      if (!running || disposed) return engine;

      if (attached && workletNode) {
        try {
          workletNode.port.postMessage({ type: 'config', bpm, subdivision });
          workletNode.port.postMessage({ type: 'start' });
          return engine;
        } catch {
          engine = 'timer-fallback';
        }
      }

      nextNoteTime = ctx ? ctx.currentTime + 0.03 : 0;
      runFallbackScheduler();
      timerId = setInterval(runFallbackScheduler, 25);
      return engine;
    },

    stop() {
      running = false;
      stopFallbackTimer();
      fallbackStep = 0;
      if (workletNode) {
        try { workletNode.port.postMessage({ type: 'stop' }); } catch {}
      }
    },

    setBpm(nextBpm) {
      bpm = clampBpm(nextBpm, bpm);
      if (workletNode) {
        try { workletNode.port.postMessage({ type: 'config', bpm }); } catch {}
      }
      return bpm;
    },

    setSubdivision(nextSub) {
      subdivision = clampSubdivision(nextSub, subdivision);
      if (workletNode) {
        try { workletNode.port.postMessage({ type: 'config', subdivision }); } catch {}
      }
      return subdivision;
    },

    resync() {
      if (!running || disposed) return;
      if (workletNode) {
        try { workletNode.port.postMessage({ type: 'resync' }); } catch {}
      } else if (ctx) {
        nextNoteTime = ctx.currentTime + 0.03;
      }
    },

    getStatus() {
      return { running, disposed, engine, bpm, subdivision };
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      stopFallbackTimer();
      if (workletNode) {
        try { workletNode.port.postMessage({ type: 'dispose' }); } catch {}
        try { workletNode.disconnect(); } catch {}
        workletNode = null;
      }
      if (silentSink) {
        try { silentSink.disconnect(); } catch {}
        silentSink = null;
      }
    }
  };
}
