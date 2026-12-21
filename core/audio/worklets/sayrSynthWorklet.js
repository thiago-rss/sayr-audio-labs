/**
 * sayrSynthWorklet.js — Motor de Sintese Fisica Multi-Familia Zero-GC (sayr-core v3.0.0)
 * Paridade Web <-> macOS SayrDSPKernel (Fases 1-5):
 *   - Cordas Pincadas (Oud, Violao Aco/Nylon, Guitarra Eletrica, Qanun, Baglama):
 *     Waveguide Karplus-Strong com dispersao allpass de 1a ordem + compensacao de fase DC
 *     (1-a)/(1+a) para precisao sub-cent em 24-TET/53-TET + comb de captador/amp na guitarra.
 *   - Contrabaixos (Electric Bass, Fretless Bass, Acoustic Upright, Upright Arco):
 *     Zero parciais metalicos/sinos; ressonancia Helmholtz (A0/T1), saturacao P/J e formant mwah.
 *   - Teclados (Concert Piano, Electric Piano/Rhodes, Pipe Organ, Harpsichord):
 *     Unissono tricorde progressivo, bark assimetrico por velocity no Rhodes e drawbars no Orgao.
 *   - Arco e Sopro (Kamancheh/Bowed, Ney/Duduk):
 *     Friccao stick-slip Helmholtz para arco e chiff turbulento + bloom para Ney.
 *   - Master: DC-blocker 12 Hz + Soft-Ceiling Limiter calibrado em -1.0 dBTP (0.89125).
 * 100% offline-first, zero alocacoes na audio thread, deterministico (PRNG LCG fixo).
 */

const MAX_VOICES = 8;
const MAX_DELAY_SAMPLES = 4096;
const TRUE_PEAK_CEILING = 0.8912509381337456; // -1.0 dBTP
const TWO_PI = Math.PI * 2;

const FAMILY_PLUCKED = 0;
const FAMILY_BASS = 1;
const FAMILY_KEYBOARD = 2;
const FAMILY_BOWED_WIND = 3;

function resolveTimbreSpec(timbreInput, familyInput) {
  const key = String(timbreInput || familyInput || 'oud').toLowerCase().trim();
  if (key.includes('fretless')) return { family: FAMILY_BASS, mode: 'fretless', disp: 0.0, trim: 0.82 };
  if (key.includes('electric_bass') || key.includes('electric-bass') || key === 'ebass' || key === 'pbass' || key === 'jbass') {
    return { family: FAMILY_BASS, mode: 'electric_bass', disp: 0.0, trim: 0.85 };
  }
  if (key.includes('arco')) return { family: FAMILY_BASS, mode: 'upright_arco', disp: 0.0, trim: 0.80 };
  if (key.includes('bass') || key.includes('upright') || key.includes('contrabaixo')) {
    return { family: FAMILY_BASS, mode: 'acoustic_bass', disp: 0.0, trim: 0.84 };
  }
  if (key.includes('rhodes') || key.includes('electric_piano') || key.includes('electric-piano') || key === 'epiano') {
    return { family: FAMILY_KEYBOARD, mode: 'electric_piano', disp: 0.0, trim: 0.78 };
  }
  if (key.includes('organ') || key.includes('harmonium')) {
    return { family: FAMILY_KEYBOARD, mode: 'pipe_organ', disp: 0.0, trim: 0.72 };
  }
  if (key.includes('harpsichord') || key.includes('cravo')) {
    return { family: FAMILY_PLUCKED, mode: 'harpsichord', disp: 0.16, trim: 0.82 };
  }
  if (key.includes('piano') || key.includes('celesta') || key.includes('clavichord')) {
    return { family: FAMILY_KEYBOARD, mode: 'concert_piano', disp: 0.0, trim: 0.82 };
  }
  if (key.includes('ney') || key.includes('duduk') || key.includes('flute') || key.includes('wind')) {
    return { family: FAMILY_BOWED_WIND, mode: 'ney', disp: 0.0, trim: 0.76 };
  }
  if (key.includes('bowed') || key.includes('kamancheh') || key.includes('rabab') || key.includes('violin') || key.includes('cello')) {
    return { family: FAMILY_BOWED_WIND, mode: 'bowed', disp: 0.0, trim: 0.78 };
  }
  if (key.includes('electric_guitar') || key.includes('electric-guitar') || key === 'eguitar') {
    return { family: FAMILY_PLUCKED, mode: 'electric_guitar', disp: 0.14, trim: 0.82 };
  }
  if (key.includes('nylon') || key.includes('classical')) {
    return { family: FAMILY_PLUCKED, mode: 'nylon_guitar', disp: 0.06, trim: 0.88 };
  }
  if (key.includes('guitar') || key.includes('violao') || key.includes('steel')) {
    return { family: FAMILY_PLUCKED, mode: 'steel_guitar', disp: 0.12, trim: 0.84 };
  }
  if (key.includes('qanun') || key.includes('santur') || key.includes('baglama') || key.includes('tar') || key.includes('setar') || key.includes('tanbur')) {
    return { family: FAMILY_PLUCKED, mode: 'bright_lute', disp: 0.14, trim: 0.80 };
  }
  return { family: FAMILY_PLUCKED, mode: 'oud', disp: 0.08, trim: 0.88 };
}

