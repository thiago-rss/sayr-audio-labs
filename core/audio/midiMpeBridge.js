// @ts-check
/**
 * midiMpeBridge.js — Sayr Core Ponte Web MIDI / MPE Microtonal Bidirecional + MIDI Thru Retuned + MTS SysEx (sayr-core v2.6.0)
 * - Saida: converte absQ (24-TET) ou Hz arbitrario (53-TET / Scala .scl / A4 custom) em Note On + Pitch Bend 14-bit por canal MPE (Ch 2..16)
 * - Entrada: recebe Note On/Off + Pitch Bend 14-bit de controladores externos e dispara callback com absQ, pcQ e freqHz exatos
 * - MIDI Thru Retuned: remapeia notas MIDI recebidas via funcao microtonal e reenvia em MPE 14-bit para DAWs/sints externos sem notas presas
 * - MTS SysEx: pacotes Universal Realtime Single-Note, Octave 2-Byte e Bulk Tuning Dump (128 notas com checksum 7-bit)
 */

const PITCH_BEND_CENTER = 8192;
const PITCH_BEND_MAX = 16383;

function mod24(n) {
  return ((Math.round(n) % 24) + 24) % 24;
}

/**
 * Converte um valor absQ (C4 = 96, A4 = 114, 1 passo = 50 cents) em pacote MIDI/MPE exato.
 * @param {number} absQ
 * @param {{ bendRangeSemitones?: number, channel?: number, velocity?: number }} [opts]
 */
export function qToMidiMpePacket(absQ, { bendRangeSemitones = 2, channel = 1, velocity = 96 } = {}) {
  const midiFloat = Number(absQ) / 2 + 12;
  return midiFloatToPacket(midiFloat, { bendRangeSemitones, channel, velocity });
}

/**
 * Converte uma frequencia arbitraria em Hz (ex.: 24-TET, 53-TET, Scala .scl) em pacote MIDI/MPE exato.
 * @param {number} freqHz
 * @param {{ bendRangeSemitones?: number, channel?: number, velocity?: number, refA4Hz?: number }} [opts]
 */
export function freqToMidiMpePacket(freqHz, { bendRangeSemitones = 2, channel = 1, velocity = 96, refA4Hz = 440 } = {}) {
  const safeA4 = Number.isFinite(refA4Hz) && refA4Hz >= 380 && refA4Hz <= 480 ? refA4Hz : 440;
  const safeHz = Math.max(16, Math.min(12000, Number(freqHz) || safeA4));
  const midiFloat = 69 + 12 * Math.log2(safeHz / safeA4);
  return midiFloatToPacket(midiFloat, { bendRangeSemitones, channel, velocity });
}

function midiFloatToPacket(midiFloat, { bendRangeSemitones = 2, channel = 1, velocity = 96 }) {
  const range = Math.max(1, Math.min(48, Number(bendRangeSemitones) || 2));
  const note = Math.max(0, Math.min(127, Math.floor(midiFloat + 0.0001)));
  const fracSemitones = midiFloat - note;
  const clampedFrac = Math.max(-range, Math.min(range, fracSemitones));
  const norm = clampedFrac / range;
  const bend14 = Math.max(0, Math.min(PITCH_BEND_MAX, Math.round(PITCH_BEND_CENTER + norm * 8191)));
  const bendLsb = bend14 & 0x7f;
  const bendMsb = (bend14 >> 7) & 0x7f;
  const ch = Math.max(0, Math.min(15, Math.trunc(channel)));
  const vel = Math.max(1, Math.min(127, Math.round(velocity)));

  return {
    channel: ch,
    note,
    velocity: vel,
    centsOffset: Math.round(fracSemitones * 100),
    bend14,
    pitchBendBytes: [0xe0 | ch, bendLsb, bendMsb],
    noteOnBytes: [0x90 | ch, note, vel],
    noteOffBytes: [0x80 | ch, note, 0]
  };
}

/**
 * Converte frequencia em Hz para tripla MTS de 21 bits [semitone, msb, lsb].
 * @param {number} freqHz
 * @param {number} [refA4Hz=440]
 * @returns {[number, number, number]}
 */
