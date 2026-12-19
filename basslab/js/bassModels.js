// @ts-check
/**
 * bassModels.js — Catálogo de luteria, cabeçotes ergonômicos, afinações, escalas 24-TET e grooves do Sayr BassLab Web
 * Zero dependências externas · CSP-safe
 */

export const NOTE_NAMES_12 = Object.freeze([
  'C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'
]);

export const QUARTER_STEP_LABELS = Object.freeze([
  'C', 'C¼♯', 'D♭', 'D¼♭', 'D', 'D¼♯', 'E♭', 'E½♭', 'E', 'E¼♯',
  'F', 'F¼♯', 'F♯', 'G¼♭', 'G', 'G¼♯', 'A♭', 'A¼♭', 'A', 'A¼♯',
  'B♭', 'B½♭', 'B', 'B¼♯'
]);

/**
 * 6 modelos canônicos alinhados ao Sayr BassLab macOS, incluindo Contrabaixo Acústico 4/4 e 3/4,
 * Fretless 24-TET e Elétricos 4/5/6 cordas, com geometria de cabeçote que separa visualmente
 * cada corda sem ambiguidade.
 */
export const BASS_MODELS = Object.freeze([
  {
    id: 'electric_4',
    name: 'Elétrico 4 Cordas · Atelier P/J',
    shortName: 'Elétrico 4c',
    strings: 4,
    frets: 20,
    fretless: false,
    scaleInches: 34,
    scaleMm: 864,
    headstockLayout: '2+2',
    bodyStyle: 'offset',
    woodTone: '#2c1e16',
    boardTone: '#1b1410',
    defaultTuning: 'std_4',
    defaultArticulation: 'fingerstyle',
    descPt: 'Escala longa de 34" com cabeçote simétrico 2+2 para leitura imediata de cada corda, ataque articulado e definição de médios-graves.',
    descEn: '34" long-scale electric bass with symmetrical 2+2 headstock for clear string-to-tuner mapping and punchy low-mid definition.'
  },
  {
    id: 'electric_5',
    name: 'Elétrico 5 Cordas · Low B Extended',
    shortName: 'Elétrico 5c',
    strings: 5,
    frets: 22,
    fretless: false,
    scaleInches: 35,
    scaleMm: 889,
    headstockLayout: '3+2',
    bodyStyle: 'modern',
    woodTone: '#251a15',
    boardTone: '#17120e',
    defaultTuning: 'std_5',
    defaultArticulation: 'fingerstyle',
    descPt: 'Escala estendida de 35" com cabeçote 3+2 balanceado, garantindo tensão firme no Si grave (B0 · 30,9 Hz).',
    descEn: '35" extended-scale 5-string with balanced 3+2 headstock keeping low B0 (30.9 Hz) tight and articulated.'
  },
  {
    id: 'electric_6',
    name: 'Elétrico 6 Cordas · Extended Range',
    shortName: 'Elétrico 6c',
    strings: 6,
    frets: 24,
    fretless: false,
    scaleInches: 35,
    scaleMm: 889,
    headstockLayout: '3+3',
    bodyStyle: 'singlecut',
    woodTone: '#221916',
    boardTone: '#16110e',
    defaultTuning: 'std_6',
    defaultArticulation: 'fingerstyle',
    descPt: 'Extensão completa de B0 a C3 com cabeçote 3+3 simétrico para acordes graves, linhas melódicas e condução modal.',
    descEn: 'Full B0–C3 range with symmetrical 3+3 headstock tailored for bass chords, melodic soloing, and modal accompaniment.'
  },
  {
    id: 'fretless_24tet',
    name: 'Fretless 24-TET · Microtonal Mwah',
    shortName: 'Fretless 24-TET',
    strings: 4,
    frets: 20,
    fretless: true,
    scaleInches: 34,
    scaleMm: 864,
    headstockLayout: '2+2',
    bodyStyle: 'sculpted',
    woodTone: '#321e14',
    boardTone: '#140f0c',
    defaultTuning: 'std_4',
    defaultArticulation: 'fretless_mwah',
    descPt: 'Escala sem trastes em ébano com guias discretas de quartos de tom (24-TET), glissando contínuo e ressonância vocal mwah.',
    descEn: 'Unlined ebony fretless fingerboard with subtle 24-TET quarter-tone guides, continuous glissando, and vocal mwah resonance.'
  },
  {
    id: 'upright_3_4',
    name: 'Contrabaixo Acústico 3/4 · Jazz & Câmara',
    shortName: 'Acústico 3/4',
    strings: 4,
    frets: 15,
    fretless: true,
    scaleInches: 41.5,
    scaleMm: 1054,
    headstockLayout: 'scroll_2+2',
    bodyStyle: 'upright_3_4',
    woodTone: '#4a2915',
    boardTone: '#120e0c',
    defaultTuning: 'std_4',
    defaultArticulation: 'pizzicato',
    descPt: 'Comprimento vibrante de 105,4 cm com voluta esculpida 2+2, digitação Simandl 1-2-4 e projeção acústica amadeirada.',
    descEn: '105.4 cm vibrating string length with carved 2+2 scroll, Simandl 1-2-4 fingering guides, and woody acoustic projection.'
  },
  {
    id: 'upright_4_4',
    name: 'Contrabaixo Acústico 4/4 · Sinfônico',
    shortName: 'Acústico 4/4',
    strings: 4,
    frets: 15,
    fretless: true,
    scaleInches: 43.3,
    scaleMm: 1100,
    headstockLayout: 'scroll_2+2',
    bodyStyle: 'upright_4_4',
    woodTone: '#3f2011',
    boardTone: '#100c0a',
    defaultTuning: 'std_4',
    defaultArticulation: 'arco',
    descPt: 'Formato integral 4/4 (110 cm de corda vibrante) com voluta sinfônica 2+2, graves profundos e resposta rica ao arco e pizzicato.',
    descEn: 'Full-size 4/4 orchestral double bass (110 cm scale) with symphonic 2+2 scroll, deep fundamentals, and rich arco & pizzicato response.'
  }
]);

