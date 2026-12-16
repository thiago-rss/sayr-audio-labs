// @ts-check
/**
 * microtonalTranscriber.js — Transcricao Offline de Takes para MusicXML 4.0 & MIDI 24-TET (sayr-core v2.8.0)
 * Segmenta buffers gravados (takeLabEngine.js), quantiza notas em 24-TET (quartos de tom) e exporta:
 *  - MusicXML 4.0 (<score-partwise>, <alter> ±0.5 / ±1, <accidental> quarter-flat/quarter-sharp, XML-escaped)
 *  - MIDI SMF Format 0 (.mid Uint8Array, RPN 0,0 ±2st + 14-bit Pitch Bend microtonal exato)
 */
import { estimatePitchYinCore } from './audioCaptureBus.js';
import { Q24_NOTE_NAMES } from './polyCqtEngine.js';

function clamp(v, min, max, fb) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fb;
}

function escapeMusicXmlText(raw, maxLen = 120) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLen)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Converte qAbs (onde C4 = 96, A4 = 114) para { step, alter, octave, accidental } MusicXML 4.0.
 * @param {number} qAbs
 */
function qAbsToMusicXmlPitch(qAbs) {
  const q = Math.round(qAbs);
  const octave = Math.floor(q / 24);
  const pc24 = ((q % 24) + 24) % 24;
  /** @type {Array<[string, number, string]>} */
  const MAP = [
    ['C', 0, ''],
    ['C', 0.5, 'quarter-sharp'],
    ['C', 1, 'sharp'],
    ['D', -0.5, 'quarter-flat'],
    ['D', 0, ''],
    ['D', 0.5, 'quarter-sharp'],
    ['E', -1, 'flat'],
    ['E', -0.5, 'quarter-flat'],
    ['E', 0, ''],
    ['E', 0.5, 'quarter-sharp'],
    ['F', 0, ''],
    ['F', 0.5, 'quarter-sharp'],
    ['F', 1, 'sharp'],
    ['G', -0.5, 'quarter-flat'],
    ['G', 0, ''],
    ['G', 0.5, 'quarter-sharp'],
    ['A', -1, 'flat'],
    ['A', -0.5, 'quarter-flat'],
    ['A', 0, ''],
    ['A', 0.5, 'quarter-sharp'],
    ['B', -1, 'flat'],
    ['B', -0.5, 'quarter-flat'],
    ['B', 0, ''],
    ['B', 0.5, 'quarter-sharp']
  ];
  const [step, alter, accidental] = MAP[pc24] || ['C', 0, ''];
  return { step, alter, octave, accidental };
}

/**
 * Transcreve um AudioBuffer (ou objeto compativel do takeLabEngine) em eventos de nota 24-TET.
 * @param {{ sampleRate: number, length: number, getChannelData: (ch: number) => Float32Array }} buffer
 * @param {{ a4Hz?: number, minNoteDurationSec?: number, rmsThreshold?: number, frameSize?: number, hopSize?: number }} [opts]
 */
