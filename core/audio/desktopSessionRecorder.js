// @ts-check
/**
 * desktopSessionRecorder.js — Gravador de Sessão Multi-Trilha (Fase N3)
 * Captura PCM 16-bit (.wav) + marcadores pedagógicos + trilha MIDI/MPE -> .sayrpack anotado
 * Zero-Build ESM · Strict CSP · 100% Web Desktop + Tauri v2
 */

/**
 * Codifica amostras Float32 mono [-1, 1] em arquivo RIFF/WAVE PCM 16-bit válido.
 * @param {Float32Array | number[]} samples
 * @param {number} [sampleRate=48000]
 * @returns {Uint8Array}
 */
export function encodeMonoWav16(samples, sampleRate = 48000) {
  const sr = Math.max(8000, Math.min(192000, Math.round(Number(sampleRate) || 48000)));
  const len = samples?.length || 0;
  const dataSize = len * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true);  // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true);  // NumChannels = 1 (mono)
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * 2, true); // ByteRate
  view.setUint16(32, 2, true);      // BlockAlign
  view.setUint16(34, 16, true);     // BitsPerSample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < len; i += 1) {
    const s = Math.max(-1, Math.min(1, Number(samples[i]) || 0));
    view.setInt16(offset, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
    offset += 2;
  }
  return new Uint8Array(buf);
}

function sanitizeLabel(text, fallback = 'Marcador') {
  const clean = String(text ?? '').replace(/[<>]/g, '').trim().slice(0, 80);
  return clean || fallback;
}

/**
 * Monta um envelope canônico `sayrpack/v1` anotado com marcadores de estudo e eventos MIDI.
 */
export function buildRecordedSessionSayrpack({
  state = {},
  durationSec = 0,
  sampleRate = 48000,
  markers = [],
  midiNotes = [],
  wavFilename = 'sayr-session.wav'
}) {
  const safeMarkers = (Array.isArray(markers) ? markers : []).slice(0, 200).map((m, idx) => ({
    timeSec: Math.max(0, Math.round((Number(m?.timeSec) || 0) * 100) / 100),
    label: sanitizeLabel(m?.label, `Marca ${idx + 1}`)
  }));

  const safeNotes = (Array.isArray(midiNotes) ? midiNotes : []).slice(0, 2000).map((n) => ({
    timeSec: Math.max(0, Math.round((Number(n?.timeSec) || 0) * 1000) / 1000),
    noteName: sanitizeLabel(n?.noteName, 'C4').slice(0, 12),
    freqHz: Math.round((Number(n?.freqHz) || 0) * 100) / 100,
    centsFrom12Tet: Math.round(Number(n?.centsFrom12Tet) || 0)
  }));

  return {
    schema: 'sayrpack/v1',
    app: 'sayr-desktop-studio',
    kind: 'desktop-recording',
    createdAt: new Date().toISOString(),
    session: {
      entityId: sanitizeLabel(state.entityId, 'rast').slice(0, 32),
      rootQ: Number.isFinite(Number(state.rootQ)) ? Number(state.rootQ) : 0,
      a4Hz: Number.isFinite(Number(state.a4Hz)) ? Number(state.a4Hz) : 440,
      bpm: Number.isFinite(Number(state.bpm)) ? Number(state.bpm) : 108,
      layout: sanitizeLabel(state.layout, 'trio').slice(0, 16),
      panes: Array.isArray(state.panes) ? state.panes.slice(0, 3) : ['oud', 'melograph', 'iqa']
    },
    recording: {
      wavFilename: sanitizeLabel(wavFilename, 'sayr-session.wav'),
      durationSec: Math.max(0, Math.round((Number(durationSec) || 0) * 100) / 100),
      sampleRate: Math.round(Number(sampleRate) || 48000),
      markerCount: safeMarkers.length,
      noteCount: safeNotes.length,
      markers: safeMarkers,
      midiNotes: safeNotes
    }
  };
}

/**
 * @param {{ onStateChange?: (info: { recording: boolean, hasTake: boolean, durationSec: number, markerCount: number, noteCount: number, error?: string }) => void }} [opts]
 */
