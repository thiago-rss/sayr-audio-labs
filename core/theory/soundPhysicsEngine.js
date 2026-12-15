// @ts-check
/**
 * soundPhysicsEngine.js — Motor Canônico de Física Sonora (sayr-core v2.1.0)
 * - Série Harmônica 1–16 (frequência exata, razão, oitava, desvio em cents vs. 12-TET)
 * - Rede Justa Tonnetz 5-limit (eixo 3/2 x eixo 5/4)
 * - Curva de Rugosidade Sensorial Plomp–Levelt / Sethares (0–1200 cents)
 */

const NOTE_NAMES_12 = Object.freeze(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);

const HARMONIC_NOTES_META = Object.freeze({
  1: 'Fundamental',
  2: 'Oitava (2:1)',
  3: 'Quinta justa (3:2)',
  4: '2ª Oitava (4:1)',
  5: 'Terça maior pura (5:4 · -13.7¢)',
  6: 'Quinta + Oitava',
  7: 'Sétima harmônica (7:4 · -31.2¢)',
  8: '3ª Oitava (8:1)',
  9: 'Segunda maior (9:8 · +3.9¢)',
  10: 'Terça maior + Oitava',
  11: 'Quarta neutra (11:8 · -48.7¢)',
  12: 'Quinta + 2 Oitavas',
  13: 'Sexta neutra (13:8 · +40.5¢)',
  14: 'Sétima harmônica + Oitava',
  15: 'Sétima maior justa (15:8 · -11.7¢)',
  16: '4ª Oitava (16:1)'
});

export function computeHarmonicSeries({ baseHz = 130.8128, count = 16, a4Hz = 440 } = {}) {
  const f0 = Number.isFinite(Number(baseHz)) && Number(baseHz) > 20 ? Number(baseHz) : 130.8128;
  const refA4 = Number.isFinite(Number(a4Hz)) && Number(a4Hz) > 200 ? Number(a4Hz) : 440;
  const nMax = Math.max(4, Math.min(32, Math.trunc(Number(count) || 16)));
  const out = [];
  for (let n = 1; n <= nMax; n += 1) {
    const freqHz = f0 * n;
    const midiFloat = 69 + 12 * Math.log2(freqHz / refA4);
    const midiNearest = Math.round(midiFloat);
    const centsFrom12Tet = (midiFloat - midiNearest) * 100;
    const pc = ((midiNearest % 12) + 12) % 12;
    const octave = Math.floor(midiNearest / 12) - 1;
    const centsInOctave = ((1200 * Math.log2(n)) % 1200 + 1200) % 1200;
    const isMicrotonal = Math.abs(centsFrom12Tet) >= 12;
    out.push({
      n,
      ratioLabel: n + ':1',
      freqHz: Math.round(freqHz * 100) / 100,
      midiNearest,
      noteLabel: NOTE_NAMES_12[pc] + octave,
      centsFrom12Tet: Math.round(centsFrom12Tet * 10) / 10,
      centsInOctave: Math.round(centsInOctave * 10) / 10,
      amplitude: Math.round((1 / n) * 1000) / 1000,
      isMicrotonal,
      hint: HARMONIC_NOTES_META[n] || ('Harmônico ' + n)
    });
  }
  return out;
}

export function buildJustTonnetzLattice({ baseHz = 261.6256, rootPc = 0, cols = 5, rows = 3 } = {}) {
  const f0 = Number.isFinite(Number(baseHz)) && Number(baseHz) > 20 ? Number(baseHz) : 261.6256;
  const rPc = ((Math.trunc(Number(rootPc) || 0) % 12) + 12) % 12;
  const cMid = Math.floor(cols / 2);
  const rMid = Math.floor(rows / 2);
  const nodes = [];
  for (let row = 0; row < rows; row += 1) {
    const dy = rMid - row;
    for (let col = 0; col < cols; col += 1) {
      const dx = col - cMid;
      let ratio = Math.pow(1.5, dx) * Math.pow(1.25, dy);
      while (ratio < 1) ratio *= 2;
      while (ratio >= 2) ratio /= 2;
      const cents = 1200 * Math.log2(ratio);
      const pc = ((rPc + dx * 7 + dy * 4) % 12 + 12) % 12;
      const eqCents = (((pc - rPc + 12) % 12) * 100);
      let delta12 = cents - eqCents;
      if (delta12 > 600) delta12 -= 1200;
      if (delta12 < -600) delta12 += 1200;
      nodes.push({
        id: 't_' + col + '_' + row,
        col,
        row,
        dx,
        dy,
        isOrigin: dx === 0 && dy === 0,
        noteName: NOTE_NAMES_12[pc],
        freqHz: Math.round(f0 * ratio * 100) / 100,
        cents: Math.round(cents * 10) / 10,
        deltaFrom12Tet: Math.round(delta12 * 10) / 10
      });
    }
  }
  return { baseHz: f0, cols, rows, nodes };
}

export function computePlompLeveltCurve({ baseHz = 261.6256, stepCents = 15, partials = 6 } = {}) {
  const f0 = Number.isFinite(Number(baseHz)) && Number(baseHz) > 40 ? Number(baseHz) : 261.6256;
  const step = Math.max(5, Math.min(50, Math.trunc(Number(stepCents) || 15)));
  const nPart = Math.max(3, Math.min(10, Math.trunc(Number(partials) || 6)));
  const amps = Array.from({ length: nPart }, (_, i) => Math.pow(0.84, i));

  const pairRoughness = (f1, f2, a1, a2) => {
    const fMin = Math.min(f1, f2);
    const s = 0.24 / (0.021 * fMin + 19);
    const x = s * Math.abs(f2 - f1);
    return Math.min(a1, a2) * (Math.exp(-3.5 * x) - Math.exp(-5.75 * x));
  };

  const points = [];
  let maxVal = 0.0001;
  for (let c = 0; c <= 1200; c += step) {
    const ratio = Math.pow(2, c / 1200);
    let sum = 0;
    for (let i = 0; i < nPart; i += 1) {
      const fi = f0 * (i + 1);
      for (let j = 0; j < nPart; j += 1) {
        const fj = f0 * ratio * (j + 1);
        sum += pairRoughness(fi, fj, amps[i], amps[j]);
      }
    }
    if (sum > maxVal) maxVal = sum;
    points.push({ cents: c, raw: sum, roughness: 0 });
  }
  for (const p of points) {
    p.roughness = Math.round((p.raw / maxVal) * 1000) / 1000;
  }
  return {
    baseHz: f0,
    stepCents: step,
    points,
    valleys: [
      { cents: 0, label: '1:1' },
      { cents: 386.3, label: '5:4' },
      { cents: 498.0, label: '4:3' },
      { cents: 702.0, label: '3:2' },
      { cents: 1200, label: '2:1' }
    ]
  };
}