export function freqToMtsBytes(freqHz, refA4Hz = 440) {
  const safeA4 = Number.isFinite(refA4Hz) && refA4Hz >= 380 && refA4Hz <= 480 ? refA4Hz : 440;
  const safeHz = Math.max(8.18, Math.min(12543.85, Number(freqHz) || safeA4));
  const exactMidi = Math.max(0, Math.min(127.9999, 69 + 12 * Math.log2(safeHz / safeA4)));
  const semi = Math.floor(exactMidi);
  const frac14 = Math.max(0, Math.min(16383, Math.round((exactMidi - semi) * 16384)));
  return [semi & 0x7f, (frac14 >> 7) & 0x7f, frac14 & 0x7f];
}

/**
 * Pacote MTS Universal Realtime Single-Note Tuning Change (12 bytes).
 */
export function buildMtsSingleNoteSysEx(midiNote, freqHz, opts = {}) {
  const key = Math.max(0, Math.min(127, Math.round(Number(midiNote) || 60)));
  const dev = Math.max(0, Math.min(127, Math.trunc(Number(opts.deviceId ?? 0x7f))));
  const prog = Math.max(0, Math.min(127, Math.trunc(Number(opts.tuningProgram ?? 0))));
  const [semi, msb, lsb] = freqToMtsBytes(freqHz, opts.refA4Hz ?? 440);
  return Uint8Array.from([0xf0, 0x7f, dev, 0x08, 0x02, prog, 0x01, key, semi, msb, lsb, 0xf7]);
}

/**
 * Pacote MTS Universal Non-Realtime Bulk Tuning Dump (408 bytes, 128 notas + checksum XOR 7-bit).
 * @param {number[] | ((midiNote: number) => number)} freqs128OrMapper
 * @param {{ name?: string, deviceId?: number, tuningProgram?: number, refA4Hz?: number }} [opts]
 */
export function buildMtsBulkTuningDump(freqs128OrMapper, opts = {}) {
  const dev = Math.max(0, Math.min(127, Math.trunc(Number(opts.deviceId ?? 0x7f))));
  const prog = Math.max(0, Math.min(127, Math.trunc(Number(opts.tuningProgram ?? 0))));
  const refA4Hz = Number.isFinite(opts.refA4Hz) ? opts.refA4Hz : 440;
  const rawName = String(opts.name || 'Sayr Microtonal').slice(0, 16).padEnd(16, ' ');

  const out = [0xf0, 0x7e, dev, 0x08, 0x01, prog];
  for (let i = 0; i < 16; i += 1) {
    const code = rawName.charCodeAt(i);
    out.push(code >= 32 && code <= 126 ? code : 32);
  }
  for (let note = 0; note < 128; note += 1) {
    const hz = typeof freqs128OrMapper === 'function'
      ? freqs128OrMapper(note)
      : (Array.isArray(freqs128OrMapper) && Number.isFinite(freqs128OrMapper[note])
        ? freqs128OrMapper[note]
        : refA4Hz * Math.pow(2, (note - 69) / 12));
    const [semi, msb, lsb] = freqToMtsBytes(hz, refA4Hz);
    out.push(semi, msb, lsb);
  }
  let checksum = 0;
  for (let i = 1; i < out.length; i += 1) checksum ^= out[i];
  out.push(checksum & 0x7f, 0xf7);
  return Uint8Array.from(out);
}

/**
 * Alocador round-robin MPE (canais 1..15 = MIDI Ch 2..16; canal 0 reservado para Master).
 */
export class MpeChannelAllocator {
  constructor() {
    this.cursor = 1;
  }
  next(mpeEnabled = true) {
    if (!mpeEnabled) return 0;
    const ch = this.cursor;
    this.cursor = this.cursor >= 15 ? 1 : this.cursor + 1;
    return ch;
  }
}

