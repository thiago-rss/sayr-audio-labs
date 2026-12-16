// @ts-check
import { createCaptureConditioner, loadSavedSignalChainState, saveSignalChainState, normalizeCaptureConfig, runLiveNoiseFloorCalibration } from "./audioSignalChain.js";
import { attachLowLatencyWorklet, isAudioWorkletCapable } from "./workletPitchBridge.js";
import {
  DEFAULT_A4_HZ,
  clampA4Hz,
  loadSavedA4Hz,
  scaleFreqToA4,
  normalizeFreqFromA4To440,
  PitchStabilizer,
  computeStrobeTelemetry
} from "../core/pitchStabilizer.js";
import { DB, PITCH_CLASSES_24 } from "../core/database.js";
import { getActiveStructure } from "../core/modalEngine.js";
import { setMicSessionActive } from "./synthEngine.js";

/**
 * @typedef {"MAQAM_24TET"|"CHROMATIC_24TET"|"TUNER"} PitchDetectionMode
 */

/**
 * @typedef {"MIC"|"LINE"} PitchInputProfile
 */

/**
 * @typedef {"AUTO"|"CH1"|"CH2"} PitchInputChannel
 */

/**
 * @typedef {"IN_TUNE"|"CLOSE"|"OFF"|"OUT_OF_SCALE"} IntonationStatus
 */

/**
 * @typedef {Object} AudioInputDeviceInfo
 * @property {string} deviceId
 * @property {string} label
 */

/**
 * @typedef {Object} PitchInputLevelInfo
 * @property {number} rms        - nível RMS pré-filtro (0..1)
 * @property {number} peak       - pico absoluto pré-filtro (0..1)
 * @property {number} db         - nível aproximado em dBFS (-60..0)
 * @property {number} pct        - percentual visual para barra VU (0..100)
 * @property {boolean} clipping  - true quando peak >= 0.94 (sinal saturando o pré da interface)
 * @property {boolean} aboveGate - true quando rms >= noiseGateRms
 * @property {number} gatePct    - posição visual do limiar de Noise Gate na barra VU (0..100)
 */

/**
 * @typedef {Object} PitchDetectionResult
 * @property {boolean} active              - true quando há som válido ou em hold breve
 * @property {boolean} isHolding           - true quando o som caiu abaixo do gate e está em hold visual
 * @property {PitchDetectionMode} mode     - modo de detecção ativo
 * @property {number} freqHz               - frequência detectada estabilizada (Hz)
 * @property {number} targetFreqHz         - frequência alvo exata (Hz)
 * @property {number} rms                  - nível de sinal (0..1)
 * @property {number} clarity              - confiança do YIN (0..1)
 * @property {number} continuousAbsQ       - posição contínua em quartos de tom a partir de C2 (0 = C2)
 * @property {number} targetAbsQ           - posição inteira em quartos de tom do alvo (0 = C2)
 * @property {number} pitchClassQ          - classe de altura 24-TET do alvo (0..23)
 * @property {number} playedPitchClassQ    - classe de altura 24-TET mais próxima do que realmente soou
 * @property {number} playedAbsQ           - absQ 24-TET mais próximo do que realmente soou
 * @property {number} octave               - oitava soando do alvo (C2 = 2)
 * @property {string} noteName             - cifra ocidental do alvo (ex: "E-", "D", "F#")
 * @property {string} arabicName           - nome árabe histórico (ex: "Sikah", "Dukah")
 * @property {boolean} isMicro             - se o alvo é quarto de tom
 * @property {string} degree               - grau no Maqam/Jins ativo (ou "" fora do modo Maqam)
 * @property {number} traditionalCentsDev  - desvio tradicional aplicado ao alvo (cents_dev)
 * @property {number} centsOff             - desvio real em cents (negativo = baixo/flat, positivo = alto/sharp)
 * @property {number} meterCents           - desvio limitado a [-50, +50] para renderização da agulha
 * @property {boolean} inScale             - true se pertence ao Maqam/Jins dentro da janela de captura
 * @property {IntonationStatus} status     - estado de afinação para cor da UI
 * @property {"FLAT"|"SHARP"|"OK"} direction - direção corretiva (FLAT = subir/avançar dedo, SHARP = descer/recuar)
 * @property {number | null} courseNumber  - número da ordem (1..6) no modo TUNER
 * @property {string} courseLabel          - rótulo da ordem (ex: "6ª C") no modo TUNER
 */

const C2_REF_HZ = 65.40639132514966; // C2 em A4 = 440 Hz
let minDetectHz = 52;               // Faixa dinâmica (padrão Oud C2)
let maxDetectHz = 780;              // Ajustável até ~1800 Hz (Voz/Violino/Ney)
const FFT_SIZE = 4096;               // >5 ciclos completos mesmo em 65.41 Hz
const METER_FFT_SIZE = 512;          // Janela rápida para VU e detecção real de clip
const YIN_WINDOW = 1536;             // Janela otimizada (~32 ms a 48 kHz) para baixa carga no mobile
const YIN_THRESHOLD = 0.15;          // Limiar principal de clareza para ordens duplas
const YIN_FALLBACK_MAX = 0.26;       // Limiar secundário para decaimento de corda
const FRAME_INTERVAL_MS = 44;        // ~22 fps (suave e leve para bateria no iOS)
const HOLD_MS = 720;                 // Tempo de retenção visual após a nota decair
const RISHA_ONSET_BLANK_MS = 38;     // Janela curta contra transiente percussivo da palheta
const RISHA_ONSET_CLARITY_PASS = 0.91;
const BASS_BIAS_STORAGE_KEY = "oud_bass_subharmonic_bias_v1";

/** @typedef {"BALANCED"|"BASS_BOOST"|"STRICT_TREBLE"} BassSubHarmonicBias */

/** @type {AudioContext | null} */
let micAudioCtx = null;
/** @type {{ engine: string, node: AudioNode | null, dispose: () => void } | null} */
let workletHandle = null;
/** @type {Float32Array | null} */
let latestWorkletSamples = null;
let latestWorkletTs = 0;
let activeDspEngine = isAudioWorkletCapable() ? "audioworklet_ready" : "analyser";
/** @type {MediaStream | null} */
let micStream = null;
/** @type {MediaStreamAudioSourceNode | null} */
let micSource = null;
/** @type {ChannelSplitterNode | null} */
let channelSplitter = null;
/** @type {GainNode | null} */
let ch1Gain = null;
/** @type {GainNode | null} */
let ch2Gain = null;
/** @type {GainNode | null} */
let channelMixer = null;
/** @type {AnalyserNode | null} */
let meterAnalyser = null;
/** @type {BiquadFilterNode | null} */
let captureConditioner = null;
let captureSignalConfig = loadSavedSignalChainState().capture;
let sidechainHPF = null;
/** @type {BiquadFilterNode | null} */
let sidechainLPF = null;
/** @type {AnalyserNode | null} */
let analyser = null;
/** @type {GainNode | null} */
let silentSinkGain = null;

/** @type {Float32Array | null} */
let timeDomainBuf = null;
/** @type {Float32Array | null} */
let meterDomainBuf = null;
/** @type {Float32Array | null} */
let yinDiffBuf = null;
/** @type {Float32Array | null} */
let yinCmndfBuf = null;
/** @type {Float32Array | null} */
let hannWindowBuf = null;

/**
 * Calcula a potência espectral exata em `freqHz` via algoritmo de Goertzel
 * com janela de Hann (resolução ~25–30 Hz em 3072 amostras, custo < 0.06 ms).
 * @param {Float32Array} buf
 * @param {number} n
 * @param {number} sampleRate
 * @param {number} freqHz
 * @returns {number}
 */
