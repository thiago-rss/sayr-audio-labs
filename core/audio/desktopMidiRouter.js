// @ts-check
/**
 * desktopMidiRouter.js — Roteador Web MIDI / MPE Desktop em Tempo Real
 * sayr-core v2.18.0 · Zero-Build ESM · Strict CSP
 *
 * Conecta controladores USB-MIDI/MPE no navegador Desktop (ou Tauri v2) e roteia
 * Note On / Note Off + Pitch Bend 14-bit para todos os estudios acoplados via BroadcastChannel.
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export function midiNoteToName(midi) {
  const m = Math.max(0, Math.min(127, Math.trunc(Number(midi) || 60)));
  const octave = Math.floor(m / 12) - 1;
  return `${NOTE_NAMES[m % 12]}${octave}`;
}

export function midiNoteToFreqHz(midi, centsOffset = 0, a4Hz = 440) {
  const safeA4 = Number.isFinite(a4Hz) && a4Hz >= 380 && a4Hz <= 480 ? a4Hz : 440;
  const totalSemi = (Number(midi) - 69) + (Number(centsOffset) || 0) / 100;
  return Math.round(safeA4 * Math.pow(2, totalSemi / 12) * 100) / 100;
}

/**
 * Decodifica mensagem MIDI bruta (Note On, Note Off, Pitch Bend 14-bit).
 * @param {Uint8Array | number[]} data
 * @param {{ pitchBendRangeSemis?: number, a4Hz?: number, channelBendCents?: Record<number, number> }} [opts]
 */
export function parseMidiMessage(data, opts = {}) {
  if (!data || data.length < 2) return null;
  const status = data[0] & 0xf0;
  const channel = data[0] & 0x0f;
  const d1 = data[1] & 0x7f;
  const d2 = data.length > 2 ? (data[2] & 0x7f) : 0;
  const bendRange = Number.isFinite(opts.pitchBendRangeSemis) ? Number(opts.pitchBendRangeSemis) : 2;
  const a4Hz = Number.isFinite(opts.a4Hz) ? Number(opts.a4Hz) : 440;

  if (status === 0xe0 && data.length >= 3) {
    const val14 = (d2 << 7) | d1;
    const norm = (val14 - 8192) / 8192;
    const cents = Math.round(norm * bendRange * 100 * 10) / 10;
    return { type: 'bend', channel, cents };
  }

  if (status === 0x90 && d2 > 0) {
    const bendCents = Number(opts.channelBendCents?.[channel]) || 0;
    return {
      type: 'on',
      channel,
      midi: d1,
      velocity: d2,
      noteName: midiNoteToName(d1),
      centsFrom12Tet: bendCents,
      freqHz: midiNoteToFreqHz(d1, bendCents, a4Hz)
    };
  }

  if (status === 0x80 || (status === 0x90 && d2 === 0)) {
    return {
      type: 'off',
      channel,
      midi: d1,
      velocity: 0,
      noteName: midiNoteToName(d1),
      centsFrom12Tet: 0,
      freqHz: midiNoteToFreqHz(d1, 0, a4Hz)
    };
  }

  return null;
}

export function createDesktopMidiRouter({ getA4Hz, onNoteEvent, onDevicesChange } = {}) {
  /** @type {any} */
  let midiAccess = null;
  /** @type {Record<number, number>} */
  const channelBendCents = {};

  const listInputs = () => {
    if (!midiAccess?.inputs) return [];
    const list = [];
    for (const input of midiAccess.inputs.values()) {
      list.push({ id: input.id, name: input.name || 'MIDI Input', state: input.state });
    }
    return list;
  };

  const attachInputs = () => {
    if (!midiAccess?.inputs) return;
    for (const input of midiAccess.inputs.values()) {
      input.onmidimessage = (ev) => {
        const a4Hz = typeof getA4Hz === 'function' ? Number(getA4Hz()) || 440 : 440;
        const parsed = parseMidiMessage(ev.data, { a4Hz, channelBendCents });
        if (!parsed) return;
        if (parsed.type === 'bend') {
          channelBendCents[parsed.channel] = parsed.cents;
          return;
        }
        if (typeof onNoteEvent === 'function') {
          onNoteEvent(parsed.type, parsed);
        }
      };
    }
    if (typeof onDevicesChange === 'function') onDevicesChange(listInputs());
  };

  async function connect() {
    if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
      return { ok: false, reason: 'Web MIDI API unavailable', inputs: [] };
    }
    try {
      midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      midiAccess.onstatechange = () => attachInputs();
      attachInputs();
      return { ok: true, inputs: listInputs() };
    } catch (err) {
      return { ok: false, reason: String(err?.message || err), inputs: [] };
    }
  }

  function disconnect() {
    if (midiAccess?.inputs) {
      for (const input of midiAccess.inputs.values()) {
        input.onmidimessage = null;
      }
    }
    midiAccess = null;
    if (typeof onDevicesChange === 'function') onDevicesChange([]);
  }

  return { connect, disconnect, listInputs };
}