/**
 * Afinações (sempre ordenadas da corda mais grave para a mais aguda em MIDI).
 * Na renderização horizontal do braço, a corda mais aguda fica no topo e a mais grave na base (padrão de tablatura/estúdio).
 */
export const BASS_TUNINGS = Object.freeze([
  { id: 'std_4', label: 'Padrão 4c (E1-A1-D2-G2)', strings: 4, midi: [28, 33, 38, 43] },
  { id: 'drop_d_4', label: 'Drop D 4c (D1-A1-D2-G2)', strings: 4, midi: [26, 33, 38, 43] },
  { id: 'd_std_4', label: 'D Standard 4c (D1-G1-C2-F2)', strings: 4, midi: [26, 31, 36, 41] },
  { id: 'fifths_4', label: 'Quintas / Cello-Bass (C1-G1-D2-A2)', strings: 4, midi: [24, 31, 38, 45] },
  { id: 'oud_low_4', label: 'Oud Low-C 4c (C1-F1-A1-D2)', strings: 4, midi: [24, 29, 33, 38] },
  { id: 'std_5', label: 'Padrão 5c Low B (B0-E1-A1-D2-G2)', strings: 5, midi: [23, 28, 33, 38, 43] },
  { id: 'tenor_5', label: 'Tenor 5c High C (E1-A1-D2-G2-C3)', strings: 5, midi: [28, 33, 38, 43, 48] },
  { id: 'drop_a_5', label: 'Drop A 5c (A0-E1-A1-D2-G2)', strings: 5, midi: [21, 28, 33, 38, 43] },
  { id: 'std_6', label: 'Padrão 6c (B0-E1-A1-D2-G2-C3)', strings: 6, midi: [23, 28, 33, 38, 43, 48] },
  { id: 'solo_6', label: 'Solo 6c (E1-A1-D2-G2-C3-F3)', strings: 6, midi: [28, 33, 38, 43, 48, 53] }
]);

/**
 * Escalas e Maqamat em passos de quarto de tom (24-TET, 0..23).
 * Passos pares = 12-TET; passos ímpares = quartos de tom (iluminados no Fretless e nos guias 24-TET).
 */
