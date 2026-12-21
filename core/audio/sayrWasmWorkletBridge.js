// @ts-check
/**
 * sayrWasmWorkletBridge.js — Ponte Unificada C++20 WASM + AudioWorklet (Fase 9B)
 *
 * Carrega o núcleo C++20 compilado em WebAssembly (`sayr_dsp_kernel.wasm`) quando
 * disponível (via ScriptProcessor/AudioWorklet ou módulo Emscripten) e realiza
 * fallback transparente para `createWorkletSynthBridge` quando offline ou sem
 * binário WASM carregado. Expõe paridade de controle para os 28 timbres físicos
 * e todos os estágios FX das Fases 7B, 8B e 9C.
 */

import { createWorkletSynthBridge } from './workletSynthBridge.js';

export const SAYR_WASM_ABI_VERSION = '9.0.0';

/**
 * @typedef {Object} SayrWasmBridgeOptions
 * @property {string} [wasmUrl] URL do binário sayr_dsp_kernel.wasm
 * @property {string} [workletUrl] URL do fallback sayrSynthWorklet.js
 * @property {number} [blockFrames] Tamanho do bloco de renderização (padrão 256)
 */

/**
 * Cria a ponte unificada C++20 WASM com fallback automático para AudioWorklet JS.
 * @param {AudioContext} audioCtx
 * @param {SayrWasmBridgeOptions} [options]
 */
