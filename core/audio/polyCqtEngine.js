// @ts-check
/**
 * polyCqtEngine.js — Motor de Inteligencia Acustica Offline: Chromagrama Microtonal 24-TET / CQT (sayr-core v2.8.0)
 * Analise polifonica local (Constant-Q Transform em 24-TET) para validar acordes, diades e triades
 * ocidentais e microtonais (Rast, Bayati, Hijaz) sem dependencias externas, zero-build e 100% offline.
 */

export const Q24_NOTE_NAMES = Object.freeze([
  'C', 'C½♯', 'C♯', 'D½♭', 'D', 'D½♯', 'E♭', 'E½♭',
  'E', 'E½♯', 'F', 'F½♯', 'F♯', 'G½♭', 'G', 'G½♯',
  'A♭', 'A½♭', 'A', 'A½♯', 'B♭', 'B½♭', 'B', 'B½♯'
]);

/**
 * Templates de acordes/diades em passos de quarto de tom (24-TET: 1 semitom = 2q, 1 oitava = 24q).
 */
export const POLY_CHORD_TEMPLATES = Object.freeze([
  { id: 'maj', label: 'Major', intervalsQ: [0, 8, 14] },
  { id: 'min', label: 'Minor', intervalsQ: [0, 6, 14] },
  { id: 'rast_triad', label: 'Rast Neutral (0·3.5·7)', intervalsQ: [0, 7, 14] },
  { id: 'bayati_triad', label: 'Bayati Neutral (0·1.5·5)', intervalsQ: [0, 3, 10] },
  { id: 'hijaz_triad', label: 'Hijaz (0·1·4·7)', intervalsQ: [0, 2, 8, 14] },
  { id: 'sus4', label: 'Sus4', intervalsQ: [0, 10, 14] },
  { id: 'dim', label: 'Diminished', intervalsQ: [0, 6, 12] },
  { id: 'aug', label: 'Augmented', intervalsQ: [0, 8, 16] },
  { id: 'dom7', label: 'Dom7', intervalsQ: [0, 8, 14, 20] },
  { id: 'min7', label: 'Min7', intervalsQ: [0, 6, 14, 20] },
  { id: 'maj7', label: 'Maj7', intervalsQ: [0, 8, 14, 22] },
  { id: 'p5', label: 'Power 5th', intervalsQ: [0, 14] }
]);

function clamp(v, min, max, fb) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fb;
}

/**
 * Converte indice de quarto de tom relativo a C0 (q=0 -> C0, q=96 -> C4, q=114 -> A4) para Hz.
 * @param {number} qAbs
 * @param {number} [a4Hz]
 */
export function qAbsToFreqHz(qAbs, a4Hz = 440) {
  const a4 = clamp(a4Hz, 415, 446, 440);
  // A4 = MIDI 69 = C0 (MIDI 12) + 57 semitons = 114 quartos de tom acima de C0
  return a4 * Math.pow(2, (qAbs - 114) / 24);
}

/**
 * Formata qAbs (onde C4 = 96) em nome legivel 24-TET (ex: "E½♭4").
 * @param {number} qAbs
 */
export function formatQAbsName(qAbs) {
  const q = Math.round(qAbs);
  const oct = Math.floor(q / 24);
  const pc24 = ((q % 24) + 24) % 24;
  return `${Q24_NOTE_NAMES[pc24]}${oct}`;
}

/**
 * Calcula o espectro Constant-Q em 24-TET (quarter-tone bins) e o Chromagrama 24-TET.
 * Seguro contra NaN, Infinity, silencio e taxas reduzidas (ex.: 16kHz Bluetooth HFP).
 *
 * @param {Float32Array | number[]} samples
 * @param {number} [sampleRate]
 * @param {{ a4Hz?: number, minOctave?: number, octaves?: number, minPeakRatio?: number, maxPeaks?: number }} [opts]
 */