function computeGoertzelPower(buf, n, sampleRate, freqHz) {
  if (freqHz <= 0 || freqHz >= sampleRate * 0.45) return 0;
  if (!hannWindowBuf || hannWindowBuf.length !== n) {
    hannWindowBuf = new Float32Array(n);
    const denom = Math.max(1, n - 1);
    for (let i = 0; i < n; i++) {
      hannWindowBuf[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denom));
    }
  }
  const win = hannWindowBuf;
  const omega = (2 * Math.PI * freqHz) / sampleRate;
  const coeff = 2 * Math.cos(omega);
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    s0 = buf[i] * win[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return power > 0 ? power : 0;
}

/**
 * Busca o mínimo local de `cmndf` ao redor de `centerTau` dentro de [tauMin, tauMax].
 * @param {Float32Array} cmndf
 * @param {number} centerTau
 * @param {number} radius
 * @param {number} tauMin
 * @param {number} tauMax
 * @returns {number}
 */
function findLocalMinTau(cmndf, centerTau, radius, tauMin, tauMax) {
  const start = Math.max(tauMin, Math.round(centerTau - radius));
  const end = Math.min(tauMax, Math.round(centerTau + radius));
  let idx = start;
  let minVal = cmndf[start];
  for (let t = start + 1; t <= end; t++) {
    if (cmndf[t] < minVal) {
      minVal = cmndf[t];
      idx = t;
    }
  }
  return idx;
}

/**
 * Resolve erros de oitava/harmônico nos bordões do Oud (ex.: G2=98 Hz detectado como G3=196 Hz)
 * verificando vales de sub-harmônicos em 2*tau e 3*tau com discriminação por harmônicos ímpares.
 * @param {Float32Array} buf
 * @param {Float32Array} cmndf
 * @param {number} bestTau
 * @param {number} tauMin
 * @param {number} tauMax
 * @param {number} sampleRate
 * @param {number} activeThreshold
 * @returns {number}
 */
function resolveSubHarmonicTau(buf, cmndf, bestTau, tauMin, tauMax, sampleRate, activeThreshold) {
  const bestVal = cmndf[bestTau];
  const nSpec = Math.min(buf.length, 3072);
  let chosenTau = bestTau;

  // 1) Checagem de 2º harmônico (erro de 1 oitava acima: ex. G2 98 Hz -> G3 196 Hz)
  const twiceTarget = chosenTau * 2;
  if (twiceTarget <= tauMax) {
    const searchRad = Math.max(2, Math.round(chosenTau * 0.06));
    const subTau = findLocalMinTau(cmndf, twiceTarget, searchRad, tauMin, tauMax);
    const subFreq = sampleRate / subTau;
    const subVal = cmndf[subTau];

    if (
      subFreq >= minDetectHz &&
      subVal <= Math.min(0.30, Math.max(activeThreshold * 1.65, bestVal * 1.45 + 0.06))
    ) {
      const p1 = computeGoertzelPower(buf, nSpec, sampleRate, subFreq);
      const p2 = computeGoertzelPower(buf, nSpec, sampleRate, subFreq * 2);
      const p3 = computeGoertzelPower(buf, nSpec, sampleRate, subFreq * 3);
      const p4 = computeGoertzelPower(buf, nSpec, sampleRate, subFreq * 4);
      const p5 = computeGoertzelPower(buf, nSpec, sampleRate, subFreq * 5);
      const p6 = computeGoertzelPower(buf, nSpec, sampleRate, subFreq * 6);

      const oddEnergy = p1 + p3 + p5;
      const evenEnergy = p2 + p4 + p6;
      const totalEnergy = oddEnergy + evenEnergy;
      const oddRatio = totalEnergy > 1e-12 ? oddEnergy / totalEnergy : 0;
      const fundToSecond = p2 > 1e-12 ? p1 / p2 : 0;

      // Limiar calibrável por perfil de bordões (BALANCED / BASS_BOOST / STRICT_TREBLE)
      const oddThreshold = bassSubHarmonicBias === "BASS_BOOST"
        ? 0.028
        : (bassSubHarmonicBias === "STRICT_TREBLE" ? 0.075 : 0.045);
      const fundThreshold = bassSubHarmonicBias === "BASS_BOOST"
        ? 0.05
        : (bassSubHarmonicBias === "STRICT_TREBLE" ? 0.14 : 0.08);
      const deeperOddThreshold = bassSubHarmonicBias === "BASS_BOOST"
        ? 0.02
        : (bassSubHarmonicBias === "STRICT_TREBLE" ? 0.055 : 0.035);

      const deeperValley = subVal < bestVal * 0.78 && oddRatio >= deeperOddThreshold;
      const clearOddHarmonics = oddRatio >= oddThreshold || fundToSecond >= fundThreshold;

      if (deeperValley || clearOddHarmonics) {
        chosenTau = subTau;
      }
    }
  }

  // 2) Checagem de 3º harmônico em bordões muito graves (ex. C2 65.4 Hz -> G3 196.2 Hz)
  if (chosenTau === bestTau) {
    const tripleTarget = bestTau * 3;
    if (tripleTarget <= tauMax) {
      const searchRad3 = Math.max(2, Math.round(bestTau * 0.08));
      const sub3Tau = findLocalMinTau(cmndf, tripleTarget, searchRad3, tauMin, tauMax);
      const sub3Freq = sampleRate / sub3Tau;
      const sub3Val = cmndf[sub3Tau];

      if (
        sub3Freq >= minDetectHz &&
        sub3Freq <= 118 &&
        sub3Val <= Math.min(0.28, Math.max(activeThreshold * 1.55, bestVal * 1.4 + 0.05))
      ) {
        const q1 = computeGoertzelPower(buf, nSpec, sampleRate, sub3Freq);
        const q2 = computeGoertzelPower(buf, nSpec, sampleRate, sub3Freq * 2);
        const q3 = computeGoertzelPower(buf, nSpec, sampleRate, sub3Freq * 3);
        const q4 = computeGoertzelPower(buf, nSpec, sampleRate, sub3Freq * 4);
        const q5 = computeGoertzelPower(buf, nSpec, sampleRate, sub3Freq * 5);
        const q6 = computeGoertzelPower(buf, nSpec, sampleRate, sub3Freq * 6);

        const nonMult3 = q1 + q2 + q4 + q5;
        const mult3 = q3 + q6;
        const sum3 = nonMult3 + mult3;
        const nonMult3Ratio = sum3 > 1e-12 ? nonMult3 / sum3 : 0;

        if (nonMult3Ratio >= 0.16) {
          chosenTau = sub3Tau;
        }
      }
    }
  }

  return chosenTau;
}

let listening = false;
let starting = false;
let captureSessionToken = 0;
/** @type {number | undefined} */
let pitchDeviceChangeDebounceTimer;
/** @type {((code: string, rawErr?: unknown) => void) | null} */
let errorCallback = null;
/** @type {number | null} */
let rafId = null;
let lastFrameTs = 0;
let lastResumeAttemptTs = 0;
let suspendedUntilTs = 0;
let noiseGateRms = 0.008;

/** @type {PitchDetectionMode} */
let detectionMode = "MAQAM_24TET";
/** @type {PitchInputProfile} */
let inputProfile = "MIC";
/** @type {PitchInputChannel} */
let inputChannel = "AUTO";
/** @type {string} */
let selectedInputDeviceId = "";
/** @type {number | null} */
let lockedTunerCourse = null;

/** @type {number[]} */
let recentFreqWindow = [];
let smoothedFreqHz = 0;
/** @type {PitchDetectionResult | null} */
let lastValidResult = null;
let lastValidTs = 0;
let prevFrameRms = 0;
let onsetBlankUntilTs = 0;

/** @type {BassSubHarmonicBias} */
let bassSubHarmonicBias = (() => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const saved = window.localStorage.getItem(BASS_BIAS_STORAGE_KEY);
      if (saved === "BASS_BOOST" || saved === "STRICT_TREBLE" || saved === "BALANCED") {
        return saved;
      }
    }
  } catch {
    // modo privado
  }
  return "BALANCED";
})();