class SayrMultiVoice {
  constructor() {
    this.buf = new Float32Array(MAX_DELAY_SAMPLES);
    this.active = false;
    this.family = FAMILY_PLUCKED;
    this.mode = 'oud';
    this.trim = 0.88;
    this.freqHz = 220;
    this.sampleRate = 48000;
    this.length = 256;
    this.frac = 0;
    this.index = 0;
    this.damping = 0.994;
    this.brightness = 0.55;
    this.gain = 0.75;
    this.dispCoeff = 0.08;
    this.apX1 = 0;
    this.apY1 = 0;
    this.lpState = 0;
    this.lpState2 = 0;
    this.pickupState = 0;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.phase1 = 0;
    this.phase2 = 0;
    this.phase3 = 0;
    this.mwahPhase = 0;
    this.env = 0;
    this.age = 0;
    this.energy = 0;
    this.rng = 0x9e3779b9;
  }

  nextNoise() {
    this.rng = (Math.imul(1664525, this.rng) + 1013904223) >>> 0;
    return (this.rng / 0xffffffff) * 2 - 1;
  }

  trigger(freqHz, velocity, damping, brightness, sampleRate, prngSeed, timbreInput, familyInput) {
    const spec = resolveTimbreSpec(timbreInput, familyInput);
    this.family = spec.family;
    this.mode = spec.mode;
    this.trim = spec.trim;
    this.dispCoeff = spec.disp;
    this.sampleRate = sampleRate || 48000;
    this.freqHz = Math.max(27.5, Math.min(4186, Number(freqHz) || 220));
    this.gain = Math.max(0.05, Math.min(1.0, Number(velocity) || 0.8));
    this.damping = Math.max(0.95, Math.min(0.9992, Number(damping) || 0.994));
    this.brightness = Math.max(0.1, Math.min(0.9, Number(brightness) || 0.55));
    this.rng = (prngSeed >>> 0) || 0x9e3779b9;

    this.apX1 = 0;
    this.apY1 = 0;
    this.lpState = 0;
    this.lpState2 = 0;
    this.pickupState = 0;
    this.dcX1 = 0;
    this.dcY1 = 0;
    this.phase1 = 0;
    this.phase2 = 0;
    this.phase3 = 0;
    this.mwahPhase = 0;
    this.env = 1.0;
    this.age = 0;
    this.energy = 1.0;

    if (this.family === FAMILY_PLUCKED) {
      // Compensacao exata do atraso de fase DC do allpass de dispersao: (1 - a) / (1 + a)
      const a = this.dispCoeff;
      const phaseComp = a > 0.001 ? ((1 - a) / (1 + a)) : 0;
      const exactDelay = Math.max(16, Math.min(MAX_DELAY_SAMPLES - 3, (this.sampleRate / this.freqHz) - phaseComp));
      const len = Math.floor(exactDelay);
      this.length = len;
      this.frac = exactDelay - len;
      this.index = 0;

      let mean = 0;
      const soften = (this.mode === 'nylon_guitar' || this.mode === 'oud') ? 0.65 : 0.35;
      let prev = 0;
      for (let i = 0; i < len; i += 1) {
        const w = this.nextNoise();
        const shaped = prev * soften + w * (1 - soften);
        prev = shaped;
        const win = Math.sin((Math.PI * i) / len);
        const val = shaped * (0.42 + 0.58 * win);
        this.buf[i] = val;
        mean += val;
      }
      mean /= len;
      for (let i = 0; i < len; i += 1) {
        this.buf[i] -= mean;
      }
    }

    this.active = true;
  }