export const BASS_SCALES = Object.freeze([
  { id: 'major', label: 'Maior (Jônio)', family: 'modal', stepsQ: [0, 4, 8, 10, 14, 18, 22] },
  { id: 'minor', label: 'Menor Natural (Eólio)', family: 'modal', stepsQ: [0, 4, 6, 10, 14, 16, 20] },
  { id: 'dorian', label: 'Dórico (Jazz / Funk)', family: 'modal', stepsQ: [0, 4, 6, 10, 14, 18, 20] },
  { id: 'mixolydian', label: 'Mixolídio (Walking / Blues)', family: 'modal', stepsQ: [0, 4, 8, 10, 14, 18, 20] },
  { id: 'pent_minor', label: 'Pentatônica Menor', family: 'modal', stepsQ: [0, 6, 10, 14, 20] },
  { id: 'rast', label: 'Maqam Rast (24-TET)', family: 'maqam', stepsQ: [0, 4, 7, 10, 14, 18, 21] },
  { id: 'bayati', label: 'Maqam Bayati (24-TET)', family: 'maqam', stepsQ: [0, 3, 6, 10, 14, 16, 20] },
  { id: 'hijaz', label: 'Maqam Hijaz', family: 'maqam', stepsQ: [0, 2, 8, 10, 14, 16, 20] },
  { id: 'nahawand', label: 'Maqam Nahawand', family: 'maqam', stepsQ: [0, 4, 6, 10, 14, 16, 22] },
  { id: 'kurd', label: 'Maqam Kurd', family: 'maqam', stepsQ: [0, 2, 6, 10, 14, 16, 20] },
  { id: 'saba', label: 'Maqam Saba (24-TET)', family: 'maqam', stepsQ: [0, 3, 6, 8, 12, 16, 20] },
  { id: 'sikah', label: 'Maqam Sikah (24-TET)', family: 'maqam', stepsQ: [0, 3, 7, 11, 14, 17, 21] }
]);

export const BASS_ARTICULATIONS = Object.freeze([
  { id: 'fingerstyle', labelPt: 'Dedos', labelEn: 'Fingerstyle' },
  { id: 'pick', labelPt: 'Palheta', labelEn: 'Pick' },
  { id: 'slap', labelPt: 'Slap', labelEn: 'Slap' },
  { id: 'fretless_mwah', labelPt: 'Fretless Mwah', labelEn: 'Fretless Mwah' },
  { id: 'pizzicato', labelPt: 'Pizzicato', labelEn: 'Pizzicato' },
  { id: 'arco', labelPt: 'Arco', labelEn: 'Arco' }
]);

export const BASS_GROOVES = Object.freeze([
  {
    id: 'walking',
    labelPt: 'Walking Bass (4/4)',
    labelEn: 'Walking Bass (4/4)',
    degrees: [0, 2, 4, 5, 4, 2, 1, 6]
  },
  {
    id: 'maqsum',
    labelPt: 'Pulso Maqsum (4/4)',
    labelEn: 'Maqsum Pulse (4/4)',
    degrees: [0, -1, 4, 0, -1, 2, 4, 1]
  },
  {
    id: 'pedal_ostinato',
    labelPt: 'Pedal Modal & Quinta',
    labelEn: 'Modal Pedal & Fifth',
    degrees: [0, 0, 4, 0, 3, 0, 4, 6]
  },
  {
    id: 'samai_10',
    labelPt: 'Sama‘i Grave (10/8)',
    labelEn: 'Low Sama‘i (10/8)',
    degrees: [0, -1, 4, 2, -1, 0, 4, 3, 1, -1]
  }
]);

export function midiQuarterToFreq(midiFloat, a4Hz = 440) {
  return a4Hz * Math.pow(2, (midiFloat - 69) / 12);
}

export function formatMidiNote(midiFloat) {
  const roundedQ = Math.round(midiFloat * 2);
  const pcQ = ((roundedQ % 24) + 24) % 24;
  const octave = Math.floor(roundedQ / 24) - 1;
  return `${QUARTER_STEP_LABELS[pcQ]}${octave}`;
}

export function getScaleSetQ(scaleId, rootQ) {
  const sc = BASS_SCALES.find((s) => s.id === scaleId) || BASS_SCALES[0];
  const r = ((Math.trunc(Number(rootQ) || 0) % 24) + 24) % 24;
  const set = new Set();
  for (const step of sc.stepsQ) {
    set.add((r + step) % 24);
  }
  return { scale: sc, rootQ: r, set };
}

export function getSimandlFinger(fret) {
  if (fret <= 0) return '0';
  if (fret <= 2) return '1';
  if (fret === 3) return '2';
  if (fret <= 5) return '4';
  if (fret <= 7) return '1';
  if (fret === 8) return '2';
  return '4';
}