/** @type {(() => import("../core/urlState.js").OudAppState) | null} */
let stateGetter = null;
/** @type {((result: PitchDetectionResult | null) => void) | null} */
let detectionCallback = null;
/** @type {((level: PitchInputLevelInfo | null) => void) | null} */
let levelCallback = null;
/** @type {((devices: AudioInputDeviceInfo[]) => void) | null} */
let devicesChangeCallback = null;
/** @type {((active: boolean) => void) | null} */
let stateChangeCallback = null;

/**
 * Converte frequência (Hz) em cents acumulados a partir de C2 (65.41 Hz).
 * @param {number} freqHz
 */
function freqToCentsFromC2(freqHz) {
  return 1200 * Math.log2(freqHz / C2_REF_HZ);
}

/**
 * Converte cents acumulados a partir de C2 em frequência (Hz).
 * @param {number} centsFromC2
 */
function centsFromC2ToFreq(centsFromC2) {
  return C2_REF_HZ * Math.pow(2, centsFromC2 / 1200);
}

/**
 * Converte nível RMS linear (0..1) em escala percentual de VU (-60 dBFS -> 0%, 0 dBFS -> 100%).
 * @param {number} linearVal
 */
function linearToVuPct(linearVal) {
  const safe = Math.max(1e-5, linearVal);
  const db = 20 * Math.log10(safe);
  return Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
}

/**
 * Retorna a mediana de uma lista numérica pequena (imune a picos de batimento de ordens duplas).
 * @param {number[]} values
 */
function computeMedian(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Aplica em tempo real o roteamento de canais (Auto / Ch 1 / Ch 2) no grafo de entrada.
 */
function applyChannelRoutingToGraph() {
  if (!micAudioCtx || !ch1Gain || !ch2Gain) return;
  const now = micAudioCtx.currentTime;
  const g1 = inputChannel === "CH2" ? 0 : 1;
  const g2 = inputChannel === "CH1" ? 0 : 1;
  ch1Gain.gain.setTargetAtTime(g1, now, 0.01);
  ch2Gain.gain.setTargetAtTime(g2, now, 0.01);
}

/**
 * Aplica em tempo real a curva do filtro sidechain (Mic acústico vs. Linha / Interface DI):
 * - LINE: HPF 55 Hz (corta impactos de tampo/cabo) + LPF 1350 Hz (amacia estalo de piezo/risha no YIN)
 * - MIC:  HPF 48 Hz + LPF 3600 Hz (preserva projeção acústica natural)
 */
function applyInputProfileToGraph() {
  if (!micAudioCtx || !sidechainHPF || !sidechainLPF) return;
  const now = micAudioCtx.currentTime;
  const isLine = inputProfile === "LINE";

  const hpfHz = Math.max(40, Math.min(isLine ? 55 : 48, minDetectHz * 0.85));
  const lpfHz = isLine
    ? Math.max(1350, Math.min(4800, maxDetectHz * 2.2))
    : Math.max(3600, Math.min(6000, maxDetectHz * 2.6));

  sidechainHPF.frequency.setTargetAtTime(hpfHz, now, 0.015);
  sidechainHPF.Q.setTargetAtTime(0.707, now, 0.015);

  sidechainLPF.frequency.setTargetAtTime(lpfHz, now, 0.015);
  sidechainLPF.Q.setTargetAtTime(0.707, now, 0.015);
}

/**
 * Calcula nível pré-filtro (RMS, Peak, dBFS, Clipping) diretamente do canal escolhido da interface.
 * @param {Float32Array} buf
 * @returns {PitchInputLevelInfo}
 */
function computeInputLevel(buf) {
  let sumSq = 0;
  let peak = 0;
  const len = buf.length;
  for (let i = 0; i < len; i++) {
    const v = buf[i];
    const abs = v < 0 ? -v : v;
    if (abs > peak) peak = abs;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / len);
  const db = Math.max(-60, Math.min(0, 20 * Math.log10(Math.max(1e-5, rms))));
  const pct = linearToVuPct(rms);
  const gatePct = linearToVuPct(noiseGateRms);

  return {
    rms,
    peak,
    db,
    pct,
    clipping: peak >= 0.94,
    aboveGate: rms >= noiseGateRms,
    gatePct
  };
}

/**
 * Executa o algoritmo YIN (CMNDF + interpolação parabólica) sobre um buffer temporal.
 *
 * @param {Float32Array} buf
 * @param {number} sampleRate
 * @returns {{ freqHz: number, clarity: number, rms: number } | null}
 */
export function detectPitchYIN(buf, sampleRate, gateOverride = noiseGateRms) {
  const len = buf.length;
  let sumSq = 0;
  for (let i = 0; i < len; i++) {
    const v = buf[i];
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / len);
  if (rms < gateOverride) return null;

  const tauMin = Math.max(2, Math.floor(sampleRate / maxDetectHz));
  const maxSafeTau = Math.max(tauMin + 2, len - YIN_WINDOW - 1);
  const tauMax = Math.min(maxSafeTau, Math.ceil(sampleRate / minDetectHz));
  if (tauMax <= tauMin + 2) return null;

  if (!yinDiffBuf || yinDiffBuf.length < tauMax + 2) {
    yinDiffBuf = new Float32Array(tauMax + 2);
    yinCmndfBuf = new Float32Array(tauMax + 2);
  }
  const diff = yinDiffBuf;
  const cmndf = /** @type {Float32Array} */ (yinCmndfBuf);

  diff[0] = 0;
  cmndf[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= tauMax; tau++) {
    let acc = 0;
    for (let j = 0; j < YIN_WINDOW; j++) {
      const delta = buf[j] - buf[j + tau];
      acc += delta * delta;
    }
    diff[tau] = acc;
    runningSum += acc;
    cmndf[tau] = runningSum > 0 ? (acc * tau) / runningSum : 1;
  }

  // No modo Linha (interface), o sinal limpo permite limiar ligeiramente mais firme contra harmônicos do piezo
  const activeThreshold = inputProfile === "LINE" ? 0.13 : YIN_THRESHOLD;

  let bestTau = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmndf[tau] < activeThreshold) {
      while (tau + 1 <= tauMax && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    let minVal = 1;
    let minIdx = -1;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        minIdx = tau;
      }
    }
    if (minIdx !== -1 && minVal <= YIN_FALLBACK_MAX) {
      bestTau = minIdx;
    }
  }

  if (bestTau === -1) return null;

  // Corrige travamento no 2º/3º harmônico dos bordões graves (ex.: G2 na 5ª ordem -> G3 na 2ª)
  bestTau = resolveSubHarmonicTau(buf, cmndf, bestTau, tauMin, tauMax, sampleRate, activeThreshold);

  // Interpolação parabólica para precisão sub-cent
  let refinedTau = bestTau;
  if (bestTau > tauMin && bestTau < tauMax) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      const shift = Math.max(-0.5, Math.min(0.5, (s2 - s0) / denom));
      refinedTau = bestTau + shift;
    }
  }

  const freqHz = sampleRate / refinedTau;
  if (!Number.isFinite(freqHz) || freqHz < minDetectHz || freqHz > maxDetectHz) {
    return null;
  }

  const clarity = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
  return { freqHz, clarity, rms };
}

/**
 * Resolve o alvo musical (Afinador 6 Ordens, Maqam/Jins com cents_dev ou 24-TET puro)
 * a partir de uma frequência estabilizada em Hz.
 *
 * @param {number} freqHz
 * @param {import("../core/urlState.js").OudAppState} state
 * @param {PitchDetectionMode} [mode=detectionMode]
 * @param {number | null} [courseLock=lockedTunerCourse]
 * @param {number} [rms=0.05]
 * @param {number} [clarity=0.9]
 * @returns {PitchDetectionResult}
 */