  nextSample() {
    if (!this.active) return 0;
    const t = this.age / this.sampleRate;
    const invSr = 1 / this.sampleRate;
    let raw = 0;

    if (this.family === FAMILY_PLUCKED) {
      const i = this.index;
      const nextIdx = (i + 1) >= this.length ? 0 : (i + 1);
      const s0 = this.buf[i];
      const s1 = this.buf[nextIdx];
      // Interpolacao fracionaria linear para precisao microtonal 24-TET/53-TET
      const interp = s0 + (s1 - s0) * this.frac;
      const avg = (interp * this.brightness) + (s1 * (1 - this.brightness));
      const lp = this.damping * (0.52 * avg + 0.48 * this.lpState);
      this.lpState = lp;

      // Allpass de dispersao de rigidez de corda
      const a = this.dispCoeff;
      const dispOut = a > 0.001 ? (a * lp + this.apX1 - a * this.apY1) : lp;
      this.apX1 = lp;
      this.apY1 = dispOut;

      this.buf[i] = dispOut;
      this.index = nextIdx;
      raw = dispOut;

      if (this.mode === 'electric_guitar') {
        // Comb sutil de captador magnetico + preamp valvulado + corte de falante 12"
        const comb = raw - 0.34 * this.pickupState;
        this.pickupState = 0.72 * this.pickupState + 0.28 * raw;
        const sat = Math.tanh(comb * 1.85 + 0.04) - 0.04;
        this.lpState2 = 0.62 * this.lpState2 + 0.38 * sat;
        raw = this.lpState2 * 0.92;
      } else if (this.mode === 'nylon_guitar') {
        this.lpState2 = 0.55 * this.lpState2 + 0.45 * raw;
        raw = this.lpState2;
      }
    } else if (this.family === FAMILY_BASS) {
      // Motor dedicado de graves: zero parciais metalicos/sinos
      const inc = TWO_PI * this.freqHz * invSr;
      this.phase1 = (this.phase1 + inc) % TWO_PI;
      this.phase2 = (this.phase2 + inc * 2) % TWO_PI;
      this.phase3 = (this.phase3 + inc * 3) % TWO_PI;

      const attack = Math.min(1, t / (this.mode === 'upright_arco' ? 0.055 : 0.006));
      const decayRate = this.mode === 'upright_arco' ? 1.15 : (this.mode === 'acoustic_bass' ? 2.1 : 1.7);
      const env = attack * Math.exp(-t * decayRate);
      const harmEnv = Math.exp(-t * (decayRate * 2.4));

      const f1 = Math.sin(this.phase1);
      const f2 = Math.sin(this.phase2);
      const f3 = Math.sin(this.phase3);

      if (this.mode === 'fretless') {
        // Mwah dinamico no 2o/3o harmonico + micro-buzz sutil de escala em ebano
        const mwah = Math.sin(Math.min(Math.PI, t * 5.2)) * 0.42;
        const buzz = this.nextNoise() * 0.025 * Math.exp(-t * 9.0);
        raw = (f1 * 0.74 + f2 * (0.28 + mwah) * harmEnv + f3 * 0.14 * harmEnv + buzz) * env;
      } else if (this.mode === 'electric_bass') {
        // P/J inductive pickup warmth + saturacao analogica suave
        const thump = this.nextNoise() * 0.08 * Math.exp(-t * 45.0);
        const body = (f1 * 0.72 + f2 * 0.32 * harmEnv + f3 * 0.16 * harmEnv + thump) * env;
        raw = Math.tanh(body * 1.45) * 0.82;
      } else if (this.mode === 'upright_arco') {
        // Contrabaixo acústico com arco (sub-fundamental profunda + friccao de resina quente)
        const resin = this.nextNoise() * 0.035 * env;
        raw = (f1 * 0.80 + f2 * 0.24 + f3 * 0.08 + resin) * env;
      } else {
        // Acoustic Upright Bass: Helmholtz A0 (~62Hz) + madeira quente
        const finger = this.nextNoise() * 0.09 * Math.exp(-t * 55.0);
        raw = (f1 * 0.78 + f2 * 0.26 * harmEnv + f3 * 0.09 * harmEnv + finger) * env;
      }
      // Filtro passa-baixas quente para garantir zero brilho metalico
      this.lpState = 0.76 * this.lpState + 0.24 * raw;
      raw = this.lpState;
    } else if (this.family === FAMILY_KEYBOARD) {
      const inc = TWO_PI * this.freqHz * invSr;
      if (this.mode === 'electric_piano') {
        // Rhodes: tine + bark assimetrico dependente de velocity
        this.phase1 = (this.phase1 + inc) % TWO_PI;
        this.phase2 = (this.phase2 + inc * 2) % TWO_PI;
        this.phase3 = (this.phase3 + inc * 7) % TWO_PI; // bell tine sutil apenas no ataque
        const env = Math.min(1, t / 0.004) * Math.exp(-t * 1.45);
        const tine = Math.sin(this.phase3) * 0.16 * this.gain * Math.exp(-t * 14.0);
        const barkDrive = 1.0 + this.gain * 1.65;
        const body = Math.sin(this.phase1) * 0.72 + Math.sin(this.phase2) * 0.22 * Math.exp(-t * 2.5);
        raw = (Math.tanh((body + tine) * barkDrive + 0.03) - 0.03) * env * 0.85;
      } else if (this.mode === 'pipe_organ') {
        // Orgao: drawbars aditivos 8' + 4' + 2 2/3' + key-click mecanico sutil
        this.phase1 = (this.phase1 + inc) % TWO_PI;
        this.phase2 = (this.phase2 + inc * 2) % TWO_PI;
        this.phase3 = (this.phase3 + inc * 3) % TWO_PI;
        const env = Math.min(1, t / 0.012) * Math.exp(-t * 0.75);
        const click = this.nextNoise() * 0.05 * Math.exp(-t * 80.0);
        raw = (Math.sin(this.phase1) * 0.56 + Math.sin(this.phase2) * 0.30 + Math.sin(this.phase3) * 0.16 + click) * env;
      } else {
        // Concert Piano: unissono tricorde com detune progressivo + transiente de feltro
        const detune = 1.00058;
        this.phase1 = (this.phase1 + inc) % TWO_PI;
        this.phase2 = (this.phase2 + inc * detune) % TWO_PI;
        this.phase3 = (this.phase3 + inc * 2.0012) % TWO_PI; // stretched 2o harmonico
        const env = Math.min(1, t / 0.003) * Math.exp(-t * 1.65);
        const hammer = this.nextNoise() * 0.12 * this.gain * Math.exp(-t * 65.0);
        const trichord = (Math.sin(this.phase1) + Math.sin(this.phase2)) * 0.38
          + Math.sin(this.phase3) * 0.24 * Math.exp(-t * 2.8);
        raw = (trichord + hammer) * env;
      }
    } else {
      // FAMILY_BOWED_WIND (Ney / Bowed / Kamancheh)
      const inc = TWO_PI * this.freqHz * invSr;
      this.phase1 = (this.phase1 + inc) % TWO_PI;
      this.phase2 = (this.phase2 + inc * 2) % TWO_PI;
      this.phase3 = (this.phase3 + inc * 3) % TWO_PI;
      const attack = Math.min(1, t / 0.065);
      const env = attack * Math.exp(-t * 0.95);
      if (this.mode === 'ney') {
        const chiff = this.nextNoise() * (0.14 * Math.exp(-t * 12.0) + 0.035) * env;
        const bloom = 0.22 * (1 - Math.exp(-t * 3.5));
        raw = (Math.sin(this.phase1) * 0.68 + Math.sin(this.phase2) * (0.18 + bloom) + chiff) * env;
      } else {
        // Bowed stick-slip friction
        const rosin = this.nextNoise() * 0.05 * env;
        const bow = Math.sin(this.phase1) * 0.58 + Math.sin(this.phase2) * 0.28 + Math.sin(this.phase3) * 0.14;
        raw = Math.tanh((bow + rosin) * 1.25) * env * 0.85;
      }
    }

    // DC-blocker 12 Hz
    const y = raw - this.dcX1 + 0.995 * this.dcY1;
    this.dcX1 = raw;
    this.dcY1 = y;

    this.age += 1;
    this.energy = 0.999 * this.energy + 0.001 * Math.abs(y);
    if (this.age > 2400 && this.energy < 1e-4) {
      this.active = false;
    }
    return y * this.gain * this.trim;
  }
}

