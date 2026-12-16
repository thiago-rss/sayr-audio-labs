// @ts-check
/**
 * takeLabEngine.js — Take Lab Transversal da Suite Sayr Audio Labs (sayr-core v2.7.0)
 * Gravacao sincronizada ao palco, replay lento (0.5x / 0.75x / 1.0x), Loop A-B,
 * exportacao WAV PCM-16 local (100% offline, zero dependencias) e ciclo de vida idempotente.
 */

export const TAKE_LAB_RATES = Object.freeze([0.5, 0.75, 1.0]);

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Codifica um AudioBuffer (ou objeto compativel { sampleRate, numberOfChannels, length, getChannelData })
 * em ArrayBuffer WAV PCM 16-bit signed little-endian.
 * @param {{ sampleRate: number, numberOfChannels: number, length: number, getChannelData: (ch: number) => Float32Array }} buffer
 * @returns {ArrayBuffer}
 */
export function encodeAudioBufferToWav(buffer) {
  const sr = Math.max(8000, Math.min(192000, Math.round(Number(buffer?.sampleRate) || 44100)));
  const numCh = Math.max(1, Math.min(2, Math.round(Number(buffer?.numberOfChannels) || 1)));
  const len = Math.max(0, Math.trunc(Number(buffer?.length) || 0));
  const dataBytes = len * numCh * 2;
  const ab = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(ab);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  const channels = [];
  for (let c = 0; c < numCh; c += 1) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < len; i += 1) {
    for (let c = 0; c < numCh; c += 1) {
      const raw = channels[c]?.[i] ?? 0;
      const sample = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return ab;
}

/**
 * Cria uma instancia do Take Lab Transversal acoplavel a qualquer dos 5 estudios.
 * @param {{
 *   studioId?: string,
 *   getContext?: () => AudioContext | null,
 *   onStateChange?: (st: Record<string, any>) => void
 * }} [opts]
 */
export function createTakeLabEngine(opts = {}) {
  const studioId = String(opts.studioId || 'studio').replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || 'studio';
  const getContext = typeof opts.getContext === 'function' ? opts.getContext : () => null;
  const onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : () => {};

  /** @type {any} */
  let audioBuffer = null;
  /** @type {Record<string, any>} */
  let meta = { title: '', entityId: '', rootQ: 0, a4Hz: 440, bpm: 100, recordedAt: '' };
  let playbackRate = 1.0;
  let loopEnabled = false;
  let loopStartSec = 0;
  let loopEndSec = 0;
  let isPlaying = false;
  let isRecording = false;
  let disposed = false;

  /** @type {AudioBufferSourceNode | null} */
  let activeSource = null;
  /** @type {any} */
  let mediaRecorder = null;
  /** @type {Blob[]} */
  let recordedChunks = [];

  function durationSec() {
    if (!audioBuffer) return 0;
    if (Number.isFinite(audioBuffer.duration)) return audioBuffer.duration;
    const sr = Number(audioBuffer.sampleRate) || 44100;
    return (Number(audioBuffer.length) || 0) / sr;
  }

  function getStatus() {
    const dur = durationSec();
    return {
      studioId,
      hasTake: Boolean(audioBuffer),
      durationSec: Math.round(dur * 1000) / 1000,
      sampleRate: audioBuffer?.sampleRate || 0,
      playbackRate,
      loopEnabled,
      loopStartSec: Math.round(loopStartSec * 1000) / 1000,
      loopEndSec: Math.round(loopEndSec * 1000) / 1000,
      isPlaying,
      isRecording,
      disposed,
      meta: { ...meta }
    };
  }

  function emit() {
    try { onStateChange(getStatus()); } catch {}
  }

  function stopPlayback() {
    isPlaying = false;
    if (activeSource) {
      try { activeSource.onended = null; } catch {}
      try { activeSource.stop(); } catch {}
      try { activeSource.disconnect(); } catch {}
      activeSource = null;
    }
    emit();
  }

  function loadBuffer(buf, nextMeta = {}) {
    if (disposed || !buf) return false;
    stopPlayback();
    audioBuffer = buf;
    meta = {
      title: String(nextMeta.title || `${studioId}-take`).slice(0, 80),
      entityId: String(nextMeta.entityId || '').slice(0, 48),
      rootQ: Number.isFinite(Number(nextMeta.rootQ)) ? Math.trunc(Number(nextMeta.rootQ)) : 0,
      a4Hz: clamp(nextMeta.a4Hz, 415, 446, 440),
      bpm: clamp(nextMeta.bpm, 30, 260, 100),
      recordedAt: nextMeta.recordedAt || new Date().toISOString()
    };
    const dur = durationSec();
    loopStartSec = 0;
    loopEndSec = dur;
    loopEnabled = false;
    emit();
    return true;
  }

  function setPlaybackRate(rate) {
    const num = Number(rate);
    const chosen = TAKE_LAB_RATES.includes(num) ? num : clamp(num, 0.5, 1.25, 1.0);
    playbackRate = chosen;
    if (activeSource && activeSource.playbackRate) {
      try { activeSource.playbackRate.value = playbackRate; } catch {}
    }
    emit();
    return playbackRate;
  }

  function setLoopRange(startSec, endSec) {
    const dur = durationSec();
    if (dur <= 0.05) {
      loopEnabled = false;
      loopStartSec = 0;
      loopEndSec = 0;
      emit();
      return { loopEnabled, loopStartSec, loopEndSec };
    }
    const a = clamp(startSec, 0, dur - 0.05, 0);
    const b = clamp(endSec, a + 0.05, dur, dur);
    loopStartSec = a;
    loopEndSec = b;
    loopEnabled = true;
    if (activeSource) {
      try {
        activeSource.loop = true;
        activeSource.loopStart = loopStartSec;
        activeSource.loopEnd = loopEndSec;
      } catch {}
    }
    emit();
    return { loopEnabled, loopStartSec, loopEndSec };
  }

  function clearLoop() {
    loopEnabled = false;
    loopStartSec = 0;
    loopEndSec = durationSec();
    if (activeSource) {
      try { activeSource.loop = false; } catch {}
    }
    emit();
  }

  function play(destNode = null) {
    if (disposed || !audioBuffer) return false;
    const ctx = getContext();
    if (!ctx) return false;
    stopPlayback();

    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    if (src.playbackRate) src.playbackRate.value = playbackRate;
    if (loopEnabled && loopEndSec > loopStartSec + 0.04) {
      src.loop = true;
      src.loopStart = loopStartSec;
      src.loopEnd = loopEndSec;
    }
    src.connect(destNode || ctx.destination);
    src.onended = () => {
      if (activeSource === src) {
        activeSource = null;
        isPlaying = false;
        emit();
      }
    };
    activeSource = src;
    isPlaying = true;
    try {
      src.start(0, loopEnabled ? loopStartSec : 0);
    } catch {
      stopPlayback();
      return false;
    }
    emit();
    return true;
  }

  function startRecording(stream, nextMeta = {}) {
    if (disposed || isRecording || !stream || typeof MediaRecorder === 'undefined') return false;
    stopPlayback();
    recordedChunks = [];
    try {
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (ev) => {
        if (ev?.data && ev.data.size > 0) recordedChunks.push(ev.data);
      };
      mediaRecorder.onstop = async () => {
        isRecording = false;
        try {
          const blob = new Blob(recordedChunks, { type: mediaRecorder?.mimeType || 'audio/webm' });
          const ctx = getContext();
          if (ctx && typeof ctx.decodeAudioData === 'function') {
            const ab = await blob.arrayBuffer();
            const decoded = await ctx.decodeAudioData(ab);
            loadBuffer(decoded, nextMeta);
            return;
          }
        } catch {}
        emit();
      };
      mediaRecorder.start();
      isRecording = true;
      emit();
      return true;
    } catch {
      mediaRecorder = null;
      isRecording = false;
      emit();
      return false;
    }
  }

  function stopRecording() {
    if (!isRecording || !mediaRecorder) return;
    try { mediaRecorder.stop(); } catch {}
    isRecording = false;
    emit();
  }

  function exportWavArrayBuffer() {
    if (!audioBuffer) return null;
    return encodeAudioBufferToWav(audioBuffer);
  }

  function exportTakeSummary() {
    return {
      schema: 'sayr-take/v1',
      ...getStatus()
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopRecording();
    stopPlayback();
    audioBuffer = null;
    recordedChunks = [];
    mediaRecorder = null;
    emit();
  }

  return {
    getStatus,
    loadBuffer,
    setPlaybackRate,
    setLoopRange,
    clearLoop,
    play,
    stop: stopPlayback,
    panicStop: () => { stopRecording(); stopPlayback(); },
    startRecording,
    stopRecording,
    exportWavArrayBuffer,
    exportTakeSummary,
    dispose
  };
}
