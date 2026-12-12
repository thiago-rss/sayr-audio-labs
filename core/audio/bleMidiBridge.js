// @ts-check
/**
 * bleMidiBridge.js — Camada Zero-Dependência para Bluetooth MIDI (BLE GATT) e
 * MIDI Tuning Standard (MTS SysEx) para sintetizadores e DAWs externos (sayr-core v1.1.0)
 */

export const BLE_MIDI_SERVICE_UUID = '03b80e5a-ede8-4b33-a751-6ce34ec4c700';
export const BLE_MIDI_CHAR_UUID = '7772e5db-3868-4112-a1a9-f2669d106bf3';

function expectedDataBytesForStatus(status) {
  const high = status & 0xf0;
  if (high === 0xc0 || high === 0xd0) return 1;
  if (high === 0x80 || high === 0x90 || high === 0xa0 || high === 0xb0 || high === 0xe0) return 2;
  return 0;
}

export function decodeBleMidiPacket(rawPacket) {
  const bytes = rawPacket instanceof Uint8Array ? rawPacket : Uint8Array.from(rawPacket || []);
  if (bytes.length < 3 || (bytes[0] & 0x80) === 0) return [];

  const messages = [];
  let i = 1;
  let runningStatus = 0;

  while (i < bytes.length) {
    if ((bytes[i] & 0x80) !== 0) {
      i += 1;
      if (i >= bytes.length) break;
    }

    let status = runningStatus;
    if ((bytes[i] & 0x80) !== 0) {
      status = bytes[i];
      i += 1;
      if (status < 0xf0) runningStatus = status;
      else if (status < 0xf8) runningStatus = 0;
    }

    if (!status) break;

    if (status === 0xf0) {
      const sysex = [0xf0];
      while (i < bytes.length && bytes[i] !== 0xf7) {
        if ((bytes[i] & 0x80) === 0) sysex.push(bytes[i]);
        i += 1;
      }
      if (i < bytes.length && bytes[i] === 0xf7) {
        sysex.push(0xf7);
        i += 1;
      }
      messages.push(Uint8Array.from(sysex));
      continue;
    }

    const needed = expectedDataBytesForStatus(status);
    if (needed === 0) {
      messages.push(Uint8Array.from([status]));
      continue;
    }
    if (i + needed > bytes.length) break;
    const data = [status];
    for (let k = 0; k < needed; k += 1) {
      data.push(bytes[i + k] & 0x7f);
    }
    i += needed;
    messages.push(Uint8Array.from(data));
  }

  return messages;
}

export function buildMtsSingleNotePacket(midiNote, freqHz, opts = {}) {
  const key = Math.max(0, Math.min(127, Math.round(Number(midiNote) || 60)));
  const a4Hz = Math.max(380, Math.min(480, Number(opts.a4Hz) || 440));
  const safeHz = Math.max(8.18, Math.min(12543.85, Number(freqHz) || a4Hz));
  const dev = Math.max(0, Math.min(127, Math.trunc(Number(opts.deviceId ?? 0x7f))));
  const prog = Math.max(0, Math.min(127, Math.trunc(Number(opts.tuningProgram ?? 0))));

  const exactMidi = 69 + 12 * Math.log2(safeHz / a4Hz);
  const clamped = Math.max(0, Math.min(127.9999, exactMidi));
  const semi = Math.floor(clamped);
  const frac14 = Math.max(0, Math.min(16383, Math.round((clamped - semi) * 16384)));
  const msb = (frac14 >> 7) & 0x7f;
  const lsb = frac14 & 0x7f;

  return Uint8Array.from([0xf0, 0x7f, dev, 0x08, 0x02, prog, 0x01, key, semi & 0x7f, msb, lsb, 0xf7]);
}

export function buildMtsOctaveTuning2BytePacket(centsOffsets12, opts = {}) {
  const dev = Math.max(0, Math.min(127, Math.trunc(Number(opts.deviceId ?? 0x7f))));
  const mask = Number.isFinite(opts.channelMask) ? Number(opts.channelMask) : 0xffff;
  const ch1 = (mask >> 14) & 0x03;
  const ch2 = (mask >> 7) & 0x7f;
  const ch3 = mask & 0x7f;

  const out = [0xf0, 0x7f, dev, 0x08, 0x09, ch1, ch2, ch3];
  for (let pc = 0; pc < 12; pc += 1) {
    const c = Math.max(-100, Math.min(99.99, Number(centsOffsets12?.[pc]) || 0));
    const val14 = Math.max(0, Math.min(16383, Math.round(8192 + (c / 100) * 8192)));
    out.push((val14 >> 7) & 0x7f, val14 & 0x7f);
  }
  out.push(0xf7);
  return Uint8Array.from(out);
}

export class BleMidiBridge {
  constructor() {
    this.device = null;
    this.characteristic = null;
    this.onMidiMessage = null;
    this.onStateChange = null;
  }

  static isSupported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth && navigator.bluetooth.requestDevice);
  }

  async connect() {
    if (!BleMidiBridge.isSupported()) {
      throw new Error('WEB_BLUETOOTH_UNSUPPORTED');
    }
    const nav = /** @type {any} */ (navigator);
    const device = await nav.bluetooth.requestDevice({
      filters: [{ services: [BLE_MIDI_SERVICE_UUID] }]
    });
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(BLE_MIDI_SERVICE_UUID);
    const char = await service.getCharacteristic(BLE_MIDI_CHAR_UUID);

    this.device = device;
    this.characteristic = char;

    char.addEventListener('characteristicvaluechanged', (ev) => {
      const dv = ev?.target?.value;
      if (!dv) return;
      const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
      const msgs = decodeBleMidiPacket(bytes);
      for (const m of msgs) {
        this.onMidiMessage?.(m);
      }
    });
    device.addEventListener('gattserverdisconnected', () => {
      this.onStateChange?.(false, device.name || '');
    });

    await char.startNotifications();
    this.onStateChange?.(true, device.name || 'BLE MIDI');
    return { connected: true, name: device.name || 'BLE MIDI' };
  }

  disconnect() {
    try {
      if (this.device?.gatt?.connected) this.device.gatt.disconnect();
    } catch {}
    this.device = null;
    this.characteristic = null;
    this.onStateChange?.(false, '');
  }
}