export function createDesktopSessionRecorder(opts = {}) {
  let recording = false;
  let startedAt = 0;
  let sampleRate = 48000;
  /** @type {Float32Array[]} */
  let chunks = [];
  let totalSamples = 0;
  /** @type {Array<{ timeSec: number, label: string }>} */
  let markers = [];
  /** @type {Array<{ timeSec: number, noteName: string, freqHz: number, centsFrom12Tet: number }>} */
  let midiNotes = [];
  /** @type {Uint8Array | null} */
  let lastWavBytes = null;
  let lastDurationSec = 0;

  /** @type {AudioContext | null} */
  let audioCtx = null;
  /** @type {MediaStream | null} */
  let mediaStream = null;
  /** @type {MediaStreamAudioSourceNode | null} */
  let sourceNode = null;
  /** @type {ScriptProcessorNode | null} */
  let procNode = null;
  /** @type {GainNode | null} */
  let silentGain = null;

  function emit(error) {
    if (typeof opts.onStateChange === 'function') {
      try {
        opts.onStateChange({
          recording,
          hasTake: Boolean(lastWavBytes && lastWavBytes.length > 44),
          durationSec: recording ? (Date.now() - startedAt) / 1000 : lastDurationSec,
          markerCount: markers.length,
          noteCount: midiNotes.length,
          ...(error ? { error } : {})
        });
      } catch {}
    }
  }

  async function start() {
    if (recording) return { ok: true };
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      emit('Microfone indisponível neste ambiente');
      return { ok: false };
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      const Ctor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      audioCtx = new Ctor();
      sampleRate = audioCtx.sampleRate || 48000;
      sourceNode = audioCtx.createMediaStreamSource(mediaStream);
      procNode = audioCtx.createScriptProcessor(4096, 1, 1);
      silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;

      chunks = [];
      totalSamples = 0;
      markers = [];
      midiNotes = [];
      lastWavBytes = null;
      lastDurationSec = 0;
      startedAt = Date.now();
      recording = true;

      procNode.onaudioprocess = (ev) => {
        if (!recording) return;
        const input = ev.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        chunks.push(copy);
        totalSamples += copy.length;
      };

      sourceNode.connect(procNode);
      procNode.connect(silentGain);
      silentGain.connect(audioCtx.destination);
      emit();
      return { ok: true };
    } catch (err) {
      emit(String(err?.message || 'Permissão de microfone recusada'));
      return { ok: false };
    }
  }

  function stop() {
    if (!recording) return null;
    recording = false;

    try { procNode?.disconnect(); } catch {}
    try { sourceNode?.disconnect(); } catch {}
    try { silentGain?.disconnect(); } catch {}
    try { mediaStream?.getTracks().forEach((t) => t.stop()); } catch {}
    try { audioCtx?.close(); } catch {}
    procNode = null;
    sourceNode = null;
    silentGain = null;
    mediaStream = null;
    audioCtx = null;

    const merged = new Float32Array(totalSamples);
    let pos = 0;
    for (const c of chunks) {
      merged.set(c, pos);
      pos += c.length;
    }
    lastDurationSec = sampleRate > 0 ? totalSamples / sampleRate : 0;
    lastWavBytes = encodeMonoWav16(merged, sampleRate);
    chunks = [];
    emit();

    return {
      wavBytes: lastWavBytes,
      durationSec: lastDurationSec,
      sampleRate,
      markers: markers.slice(),
      midiNotes: midiNotes.slice()
    };
  }

  function addMarker(label = '') {
    if (!recording) return null;
    const timeSec = Math.max(0, (Date.now() - startedAt) / 1000);
    const entry = { timeSec: Math.round(timeSec * 100) / 100, label: sanitizeLabel(label, `Marca ${markers.length + 1}`) };
    markers.push(entry);
    emit();
    return entry;
  }

  function recordMidiNote(note) {
    if (!recording || !note) return;
    const timeSec = Math.max(0, (Date.now() - startedAt) / 1000);
    midiNotes.push({
      timeSec: Math.round(timeSec * 1000) / 1000,
      noteName: String(note.noteName || 'C4'),
      freqHz: Number(note.freqHz) || 0,
      centsFrom12Tet: Number(note.centsFrom12Tet) || 0
    });
  }

  return {
    start,
    stop,
    addMarker,
    recordMidiNote,
    isRecording: () => recording,
    getLastTake: () => (lastWavBytes ? {
      wavBytes: lastWavBytes,
      durationSec: lastDurationSec,
      sampleRate,
      markers: markers.slice(),
      midiNotes: midiNotes.slice()
    } : null)
  };
}
