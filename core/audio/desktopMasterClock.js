// @ts-check
/**
 * desktopMasterClock.js — Pulso Mestre Web Audio + Cronômetro de Sessão para o Sayr Desktop Studio v2.4
 * Zero-Build ESM · Strict CSP · Zero dependências externas
 */

export function computeBeatIntervalMs(bpm = 108) {
  const safe = Math.max(40, Math.min(220, Math.round(Number(bpm) || 108)));
  return Math.round((60000 / safe) * 100) / 100;
}

export function formatPracticeDuration(totalSeconds = 0) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/**
 * @param {{ onBeat?: (info: { step: number, bar: number, isDownbeat: boolean, bpm: number }) => void }} [opts]
 */
export function createDesktopMasterClock(opts = {}) {
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {ReturnType<typeof setInterval> | null} */
  let timer = null;
  let running = false;
  let audible = false;
  let bpm = 108;
  let beatsPerBar = 4;
  let step = 0;
  let bar = 1;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const Ctor = typeof window !== 'undefined'
      ? (window.AudioContext || /** @type {any} */ (window).webkitAudioContext)
      : null;
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  }

  function triggerClick(isDownbeat) {
    if (!audible) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDownbeat ? 1120 : 780, now);
    gain.gain.setValueAtTime(isDownbeat ? 0.14 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function emitTick() {
    const isDownbeat = step === 0;
    triggerClick(isDownbeat);
    if (typeof opts.onBeat === 'function') {
      try { opts.onBeat({ step, bar, isDownbeat, bpm }); } catch {}
    }
    step += 1;
    if (step >= beatsPerBar) {
      step = 0;
      bar += 1;
    }
  }

  function start(nextBpm = bpm) {
    bpm = Math.max(40, Math.min(220, Math.round(Number(nextBpm) || 108)));
    stop();
    running = true;
    step = 0;
    bar = 1;
    emitTick();
    timer = setInterval(emitTick, computeBeatIntervalMs(bpm));
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    running = false;
    step = 0;
  }

  function setBpm(nextBpm) {
    bpm = Math.max(40, Math.min(220, Math.round(Number(nextBpm) || 108)));
    if (running) {
      if (timer) clearInterval(timer);
      timer = setInterval(emitTick, computeBeatIntervalMs(bpm));
    }
  }

  function setAudible(nextVal) {
    audible = Boolean(nextVal);
    if (audible) ensureContext();
  }

  return {
    start,
    stop,
    setBpm,
    setAudible,
    isAudible: () => audible,
    isRunning: () => running
  };
}