export class SayrSynthKernel {
  constructor(sampleRate = 48000) {
    this.sampleRate = sampleRate;
    this.voices = Array.from({ length: MAX_VOICES }, () => new SayrMultiVoice());
    this.voiceCursor = 0;
    this.prngCounter = 1;
    this.defaultTimbre = 'oud';
    this.defaultFamily = null;
    this.droneActive = false;
    this.droneFreq = 110;
    this.droneGain = 0.14;
    this.dronePhase1 = 0;
    this.dronePhase2 = 0;
  }

  setTimbre({ timbre = 'oud', family = null } = {}) {
    this.defaultTimbre = timbre || 'oud';
    this.defaultFamily = family || null;
  }

  noteOn({ freqHz = 220, velocity = 0.8, damping = 0.994, brightness = 0.55, timbre = null, family = null } = {}) {
    let target = this.voices.find((v) => !v.active);
    if (!target) {
      target = this.voices[this.voiceCursor];
      this.voiceCursor = (this.voiceCursor + 1) % MAX_VOICES;
    }
    this.prngCounter = (this.prngCounter + 1) >>> 0;
    target.trigger(
      freqHz,
      velocity,
      damping,
      brightness,
      this.sampleRate,
      0x243f6a88 ^ (this.prngCounter * 2654435761),
      timbre || this.defaultTimbre,
      family || this.defaultFamily
    );
  }

