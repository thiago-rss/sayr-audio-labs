// @ts-check
/**
 * sayrWasmWorkletBridge.js — Ponte Unificada C++20 WASM + AudioWorklet (Fase 9B / 10E)
 *
 * Carrega o núcleo C++20 compilado em WebAssembly (`sayr_dsp_kernel.mjs` + `sayr_dsp_kernel.wasm`
 * via Emscripten MODULARIZE/ES6, ou `.wasm` standalone como fallback secundário) e realiza
 * fallback transparente para `createWorkletSynthBridge` quando offline ou sem binário WASM.
 * Expõe paridade de controle para os 28 timbres físicos, Drone e estágios FX das Fases 7B, 8B e 9C.
 */

import { createWorkletSynthBridge } from './workletSynthBridge.js';

export const SAYR_WASM_ABI_VERSION = '10.0.0';

/**
 * @typedef {Object} SayrWasmBridgeOptions
 * @property {string} [wasmUrl] URL do binário sayr_dsp_kernel.wasm
 * @property {string} [mjsUrl] URL do módulo ES6 Emscripten sayr_dsp_kernel.mjs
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

  const wasmUrl = options.wasmUrl || './js/audio/wasm/sayr_dsp_kernel.wasm';
  const mjsUrl = options.mjsUrl || wasmUrl.replace(/\.wasm(\?.*)?$/i, '.mjs$1');
  const workletUrl = options.workletUrl || './js/audio/worklets/sayrSynthWorklet.js';
  const blockFrames = Math.max(128, Math.min(2048, Number(options.blockFrames) || 256));

  /** @type {any} */
  let wasmApi = null;
  let getHeapF32 = /** @type {(() => Float32Array) | null} */ (null);
  let kernelPtr = 0;
  let ptrL = 0;
  let ptrR = 0;
  /** @type {ScriptProcessorNode | null} */
  let scriptNode = null;
  let mode = 'fallback';

  function resolveFn(name) {
    if (!wasmApi) return null;
    if (typeof wasmApi[name] === 'function') return wasmApi[name];
    if (typeof wasmApi['_' + name] === 'function') return wasmApi['_' + name];
    return null;
  }

  function attachRenderNode() {
    const createFn = resolveFn('wasm_sayr_create');
    const renderFn = resolveFn('wasm_sayr_render');
    const mallocFn = resolveFn('malloc');
    if (!createFn || !renderFn || !mallocFn || !getHeapF32) return false;

    const sampleRate = Number(audioCtx.sampleRate) || 48000;
    const k = createFn(sampleRate);
    if (!k) return false;

    kernelPtr = k;
    ptrL = mallocFn(blockFrames * 4);
    ptrR = mallocFn(blockFrames * 4);
    if (typeof audioCtx.createScriptProcessor === 'function') {
      scriptNode = audioCtx.createScriptProcessor(blockFrames, 0, 2);
      scriptNode.onaudioprocess = (ev) => {
        if (!wasmApi || !kernelPtr || !getHeapF32) return;
        const outL = ev.outputBuffer.getChannelData(0);
        const outR = ev.outputBuffer.getChannelData(1);
        const n = Math.min(blockFrames, outL.length);
        renderFn(kernelPtr, ptrL, ptrR, n);
        const heapF32 = getHeapF32();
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
      return true;
    }
    return false;
  }

  // 1) Tenta carregar o bundle Emscripten ES6 oficial (MODULARIZE=1, EXPORT_ES6=1)
  if (typeof WebAssembly !== 'undefined') {
    try {
      const esmMod = await import(mjsUrl);
      const factory = esmMod && (esmMod.default || esmMod.createSayrDspModule);
      if (typeof factory === 'function') {
        const instance = await factory({
          locateFile: (file) => (file.endsWith('.wasm') ? wasmUrl : file)
        });
        if (instance) {
          wasmApi = instance;
          getHeapF32 = () => instance.HEAPF32 || new Float32Array(instance.wasmMemory.buffer);
          attachRenderNode();
        }
      }
    } catch {
      wasmApi = null;
      getHeapF32 = null;
    }
  }

  // 2) Fallback secundário: binário .wasm standalone sem glue Emscripten
  if (mode !== 'wasm-cpp20' && typeof WebAssembly !== 'undefined' && typeof fetch === 'function') {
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
        if (ex && ex.memory) {
          wasmApi = ex;
          getHeapF32 = () => new Float32Array(ex.memory.buffer);
          attachRenderNode();
        }
      }
    } catch {
      wasmApi = null;
      getHeapF32 = null;
      kernelPtr = 0;
      mode = 'fallback';
    }
  }

  // 3) Fallback transparente para o AudioWorklet/WebAudio existente
  const fallbackBridge = mode === 'wasm-cpp20' ? null : await createWorkletSynthBridge(audioCtx, workletUrl);
  if (fallbackBridge) {
    mode = fallbackBridge.getMode();
  }

  function callWasm(fnName, ...args) {
    const fn = resolveFn(fnName);
    if (fn && kernelPtr) {
      fn(kernelPtr, ...args);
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

    setDrone(params = {}) {
      const enabled = params.enabled ? 1 : 0;
      const rootHz = Number(params.rootHz ?? params.freqHz ?? 130.81);
      const volume = Number(params.volume ?? params.gain ?? 0.28);
      if (callWasm('wasm_sayr_set_drone', enabled, rootHz, volume)) {
        if (params.timbreId !== undefined || params.timbre !== undefined) {
          callWasm('wasm_sayr_set_drone_timbre', Number(params.timbreId ?? params.timbre ?? 0) | 0);
        }
      } else {
        fallbackBridge?.setDrone(params);
      }
    },

    // Fase 7B: Rack FX v2 + Modulação
    setFXRackV2({ svfMode = 0, svfCutoffHz = 6200, svfResonance = 1.1, phaserMix = 0, tremoloDepth = 0, tremoloRateHz = 4.2, springMix = 0 } = {}) {
      callWasm('wasm_sayr_set_fx_v2', svfMode | 0, Number(svfCutoffHz), Number(svfResonance), Number(phaserMix), Number(tremoloDepth), Number(tremoloRateHz), Number(springMix));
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
      if (wasmApi && kernelPtr) {
        const destroyFn = resolveFn('wasm_sayr_destroy');
        const freeFn = resolveFn('free');
        if (destroyFn) {
          try { destroyFn(kernelPtr); } catch {}
        }
        if (ptrL && freeFn) {
          try { freeFn(ptrL); } catch {}
        }
        if (ptrR && freeFn) {
          try { freeFn(ptrR); } catch {}
        }
        kernelPtr = 0;
        ptrL = 0;
        ptrR = 0;
        wasmApi = null;
        getHeapF32 = null;
      }
      fallbackBridge?.dispose();
    }
  };
}