export function computeMicrotonalCqt(samples, sampleRate = 48000, opts = {}) {
  const sr = clamp(sampleRate, 8000, 192000, 48000);
  const a4Hz = clamp(opts.a4Hz, 415, 446, 440);
  const minOctave = Math.trunc(clamp(opts.minOctave, 1, 5, 2));
  const octaves = Math.trunc(clamp(opts.octaves, 1, 5, 4));
  const minPeakRatio = clamp(opts.minPeakRatio, 0.05, 0.95, 0.28);
  const maxPeaks = Math.trunc(clamp(opts.maxPeaks, 1, 12, 6));

  const chroma24 = new Float32Array(24);
  const totalBins = octaves * 24;
  const startQ = minOctave * 24;

  if (!samples || !samples.length) {
    return { bins: [], chroma24, peaks: [], rms: 0, a4Hz, sampleRate: sr };
  }

  const N = Math.min(samples.length, 8192);
  let sumSq = 0;
  const clean = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    const v = samples[i];
    const safe = Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
    clean[i] = safe;
    sumSq += safe * safe;
  }
  const rms = Math.sqrt(sumSq / N);
  if (rms < 1e-5) {
    return { bins: [], chroma24, peaks: [], rms: 0, a4Hz, sampleRate: sr };
  }

  // Q para 24-TET: 1 / (2^(1/24) - 1) ≈ 34.127
  const Q = 34.127;
  const nyquist = sr * 0.45;
  /** @type {Array<{ qAbs: number, pc24: number, freqHz: number, noteName: string, magnitude: number }>} */
  const bins = [];
  let maxMag = 0;

  for (let b = 0; b < totalBins; b += 1) {
    const qAbs = startQ + b;
    const freqHz = qAbsToFreqHz(qAbs, a4Hz);
    if (freqHz >= nyquist || freqHz < 28) {
      bins.push({ qAbs, pc24: ((qAbs % 24) + 24) % 24, freqHz, noteName: formatQAbsName(qAbs), magnitude: 0 });
      continue;
    }

    const idealLen = Math.round((sr / freqHz) * Q);
    const winLen = Math.max(64, Math.min(N, idealLen));
    const offset = Math.floor((N - winLen) / 2);
    const omega = (2 * Math.PI * freqHz) / sr;
    const invWin = (2 * Math.PI) / (winLen - 1);

    let re = 0;
    let im = 0;
    let winSum = 0;
    for (let n = 0; n < winLen; n += 1) {
      const w = 0.5 * (1 - Math.cos(invWin * n));
      const x = clean[offset + n] * w;
      const ph = omega * n;
      re += x * Math.cos(ph);
      im -= x * Math.sin(ph);
      winSum += w;
    }

    const mag = winSum > 0 ? (2 * Math.hypot(re, im)) / winSum : 0;
    if (mag > maxMag) maxMag = mag;
    const pc24 = ((qAbs % 24) + 24) % 24;
    bins.push({ qAbs, pc24, freqHz: Math.round(freqHz * 100) / 100, noteName: formatQAbsName(qAbs), magnitude: mag });
  }

  const threshold = maxMag * minPeakRatio;
  const rawPeaks = [];
  for (let i = 1; i < bins.length - 1; i += 1) {
    const cur = bins[i].magnitude;
    if (cur >= threshold && cur >= bins[i - 1].magnitude && cur >= bins[i + 1].magnitude) {
      rawPeaks.push({
        ...bins[i],
        midiFloat: Math.round((bins[i].qAbs / 2 + 12) * 100) / 100,
        db: Math.round(20 * Math.log10(Math.max(1e-6, cur)) * 10) / 10
      });
    }
  }
  rawPeaks.sort((a, b) => b.magnitude - a.magnitude);

  const peaks = [];
  for (const p of rawPeaks) {
    if (peaks.length >= maxPeaks) break;
    if (peaks.some((ex) => Math.abs(ex.qAbs - p.qAbs) <= 1)) continue;
    peaks.push(p);
    chroma24[p.pc24] += p.magnitude;
  }

  let maxChroma = 0;
  for (let i = 0; i < 24; i += 1) if (chroma24[i] > maxChroma) maxChroma = chroma24[i];
  if (maxChroma > 0) {
    for (let i = 0; i < 24; i += 1) chroma24[i] = chroma24[i] / maxChroma;
  }

  return { bins, chroma24, peaks, rms: Math.round(rms * 10000) / 10000, a4Hz, sampleRate: sr };
}

/**
 * Identifica o acorde/diade polifonico (ocidental ou microtonal 24-TET) a partir do sinal de audio.
 * @param {Float32Array | number[]} samples
 * @param {number} [sampleRate]
 * @param {{ a4Hz?: number, minOctave?: number, octaves?: number }} [opts]
 */
export function detectPolyphonicChord(samples, sampleRate = 48000, opts = {}) {
  const cqt = computeMicrotonalCqt(samples, sampleRate, opts);
  if (cqt.peaks.length === 0) {
    return {
      detected: false,
      id: '',
      label: '',
      rootQ: 0,
      rootName: '',
      confidence: 0,
      activePitchClasses24: [],
      peaks: [],
      chroma24: cqt.chroma24
    };
  }

  const activeSet = new Set(cqt.peaks.map((p) => p.pc24));
  const activePitchClasses24 = Array.from(activeSet).sort((a, b) => a - b);

  let best = { id: '', label: '', rootQ: 0, score: -Infinity };

  for (let rootQ = 0; rootQ < 24; rootQ += 1) {
    if (cqt.chroma24[rootQ] < 0.25) continue;
    for (const tpl of POLY_CHORD_TEMPLATES) {
      let matchSum = 0;
      const tplSet = new Set();
      for (const iv of tpl.intervalsQ) {
        const pc = (rootQ + iv) % 24;
        tplSet.add(pc);
        matchSum += cqt.chroma24[pc];
      }
      let penalty = 0;
      for (let pc = 0; pc < 24; pc += 1) {
        if (!tplSet.has(pc) && cqt.chroma24[pc] > 0.35) {
          penalty += cqt.chroma24[pc] * 0.55;
        }
      }
      const avgMatch = matchSum / tpl.intervalsQ.length;
      const sizeBonus = tpl.intervalsQ.length >= 3 ? 0.04 : 0;
      const score = avgMatch - penalty / Math.max(1, tpl.intervalsQ.length) + sizeBonus;
      if (score > best.score) {
        best = { id: tpl.id, label: tpl.label, rootQ, score };
      }
    }
  }

  const confidence = Math.max(0, Math.min(1, Math.round(best.score * 100) / 100));
  const rootName = Q24_NOTE_NAMES[best.rootQ] || 'C';
  return {
    detected: confidence >= 0.45,
    id: best.id,
    label: best.id ? `${rootName} ${best.label}` : '',
    rootQ: best.rootQ,
    rootName,
    confidence,
    activePitchClasses24,
    peaks: cqt.peaks,
    chroma24: cqt.chroma24
  };
}