class MidiMpeBridge {
  constructor() {
    /** @type {any} */
    this.access = null;
    this.supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
    this.connected = false;
    this.sysexEnabled = false;
    this.error = '';
    this.selectedOutputId = '';
    this.selectedInputId = '';
    this.mpeEnabled = true;
    this.bendRangeSemitones = 2;
    this.inputThruAudio = true;
    this.thruRetunedEnabled = false;
    /** @type {((midiNote: number, channel: number) => number) | null} */
    this.thruTuningMapper = null;
    this.refA4Hz = 440;
    this.allocator = new MpeChannelAllocator();
    /** @type {Map<number, number>} */
    this.inputBendByCh = new Map();
    /** @type {Map<string, { outCh: number, outNote: number }>} */
    this._activeThruVoices = new Map();
    /** @type {Set<() => void>} */
    this.listeners = new Set();
    /** @type {((ev: { absQ: number, pcQ: number, freqHz: number, velocity: number, midiNote: number, channel: number }) => void) | null} */
    this.onInputNote = null;
    /** @type {((ev: { midiNote: number, channel: number }) => void) | null} */
    this.onInputNoteOff = null;
    this._boundInput = null;
    this._synthHooked = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    this.listeners.forEach((fn) => {
      try { fn(); } catch {}
    });
  }

  get selectedOutputName() {
    const out = this._getOutputPort();
    return out?.name || '';
  }

  getStatus() {
    const outputs = [];
    const inputs = [];
    if (this.access) {
      this.access.outputs.forEach((p) => outputs.push({ id: p.id, name: p.name || 'MIDI Out' }));
      this.access.inputs.forEach((p) => inputs.push({ id: p.id, name: p.name || 'MIDI In' }));
    }
    return {
      supported: this.supported,
      connected: this.connected,
      sysexEnabled: this.sysexEnabled,
      error: this.error,
      outputs,
      inputs,
      selectedOutputId: this.selectedOutputId,
      selectedInputId: this.selectedInputId,
      selectedOutputName: this.selectedOutputName,
      mpeEnabled: this.mpeEnabled,
      bendRangeSemitones: this.bendRangeSemitones,
      inputThruAudio: this.inputThruAudio,
      thruRetunedEnabled: this.thruRetunedEnabled,
      activeThruVoices: this._activeThruVoices.size,
      refA4Hz: this.refA4Hz
    };
  }