export function resolvePitchTarget(
  freqHz,
  state,
  mode = detectionMode,
  courseLock = lockedTunerCourse,
  rms = 0.05,
  clarity = 0.9
) {
  const detectedCentsFromC2 = freqToCentsFromC2(freqHz);
  const continuousAbsQ = detectedCentsFromC2 / 50;
  const playedAbsQ = Math.round(continuousAbsQ);
  const playedPitchClassQ = ((playedAbsQ % 24) + 24) % 24;

  // =========================================================================
  // MODO 1: AFINADOR DAS 6 ORDENS (DB.tunings)
  // =========================================================================
  if (mode === "TUNER") {
    const tuning = DB.tunings.find(x => x.id === state.tuningId) || DB.tunings[0];
    let targetCourse = courseLock !== null
      ? tuning.courses.find(c => c.course === courseLock) || null
      : null;

    if (!targetCourse) {
      let minAbsDiff = Infinity;
      for (const cObj of tuning.courses) {
        const diff = Math.abs(1200 * Math.log2(freqHz / cObj.freq_hz));
        if (diff < minAbsDiff) {
          minAbsDiff = diff;
          targetCourse = cObj;
        }
      }
    }

    const chosen = targetCourse || tuning.courses[0];
    const centsOff = 1200 * Math.log2(freqHz / chosen.freq_hz);
    const absOff = Math.abs(centsOff);
    const pcQ = ((chosen.abs_q % 24) + 24) % 24;
    const pc = PITCH_CLASSES_24[pcQ] || PITCH_CLASSES_24[0];

    /** @type {IntonationStatus} */
    let status = "OFF";
    if (absOff <= 5) status = "IN_TUNE";
    else if (absOff <= 18) status = "CLOSE";

    return {
      active: true,
      isHolding: false,
      mode,
      freqHz,
      targetFreqHz: chosen.freq_hz,
      rms,
      clarity,
      continuousAbsQ,
      targetAbsQ: chosen.abs_q,
      pitchClassQ: pcQ,
      playedPitchClassQ,
      playedAbsQ,
      octave: Math.floor(chosen.abs_q / 24) + 2,
      noteName: pc.flat,
      arabicName: pc.arabic,
      isMicro: pc.micro,
      degree: "",
      traditionalCentsDev: 0,
      centsOff,
      meterCents: Math.max(-50, Math.min(50, centsOff)),
      inScale: true,
      status,
      direction: absOff <= 5 ? "OK" : (centsOff < 0 ? "FLAT" : "SHARP"),
      courseNumber: chosen.course,
      courseLabel: chosen.label
    };
  }

  // =========================================================================
  // MODO 2: CROMÁTICO 24-TET PURO (50 cents exatos por quarto de tom)
  // =========================================================================
  if (mode === "CHROMATIC_24TET") {
    const targetAbsQ = playedAbsQ;
    const targetCents = targetAbsQ * 50;
    const centsOff = detectedCentsFromC2 - targetCents;
    const absOff = Math.abs(centsOff);
    const pc = PITCH_CLASSES_24[playedPitchClassQ] || PITCH_CLASSES_24[0];

    // Guia passivo das 6 ordens: identifica se a nota cromática tocada coincide com alguma corda solta
    const tuning = DB.tunings.find(x => x.id === state.tuningId) || DB.tunings[0];
    let matchedCourse = null;
    if (tuning && Array.isArray(tuning.courses)) {
      let bestDiff = 95;
      for (const cObj of tuning.courses) {
        const diff = Math.abs(1200 * Math.log2(freqHz / cObj.freq_hz));
        if (diff < bestDiff) {
          bestDiff = diff;
          matchedCourse = cObj;
        }
      }
    }

    /** @type {IntonationStatus} */
    let status = "OFF";
    if (absOff <= 6) status = "IN_TUNE";
    else if (absOff <= 18) status = "CLOSE";

    return {
      active: true,
      isHolding: false,
      mode,
      freqHz,
      targetFreqHz: centsFromC2ToFreq(targetCents),
      rms,
      clarity,
      continuousAbsQ,
      targetAbsQ,
      pitchClassQ: playedPitchClassQ,
      playedPitchClassQ,
      playedAbsQ,
      octave: Math.floor(targetAbsQ / 24) + 2,
      noteName: pc.flat,
      arabicName: pc.arabic,
      isMicro: pc.micro,
      degree: "",
      traditionalCentsDev: 0,
      centsOff,
      meterCents: Math.max(-50, Math.min(50, centsOff)),
      inScale: true,
      status,
      direction: absOff <= 6 ? "OK" : (centsOff < 0 ? "FLAT" : "SHARP"),
      courseNumber: matchedCourse ? matchedCourse.course : null,
      courseLabel: matchedCourse ? matchedCourse.label : ""
    };
  }

  // =========================================================================
  // MODO 3 (PADRÃO): INTONAÇÃO NO MAQAM / JINS ATIVO (COM cents_dev)
  // =========================================================================
  const activeStruct = getActiveStructure(state);
  const effRootQ = ((activeStruct.effectiveRootQ % 24) + 24) % 24;

  /** @type {Map<number, { pcQ: number, degree: string, centsDev: number }>} */
  const scaleDegreesByPc = new Map();
  activeStruct.intervals.forEach((intQ, idx) => {
    const modQ = ((intQ % 24) + 24) % 24;
    const pcQ = (effRootQ + modQ) % 24;
    if (!scaleDegreesByPc.has(pcQ)) {
      const dev = activeStruct.centsMap[intQ] ?? activeStruct.centsMap[modQ] ?? 0;
      scaleDegreesByPc.set(pcQ, {
        pcQ,
        degree: activeStruct.degrees[idx] || "",
        centsDev: dev
      });
    }
  });

  let bestTarget = {
    absQ: playedAbsQ,
    pcQ: playedPitchClassQ,
    degree: "",
    centsDev: 0,
    targetCents: playedAbsQ * 50,
    diffCents: 9999
  };

  for (let oct = 0; oct <= 4; oct++) {
    scaleDegreesByPc.forEach((info) => {
      const candAbsQ = oct * 24 + info.pcQ;
      const candTargetCents = candAbsQ * 50 + info.centsDev;
      const diff = detectedCentsFromC2 - candTargetCents;
      if (Math.abs(diff) < Math.abs(bestTarget.diffCents)) {
        bestTarget = {
          absQ: candAbsQ,
          pcQ: info.pcQ,
          degree: info.degree,
          centsDev: info.centsDev,
          targetCents: candTargetCents,
          diffCents: diff
        };
      }
    });
  }

  const centsOff = bestTarget.diffCents;
  const absOff = Math.abs(centsOff);
  const inScale = absOff <= 32;
  const pc = PITCH_CLASSES_24[bestTarget.pcQ] || PITCH_CLASSES_24[0];

  /** @type {IntonationStatus} */
  let status = "OUT_OF_SCALE";
  if (inScale) {
    if (absOff <= 7) status = "IN_TUNE";
    else if (absOff <= 22) status = "CLOSE";
    else status = "OFF";
  }

  return {
    active: true,
    isHolding: false,
    mode,
    freqHz,
    targetFreqHz: centsFromC2ToFreq(bestTarget.targetCents),
    rms,
    clarity,
    continuousAbsQ,
    targetAbsQ: bestTarget.absQ,
    pitchClassQ: bestTarget.pcQ,
    playedPitchClassQ,
    playedAbsQ,
    octave: Math.floor(bestTarget.absQ / 24) + 2,
    noteName: pc.flat,
    arabicName: pc.arabic,
    isMicro: pc.micro,
    degree: bestTarget.degree,
    traditionalCentsDev: bestTarget.centsDev,
    centsOff,
    meterCents: Math.max(-50, Math.min(50, centsOff)),
    inScale,
    status,
    direction: absOff <= 7 ? "OK" : (centsOff < 0 ? "FLAT" : "SHARP"),
    courseNumber: null,
    courseLabel: ""
  };
}