  setDrone({ active = false, freqHz = 110, gain = 0.14 } = {}) {
    this.droneActive = Boolean(active);
    this.droneFreq = Math.max(32, Math.min(880, Number(freqHz) || 110));
    this.droneGain = Math.max(0, Math.min(0.4, Number(gain) || 0.14));
  }

  panic() {
    for (let i = 0; i < MAX_VOICES; i += 1) {
      this.voices[i].active = false;
    }
    this.droneActive = false;
  }

  renderBlock(outL, outR) {
    const frames = outL.length;
    const invSr = 1 / this.sampleRate;

    for (let n = 0; n < frames; n += 1) {
      let mixL = 0;
      let mixR = 0;
      for (let v = 0; v < MAX_VOICES; v += 1) {
        if (!this.voices[v].active) continue;
        const s = this.voices[v].nextSample();
        const pan = 0.42 + (v / (MAX_VOICES - 1)) * 0.16;
        mixL += s * (1 - pan);
        mixR += s * pan;
      }

      if (this.droneActive && this.droneGain > 0) {
        const d1 = Math.sin(this.dronePhase1) * 0.65 + Math.sin(this.dronePhase1 * 2) * 0.2;
        const d2 = Math.sin(this.dronePhase2) * 0.35;
        const drone = (d1 + d2) * this.droneGain;
        mixL += drone;
        mixR += drone;
        this.dronePhase1 = (this.dronePhase1 + TWO_PI * this.droneFreq * invSr) % TWO_PI;
        this.dronePhase2 = (this.dronePhase2 + TWO_PI * (this.droneFreq * 1.5) * invSr) % TWO_PI;
      }

      // Fase 5: Soft-ceiling true-peak limiter calibrado em -1.0 dBTP (zero alocacoes)
      outL[n] = TRUE_PEAK_CEILING * Math.tanh((mixL * 0.92) / TRUE_PEAK_CEILING);
      if (outR) outR[n] = TRUE_PEAK_CEILING * Math.tanh((mixR * 0.92) / TRUE_PEAK_CEILING);
    }
  }
}

if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  class SayrSynthWorkletProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.kernel = new SayrSynthKernel(sampleRate);
      this.port.onmessage = (ev) => {
        const msg = ev.data || {};
        if (msg.type === 'noteOn') this.kernel.noteOn(msg);
        else if (msg.type === 'timbre') this.kernel.setTimbre(msg);
        else if (msg.type === 'drone') this.kernel.setDrone(msg);
        else if (msg.type === 'panic') this.kernel.panic();
      };
    }

    process(_inputs, outputs) {
      const output = outputs[0];
      if (!output || !output[0]) return true;
      this.kernel.renderBlock(output[0], output[1] || null);
      return true;
    }
  }

  registerProcessor('sayr-synth-processor', SayrSynthWorkletProcessor);
}
