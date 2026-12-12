// @ts-check
/**
 * workletPitchBridge.js — Sayr Core AudioWorklet ('sayr-yin-capture') Bridge com fallback seguro para AnalyserNode
 */
const WORKLET_URL = './js/audio/worklets/yinPitchWorklet.js';

/** @type {WeakSet<AudioContext>} */
const loadedContexts = new WeakSet();

export function isAudioWorkletCapable() {
  if (typeof window === 'undefined') return false;
  const Ctx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  return Boolean(Ctx && Ctx.prototype && 'audioWorklet' in Ctx.prototype && typeof AudioWorkletNode !== 'undefined');
}

/**
 * Tenta anexar o AudioWorkletNode de baixa latência em um AudioContext ativo.
 * Retorna fallback seguro { engine: 'analyser' } caso o navegador não suporte.
 * @param {AudioContext} ctx
 * @param {{ sourceNode: AudioNode, bufferSize?: number, hopSize?: number, onFrame?: (payload: { samples: Float32Array, rms: number, peak: number }) => void }} cfg
 */
export async function attachLowLatencyWorklet(ctx, { sourceNode, bufferSize = 4096, hopSize = 1024, onFrame }) {
  if (!ctx || !ctx.audioWorklet || typeof AudioWorkletNode === 'undefined' || !sourceNode) {
    return { engine: 'analyser', node: null, dispose: () => {} };
  }
  try {
    if (!loadedContexts.has(ctx)) {
      await ctx.audioWorklet.addModule(WORKLET_URL);
      loadedContexts.add(ctx);
    }
    const workletNode = new AudioWorkletNode(ctx, 'sayr-yin-capture', {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      channelCount: 1,
      processorOptions: { bufferSize, hopSize }
    });
    workletNode.port.onmessage = (ev) => {
      if (onFrame && ev?.data?.samples) onFrame(ev.data);
    };
    sourceNode.connect(workletNode);
    return {
      engine: 'audioworklet',
      node: workletNode,
      dispose: () => {
        try { workletNode.port.postMessage({ type: 'stop' }); } catch {}
        try { sourceNode.disconnect(workletNode); } catch {}
        try { workletNode.disconnect(); } catch {}
      }
    };
  } catch {
    return { engine: 'analyser', node: null, dispose: () => {} };
  }
}

/**
 * Envolve um detector de pitch baseado em singleton (ex.: Sayr FretLab) para habilitar AudioWorklet automaticamente.
 * @param {any} pitchDetector
 */
export function enhancePitchDetectorWithWorklet(pitchDetector) {
  if (!pitchDetector || pitchDetector._workletEnhanced) return;
  pitchDetector._workletEnhanced = true;
  pitchDetector.dspEngine = isAudioWorkletCapable() ? 'audioworklet_ready' : 'analyser';
  pitchDetector._workletHandle = null;

  const origStart = pitchDetector.start?.bind(pitchDetector);
  const origStop = pitchDetector.stop?.bind(pitchDetector);

  if (typeof origStart === 'function') {
    pitchDetector.start = async (...args) => {
      const res = await origStart(...args);
      const ctx = pitchDetector.ctx || pitchDetector.audioCtx || pitchDetector.context;
      const tapNode = pitchDetector.gainNode || pitchDetector.analyser || pitchDetector.sourceNode || pitchDetector.inputNode;
      if (ctx && tapNode) {
        if (pitchDetector._workletHandle) {
          pitchDetector._workletHandle.dispose();
          pitchDetector._workletHandle = null;
        }
        const handle = await attachLowLatencyWorklet(ctx, {
          sourceNode: tapNode,
          bufferSize: 4096,
          hopSize: 1024,
          onFrame: (frame) => {
            pitchDetector.lastWorkletFrame = frame;
          }
        });
        pitchDetector._workletHandle = handle;
        pitchDetector.dspEngine = handle.engine;
      } else {
        pitchDetector.dspEngine = 'analyser';
      }
      return res;
    };
  }

  if (typeof origStop === 'function') {
    pitchDetector.stop = (...args) => {
      if (pitchDetector._workletHandle) {
        pitchDetector._workletHandle.dispose();
        pitchDetector._workletHandle = null;
      }
      pitchDetector.dspEngine = isAudioWorkletCapable() ? 'audioworklet_ready' : 'analyser';
      return origStop(...args);
    };
  }
}