/**
 * Loop de captura e análise em tempo real (~22 fps).
 * @param {number} nowTs
 */
function tickAnalysisLoop(nowTs) {
  if (!listening) return;
  rafId = window.requestAnimationFrame(tickAnalysisLoop);

  if (nowTs - lastFrameTs < FRAME_INTERVAL_MS) return;
  lastFrameTs = nowTs;

  if (!analyser || !timeDomainBuf || !micAudioCtx || !stateGetter) return;

  // Recupera o AudioContext caso o iOS o coloque em "suspended" ou "interrupted"
  if (micAudioCtx.state !== "running") {
    if (nowTs - lastResumeAttemptTs > 450) {
      lastResumeAttemptTs = nowTs;
      micAudioCtx.resume().catch(() => {});
    }
    return;
  }

  // Atualiza medidor VU/Clip pré-filtro mesmo abaixo do gate
  if (meterAnalyser && meterDomainBuf && levelCallback) {
    meterAnalyser.getFloatTimeDomainData(meterDomainBuf);
    try { levelCallback(computeInputLevel(meterDomainBuf)); } catch { /* isolado */ }
  }

  // Pausa temporária apenas no modo MIC (no modo LINE com interface não há eco acústico)
  if (inputProfile !== "LINE" && nowTs < suspendedUntilTs) return;

  const useWorkletBuf = Boolean(
    latestWorkletSamples &&
    latestWorkletSamples.length === timeDomainBuf.length &&
    (performance.now() - latestWorkletTs) < 140
  );
  if (useWorkletBuf && latestWorkletSamples) {
    timeDomainBuf.set(latestWorkletSamples);
  } else {
    analyser.getFloatTimeDomainData(timeDomainBuf);
  }
  const raw = detectPitchYIN(timeDomainBuf, micAudioCtx.sampleRate);

  if (!raw) {
    prevFrameRms = 0;
    onsetBlankUntilTs = 0;
    recentFreqWindow = [];
    if (lastValidResult && nowTs - lastValidTs <= HOLD_MS) {
      if (!lastValidResult.isHolding) {
        lastValidResult = { ...lastValidResult, isHolding: true };
        try { detectionCallback?.(lastValidResult); } catch { /* isolado */ }
      }
    } else if (lastValidResult !== null) {
      lastValidResult = null;
      smoothedFreqHz = 0;
      try { detectionCallback?.(null); } catch { /* isolado */ }
    }
    return;
  }

  // Filtro de transiente de ataque da Risha: evita piscada de corda/nota errada no golpe percussivo
  const onsetDecision = evaluateRishaAttackFilter(
    raw,
    prevFrameRms,
    nowTs,
    onsetBlankUntilTs,
    noiseGateRms
  );
  prevFrameRms = onsetDecision.nextPrevRms;
  onsetBlankUntilTs = onsetDecision.nextBlankUntilTs;
  if (onsetDecision.suppressFrame) {
    recentFreqWindow = [];
    return;
  }

  // Se houve salto melódico > 70 cents (~1.4 quarto de tom), reinicia a janela de mediana
  if (smoothedFreqHz > 0) {
    const jumpCents = Math.abs(1200 * Math.log2(raw.freqHz / smoothedFreqHz));
    if (jumpCents > 70) {
      recentFreqWindow = [];
      smoothedFreqHz = raw.freqHz;
    }
  }

  recentFreqWindow.push(raw.freqHz);
  const maxWindow = inputProfile === "LINE" ? 3 : 4;
  if (recentFreqWindow.length > maxWindow) {
    recentFreqWindow.shift();
  }

  const medianFreq = computeMedian(recentFreqWindow);
  const stabilizedHz = lowEndStabilizer.stabilizeFrequency(medianFreq);
  const base440Hz = pitchReferenceA4Hz !== DEFAULT_A4_HZ
    ? normalizeFreqFromA4To440(stabilizedHz, pitchReferenceA4Hz)
    : stabilizedHz;
  const smoothAlpha = inputProfile === "LINE" ? 0.72 : 0.65;
  smoothedFreqHz = smoothedFreqHz > 0
    ? smoothedFreqHz * (1 - smoothAlpha) + medianFreq * smoothAlpha
    : medianFreq;

  const currentState = stateGetter();
  const resolved = resolvePitchTarget(
    base440Hz,
    currentState,
    detectionMode,
    lockedTunerCourse,
    raw.rms,
    raw.clarity
  );

  lastValidResult = resolved;
  lastValidTs = nowTs;
  const enriched = applyStabilizerToDetection(resolved, stabilizedHz);
  lastValidResult = enriched;
  try { detectionCallback?.(enriched); } catch { /* isolado */ }
}

/**
 * Lista todas as entradas de áudio disponíveis (Microfone Interno, Interface USB, etc.).
 * Os rótulos completos aparecem após a primeira concessão de permissão pelo navegador.
 *
 * @returns {Promise<AudioInputDeviceInfo[]>}
 */
export async function listAudioInputDevices() {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.enumerateDevices !== "function"
  ) {
    return [];
  }

  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const inputs = all.filter(d => d.kind === "audioinput");
    return inputs.map((dev, idx) => ({
      deviceId: dev.deviceId || "",
      label: dev.label || `Entrada de Áudio ${idx + 1}`
    }));
  } catch {
    return [];
  }
}

/**
 * Solicita acesso à entrada de áudio selecionada (preservando 2 canais discretos para interfaces USB)
 * com fallback automático caso o dispositivo salvo tenha sido desconectado ou o WKWebView rejeite DSP flags.
 */
async function requestAudioInputStream() {
  const buildFullConstraints = (/** @type {boolean} */ includeDeviceId) => {
    /** @type {any} */
    const audio = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: { ideal: 2 }
    };
    if (includeDeviceId && selectedInputDeviceId) {
      audio.deviceId = { exact: selectedInputDeviceId };
    }
    return { audio, video: false };
  };

  try {
    return await navigator.mediaDevices.getUserMedia(buildFullConstraints(Boolean(selectedInputDeviceId)));
  } catch (firstErr) {
    const name = /** @type {any} */ (firstErr)?.name || "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
      throw firstErr;
    }

    // Se um deviceId salvo não estiver mais conectado, volta para o dispositivo padrão
    if (selectedInputDeviceId && (name === "OverconstrainedError" || name === "NotFoundError")) {
      selectedInputDeviceId = "";
      try {
        return await navigator.mediaDevices.getUserMedia(buildFullConstraints(false));
      } catch {
        // Segue para fallback mínimo
      }
    }

    // Fallback para Chrome iOS / WKWebView caso channelCount/flags sejam recusados
    if (selectedInputDeviceId) {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { ideal: selectedInputDeviceId } },
          video: false
        });
      } catch {
        selectedInputDeviceId = "";
      }
    }

    return await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false
    });
  }
}

/**
 * Mapeia erros de permissão/dispositivo do navegador para códigos padronizados.
 * @param {any} err
 * @returns {"PERMISSION_DENIED"|"NO_MICROPHONE"|"INSECURE_CONTEXT"|"UNSUPPORTED"|"UNKNOWN"}
 */
function classifyMicError(err) {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "INSECURE_CONTEXT";
  }
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
    return "UNSUPPORTED";
  }
  const name = err?.name || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return "PERMISSION_DENIED";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
    return "NO_MICROPHONE";
  }
  return "UNKNOWN";
}

/**
 * Inicia a captura de áudio (Microfone ou Interface em Linha) e o loop de detecção 24-TET.
 * Deve ser chamado diretamente dentro de um clique/toque do usuário.
 *
 * @param {{
 *   getState: () => import("../core/urlState.js").OudAppState,
 *   onDetection: (result: PitchDetectionResult | null) => void,
 *   onLevel?: (level: PitchInputLevelInfo | null) => void,
 *   onDevicesChange?: (devices: AudioInputDeviceInfo[]) => void,
 *   onError?: (code: "PERMISSION_DENIED"|"NO_MICROPHONE"|"INSECURE_CONTEXT"|"UNSUPPORTED"|"UNKNOWN", rawErr?: any) => void,
 *   onStateChange?: (active: boolean) => void
 * }} config
 * @returns {Promise<boolean>}
 */