export function transcribeAudioBufferToEvents(buffer, opts = {}) {
  if (!buffer || typeof buffer.getChannelData !== 'function') return [];
  const sr = clamp(buffer.sampleRate, 8000, 192000, 48000);
  const a4Hz = clamp(opts.a4Hz, 415, 446, 440);
  const minNoteSec = clamp(opts.minNoteDurationSec, 0.04, 2.0, 0.08);
  const rmsThreshold = clamp(opts.rmsThreshold, 0.002, 0.25, 0.015);
  const frameSize = Math.trunc(clamp(opts.frameSize, 512, 4096, 2048));
  const hopSize = Math.trunc(clamp(opts.hopSize, 256, frameSize, 1024));

  const ch0 = buffer.getChannelData(0);
  const totalLen = Math.min(ch0?.length || 0, Math.trunc(Number(buffer.length) || 0));
  if (totalLen < frameSize) return [];

  /** @type {Array<{ timeSec: number, qAbs: number | null, freqHz: number, rms: number }>} */
  const frames = [];
  for (let pos = 0; pos + frameSize <= totalLen; pos += hopSize) {
    const slice = ch0.subarray(pos, pos + frameSize);
    const res = estimatePitchYinCore(slice, sr, { minHz: 55, maxHz: 1800, threshold: 0.16 });
    const timeSec = pos / sr;
    if (res.freq && res.rms >= rmsThreshold && res.clarity >= 0.72) {
      const qFloat = 114 + 24 * Math.log2(res.freq / a4Hz);
      frames.push({ timeSec, qAbs: Math.round(qFloat), freqHz: res.freq, rms: res.rms });
    } else {
      frames.push({ timeSec, qAbs: null, freqHz: 0, rms: res.rms });
    }
  }

  /** @type {Array<{ startSec: number, durationSec: number, qAbs: number, freqHz: number, midiFloat: number, centsFrom12Tet: number, velocity: number, noteName: string }>} */
  const events = [];
  let curQ = null;
  let startSec = 0;
  /** @type {number[]} */
  let freqs = [];
  /** @type {number[]} */
  let rmsList = [];

  const flush = (endSec) => {
    if (curQ === null || !freqs.length) return;
    const dur = Math.max(0, endSec - startSec);
    if (dur < minNoteSec) return;
    const medHz = median(freqs);
    const medRms = median(rmsList);
    const midiFloat = 69 + 12 * Math.log2(medHz / a4Hz);
    const baseMidi = Math.round(midiFloat);
    const centsFrom12Tet = Math.round((midiFloat - baseMidi) * 100);
    const pc24 = ((curQ % 24) + 24) % 24;
    const oct = Math.floor(curQ / 24);
    events.push({
      startSec: Math.round(startSec * 1000) / 1000,
      durationSec: Math.round(dur * 1000) / 1000,
      qAbs: curQ,
      freqHz: Math.round(medHz * 100) / 100,
      midiFloat: Math.round(midiFloat * 100) / 100,
      centsFrom12Tet,
      velocity: Math.max(32, Math.min(127, Math.round(medRms * 220))),
      noteName: `${Q24_NOTE_NAMES[pc24]}${oct}`
    });
  };

  for (const fr of frames) {
    if (fr.qAbs === null) {
      flush(fr.timeSec);
      curQ = null;
      freqs = [];
      rmsList = [];
      continue;
    }
    if (curQ === null) {
      curQ = fr.qAbs;
      startSec = fr.timeSec;
      freqs = [fr.freqHz];
      rmsList = [fr.rms];
    } else if (fr.qAbs === curQ) {
      freqs.push(fr.freqHz);
      rmsList.push(fr.rms);
    } else {
      flush(fr.timeSec);
      curQ = fr.qAbs;
      startSec = fr.timeSec;
      freqs = [fr.freqHz];
      rmsList = [fr.rms];
    }
  }
  flush(totalLen / sr);
  return events;
}

/**
 * Exporta eventos 24-TET para MusicXML 4.0 valido (<alter> ±0.5 para quartos de tom).
 * @param {Array<{ startSec: number, durationSec: number, qAbs: number }>} events
 * @param {{ title?: string, bpm?: number, creator?: string }} [opts]
 */
export function exportEventsToMusicXml24Tet(events = [], opts = {}) {
  const title = escapeMusicXmlText(opts.title || 'Sayr 24-TET Transcription', 100);
  const creator = escapeMusicXmlText(opts.creator || 'Sayr Audio Labs v2.8', 60);
  const bpm = Math.round(clamp(opts.bpm, 30, 260, 100));
  const divisions = 4; // 16th-note grid
  const secPerDiv = 60 / (bpm * divisions);

  const safeEvents = Array.isArray(events) ? events.slice(0, 512) : [];
  const noteLines = [];

  for (const ev of safeEvents) {
    const qAbs = Number.isFinite(Number(ev?.qAbs)) ? Math.round(Number(ev.qAbs)) : 96;
    const durDiv = Math.max(1, Math.min(16, Math.round((Number(ev?.durationSec) || 0.25) / secPerDiv)));
    const p = qAbsToMusicXmlPitch(qAbs);
    const typeName = durDiv >= 16 ? 'whole' : durDiv >= 8 ? 'half' : durDiv >= 4 ? 'quarter' : durDiv >= 2 ? 'eighth' : '16th';
    const alterTag = p.alter !== 0 ? `<alter>${p.alter}</alter>` : '';
    const accTag = p.accidental ? `<accidental>${p.accidental}</accidental>` : '';
    noteLines.push(
      `      <note><pitch><step>${p.step}</step>${alterTag}<octave>${p.octave}</octave></pitch><duration>${durDiv}</duration><type>${typeName}</type>${accTag}</note>`
    );
  }

  if (!noteLines.length) {
    noteLines.push('      <note><rest/><duration>4</duration><type>quarter</type></note>');
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<score-partwise version="4.0">',
    `  <work><work-title>${title}</work-title></work>`,
    `  <identification><creator type="software">${creator}</creator></identification>`,
    '  <part-list><score-part id="P1"><part-name>Sayr 24-TET</part-name></score-part></part-list>',
    '  <part id="P1">',
    '    <measure number="1">',
    `      <attributes><divisions>${divisions}</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>`,
    `      <sound tempo="${bpm}"/>`,
    ...noteLines,
    '    </measure>',
    '  </part>',
    '</score-partwise>'
  ].join('\n');
}

