// @ts-check
/**
 * workletSynthBridge.js — Ponte AudioWorklet + C++20 WASM de Síntese Física (sayr-core v2.19.0 / Fase 10C)
 *
 * Mantém compatibilidade total com `createWorkletSynthBridge(audioCtx, workletUrl)` e
 * adiciona upgrade transparente para o núcleo C++20 WebAssembly (`sayrWasmWorkletBridge.js`)
 * quando `options.preferWasm === true` ou `globalThis.SAYR_PREFER_WASM === true` (ou via
 * `bridge.tryUpgradeToWasm(wasmUrl)`), com fallback automático para AudioWorklet v3.0 / Web Audio.
 */

export async function createWorkletSynthBridge(
  audioCtx,
  workletUrl = './js/audio/worklets/sayrSynthWorklet.js',
  options = {}
) {
  if (!audioCtx) throw new Error('AudioContext obrigatorio');

  let node = null;
  let mode = 'fallback';
  /** @type {any} */
  let wasmBridge = null;

  const preferWasm = Boolean(options.preferWasm || (typeof globalThis !== 'undefined' && globalThis.SAYR_PREFER_WASM));
  const defaultWasmUrl = options.wasmUrl || './js/audio/wasm/sayr_dsp_kernel.wasm';

  async function tryUpgradeToWasm(wasmUrl = defaultWasmUrl) {
    if (wasmBridge && wasmBridge.isWasmActive && wasmBridge.isWasmActive()) {
      return true;
    }
    try {
      const mod = await import('./sayrWasmWorkletBridge.js');
      if (mod && typeof mod.createSayrWasmWorkletBridge === 'function') {
        const candidate = await mod.createSayrWasmWorkletBridge(audioCtx, {
          wasmUrl,
          workletUrl,
          blockFrames: options.blockFrames || 256
        });
        if (candidate && candidate.isWasmActive && candidate.isWasmActive()) {
          if (node) {
            try { node.port.postMessage({ type: 'panic' }); } catch {}
            try { node.disconnect(); } catch {}
            node = null;
          }
          wasmBridge = candidate;
          mode = 'wasm-cpp20';
          return true;
        }
        candidate?.dispose?.();
      }
    } catch {
      // Fallback silencioso para AudioWorklet JS v3.0
    }
    return false;
  }

  if (preferWasm) {
    await tryUpgradeToWasm(defaultWasmUrl);
  }

  if (!wasmBridge && audioCtx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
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
    isWasmActive: () => mode === 'wasm-cpp20',
    tryUpgradeToWasm,
    noteOn(params) {
      if (wasmBridge) {
        wasmBridge.noteOn(params);
      } else if (node) {
        node.port.postMessage({ type: 'noteOn', ...params });
      } else {
        playFallback(params);
      }
    },
    noteOff(params) {
      if (wasmBridge) {
        wasmBridge.noteOff(params);
      } else if (node) {
        node.port.postMessage({ type: 'noteOff', ...params });
      }
    },
    setModel(params) {
      wasmBridge?.setModel?.(params);
    },
    setFXRackV2(params) {
      wasmBridge?.setFXRackV2?.(params);
    },
    setHarmonizer(params) {
      wasmBridge?.setHarmonizer?.(params);
    },
    setGranular(params) {
      wasmBridge?.setGranular?.(params);
    },
    setTapeEcho(params) {
      wasmBridge?.setTapeEcho?.(params);
    },
    setMidSide(params) {
      wasmBridge?.setMidSide?.(params);
    },
    setMicroRealism(params) {
      wasmBridge?.setMicroRealism?.(params);
    },
    setMicPreamp(params) {
      wasmBridge?.setMicPreamp?.(params);
    },
    setDrone(params) {
      if (wasmBridge) {
        wasmBridge.setDrone(params);
      } else if (node) {
        node.port.postMessage({ type: 'drone', ...params });
      }
    },
    panic() {
      if (wasmBridge) {
        wasmBridge.panic();
      }
      if (node) {
        node.port.postMessage({ type: 'panic' });
      }
    },
    dispose() {
      if (wasmBridge) {
        try { wasmBridge.dispose(); } catch {}
        wasmBridge = null;
      }
      if (node) {
        try { node.port.postMessage({ type: 'panic' }); } catch {}
        try { node.disconnect(); } catch {}
        node = null;
      }
    }
  };
}