export async function startPitchListening(config) {
  stateGetter = config?.getState || null;
  detectionCallback = config?.onDetection || null;
  levelCallback = config?.onLevel || null;
  devicesChangeCallback = config?.onDevicesChange || null;
  stateChangeCallback = config?.onStateChange || null;
  errorCallback = config?.onError || null;

  if (listening || starting) return true;

  if (typeof window !== "undefined" && !window.isSecureContext) {
    errorCallback?.("INSECURE_CONTEXT");
    return false;
  }

  if (typeof navigator === "undefined" || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
    errorCallback?.("UNSUPPORTED");
    return false;
  }

  const AudioCtxCtor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  if (!AudioCtxCtor) {
    errorCallback?.("UNSUPPORTED");
    return false;
  }

  const mySessionToken = ++captureSessionToken;
  starting = true;

  /** @type {MediaStream | null} */
  let localStream = null;
  /** @type {AudioContext | null} */
  let localCtx = null;

  try {
    // 1. Prepara a sessão do iOS para "play-and-record" ANTES do getUserMedia()
    setMicSessionActive(true);

    // 2. Cria e acorda o AudioContext SINCRONAMENTE dentro do gesto do usuário
    localCtx = new AudioCtxCtor();
    micAudioCtx = localCtx;
    if (localCtx.state !== "running") {
      localCtx.resume().catch(() => {});
    }

    // 3. Solicita o stream da interface/microfone (com suporte a deviceId e 2 canais)
    localStream = await requestAudioInputStream();

    // Verifica se a sessão foi cancelada/reiniciada durante o await do getUserMedia()
    if (mySessionToken !== captureSessionToken || !starting || micAudioCtx !== localCtx) {
      localStream.getTracks().forEach((tr) => { try { tr.stop(); } catch {} });
      if (localCtx && localCtx !== micAudioCtx) {
        try { localCtx.close(); } catch {}
      }
      if (mySessionToken === captureSessionToken) stopPitchListening();
      return false;
    }

    micStream = localStream;

    // Sincroniza o deviceId realmente entregue pelo navegador (caso tenha havido fallback)
    const activeTrack = micStream.getAudioTracks()[0];
    const trackSettings = activeTrack && typeof activeTrack.getSettings === "function"
      ? activeTrack.getSettings()
      : null;
    if (trackSettings && trackSettings.deviceId && selectedInputDeviceId) {
      selectedInputDeviceId = trackSettings.deviceId;
    }

    // Trata desconexão abrupta de hardware (ex.: interface USB removida durante a prática)
    if (activeTrack && typeof activeTrack.addEventListener === "function") {
      activeTrack.addEventListener("ended", () => {
        if (mySessionToken !== captureSessionToken || !listening) return;
        stopPitchListening();
        try { errorCallback?.("DEVICE_DISCONNECTED"); } catch { /* isolado */ }
      }, { once: true });
    }

    // 4. Retoma o AudioContext novamente após abrir o stream (o iOS pode marcar "interrupted")
    if (micAudioCtx.state !== "running") {
      await micAudioCtx.resume();
    }

    if (mySessionToken !== captureSessionToken || !starting || micAudioCtx !== localCtx) {
      localStream.getTracks().forEach((tr) => { try { tr.stop(); } catch {} });
      if (mySessionToken === captureSessionToken) stopPitchListening();
      return false;
    }

    // 5. Grafo profissional de entrada:
    //    Source -> ChannelSplitter(2) -> [Ch1Gain, Ch2Gain] -> ChannelMixer
    //           -> MeterAnalyser (VU/Clip pré-filtro)
    //           -> HPF -> LPF (sidechain YIN) -> Analyser -> SilentSink(0) -> Destination
    micSource = micAudioCtx.createMediaStreamSource(micStream);
    channelSplitter = micAudioCtx.createChannelSplitter(2);
    ch1Gain = micAudioCtx.createGain();
    ch2Gain = micAudioCtx.createGain();
    channelMixer = micAudioCtx.createGain();

    meterAnalyser = micAudioCtx.createAnalyser();
    meterAnalyser.fftSize = METER_FFT_SIZE;
    meterAnalyser.smoothingTimeConstant = 0;

    sidechainHPF = micAudioCtx.createBiquadFilter();
    sidechainHPF.type = "highpass";

    sidechainLPF = micAudioCtx.createBiquadFilter();
    sidechainLPF.type = "lowpass";

    analyser = micAudioCtx.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = 0;

    silentSinkGain = micAudioCtx.createGain();
    silentSinkGain.gain.setValueAtTime(0, micAudioCtx.currentTime);

    micSource.connect(channelSplitter);
    channelSplitter.connect(ch1Gain, 0);
    channelSplitter.connect(ch2Gain, 1);
    ch1Gain.connect(channelMixer);
    ch2Gain.connect(channelMixer);

    channelMixer.connect(meterAnalyser);
    captureConditioner = createCaptureConditioner(micAudioCtx, captureSignalConfig);
    channelMixer.connect(captureConditioner.input);
    captureConditioner.output.connect(sidechainHPF);
    sidechainHPF.connect(sidechainLPF);
    sidechainLPF.connect(analyser);
    analyser.connect(silentSinkGain);
    silentSinkGain.connect(micAudioCtx.destination);

    // Etapa 2A: AudioWorklet na Audio Render Thread com fallback transparente para AnalyserNode
    if (workletHandle) {
      try { workletHandle.dispose(); } catch {}
      workletHandle = null;
    }
    latestWorkletSamples = null;
    latestWorkletTs = 0;
    activeDspEngine = "analyser";
    const wlCtx = micAudioCtx;
    const wlTap = sidechainLPF;
    const wlBufSize = analyser?.fftSize || 4096;
    attachLowLatencyWorklet(wlCtx, {
      sourceNode: wlTap,
      bufferSize: wlBufSize,
      hopSize: 1024,
      onFrame: (frame) => {
        if (mySessionToken !== captureSessionToken || micAudioCtx !== wlCtx) return;
        latestWorkletSamples = frame.samples;
        latestWorkletTs = performance.now();
      }
    }).then((handle) => {
      if (mySessionToken !== captureSessionToken || micAudioCtx !== wlCtx) {
        try { handle.dispose(); } catch {}
        return;
      }
      workletHandle = handle;
      activeDspEngine = handle.engine;
    }).catch(() => {
      activeDspEngine = "analyser";
    });

    applyChannelRoutingToGraph();
    applyInputProfileToGraph();

    timeDomainBuf = new Float32Array(FFT_SIZE);
    meterDomainBuf = new Float32Array(METER_FFT_SIZE);

    starting = false;
    listening = true;
    recentFreqWindow = [];
    smoothedFreqHz = 0;
    lastValidResult = null;
    lastFrameTs = 0;
    lastResumeAttemptTs = 0;

    // Atualiza lista de dispositivos agora que os labels reais foram liberados pela permissão
    if (devicesChangeCallback) {
      listAudioInputDevices().then(devs => {
        devicesChangeCallback?.(devs);
      }).catch(() => {});
    }

    try { stateChangeCallback?.(true); } catch { /* isolado */ }
    rafId = window.requestAnimationFrame(tickAnalysisLoop);
    return true;
  } catch (err) {
    if (localStream && localStream !== micStream) {
      localStream.getTracks().forEach((tr) => { try { tr.stop(); } catch {} });
    }
    if (mySessionToken === captureSessionToken) {
      starting = false;
      stopPitchListening();
      try { errorCallback?.(classifyMicError(err), err); } catch { /* isolado */ }
    }
    return false;
  }
}