function writeVarLen(val) {
  let v = Math.max(0, Math.trunc(val));
  const out = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    out.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return out;
}

/**
 * Exporta eventos 24-TET para MIDI SMF Format 0 (.mid) com RPN 0,0 ±2st e Pitch Bend 14-bit microtonal.
 * @param {Array<{ startSec: number, durationSec: number, qAbs?: number, midiFloat?: number, velocity?: number }>} events
 * @param {{ bpm?: number, tpq?: number }} [opts]
 * @returns {Uint8Array}
 */
export function exportEventsToMidi24Tet(events = [], opts = {}) {
  const bpm = Math.round(clamp(opts.bpm, 30, 260, 100));
  const tpq = Math.trunc(clamp(opts.tpq, 96, 960, 480));
  const usPerBeat = Math.round(60_000_000 / bpm);
  const ticksPerSec = (tpq * bpm) / 60;

  /** @type {number[]} */
  const track = [];
  // Tempo meta event
  track.push(0x00, 0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff);
  // RPN 0,0 Pitch Bend Sensitivity = ±2 semitones (channel 0)
  track.push(0x00, 0xb0, 101, 0, 0x00, 0xb0, 100, 0, 0x00, 0xb0, 6, 2, 0x00, 0xb0, 38, 0);

  /** @type {Array<{ tick: number, order: number, bytes: number[] }>} */
  const midiOps = [];
  const safeEvents = Array.isArray(events) ? events.slice(0, 512) : [];

  for (const ev of safeEvents) {
    const mf = Number.isFinite(Number(ev?.midiFloat))
      ? Number(ev.midiFloat)
      : (Number.isFinite(Number(ev?.qAbs)) ? Number(ev.qAbs) / 2 + 12 : 60);
    const baseMidi = Math.max(0, Math.min(127, Math.round(mf)));
    const semitoneDiff = Math.max(-2, Math.min(2, mf - baseMidi));
    const pbVal = Math.max(0, Math.min(16383, Math.round(8192 + (semitoneDiff / 2) * 8192)));
    const pbLsb = pbVal & 0x7f;
    const pbMsb = (pbVal >> 7) & 0x7f;

    const startTick = Math.max(0, Math.round((Number(ev?.startSec) || 0) * ticksPerSec));
    const durTicks = Math.max(24, Math.round((Number(ev?.durationSec) || 0.25) * ticksPerSec));
    const vel = Math.max(1, Math.min(127, Math.round(Number(ev?.velocity) || 96)));

    midiOps.push({ tick: startTick, order: 1, bytes: [0xe0, pbLsb, pbMsb] });
    midiOps.push({ tick: startTick, order: 2, bytes: [0x90, baseMidi, vel] });
    midiOps.push({ tick: startTick + durTicks, order: 0, bytes: [0x80, baseMidi, 0] });
  }

  midiOps.sort((a, b) => a.tick - b.tick || a.order - b.order);

  let prevTick = 0;
  for (const op of midiOps) {
    const delta = Math.max(0, op.tick - prevTick);
    prevTick = op.tick;
    track.push(...writeVarLen(delta), ...op.bytes);
  }

  track.push(0x00, 0xff, 0x2f, 0x00);

  const trackLen = track.length;
  const out = new Uint8Array(14 + 8 + trackLen);
  out.set([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (tpq >> 8) & 0xff, tpq & 0xff], 0);
  out.set([
    0x4d, 0x54, 0x72, 0x6b,
    (trackLen >> 24) & 0xff,
    (trackLen >> 16) & 0xff,
    (trackLen >> 8) & 0xff,
    trackLen & 0xff
  ], 14);
  out.set(track, 22);
  return out;
}
