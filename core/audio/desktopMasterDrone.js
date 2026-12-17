// @ts-check
/**
 * desktopMasterDrone.js — Drone de Referência Mestre (Tônica + Quinta Justa) para o Sayr Desktop Studio
 * sayr-core v2.19.0 · Zero-Build Web Audio · Acompanha rootQ e A4 (Hz) em tempo real
 */

/**
 * Calcula as frequências fundamentais (C3..B3) da tônica 24-TET e sua quinta justa (3:2).
 * @param {number} rootQ Quarto de tom relativo a C (0..23)
 * @param {number} a4Hz Diapasão de referência (415..446 Hz)
 */
export function computeDroneFrequencies(rootQ = 0, a4Hz = 440) {
  const safeQ = ((Math.trunc(Number(rootQ) || 0) % 24) + 24) % 24;
  const safeA4 = Number.isFinite(Number(a4Hz)) ? Math.max(415, Math.min(446, Number(a4Hz))) : 440;
  // C3 = MIDI 48 = 9 semitons abaixo de A3 (safeA4 / 2)
  const c3Hz = (safeA4 / 2) * Math.pow(2, -9 / 12);
  const rootHz = c3Hz * Math.pow(2, safeQ / 24);
  const fifthHz = rootHz * 1.5; // Quinta justa pura (3:2)
  const subHz = rootHz * 0.5;   // Oitava grave suave
  return {
    rootHz: Math.round(rootHz * 100) / 100,
    fifthHz: Math.round(fifthHz * 100) / 100,
    subHz: Math.round(subHz * 100) / 100
  };
}

export function createDesktopMasterDrone() {
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {{ oscRoot: OscillatorNode, oscFifth: OscillatorNode, oscSub: OscillatorNode, masterGain: GainNode } | null} */
  let nodes = null;
  let active = false;
  let volume = 0.35;
  let currentRootQ = 0;
  let currentA4Hz = 440;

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

  function start(rootQ = currentRootQ, a4Hz = currentA4Hz) {
    currentRootQ = rootQ;
    currentA4Hz = a4Hz;
    stop();
    const audioCtx = ensureContext();
    if (!audioCtx) return false;

    const freqs = computeDroneFrequencies(rootQ, a4Hz);
    const now = audioCtx.currentTime;

    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume * 0.14), now + 0.32);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, now);
    filter.Q.setValueAtTime(0.9, now);

    const oscRoot = audioCtx.createOscillator();
    const oscFifth = audioCtx.createOscillator();
    const oscSub = audioCtx.createOscillator();

    oscRoot.type = 'sawtooth';
    oscFifth.type = 'triangle';
    oscSub.type = 'sine';

    oscRoot.frequency.setValueAtTime(freqs.rootHz, now);
    oscFifth.frequency.setValueAtTime(freqs.fifthHz, now);
    oscSub.frequency.setValueAtTime(freqs.subHz, now);

    const gRoot = audioCtx.createGain();
    const gFifth = audioCtx.createGain();
    const gSub = audioCtx.createGain();
    gRoot.gain.value = 0.52;
    gFifth.gain.value = 0.28;
    gSub.gain.value = 0.38;

    oscRoot.connect(gRoot).connect(filter);
    oscFifth.connect(gFifth).connect(filter);
    oscSub.connect(gSub).connect(filter);
    filter.connect(masterGain).connect(audioCtx.destination);

    oscRoot.start(now);
    oscFifth.start(now);
    oscSub.start(now);

    nodes = { oscRoot, oscFifth, oscSub, masterGain };
    active = true;
    return true;
  }

  function stop() {
    if (nodes && ctx) {
      const now = ctx.currentTime;
      const old = nodes;
      nodes = null;
      try {
        old.masterGain.gain.cancelScheduledValues(now);
        old.masterGain.gain.setTargetAtTime(0.0001, now, 0.04);
        setTimeout(() => {
          try { old.oscRoot.stop(); } catch {}
          try { old.oscFifth.stop(); } catch {}
          try { old.oscSub.stop(); } catch {}
        }, 180);
      } catch {}
    }
    active = false;
  }

  function retune(rootQ, a4Hz) {
    currentRootQ = rootQ;
    currentA4Hz = a4Hz;
    if (!active || !nodes || !ctx) return;
    const freqs = computeDroneFrequencies(rootQ, a4Hz);
    const now = ctx.currentTime;
    nodes.oscRoot.frequency.setTargetAtTime(freqs.rootHz, now, 0.06);
    nodes.oscFifth.frequency.setTargetAtTime(freqs.fifthHz, now, 0.06);
    nodes.oscSub.frequency.setTargetAtTime(freqs.subHz, now, 0.06);
  }

  function setVolume(nextVol) {
    volume = Math.max(0, Math.min(1, Number(nextVol) || 0));
    if (active && nodes && ctx) {
      nodes.masterGain.gain.setTargetAtTime(Math.max(0.0001, volume * 0.14), ctx.currentTime, 0.05);
    }
  }

  function toggle(rootQ, a4Hz) {
    if (active) {
      stop();
      return false;
    }
    return start(rootQ, a4Hz);
  }

  return {
    start,
    stop,
    toggle,
    retune,
    setVolume,
    isActive: () => active
  };
}