/**
 * Encerra imediatamente a captura de áudio e libera hardware/bateria do sistema operacional.
 */
export function stopPitchListening() {
  captureSessionToken += 1;
  lowEndStabilizer.reset();
  lastStabilizedTargetKey = null;
  const wasListening = listening;
  listening = false;
  starting = false;

  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }

  const safeDisconnect = (/** @type {AudioNode | null} */ node) => {
    if (!node) return;
    try {
      node.disconnect();
    } catch {
      // Ignora
    }
  };

  safeDisconnect(micSource);
  safeDisconnect(channelSplitter);
  safeDisconnect(ch1Gain);
  safeDisconnect(ch2Gain);
  safeDisconnect(channelMixer);
  safeDisconnect(meterAnalyser);
  try { captureConditioner?.disconnect(); } catch {}
  captureConditioner = null;
  safeDisconnect(sidechainHPF);
  if (workletHandle) {
    try { workletHandle.dispose(); } catch {}
    workletHandle = null;
  }
  latestWorkletSamples = null;
  latestWorkletTs = 0;
  activeDspEngine = isAudioWorkletCapable() ? "audioworklet_ready" : "analyser";
  safeDisconnect(sidechainLPF);
  safeDisconnect(analyser);
  safeDisconnect(silentSinkGain);

  micSource = null;
  channelSplitter = null;
  ch1Gain = null;
  ch2Gain = null;
  channelMixer = null;
  meterAnalyser = null;
  sidechainHPF = null;
  sidechainLPF = null;
  analyser = null;
  silentSinkGain = null;
  timeDomainBuf = null;
  meterDomainBuf = null;

  if (micStream) {
    micStream.getTracks().forEach(track => {
      try {
        track.stop();
      } catch {
        // Ignora
      }
    });
    micStream = null;
  }

  if (micAudioCtx) {
    try {
      micAudioCtx.close();
    } catch {
      // Ignora
    }
    micAudioCtx = null;
  }

  // Devolve o iOS para a sessão de Playback normal
  setMicSessionActive(false);

  recentFreqWindow = [];
  smoothedFreqHz = 0;
  prevFrameRms = 0;
  onsetBlankUntilTs = 0;
  lastValidResult = null;

  try { levelCallback?.(null); } catch { /* isolado */ }
  try { detectionCallback?.(null); } catch { /* isolado */ }
  if (wasListening) {
    try { stateChangeCallback?.(false); } catch { /* isolado */ }
  }
}

/**
 * Retorna o MediaStream ativo do microfone/interface (somente leitura) para
 * gravação paralela no Melógrafo sem abrir um segundo fluxo de entrada.
 * @returns {MediaStream | null}
 */
export function getActiveInputMediaStream() {
  return listening && micStream ? micStream : null;
}

export function isPitchListening() {
  return listening;
}

/** @param {PitchDetectionMode} mode */
export function setPitchDetectionMode(mode) {
  lowEndStabilizer.reset();
  detectionMode = mode;
  recentFreqWindow = [];
  lastValidResult = null;
}

/** @returns {PitchDetectionMode} */
export function getPitchDetectionMode() {
  return detectionMode;
}

/**
 * Alterna entre entrada acústica ("MIC") e interface de áudio em linha ("LINE").
 * Atualiza o filtro sidechain em tempo real sem derrubar a captura.
 * @param {PitchInputProfile} profile
 */
export function setPitchInputProfile(profile) {
  inputProfile = profile === "LINE" ? "LINE" : "MIC";
  recentFreqWindow = [];
  applyInputProfileToGraph();
}

/** @returns {PitchInputProfile} */
export function getPitchInputProfile() {
  return inputProfile;
}

/**
 * Seleciona qual canal da interface de áudio alimenta o detector ("AUTO" | "CH1" | "CH2").
 * Atualiza em tempo real sem reiniciar o stream.
 * @param {PitchInputChannel} channel
 */
export function setPitchInputChannel(channel) {
  if (channel === "CH1" || channel === "CH2" || channel === "AUTO") {
    inputChannel = channel;
  } else {
    inputChannel = "AUTO";
  }
  recentFreqWindow = [];
  applyChannelRoutingToGraph();
}

/** @returns {PitchInputChannel} */
export function getPitchInputChannel() {
  return inputChannel;
}

/**
 * Define o deviceId preferido da interface de áudio ("" = entrada padrão do sistema).
 * Para aplicar um novo dispositivo enquanto já estiver escutando, reinicie o stream.
 * @param {string} deviceId
 */
export function setPitchInputDeviceId(deviceId) {
  selectedInputDeviceId = typeof deviceId === "string" ? deviceId : "";
}

/** @returns {string} */
export function getPitchInputDeviceId() {
  return selectedInputDeviceId;
}

/**
 * Trava o modo Afinador em uma ordem específica (1..6) ou volta para detecção automática (`null`).
 * @param {number | null} courseNum
 */
export function setLockedTunerCourse(courseNum) {
  lockedTunerCourse = courseNum;
}

/** @returns {number | null} */
export function getLockedTunerCourse() {
  return lockedTunerCourse;
}

/**
 * Ajusta o limiar do Noise Gate (ex: 0.004 para linha baixa, 0.008 padrão, 0.022 ambiente ruidoso).
 * @param {number} rmsThreshold
 */
export function setPitchNoiseGate(rmsThreshold) {
  const num = Number(rmsThreshold);
  if (!Number.isFinite(num)) return;
  noiseGateRms = Math.max(0.002, Math.min(0.08, num));
}

/** @returns {number} */
export function getPitchNoiseGate() {
  return noiseGateRms;
}

/**
 * Suspende brevemente a detecção para evitar eco acústico no modo MIC.
 * No modo LINE (interface de áudio com fones), é ignorado para manter leitura contínua.
 * @param {number} [durationMs=380]
 */
export function suspendPitchDetection(durationMs = 380) {
  if (!listening || inputProfile === "LINE") return;
  const dur = Number(durationMs);
  const safeDur = Math.max(0, Math.min(15000, Number.isFinite(dur) ? dur : 380));
  suspendedUntilTs = performance.now() + safeDur;
  recentFreqWindow = [];
}

// Encerra captura (mesmo se ainda em boot/permissão) ao ocultar a tela e debounced devicechange
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && (listening || starting)) {
      stopPitchListening();
    }
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (listening || starting) {
      stopPitchListening();
    }
  });
}

if (
  typeof navigator !== "undefined" &&
  navigator.mediaDevices &&
  typeof navigator.mediaDevices.addEventListener === "function"
) {
  navigator.mediaDevices.addEventListener("devicechange", () => {
    if (!devicesChangeCallback) return;
    if (typeof window !== "undefined") {
      window.clearTimeout(pitchDeviceChangeDebounceTimer);
      pitchDeviceChangeDebounceTimer = window.setTimeout(() => {
        pitchDeviceChangeDebounceTimer = undefined;
        listAudioInputDevices().then(devs => {
          try { devicesChangeCallback?.(devs); } catch { /* isolado */ }
        }).catch(() => {});
      }, 220);
    } else {
      listAudioInputDevices().then(devs => {
        try { devicesChangeCallback?.(devs); } catch { /* isolado */ }
      }).catch(() => {});
    }
  });
}

// --- Diapasão A4 & Estabilizador de Graves (String Atlas Upgrade) ---
let pitchReferenceA4Hz = loadSavedA4Hz();
const lowEndStabilizer = new PitchStabilizer();
/** @type {string | null} */
let lastStabilizedTargetKey = null;

/**
 * Define o diapasão global de referência A4 (415–446 Hz) para o detector e afinador.
 * @param {number} a4Hz
 */
export function setPitchReferenceA4Hz(a4Hz) {
  const next = clampA4Hz(a4Hz);
  if (next !== pitchReferenceA4Hz) {
    pitchReferenceA4Hz = next;
    lowEndStabilizer.reset();
    lastStabilizedTargetKey = null;
    recentFreqWindow = [];
  }
  return pitchReferenceA4Hz;
}

