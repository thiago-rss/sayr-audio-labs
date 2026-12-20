// @ts-check
/**
 * workletSynthBridge.js — Ponte AudioWorklet de Sintese Fisica (sayr-core v2.18.0)
 * Carrega sayrSynthWorklet.js com fallback automatico para Web Audio nativo.
 */

export async function createWorkletSynthBridge(audioCtx, workletUrl = './js/audio/worklets/sayrSynthWorklet.js') {
  if (!audioCtx) throw new Error('AudioContext obrigatorio');

  let node = null;
  let mode = 'fallback';

  if (audioCtx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
    try {
      await audioCtx.audioWorklet.addModule(workletUrl);
      node = new AudioWorkletNode(audioCtx, 'sayr-synth-processor', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2]
      });
      node.connect(audioCtx.destination);
      mode = 'worklet';
    } catch {
      node = null;
      mode = 'fallback';
    }
  }

  function playFallback({ freqHz = 220, velocity = 0.8 } = {}) {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const filt = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(Math.max(27.5, Number(freqHz) || 220), now);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(4800, (Number(freqHz) || 220) * 6), now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(240, (Number(freqHz) || 220) * 1.4), now + 0.9);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.05, Math.min(0.6, velocity * 0.45)), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  return {
    getMode: () => mode,
    noteOn(params) {
      if (node) {
        node.port.postMessage({ type: 'noteOn', ...params });
      } else {
        playFallback(params);
      }
    },
    setDrone(params) {
      if (node) {
        node.port.postMessage({ type: 'drone', ...params });
      }
    },
    panic() {
      if (node) {
        node.port.postMessage({ type: 'panic' });
      }
    },
    dispose() {
      if (node) {
        try { node.port.postMessage({ type: 'panic' }); } catch {}
        try { node.disconnect(); } catch {}
        node = null;
      }
    }
  };
}
