// @ts-check
/**
 * scalaKbm.js — Motor Canônico de Temperamentos Históricos, Scala (.scl + .kbm),
 * Mapeamento de Teclado MIDI (0–127) e Matriz de Batimentos Polifônicos (sayr-core v1.1.0)
 */
import { sanitizeSclText, sanitizeKbmText, sanitizeTextField } from '../security/securityGuard.js';

export const NOTE_NAMES_12 = Object.freeze(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);

export const HISTORICAL_TEMPERAMENTS = Object.freeze([
  Object.freeze({
    id: 'equal_12tet',
    namePt: '12-TET (Temperamento Igual)',
    nameEn: '12-TET (Equal Temperament)',
    family: 'modern',
    wolfInterval: null,
    offsetsCents: Object.freeze([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  }),
  Object.freeze({
    id: 'pythagorean',
    namePt: 'Pitagórico (Quintas 3/2)',
    nameEn: 'Pythagorean (Pure 3/2 Fifths)',
    family: 'historical',
    wolfInterval: 'G#–Eb (-23.5c)',
    offsetsCents: Object.freeze([0, 13.69, 3.91, -5.87, 7.82, -1.96, 11.73, 1.96, 15.64, 5.87, -3.91, 9.78])
  }),
  Object.freeze({
    id: 'meantone_quarter',
    namePt: 'Meantone 1/4-Coma (Renascença)',
    nameEn: 'Quarter-Comma Meantone (Renaissance)',
    family: 'historical',
    wolfInterval: 'G#–Eb (+35.7c)',
    offsetsCents: Object.freeze([0, -23.95, -6.84, 10.26, -13.69, 3.42, -20.53, -3.42, -27.37, -10.26, 6.84, -17.11])
  }),
  Object.freeze({
    id: 'werckmeister_iii',
    namePt: 'Werckmeister III (1691)',
    nameEn: 'Werckmeister III (1691)',
    family: 'well_tempered',
    wolfInterval: null,
    offsetsCents: Object.freeze([0, -9.78, -7.82, -5.87, -9.78, -1.96, -11.73, -3.91, -7.82, -11.73, -3.91, -7.82])
  }),
  Object.freeze({
    id: 'kirnberger_iii',
    namePt: 'Kirnberger III (Escola de Bach)',
    nameEn: 'Kirnberger III (Bach Circle)',
    family: 'well_tempered',
    wolfInterval: null,
    offsetsCents: Object.freeze([0, -9.78, -6.84, -5.87, -13.69, -1.96, -9.78, -3.42, -7.82, -10.26, -3.91, -11.73])
  }),
  Object.freeze({
    id: 'vallotti',
    namePt: 'Vallotti (Barroco Tardio)',
    nameEn: 'Vallotti (Late Baroque)',
    family: 'well_tempered',
    wolfInterval: null,
    offsetsCents: Object.freeze([0, -5.87, -3.91, -1.96, -7.82, 1.96, -7.82, -1.96, -3.91, -5.87, 0, -9.78])
  }),
  Object.freeze({
    id: 'young_ii',
    namePt: 'Young II (Clássico 1799)',
    nameEn: 'Young II (Classical 1799)',
    family: 'well_tempered',
    wolfInterval: null,
    offsetsCents: Object.freeze([0, -9.78, -3.91, -5.87, -7.82, -1.96, -11.73, -1.96, -7.82, -5.87, -3.91, -9.78])
  }),
  Object.freeze({
    id: 'just_5limit',
    namePt: 'Entonação Justa (5-Limit)',
    nameEn: '5-Limit Just Intonation',
    family: 'just',
    wolfInterval: 'D–A (-21.5c)',
    offsetsCents: Object.freeze([0, 11.73, 3.91, 15.64, -13.69, -1.96, -9.78, 1.96, 13.69, -15.64, 17.6, -11.73])
  }),
  Object.freeze({
    id: 'just_7limit',
    namePt: 'Entonação Justa (7-Limit / Blue)',
    nameEn: '7-Limit Just Intonation (Septimal)',
    family: 'just',
    wolfInterval: 'D–A (-21.5c)',
    offsetsCents: Object.freeze([0, 11.73, 3.91, -33.13, -13.69, -1.96, -17.49, 1.96, 13.69, -15.64, -31.17, -11.73])
  }),
  Object.freeze({
    id: 'arabic_24tet',
    namePt: 'Árabe 24-TET (Quartos de Tom)',
    nameEn: 'Arabic 24-TET (Quarter-Tones)',
    family: 'maqam',
    wolfInterval: null,
    offsetsCents: Object.freeze([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  }),
  Object.freeze({
    id: 'turkish_53tet',
    namePt: 'Otomano 53-TET (Holdrian)',
    nameEn: 'Ottoman 53-TET (Holdrian)',
    family: 'maqam',
    wolfInterval: 'G#–Eb (-22.6c)',
    offsetsCents: Object.freeze([0, 13.21, 3.77, -5.66, 7.55, -1.89, 11.32, 1.89, 15.09, 5.66, -3.77, 9.43])
  }),
  Object.freeze({
    id: 'just_zalzal',
    namePt: 'Justo / Zalzal (11/9 · 12/11)',
    nameEn: 'Just / Zalzal (11/9 · 12/11)',
    family: 'maqam',
    wolfInterval: 'D–A (-21.5c)',
    offsetsCents: Object.freeze([0, 11.73, 3.91, 15.64, -52.59, -1.96, -9.78, 1.96, 13.69, -15.64, 17.6, -50.64])
  })
]);

export const JUST_HARMONIC_RATIOS = Object.freeze([
  { p: 1, q: 1, label: '1/1', cents: 0 },
  { p: 16, q: 15, label: '16/15', cents: 111.73 },
  { p: 12, q: 11, label: '12/11', cents: 150.64 },
  { p: 9, q: 8, label: '9/8', cents: 203.91 },
  { p: 7, q: 6, label: '7/6', cents: 266.87 },
  { p: 6, q: 5, label: '6/5', cents: 315.64 },
  { p: 11, q: 9, label: '11/9', cents: 347.41 },
  { p: 5, q: 4, label: '5/4', cents: 386.31 },
  { p: 4, q: 3, label: '4/3', cents: 498.04 },
  { p: 11, q: 8, label: '11/8', cents: 551.32 },
  { p: 7, q: 5, label: '7/5', cents: 582.51 },
  { p: 3, q: 2, label: '3/2', cents: 701.96 },
  { p: 8, q: 5, label: '8/5', cents: 813.69 },
  { p: 13, q: 8, label: '13/8', cents: 840.53 },
  { p: 5, q: 3, label: '5/3', cents: 884.36 },
  { p: 7, q: 4, label: '7/4', cents: 968.83 },
  { p: 11, q: 6, label: '11/6', cents: 1049.36 },
  { p: 15, q: 8, label: '15/8', cents: 1088.27 },
  { p: 2, q: 1, label: '2/1', cents: 1200 }
]);

export function getTemperamentById(id) {
  return HISTORICAL_TEMPERAMENTS.find((t) => t.id === id) || HISTORICAL_TEMPERAMENTS[0];
}

function parseScalaPitchToken(token) {
  const clean = String(token || '').trim().split(/\s+/)[0];
  if (!clean) return null;
  if (clean.includes('.')) {
    const val = Number(clean);
    return Number.isFinite(val) ? val : null;
  }
  if (clean.includes('/')) {
    const parts = clean.split('/');
    if (parts.length !== 2) return null;
    const p = Number(parts[0]);
    const q = Number(parts[1]);
    if (!Number.isFinite(p) || !Number.isFinite(q) || p <= 0 || q <= 0) return null;
    return 1200 * Math.log2(p / q);
  }
  const intVal = Number(clean);
  if (Number.isFinite(intVal) && intVal > 0) {
    return 1200 * Math.log2(intVal);
  }
  return null;
}

export function parseScalaScl(rawText) {
  const checked = sanitizeSclText(rawText);
  if (!checked.ok) return { ok: false, error: checked.error };

  const lines = checked.text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('!'));

  if (lines.length < 2) return { ok: false, error: 'TOO_SHORT' };
  const description = sanitizeTextField(lines[0], 96) || 'Scala Custom Scale';
  const count = Number.parseInt(lines[1], 10);
  if (!Number.isFinite(count) || count < 1 || count > 128) {
    return { ok: false, error: 'INVALID_COUNT' };
  }

  const cents = [0];
  for (let i = 0; i < count; i += 1) {
    const rawLine = lines[2 + i];
    if (!rawLine) return { ok: false, error: 'MISSING_DEGREE' };
    const c = parseScalaPitchToken(rawLine);
    if (c === null || !Number.isFinite(c)) return { ok: false, error: 'INVALID_PITCH' };
    cents.push(Number(c.toFixed(4)));
  }

  const periodCents = cents[cents.length - 1];
  if (periodCents <= 0) return { ok: false, error: 'INVALID_PERIOD' };

  return {
    ok: true,
    description,
    degreeCount: count,
    periodCents,
    isOctave: Math.abs(periodCents - 1200) < 0.5,
    cents
  };
}

export function parseScalaKbm(rawText) {
  const checked = sanitizeKbmText(rawText);
  if (!checked.ok) return { ok: false, error: checked.error };

  const lines = checked.text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('!'));

  if (lines.length < 7) return { ok: false, error: 'TOO_SHORT' };

  const mapSize = Number.parseInt(lines[0], 10);
  const firstMidi = Number.parseInt(lines[1], 10);
  const lastMidi = Number.parseInt(lines[2], 10);
  const middleMidi = Number.parseInt(lines[3], 10);
  const refMidi = Number.parseInt(lines[4], 10);
  const refFreqHz = Number.parseFloat(lines[5]);
  const formalOctaveDegree = Number.parseInt(lines[6], 10);

  if (
    !Number.isFinite(mapSize) || mapSize < 0 || mapSize > 128 ||
    !Number.isFinite(firstMidi) || firstMidi < 0 || firstMidi > 127 ||
    !Number.isFinite(lastMidi) || lastMidi < firstMidi || lastMidi > 127 ||
    !Number.isFinite(middleMidi) || middleMidi < 0 || middleMidi > 127 ||
    !Number.isFinite(refMidi) || refMidi < 0 || refMidi > 127 ||
    !Number.isFinite(refFreqHz) || refFreqHz < 8 || refFreqHz > 12000 ||
    !Number.isFinite(formalOctaveDegree) || formalOctaveDegree < 1 || formalOctaveDegree > 128
  ) {
    return { ok: false, error: 'INVALID_HEADER' };
  }

  const mapping = [];
  for (let i = 0; i < mapSize; i += 1) {
    const tok = (lines[7 + i] || 'x').toLowerCase();
    if (tok === 'x') {
      mapping.push(null);
    } else {
      const deg = Number.parseInt(tok, 10);
      mapping.push(Number.isFinite(deg) && deg >= 0 ? deg : null);
    }
  }

  return {
    ok: true,
    mapSize,
    firstMidi,
    lastMidi,
    middleMidi,
    refMidi,
    refFreqHz,
    formalOctaveDegree,
    mapping
  };
}

export function generateEdoScl(divisions) {
  const n = Math.max(5, Math.min(72, Math.round(Number(divisions) || 12)));
  const lines = ['! ' + n + 'edo_sayr.scl', n + '-EDO (Sayr MicroLab)', String(n), '!'];
  for (let i = 1; i <= n; i += 1) {
    lines.push(((1200 * i) / n).toFixed(4));
  }
  return lines.join('\n');
}

export function generateRatiosScl(rawList, title = 'Custom Ratios (Sayr MicroLab)') {
  const tokens = String(rawList || '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const valid = tokens.filter((tok) => parseScalaPitchToken(tok) !== null);
  const items = valid.length > 0 ? valid : ['9/8', '5/4', '4/3', '3/2', '5/3', '15/8', '2/1'];
  return ['! custom_sayr.scl', sanitizeTextField(title, 64), String(items.length), '!', ...items].join('\n');
}

export function buildMidiTuningTable(opts = {}) {
  const a4Hz = Math.max(380, Math.min(480, Number(opts.a4Hz) || 440));
  const rootPc = ((Math.trunc(Number(opts.rootPc) || 0) % 12) + 12) % 12;
  const oriental = Array.isArray(opts.orientalOffsetsCents) && opts.orientalOffsetsCents.length === 12
    ? opts.orientalOffsetsCents
    : null;
  const scl = opts.scl && opts.scl.ok ? opts.scl : null;
  const kbm = opts.kbm && opts.kbm.ok ? opts.kbm : null;
  const temp = getTemperamentById(opts.temperamentId || 'equal_12tet');

  const table = [];

  if (scl) {
    const mapSize = kbm && kbm.mapSize > 0 ? kbm.mapSize : scl.degreeCount;
    const middleMidi = kbm ? kbm.middleMidi : (60 + rootPc);
    const refMidi = kbm ? kbm.refMidi : 69;
    const refFreqHz = kbm ? kbm.refFreqHz : a4Hz;
    const formalOctave = kbm ? Math.min(kbm.formalOctaveDegree, scl.degreeCount) : scl.degreeCount;
    const periodCents = scl.cents[formalOctave] || scl.periodCents;

    const midiToRawCents = (m) => {
      const relKey = m - middleMidi;
      const cycle = Math.floor(relKey / mapSize);
      const pos = ((relKey % mapSize) + mapSize) % mapSize;
      const deg = kbm && kbm.mapSize > 0 ? kbm.mapping[pos] : pos;
      if (deg === null || deg === undefined) return null;
      const wrappedDeg = deg % scl.degreeCount;
      const extraCycles = Math.floor(deg / scl.degreeCount);
      return (cycle + extraCycles) * periodCents + scl.cents[wrappedDeg];
    };

    const refCents = midiToRawCents(refMidi);
    const anchorCents = refCents !== null ? refCents : 0;

    for (let midi = 0; midi <= 127; midi += 1) {
      const inBounds = !kbm || (midi >= kbm.firstMidi && midi <= kbm.lastMidi);
      const rawC = inBounds ? midiToRawCents(midi) : null;
      const eqFreq = a4Hz * Math.pow(2, (midi - 69) / 12);
      if (rawC === null) {
        table.push({
          midi,
          mapped: false,
          freqHz: eqFreq,
          centsFrom12Tet: 0,
          degree: -1,
          noteName: NOTE_NAMES_12[midi % 12] + (Math.floor(midi / 12) - 1)
        });
        continue;
      }
      const freqHz = refFreqHz * Math.pow(2, (rawC - anchorCents) / 1200);
      const centsFrom12Tet = Number((1200 * Math.log2(freqHz / eqFreq)).toFixed(2));
      const relKey = midi - middleMidi;
      const pos = ((relKey % mapSize) + mapSize) % mapSize;
      const deg = kbm && kbm.mapSize > 0 ? (kbm.mapping[pos] ?? -1) : pos;
      table.push({
        midi,
        mapped: true,
        freqHz,
        centsFrom12Tet,
        degree: deg,
        noteName: NOTE_NAMES_12[midi % 12] + (Math.floor(midi / 12) - 1)
      });
    }
    return table;
  }

  const a4PcOffset = temp.offsetsCents[(9 - rootPc + 12) % 12] || 0;
  for (let midi = 0; midi <= 127; midi += 1) {
    const pc = midi % 12;
    const relPc = (pc - rootPc + 12) % 12;
    const tempOffset = (temp.offsetsCents[relPc] || 0) - a4PcOffset;
    const orientalOffset = oriental ? (Number(oriental[pc]) || 0) : 0;
    const totalOffset = Number((tempOffset + orientalOffset).toFixed(2));
    const freqHz = a4Hz * Math.pow(2, ((midi - 69) * 100 + totalOffset) / 1200);
    table.push({
      midi,
      mapped: true,
      freqHz,
      centsFrom12Tet: totalOffset,
      degree: relPc,
      noteName: NOTE_NAMES_12[pc] + (Math.floor(midi / 12) - 1)
    });
  }
  return table;
}

export function findNearestJustRatio(intervalCents) {
  const norm = ((Number(intervalCents) || 0) % 1200 + 1200) % 1200;
  let best = JUST_HARMONIC_RATIOS[0];
  let bestErr = Math.abs(norm - best.cents);
  for (const r of JUST_HARMONIC_RATIOS) {
    const err = Math.abs(norm - r.cents);
    if (err < bestErr) {
      best = r;
      bestErr = err;
    }
  }
  return { ratio: best, errorCents: Number((norm - best.cents).toFixed(2)) };
}

export function analyzeChordBeating(freqsHz) {
  const valid = (Array.isArray(freqsHz) ? freqsHz : [])
    .filter((f) => Number.isFinite(f) && f > 16)
    .sort((a, b) => a - b)
    .slice(0, 8);

  const pairs = [];
  for (let i = 0; i < valid.length; i += 1) {
    for (let j = i + 1; j < valid.length; j += 1) {
      const f1 = valid[i];
      const f2 = valid[j];
      const totalCents = 1200 * Math.log2(f2 / f1);
      const octaves = Math.floor(totalCents / 1200);
      const reducedCents = totalCents - octaves * 1200;
      const { ratio, errorCents } = findNearestJustRatio(reducedCents);
      const f2Reduced = f2 / Math.pow(2, octaves);
      const beatHz = Number(Math.abs(ratio.p * f1 - ratio.q * f2Reduced).toFixed(2));
      const consonance = beatHz <= 0.45 ? 'PURE' : beatHz <= 2.2 ? 'GENTLE' : 'FAST';
      pairs.push({
        f1Hz: Number(f1.toFixed(2)),
        f2Hz: Number(f2.toFixed(2)),
        intervalCents: Number(totalCents.toFixed(2)),
        ratioLabel: ratio.label,
        errorCents,
        beatHz,
        consonance
      });
    }
  }
  return {
    noteCount: valid.length,
    pairs,
    maxBeatHz: pairs.length ? Math.max(...pairs.map((p) => p.beatHz)) : 0
  };
}
