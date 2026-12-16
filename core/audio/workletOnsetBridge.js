// @ts-check
/**
 * workletOnsetBridge.js — Ponte AudioWorklet ('sayr-onset-detector') com fallback seguro (sayr-core v2.6.0)
 */
const ONSET_WORKLET_URL = './js/audio/worklets/onsetDetectorWorklet.js';
/** @type {WeakSet<AudioContext>} */
const loadedOnsetContexts = new WeakSet();

export async function attachOnsetWorklet(ctx, { sourceNode, hopSize = 256, thresholdRatio = 2.1, minEnergy = 0.012, refractoryMs = 85, onOnset } = {}) {
  if (!ctx || !ctx.audioWorklet || typeof AudioWorkletNode === 'undefined' || !sourceNode) {
    return { engine: 'analyser-fallback', node: null, updateConfig: () => {}, dispose: () => {} };
  }
  try {
    if (!loadedOnsetContexts.has(ctx)) {
      await ctx.audioWorklet.addModule(ONSET_WORKLET_URL);
      loadedOnsetContexts.add(ctx);
    }
    const node = new AudioWorkletNode(ctx, 'sayr-onset-detector', {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      channelCount: 1,
      processorOptions: { hopSize, thresholdRatio, minEnergy, refractoryMs }
    });
    node.port.onmessage = (ev) => {
      if (ev?.data?.type === 'onset' && typeof onOnset === 'function') onOnset(ev.data);
    };
    sourceNode.connect(node);
    return {
      engine: 'audioworklet',
      node,
      updateConfig(cfg) {
        try { node.port.postMessage({ type: 'config', ...(cfg || {}) }); } catch {}
      },
      dispose: () => {
        try { node.port.postMessage({ type: 'stop' }); } catch {}
        try { sourceNode.disconnect(node); } catch {}
        try { node.disconnect(); } catch {}
      }
    };
  } catch {
    return { engine: 'analyser-fallback', node: null, updateConfig: () => {}, dispose: () => {} };
  }
}
