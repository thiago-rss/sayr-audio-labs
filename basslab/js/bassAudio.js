// @ts-check
/**
 * bassAudio.js — Motor WebAudio dedicado a graves (contrabaixo elétrico, fretless mwah, pizzicato e arco) + Drone 3:2
 * Zero dependências externas · CSP-safe
 */

export function createBassAudioEngine() {
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {GainNode | null} */
  let masterGain = null;
  /** @type {Set<() => void>} */
  const activeStoppers = new Set();
  /** @type {{ stop: () => void, osc1: OscillatorNode, osc2: OscillatorNode } | null} */
  let droneState = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.72;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.16;
      masterGain.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  /**
   * Toca uma nota de contrabaixo com perfil de articulação específico.
   * @param {{ freqHz: number, articulation?: string, subLevel?: number, durationSec?: number, velocity?: number }} opts
   */
  function playNote(opts) {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    const freq = Math.max(24, Math.min(880, Number(opts.freqHz) || 55));
    const art = String(opts.articulation || 'fingerstyle');
    const subLvl = Math.max(0, Math.min(1, Number(opts.subLevel ?? 0.35)));
    const vel = Math.max(0.15, Math.min(1, Number(opts.velocity ?? 0.85)));
    const now = audio.currentTime;

    const voiceGain = audio.createGain();
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';

    const oscMain = audio.createOscillator();
    const oscHarm = audio.createOscillator();
    const oscSub = audio.createOscillator();
    const subGain = audio.createGain();
    const harmGain = audio.createGain();

    let attack = 0.012;
    let decay = 0.28;
    let sustain = 0.42;
    let dur = Number(opts.durationSec || 1.35);

    if (art === 'pick') {
      oscMain.type = 'sawtooth';
      oscHarm.type = 'triangle';
      filter.frequency.setValueAtTime(Math.min(3200, freq * 14), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 3.8), now + 0.22);
      filter.Q.value = 2.2;
      attack = 0.005;
      harmGain.gain.value = 0.34;
    } else if (art === 'slap') {
      oscMain.type = 'sawtooth';
      oscHarm.type = 'square';
      filter.frequency.setValueAtTime(Math.min(4600, freq * 20), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 3.2), now + 0.14);
      filter.Q.value = 4.0;
      attack = 0.003;
      decay = 0.16;
      sustain = 0.28;
      dur = Math.min(dur, 0.95);
      harmGain.gain.value = 0.26;
    } else if (art === 'fretless_mwah') {
      oscMain.type = 'triangle';
      oscHarm.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.max(240, freq * 2.4), now);
      filter.frequency.linearRampToValueAtTime(Math.min(1800, freq * 6.2), now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 2.5), now + dur);
      filter.Q.value = 5.2;
      attack = 0.028;
      sustain = 0.56;
      harmGain.gain.value = 0.28;
    } else if (art === 'pizzicato') {
      oscMain.type = 'triangle';
      oscHarm.type = 'sine';
      filter.frequency.setValueAtTime(Math.min(1100, freq * 7.5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(150, freq * 2.1), now + 0.32);
      filter.Q.value = 1.6;
      attack = 0.014;
      decay = 0.26;
      sustain = 0.22;
      dur = Math.min(dur, 1.15);
      harmGain.gain.value = 0.24;
    } else if (art === 'arco') {
      oscMain.type = 'sawtooth';
      oscHarm.type = 'triangle';
      filter.frequency.setValueAtTime(Math.max(220, freq * 3.2), now);
      filter.frequency.linearRampToValueAtTime(Math.min(1650, freq * 5.8), now + 0.25);
      filter.Q.value = 2.4;
      attack = 0.14;
      decay = 0.2;
      sustain = 0.68;
      dur = Math.max(dur, 1.65);
      harmGain.gain.value = 0.32;
    } else {
      // fingerstyle
      oscMain.type = 'triangle';
      oscHarm.type = 'sawtooth';
      filter.frequency.setValueAtTime(Math.min(1750, freq * 9.5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(190, freq * 2.8), now + 0.26);
      filter.Q.value = 1.8;
      harmGain.gain.value = 0.22;
    }

    oscMain.frequency.setValueAtTime(freq, now);
    oscHarm.frequency.setValueAtTime(freq * 2, now);
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(freq, now);
    subGain.gain.value = subLvl * 0.65;

    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(0.55 * vel, now + attack);
    voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.02, 0.55 * vel * sustain), now + attack + decay);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    oscMain.connect(filter);
    oscHarm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(voiceGain);
    oscSub.connect(subGain);
    subGain.connect(voiceGain);
    voiceGain.connect(masterGain);

    oscMain.start(now);
    oscHarm.start(now);
    oscSub.start(now);

    const stopVoice = () => {
      try {
        const t = audio.currentTime;
        voiceGain.gain.cancelScheduledValues(t);
        voiceGain.gain.setTargetAtTime(0.0001, t, 0.02);
        oscMain.stop(t + 0.08);
        oscHarm.stop(t + 0.08);
        oscSub.stop(t + 0.08);
      } catch { /* ignore */ }
      activeStoppers.delete(stopVoice);
    };

    activeStoppers.add(stopVoice);
    oscMain.stop(now + dur + 0.05);
    oscHarm.stop(now + dur + 0.05);
    oscSub.stop(now + dur + 0.05);
    oscMain.addEventListener('ended', () => activeStoppers.delete(stopVoice));
  }

  function toggleDrone(rootFreqHz) {
    if (droneState) {
      droneState.stop();
      droneState = null;
      return false;
    }
    const audio = ensureContext();
    if (!audio || !masterGain) return false;
    const now = audio.currentTime;
    const gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(180, rootFreqHz * 4.2);

    const osc1 = audio.createOscillator();
    const osc2 = audio.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(rootFreqHz, now);
    osc2.frequency.setValueAtTime(rootFreqHz * 1.5, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.22);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc1.start(now);
    osc2.start(now);

    const stop = () => {
      try {
        const t = audio.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(0.0001, t, 0.04);
        osc1.stop(t + 0.14);
        osc2.stop(t + 0.14);
      } catch { /* ignore */ }
    };
    droneState = { stop, osc1, osc2 };
    return true;
  }

  function retuneDrone(rootFreqHz) {
    if (!droneState || !ctx) return;
    const now = ctx.currentTime;
    droneState.osc1.frequency.setTargetAtTime(rootFreqHz, now, 0.04);
    droneState.osc2.frequency.setTargetAtTime(rootFreqHz * 1.5, now, 0.04);
  }

  function panic() {
    activeStoppers.forEach((fn) => fn());
    activeStoppers.clear();
    if (droneState) {
      droneState.stop();
      droneState = null;
    }
  }

  return {
    playNote,
    toggleDrone,
    retuneDrone,
    isDroneOn: () => droneState !== null,
    panic
  };
}
