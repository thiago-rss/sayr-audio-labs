// @ts-check
/**
 * midiMpeBridge.js — Sayr Core Ponte Web MIDI / MPE Microtonal Bidirecional (Zero-Dependency SSOT)
 * - Saída: converte absQ (24-TET) ou Hz arbitrário (53-TET / Scala .scl / A4 custom) em Note On + Pitch Bend 14-bit por canal MPE (Ch 2..16)
 * - Entrada: recebe Note On + Pitch Bend 14-bit de controladores externos e dispara callback com absQ, pcQ e freqHz exatos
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
 * Converte uma frequência arbitrária em Hz (ex.: 24-TET, 53-TET, Scala .scl) em pacote MIDI/MPE exato.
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
    this.error = '';
    this.selectedOutputId = '';
    this.selectedInputId = '';
    this.mpeEnabled = true;
    this.bendRangeSemitones = 2;
    this.inputThruAudio = true;
    this.refA4Hz = 440;
    this.allocator = new MpeChannelAllocator();
    /** @type {Map<number, number>} */
    this.inputBendByCh = new Map();
    /** @type {Set<() => void>} */
    this.listeners = new Set();
    /** @type {((ev: { absQ: number, pcQ: number, freqHz: number, velocity: number, midiNote: number, channel: number }) => void) | null} */
    this.onInputNote = null;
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
      error: this.error,
      outputs,
      inputs,
      selectedOutputId: this.selectedOutputId,
      selectedInputId: this.selectedInputId,
      selectedOutputName: this.selectedOutputName,
      mpeEnabled: this.mpeEnabled,
      bendRangeSemitones: this.bendRangeSemitones,
      inputThruAudio: this.inputThruAudio,
      refA4Hz: this.refA4Hz
    };
  }

  async connect() {
    if (!this.supported) {
      this.error = 'Web MIDI API unavailable in this browser.';
      this._emit();
      return false;
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.connected = true;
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

  setConfig({ mpeEnabled, bendRangeSemitones, inputThruAudio, refA4Hz } = {}) {
    if (typeof mpeEnabled === 'boolean') this.mpeEnabled = mpeEnabled;
    if (bendRangeSemitones === 2 || bendRangeSemitones === 48) {
      this.bendRangeSemitones = bendRangeSemitones;
      this.sendRpnBendRange();
    }
    if (typeof inputThruAudio === 'boolean') this.inputThruAudio = inputThruAudio;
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

    if (status === 0x90 && data[2] > 0) {
      const midiNote = data[1];
      const vel = data[2] / 127;
      const bendSemi = this.inputBendByCh.get(ch) || 0;
      const midiFloat = midiNote + bendSemi;
      const absQ = Math.round((midiFloat - 12) * 2);
      const freqHz = this.refA4Hz * Math.pow(2, (midiFloat - 69) / 12);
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