  async connect(opts = {}) {
    if (!this.supported) {
      this.error = 'Web MIDI API unavailable in this browser.';
      this._emit();
      return false;
    }
    const wantSysex = Boolean(opts?.sysex);
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: wantSysex });
      this.connected = true;
      this.sysexEnabled = Boolean(this.access?.sysexEnabled);
      this.error = '';
      this._syncDefaultPorts();
      this.access.onstatechange = () => {
        this._syncDefaultPorts();
        this._emit();
      };
      this.sendRpnBendRange();
      this._emit();
      return true;
    } catch (err) {
      this.connected = false;
      this.sysexEnabled = false;
      this.error = err instanceof Error ? err.message : 'Web MIDI permission denied.';
      this._emit();
      return false;
    }
  }

  _syncDefaultPorts() {
    if (!this.access) return;
    const outs = [...this.access.outputs.values()];
    const ins = [...this.access.inputs.values()];
    if (!outs.some((o) => o.id === this.selectedOutputId)) {
      this.selectedOutputId = outs[0]?.id || '';
    }
    if (!ins.some((i) => i.id === this.selectedInputId)) {
      this.setInputPort(ins[0]?.id || '');
    } else {
      this.setInputPort(this.selectedInputId);
    }
  }

  setOutputPort(id) {
    this.selectedOutputId = id || '';
    this.sendRpnBendRange();
    this._emit();
  }

  setInputPort(id) {
    if (this._boundInput) {
      this._boundInput.onmidimessage = null;
      this._boundInput = null;
    }
    this.selectedInputId = id || '';
    if (this.access && this.selectedInputId) {
      const port = this.access.inputs.get(this.selectedInputId);
      if (port) {
        this._boundInput = port;
        port.onmidimessage = (ev) => this._handleMidiMessage(ev);
      }
    }
    this._emit();
  }

  setThruRetuned(enabled, mapper = null) {
    this.thruRetunedEnabled = Boolean(enabled);
    if (typeof mapper === 'function') this.thruTuningMapper = mapper;
    if (!this.thruRetunedEnabled) this.panicAllNotesOff();
    this._emit();
  }

  setConfig({ mpeEnabled, bendRangeSemitones, inputThruAudio, thruRetunedEnabled, refA4Hz } = {}) {
    if (typeof mpeEnabled === 'boolean') this.mpeEnabled = mpeEnabled;
    if (bendRangeSemitones === 2 || bendRangeSemitones === 48) {
      this.bendRangeSemitones = bendRangeSemitones;
      this.sendRpnBendRange();
    }
    if (typeof inputThruAudio === 'boolean') this.inputThruAudio = inputThruAudio;
    if (typeof thruRetunedEnabled === 'boolean') this.thruRetunedEnabled = thruRetunedEnabled;
    if (typeof refA4Hz === 'number' && Number.isFinite(refA4Hz) && refA4Hz >= 380 && refA4Hz <= 480) {
      this.refA4Hz = refA4Hz;
    }
    this._emit();
  }

  _getOutputPort() {
    if (!this.access || !this.selectedOutputId) return null;
    return this.access.outputs.get(this.selectedOutputId) || null;
  }

  sendRpnBendRange() {
    const out = this._getOutputPort();
    if (!out) return;
    const channels = this.mpeEnabled ? Array.from({ length: 15 }, (_, i) => i + 1) : [0];
    const semi = Math.max(1, Math.min(48, this.bendRangeSemitones));
    for (const ch of channels) {
      try {
        out.send([0xb0 | ch, 101, 0]);
        out.send([0xb0 | ch, 100, 0]);
        out.send([0xb0 | ch, 6, semi]);
        out.send([0xb0 | ch, 38, 0]);
        out.send([0xb0 | ch, 101, 127]);
        out.send([0xb0 | ch, 100, 127]);
      } catch {}
    }
  }

  sendMtsSingleNote(midiNote, freqHz, opts = {}) {
    const out = this._getOutputPort();
    if (!out || !this.sysexEnabled) return false;
    try {
      const pkt = buildMtsSingleNoteSysEx(midiNote, freqHz, { refA4Hz: this.refA4Hz, ...opts });
      out.send(pkt);
      return true;
    } catch {
      return false;
    }
  }

  sendMtsBulkDump(freqs128OrMapper, opts = {}) {
    const out = this._getOutputPort();
    if (!out || !this.sysexEnabled) return false;
    try {
      const pkt = buildMtsBulkTuningDump(freqs128OrMapper, { refA4Hz: this.refA4Hz, ...opts });
      out.send(pkt);
      return true;
    } catch {
      return false;
    }
  }

  panicAllNotesOff() {
    const out = this._getOutputPort();
    if (out) {
      for (const voice of this._activeThruVoices.values()) {
        try { out.send([0x80 | voice.outCh, voice.outNote, 0]); } catch {}
      }
      for (let ch = 0; ch < 16; ch += 1) {
        try {
          out.send([0xb0 | ch, 123, 0]);
          out.send([0xb0 | ch, 120, 0]);
        } catch {}
      }
    }
    this._activeThruVoices.clear();
  }

  sendNoteQ(absQ, { durationSec = 0.85, velocity = 0.72 } = {}) {
    const out = this._getOutputPort();
    if (!out || !Number.isFinite(absQ)) return;
    const ch = this.allocator.next(this.mpeEnabled);
    const vel127 = Math.max(24, Math.min(127, Math.round((velocity <= 1 ? velocity * 127 : velocity) * 1.15)));
    const pkt = qToMidiMpePacket(absQ, {
      bendRangeSemitones: this.bendRangeSemitones,
      channel: ch,
      velocity: vel127
    });
    this._dispatchPacket(out, pkt, durationSec);
  }

  sendNoteFreq(freqHz, { durationSec = 0.85, velocity = 0.72, refA4Hz = this.refA4Hz } = {}) {
    const out = this._getOutputPort();
    if (!out || !Number.isFinite(freqHz)) return;
    const ch = this.allocator.next(this.mpeEnabled);
    const vel127 = Math.max(24, Math.min(127, Math.round((velocity <= 1 ? velocity * 127 : velocity) * 1.15)));
    const pkt = freqToMidiMpePacket(freqHz, {
      bendRangeSemitones: this.bendRangeSemitones,
      channel: ch,
      velocity: vel127,
      refA4Hz
    });
    this._dispatchPacket(out, pkt, durationSec);
  }

  _dispatchPacket(out, pkt, durationSec) {
    try {
      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      const durMs = Math.max(90, Math.min(3500, Math.round((durationSec || 0.8) * 1000)));
      out.send(pkt.pitchBendBytes, now);
      out.send(pkt.noteOnBytes, now);
      out.send(pkt.noteOffBytes, now + durMs);
    } catch {}
  }

  _routeThruNoteOn(ch, midiNote, vel127, fallbackHz) {
    const out = this._getOutputPort();
    if (!this.thruRetunedEnabled || !out) return;
    const key = `${ch}:${midiNote}`;
    const prev = this._activeThruVoices.get(key);
    if (prev) {
      try { out.send([0x80 | prev.outCh, prev.outNote, 0]); } catch {}
    }
    const mappedHz = typeof this.thruTuningMapper === 'function'
      ? Number(this.thruTuningMapper(midiNote, ch))
      : fallbackHz;
    const freqHz = Number.isFinite(mappedHz) && mappedHz > 16 ? mappedHz : fallbackHz;
    const outCh = this.allocator.next(this.mpeEnabled);
    const pkt = freqToMidiMpePacket(freqHz, {
      bendRangeSemitones: this.bendRangeSemitones,
      channel: outCh,
      velocity: Math.max(1, Math.min(127, vel127)),
      refA4Hz: this.refA4Hz
    });
    try {
      out.send(pkt.pitchBendBytes);
      out.send(pkt.noteOnBytes);
      this._activeThruVoices.set(key, { outCh: pkt.channel, outNote: pkt.note });
    } catch {}
  }

  _routeThruNoteOff(ch, midiNote) {
    const key = `${ch}:${midiNote}`;
    const prev = this._activeThruVoices.get(key);
    if (!prev) return;
    this._activeThruVoices.delete(key);
    const out = this._getOutputPort();
    if (out) {
      try { out.send([0x80 | prev.outCh, prev.outNote, 0]); } catch {}
    }
  }

  _handleMidiMessage(ev) {
    const data = ev?.data;
    if (!data || data.length < 3) return;
    const status = data[0] & 0xf0;
    const ch = data[0] & 0x0f;

    if (status === 0xe0) {
      const val14 = (data[2] << 7) | data[1];
      const semi = ((val14 - PITCH_BEND_CENTER) / 8191) * this.bendRangeSemitones;
      this.inputBendByCh.set(ch, semi);
      return;
    }

    if (status === 0x80 || (status === 0x90 && data[2] === 0)) {
      const midiNote = data[1];
      this._routeThruNoteOff(ch, midiNote);
      if (this.onInputNoteOff) {
        this.onInputNoteOff({ midiNote, channel: ch });
      }
      return;
    }

    if (status === 0x90 && data[2] > 0) {
      const midiNote = data[1];
      const vel = data[2] / 127;
      const bendSemi = this.inputBendByCh.get(ch) || 0;
      const midiFloat = midiNote + bendSemi;
      const absQ = Math.round((midiFloat - 12) * 2);
      const freqHz = this.refA4Hz * Math.pow(2, (midiFloat - 69) / 12);

      this._routeThruNoteOn(ch, midiNote, data[2], freqHz);

      if (this.onInputNote) {
        this.onInputNote({
          absQ,
          pcQ: mod24(absQ),
          freqHz,
          velocity: vel,
          midiNote,
          channel: ch
        });
      }
    }
  }

  attachSynthOutput(synthEngine) {
    if (!synthEngine || this._synthHooked) return;
    this._synthHooked = true;
    if (typeof synthEngine.pluckQ === 'function') {
      const origPluckQ = synthEngine.pluckQ.bind(synthEngine);
      synthEngine.pluckQ = (q, opts = {}) => {
        if (this.connected && this.selectedOutputId && !opts?.fromMidiIn) {
          this.sendNoteQ(q, { durationSec: opts.duration || 0.85, velocity: opts.velocity || 0.36 });
        }
        return origPluckQ(q, opts);
      };
    }
    if (typeof synthEngine.pluckFreq === 'function') {
      const origPluckFreq = synthEngine.pluckFreq.bind(synthEngine);
      synthEngine.pluckFreq = (freq, opts = {}) => {
        if (this.connected && this.selectedOutputId && !opts?.fromMidiIn) {
          this.sendNoteFreq(freq, { durationSec: opts.duration || 0.85, velocity: opts.velocity || 0.36 });
        }
        return origPluckFreq(freq, opts);
      };
    }
  }
}

export const midiMpeBridge = new MidiMpeBridge();