export async function createSayrWasmWorkletBridge(audioCtx, options = {}) {
  if (!audioCtx) throw new Error('AudioContext obrigatorio');

  const wasmUrl = options.wasmUrl || './wasm/sayr_dsp_kernel.wasm';
  const workletUrl = options.workletUrl || './js/audio/worklets/sayrSynthWorklet.js';
  const blockFrames = Math.max(128, Math.min(2048, Number(options.blockFrames) || 256));

  /** @type {any} */
  let wasmExports = null;
  let kernelPtr = 0;
  let ptrL = 0;
  let ptrR = 0;
  /** @type {ScriptProcessorNode | null} */
  let scriptNode = null;
  let mode = 'fallback';

  // Tenta instanciar o binário C++20 WASM (SayrDSPKernel)
  if (typeof WebAssembly !== 'undefined' && typeof fetch === 'function') {
    try {
      const resp = await fetch(wasmUrl);
      if (resp && resp.ok) {
        const bytes = await resp.arrayBuffer();
        const instantiated = await WebAssembly.instantiate(bytes, {
          env: {
            emscripten_notify_memory_growth: () => {}
          }
        });
        const ex = instantiated && instantiated.instance ? instantiated.instance.exports : null;
        if (ex && typeof ex.wasm_sayr_create === 'function' && typeof ex.wasm_sayr_render === 'function' && typeof ex.malloc === 'function') {
          const sampleRate = Number(audioCtx.sampleRate) || 48000;
          const k = ex.wasm_sayr_create(sampleRate);
          if (k) {
            wasmExports = ex;
            kernelPtr = k;
            ptrL = ex.malloc(blockFrames * 4);
            ptrR = ex.malloc(blockFrames * 4);
            if (typeof audioCtx.createScriptProcessor === 'function') {
              scriptNode = audioCtx.createScriptProcessor(blockFrames, 0, 2);
              scriptNode.onaudioprocess = (ev) => {
                if (!wasmExports || !kernelPtr) return;
                const outL = ev.outputBuffer.getChannelData(0);
                const outR = ev.outputBuffer.getChannelData(1);
                const n = Math.min(blockFrames, outL.length);
                wasmExports.wasm_sayr_render(kernelPtr, ptrL, ptrR, n);
                const heapF32 = new Float32Array(wasmExports.memory.buffer);
                const offL = ptrL >> 2;
                const offR = ptrR >> 2;
                for (let i = 0; i < n; i++) {
                  const sL = heapF32[offL + i];
                  const sR = heapF32[offR + i];
                  outL[i] = Number.isFinite(sL) ? sL : 0;
                  outR[i] = Number.isFinite(sR) ? sR : 0;
                }
              };
              scriptNode.connect(audioCtx.destination);
              mode = 'wasm-cpp20';
            }
          }
        }
      }
    } catch {
      wasmExports = null;
      kernelPtr = 0;
      mode = 'fallback';
    }
  }

  // Fallback transparente para o AudioWorklet/WebAudio existente
  const fallbackBridge = mode === 'wasm-cpp20' ? null : await createWorkletSynthBridge(audioCtx, workletUrl);
  if (fallbackBridge) {
    mode = fallbackBridge.getMode();
  }

  function callWasm(fnName, ...args) {
    if (wasmExports && kernelPtr && typeof wasmExports[fnName] === 'function') {
      wasmExports[fnName](kernelPtr, ...args);
      return true;
    }
    return false;
  }

  return {
    abiVersion: SAYR_WASM_ABI_VERSION,
    getMode: () => mode,
    isWasmActive: () => mode === 'wasm-cpp20',

    noteOn({ freqHz = 220, velocity = 0.85 } = {}) {
      if (!callWasm('wasm_sayr_pluck', Number(freqHz) || 220, Number(velocity) || 0.85)) {
        fallbackBridge?.noteOn({ freqHz, velocity });
      }
    },

    noteOff({ freqHz = 220 } = {}) {
      callWasm('wasm_sayr_note_off', Number(freqHz) || 220);
    },

    setModel({ timbreId = 0, rishaPos = 0.42, roomAmbience = 0.24, irMix = 0.58 } = {}) {
      callWasm('wasm_sayr_set_model', timbreId | 0, Number(rishaPos), Number(roomAmbience), Number(irMix));
    },

    setSustain(enabled) {
      callWasm('wasm_sayr_set_sustain', enabled ? 1 : 0);
    },

    setExpression({ pressure = 0, slide = 0.5 } = {}) {
      callWasm('wasm_sayr_set_expression', Number(pressure), Number(slide));
    },

    setDrone(params) {
      fallbackBridge?.setDrone(params);
    },

    // Fase 7B: Rack FX v2 + Modulação
    setFXRackV2({ svfMode = 0, svfCutoffHz = 6200, svfResonance = 1.1, phaserMix = 0, tremoloDepth = 0, tremoloRateHz = 4.2, springMix = 0 } = {}) {
      callWasm('wasm_sayr_set_fx_rack_v2', svfMode | 0, Number(svfCutoffHz), Number(svfResonance), Number(phaserMix), Number(tremoloDepth), Number(tremoloRateHz), Number(springMix));
    },

    setModulation({ lfoRateHz = 0.65, lfoToFilter = 0, envToFilter = 0, tremoloStereoSpread = 0.65, duckShimmer = 0 } = {}) {
      callWasm('wasm_sayr_set_modulation', Number(lfoRateHz), Number(lfoToFilter), Number(envToFilter), Number(tremoloStereoSpread), Number(duckShimmer));
    },

    // Fase 8B: Harmonizer 24-TET, Granular, Tape Echo, Mid-Side, Matriz 6x, Palco 2D
    setHarmonizer({ mix = 0, voice1Cents = 350, voice2Cents = 700 } = {}) {
      callWasm('wasm_sayr_set_harmonizer', Number(mix), Number(voice1Cents), Number(voice2Cents));
    },

    setGranular({ mix = 0, grainMs = 140, pitchCents = 700, spray = 0.25 } = {}) {
      callWasm('wasm_sayr_set_granular', Number(mix), Number(grainMs), Number(pitchCents), Number(spray));
    },

    setTapeEcho({ mix = 0, timeMs = 340, feedback = 0.36, wowFlutter = 0.25 } = {}) {
      callWasm('wasm_sayr_set_tape_echo', Number(mix), Number(timeMs), Number(feedback), Number(wowFlutter));
    },

    setMidSide({ width = 1.0, bassMonoHz = 120 } = {}) {
      callWasm('wasm_sayr_set_mid_side', Number(width), Number(bassMonoHz));
    },

    setModSlot({ slotIndex = 0, sourceId = 0, destId = 0, amount = 0 } = {}) {
      callWasm('wasm_sayr_set_mod_slot', slotIndex | 0, sourceId | 0, destId | 0, Number(amount));
    },

    setStage2D({ azimuth = 0, distance = 0.25 } = {}) {
      callWasm('wasm_sayr_set_stage_2d', Number(azimuth), Number(distance));
    },

    // Fase 9C: Micro-Realismo Acústico & Modelagem de Microfone/Pré-Amp
    setMicroRealism({ amount = 0.25, fretNoise = 0.45, keyRelease = 0.40, breathNoise = 0.45 } = {}) {
      callWasm('wasm_sayr_set_micro_realism', Number(amount), Number(fretNoise), Number(keyRelease), Number(breathNoise));
    },

    setMicPreamp({ profileId = 0, drive = 0.0, color = 0.5 } = {}) {
      callWasm('wasm_sayr_set_mic_preamp', profileId | 0, Number(drive), Number(color));
    },

    panic() {
      callWasm('wasm_sayr_panic');
      fallbackBridge?.panic();
    },

    dispose() {
      if (scriptNode) {
        try { scriptNode.disconnect(); } catch {}
        scriptNode.onaudioprocess = null;
        scriptNode = null;
      }
      if (wasmExports && kernelPtr) {
        try { wasmExports.wasm_sayr_destroy(kernelPtr); } catch {}
        if (ptrL && typeof wasmExports.free === 'function') {
          try { wasmExports.free(ptrL); } catch {}
        }
        if (ptrR && typeof wasmExports.free === 'function') {
          try { wasmExports.free(ptrR); } catch {}
        }
        kernelPtr = 0;
        ptrL = 0;
        ptrR = 0;
        wasmExports = null;
      }
      fallbackBridge?.dispose();
    }
  };
}