/**
 * Retorna telemetria de estabilidade da sessão de captura YIN/microfone.
 */
export function getPitchDspEngine() {
  return activeDspEngine;
}

export function getPitchEngineDiagnostics() {
  return {
    dspEngine: activeDspEngine,
    workletCapable: isAudioWorkletCapable(),
    listening: Boolean(listening),
    starting: Boolean(starting),
    mode: detectionMode,
    inputProfile,
    inputChannel,
    noiseGateRms,
    a4Hz: pitchReferenceA4Hz,
    captureSessionToken,
    hasActiveStream: Boolean(micStream),
    suspended: typeof performance !== "undefined" ? performance.now() < suspendedUntilTs : false
  };
}

/**
 * Retorna o diapasão A4 ativo no detector (415–446 Hz).
 * @returns {number}
 */
export function getPitchReferenceA4Hz() {
  return pitchReferenceA4Hz;
}

/**
 * Reseta o estado do PitchStabilizer (ex.: ao iniciar/parar escuta ou trocar modo).
 */
/**
 * Avalia se o frame atual corresponde ao transiente percussivo de ataque da Risha.
 * Quando o RMS salta abruptamente e a clareza do YIN ainda está turva (< 0.91),
 * suprime 1 frame (~38 ms) para evitar piscar em harmônico ou corda incorreta.
 *
 * @param {{ rms: number, clarity: number }} raw
 * @param {number} prevRms
 * @param {number} nowTs
 * @param {number} currentBlankUntilTs
 * @param {number} gateRms
 * @returns {{ suppressFrame: boolean, isOnset: boolean, nextPrevRms: number, nextBlankUntilTs: number }}
 */
export function evaluateRishaAttackFilter(raw, prevRms, nowTs, currentBlankUntilTs, gateRms = 0.008) {
  const rms = Number.isFinite(raw?.rms) ? raw.rms : 0;
  const clarity = Number.isFinite(raw?.clarity) ? raw.clarity : 0;
  const safePrev = Number.isFinite(prevRms) ? prevRms : 0;

  const isFreshAttackFromSilence = safePrev < gateRms * 0.85 && rms >= gateRms * 1.45;
  const isSharpRmsSpike = safePrev >= gateRms * 0.85 && rms > safePrev * 2.15 && rms >= gateRms * 1.6;
  const isOnset = isFreshAttackFromSilence || isSharpRmsSpike;

  let nextBlankUntilTs = currentBlankUntilTs;
  if (isOnset && clarity < RISHA_ONSET_CLARITY_PASS) {
    nextBlankUntilTs = Math.max(currentBlankUntilTs, nowTs + RISHA_ONSET_BLANK_MS);
  }

  const inBlankWindow = nowTs < nextBlankUntilTs && clarity < RISHA_ONSET_CLARITY_PASS;
  const nextPrevRms = safePrev > 0 ? safePrev * 0.55 + rms * 0.45 : rms;

  return {
    suppressFrame: inBlankWindow,
    isOnset,
    nextPrevRms,
    nextBlankUntilTs
  };
}

/**
 * Define o perfil de sensibilidade do discriminador de sub-oitava para bordões graves.
 * @param {BassSubHarmonicBias} bias
 * @returns {BassSubHarmonicBias}
 */
export function setBassSubHarmonicBias(bias) {
  const normalized = bias === "BASS_BOOST" || bias === "STRICT_TREBLE" ? bias : "BALANCED";
  bassSubHarmonicBias = normalized;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(BASS_BIAS_STORAGE_KEY, normalized);
    }
  } catch {
    // modo privado
  }
  return bassSubHarmonicBias;
}

/**
 * Retorna o perfil ativo de sensibilidade para bordões graves.
 * @returns {BassSubHarmonicBias}
 */
export function getBassSubHarmonicBias() {
  return bassSubHarmonicBias;
}

export function resetPitchStabilizer() {
  lowEndStabilizer.reset();
  lastStabilizedTargetKey = null;
}

/**
 * Suaviza a frequência bruta detectada pelo YIN usando o PitchStabilizer
 * (mediana adaptativa em graves < 115 Hz, snap imediato em saltos > 70¢).
 * @param {number} rawHz
 * @returns {number}
 */
export function stabilizeDetectedPitchHz(rawHz) {
  return lowEndStabilizer.stabilizeFrequency(rawHz);
}

/**
 * Calcula a telemetria óptica do Modo Estroboscópico (±4¢).
 * @param {number} cents
 */
export function buildStrobeData(cents) {
  return computeStrobeTelemetry(cents);
}

/**
 * Aplica o PitchStabilizer e a referência A4 ao resultado resolvido do YIN,
 * retornando um objeto enriquecido com `strobe` (±4¢) e `referenceA4Hz`.
 * @param {any} rawResult
 * @param {number} [rawHz]
 */
export function applyStabilizerToDetection(rawResult, rawHz) {
  if (!rawResult || !rawResult.active) {
    lastStabilizedTargetKey = null;
    return rawResult;
  }

  const candidateKey = `${rawResult.mode}:${rawResult.targetAbsQ}:${rawResult.courseNumber ?? ""}`;
  const stabilizedKey = lowEndStabilizer.stabilizeCandidateKey(candidateKey);
  const stableTarget = stabilizedKey === candidateKey || !lastStabilizedTargetKey;
  lastStabilizedTargetKey = stabilizedKey || candidateKey;

  const centsVal = Number.isFinite(rawResult.centsOff) ? rawResult.centsOff : 0;
  const strobe = computeStrobeTelemetry(centsVal);

  return {
    ...rawResult,
    rawDetectedHz: Number.isFinite(rawHz) ? rawHz : rawResult.freqHz,
    referenceA4Hz: pitchReferenceA4Hz,
    isTargetStable: stableTarget,
    strobe
  };
}

/**
 * Configura a faixa útil do detector YIN (Oud, Cello, Voz, Violino, Ney).
 * @param {number} minHz
 * @param {number} maxHz
 */
export function setPitchFrequencyRange(minHz, maxHz) {
  const safeMin = Math.max(42, Math.min(500, Number(minHz) || 52));
  const safeMax = Math.max(safeMin + 200, Math.min(2000, Number(maxHz) || 780));
  minDetectHz = safeMin;
  maxDetectHz = safeMax;
  recentFreqWindow = [];
  applyInputProfileToGraph();
  return { minHz: minDetectHz, maxHz: maxDetectHz };
}

export function getPitchFrequencyRange() {
  return { minHz: minDetectHz, maxHz: maxDetectHz };
}

export function setCaptureSignalConfig(patch = {}) {
  captureSignalConfig = normalizeCaptureConfig(patch, captureSignalConfig);
  if (captureConditioner) captureConditioner.applyConfig(captureSignalConfig);
  const saved = loadSavedSignalChainState();
  saveSignalChainState({ capture: captureSignalConfig, master: saved.master }, { broadcast: true });
  return { ...captureSignalConfig };
}

export function getCaptureSignalConfig() {
  return { ...captureSignalConfig };
}

export function applyCapturePreset(presetId) {
  if (captureConditioner) {
    captureSignalConfig = captureConditioner.applyPreset(presetId);
  } else {
    captureSignalConfig = normalizeCaptureConfig({ presetId }, captureSignalConfig);
  }
  const saved = loadSavedSignalChainState();
  saveSignalChainState({ capture: captureSignalConfig, master: saved.master }, { broadcast: true });
  return { ...captureSignalConfig };
}

export async function calibrateCaptureNoiseFloor(opts = {}) {
  const res = await runLiveNoiseFloorCalibration(meterAnalyser || analyser, opts);
  setPitchNoiseGate(res.suggestedGate);
  setCaptureSignalConfig({ trimGain: res.recommendedTrimGain });
  return res;
}
