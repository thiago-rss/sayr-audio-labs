// @ts-check
/**
 * instrumentAudioRegistry.js — Registro Declarativo Universal de Instrumentos
 * Sayr Audio Labs · Arquitetura escalável para acoplamento rápido de novos instrumentos.
 */

/**
 * @typedef {{
 *   id: string,
 *   family: "plucked" | "bowed" | "wind" | "voice" | "percussive",
 *   namePt: string,
 *   nameEn: string,
 *   rangeLabel: string,
 *   minHz: number,
 *   maxHz: number,
 *   baseOctave: number,
 *   bassBias: "BALANCED" | "BASS_BOOST" | "STRICT_TREBLE",
 *   suggestedGate: number,
 *   capturePreset: "FLAT" | "ACOUSTIC_MIC" | "PIEZO_DI" | "ELECTRIC_DI" | "VOCAL_AIR",
 *   hpfHz: number,
 *   lpfHz: number,
 *   transientFilterMs: number,
 *   captureEq: { lowDb: number, midDb: number, highDb: number },
 *   masterEq: { lowDb: number, midDb: number, highDb: number },
 *   excitationModel: "karplus-strong" | "waveguide" | "bowed" | "wind" | "plucked-harp",
 *   defaultRoomMix: number,
 *   bodyFormants: ReadonlyArray<{ freqHz: number, q: number, gainDb: number }>
 * }} InstrumentAudioProfile
 */

/** @type {ReadonlyArray<InstrumentAudioProfile>} */
const BUILTIN_PROFILES = Object.freeze([
  Object.freeze({
    id: "oud",
    family: "plucked",
    namePt: "Oud (Árabe / Turco)",
    nameEn: "Oud (Arabic / Turkish)",
    rangeLabel: "C2-G5",
    minHz: 52,
    maxHz: 780,
    baseOctave: 3,
    bassBias: "BASS_BOOST",
    suggestedGate: 0.008,
    capturePreset: "ACOUSTIC_MIC",
    hpfHz: 48,
    lpfHz: 3200,
    transientFilterMs: 36,
    captureEq: Object.freeze({ lowDb: -1.5, midDb: 1.5, highDb: 0.5 }),
    masterEq: Object.freeze({ lowDb: 1.0, midDb: 0.5, highDb: -0.5 }),
    excitationModel: "karplus-strong",
    defaultRoomMix: 0.22,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 118, q: 2.2, gainDb: 3.5 }),
      Object.freeze({ freqHz: 265, q: 2.6, gainDb: 2.2 }),
      Object.freeze({ freqHz: 540, q: 1.9, gainDb: 1.4 })
    ])
  }),
  Object.freeze({
    id: "guitar",
    family: "plucked",
    namePt: "Guitarra Modal (6/7/8c)",
    nameEn: "Modal Guitar (6/7/8-str)",
    rangeLabel: "E1-E6",
    minHz: 41,
    maxHz: 1320,
    baseOctave: 3,
    bassBias: "BALANCED",
    suggestedGate: 0.008,
    capturePreset: "ELECTRIC_DI",
    hpfHz: 36,
    lpfHz: 2400,
    transientFilterMs: 24,
    captureEq: Object.freeze({ lowDb: 1.0, midDb: 1.5, highDb: -2.0 }),
    masterEq: Object.freeze({ lowDb: 0.5, midDb: 1.0, highDb: 0.0 }),
    excitationModel: "waveguide",
    defaultRoomMix: 0.18,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 195, q: 1.6, gainDb: 1.8 }),
      Object.freeze({ freqHz: 920, q: 1.4, gainDb: 1.5 })
    ])
  }),
  Object.freeze({
    id: "bass",
    family: "plucked",
    namePt: "Baixo (4/5/6c / Fretless)",
    nameEn: "Bass (4/5/6-str / Fretless)",
    rangeLabel: "B0-G4",
    minHz: 31,
    maxHz: 520,
    baseOctave: 2,
    bassBias: "BASS_BOOST",
    suggestedGate: 0.007,
    capturePreset: "ELECTRIC_DI",
    hpfHz: 28,
    lpfHz: 1400,
    transientFilterMs: 32,
    captureEq: Object.freeze({ lowDb: 2.5, midDb: 0.5, highDb: -4.0 }),
    masterEq: Object.freeze({ lowDb: 2.0, midDb: 0.0, highDb: -1.5 }),
    excitationModel: "waveguide",
    defaultRoomMix: 0.10,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 95, q: 1.8, gainDb: 2.8 }),
      Object.freeze({ freqHz: 420, q: 1.5, gainDb: 1.2 })
    ])
  }),
  Object.freeze({
    id: "cello",
    family: "bowed",
    namePt: "Cello / Baixo Acústico",
    nameEn: "Cello / Acoustic Bass",
    rangeLabel: "C2-E5",
    minHz: 55,
    maxHz: 680,
    baseOctave: 2,
    bassBias: "BASS_BOOST",
    suggestedGate: 0.007,
    capturePreset: "ACOUSTIC_MIC",
    hpfHz: 46,
    lpfHz: 2600,
    transientFilterMs: 18,
    captureEq: Object.freeze({ lowDb: 1.0, midDb: 1.0, highDb: -1.0 }),
    masterEq: Object.freeze({ lowDb: 1.5, midDb: 0.5, highDb: -0.5 }),
    excitationModel: "bowed",
    defaultRoomMix: 0.26,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 130, q: 2.4, gainDb: 3.0 }),
      Object.freeze({ freqHz: 310, q: 2.0, gainDb: 2.0 })
    ])
  }),
  Object.freeze({
    id: "violin_kamancheh",
    family: "bowed",
    namePt: "Violino / Kamancheh",
    nameEn: "Violin / Kamancheh",
    rangeLabel: "F3-F#6",
    minHz: 175,
    maxHz: 1480,
    baseOctave: 4,
    bassBias: "STRICT_TREBLE",
    suggestedGate: 0.008,
    capturePreset: "ACOUSTIC_MIC",
    hpfHz: 140,
    lpfHz: 4400,
    transientFilterMs: 14,
    captureEq: Object.freeze({ lowDb: -3.0, midDb: 1.5, highDb: 1.0 }),
    masterEq: Object.freeze({ lowDb: -1.0, midDb: 1.0, highDb: 0.5 }),
    excitationModel: "bowed",
    defaultRoomMix: 0.24,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 280, q: 2.2, gainDb: 2.2 }),
      Object.freeze({ freqHz: 510, q: 2.5, gainDb: 2.5 })
    ])
  }),
  Object.freeze({
    id: "ney",
    family: "wind",
    namePt: "Ney / Sopro Modal",
    nameEn: "Ney / Modal Wind",
    rangeLabel: "B3-G6",
    minHz: 230,
    maxHz: 1600,
    baseOctave: 4,
    bassBias: "STRICT_TREBLE",
    suggestedGate: 0.009,
    capturePreset: "VOCAL_AIR",
    hpfHz: 180,
    lpfHz: 4600,
    transientFilterMs: 12,
    captureEq: Object.freeze({ lowDb: -4.0, midDb: 2.0, highDb: 1.0 }),
    masterEq: Object.freeze({ lowDb: -1.0, midDb: 1.0, highDb: 1.0 }),
    excitationModel: "wind",
    defaultRoomMix: 0.30,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 680, q: 1.8, gainDb: 1.8 }),
      Object.freeze({ freqHz: 1650, q: 2.2, gainDb: 1.4 })
    ])
  }),
  Object.freeze({
    id: "qanun",
    family: "plucked",
    namePt: "Qanun (72-TET / Mandais)",
    nameEn: "Qanun (72-TET / Mandals)",
    rangeLabel: "D2-F6",
    minHz: 70,
    maxHz: 1420,
    baseOctave: 3,
    bassBias: "BALANCED",
    suggestedGate: 0.008,
    capturePreset: "ACOUSTIC_MIC",
    hpfHz: 60,
    lpfHz: 4200,
    transientFilterMs: 28,
    captureEq: Object.freeze({ lowDb: -1.0, midDb: 1.0, highDb: 1.5 }),
    masterEq: Object.freeze({ lowDb: 0.0, midDb: 0.5, highDb: 1.5 }),
    excitationModel: "plucked-harp",
    defaultRoomMix: 0.22,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 240, q: 1.8, gainDb: 1.8 }),
      Object.freeze({ freqHz: 1350, q: 2.0, gainDb: 2.2 })
    ])
  }),
  Object.freeze({
    id: "baglama",
    family: "plucked",
    namePt: "Baglama / Saz Turco",
    nameEn: "Baglama / Turkish Saz",
    rangeLabel: "G2-D6",
    minHz: 95,
    maxHz: 1180,
    baseOctave: 3,
    bassBias: "BALANCED",
    suggestedGate: 0.008,
    capturePreset: "PIEZO_DI",
    hpfHz: 78,
    lpfHz: 3600,
    transientFilterMs: 30,
    captureEq: Object.freeze({ lowDb: 0.5, midDb: 1.5, highDb: -2.0 }),
    masterEq: Object.freeze({ lowDb: 0.5, midDb: 1.2, highDb: 0.5 }),
    excitationModel: "karplus-strong",
    defaultRoomMix: 0.20,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 210, q: 2.1, gainDb: 2.4 }),
      Object.freeze({ freqHz: 780, q: 1.9, gainDb: 1.8 })
    ])
  }),
  Object.freeze({
    id: "voice_low",
    family: "voice",
    namePt: "Voz Grave (Barítono / Contralto)",
    nameEn: "Low Voice (Baritone / Alto)",
    rangeLabel: "D2-E5",
    minHz: 75,
    maxHz: 660,
    baseOctave: 3,
    bassBias: "BALANCED",
    suggestedGate: 0.010,
    capturePreset: "VOCAL_AIR",
    hpfHz: 65,
    lpfHz: 3400,
    transientFilterMs: 12,
    captureEq: Object.freeze({ lowDb: -1.5, midDb: 2.0, highDb: 1.0 }),
    masterEq: Object.freeze({ lowDb: 0.0, midDb: 1.0, highDb: 0.5 }),
    excitationModel: "wind",
    defaultRoomMix: 0.24,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 480, q: 1.6, gainDb: 1.5 })
    ])
  }),
  Object.freeze({
    id: "voice_high",
    family: "voice",
    namePt: "Voz Aguda (Tenor / Soprano)",
    nameEn: "High Voice (Tenor / Soprano)",
    rangeLabel: "C3-D6",
    minHz: 125,
    maxHz: 1180,
    baseOctave: 4,
    bassBias: "STRICT_TREBLE",
    suggestedGate: 0.010,
    capturePreset: "VOCAL_AIR",
    hpfHz: 105,
    lpfHz: 4200,
    transientFilterMs: 12,
    captureEq: Object.freeze({ lowDb: -2.5, midDb: 2.0, highDb: 1.5 }),
    masterEq: Object.freeze({ lowDb: -0.5, midDb: 1.0, highDb: 1.0 }),
    excitationModel: "wind",
    defaultRoomMix: 0.24,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 620, q: 1.6, gainDb: 1.5 })
    ])
  }),
  Object.freeze({
    id: "piano",
    family: "percussive",
    namePt: "Piano / Teclados (88t)",
    nameEn: "Piano / Keyboards (88-key)",
    rangeLabel: "A0-C8",
    minHz: 28,
    maxHz: 4186,
    baseOctave: 4,
    bassBias: "BALANCED",
    suggestedGate: 0.008,
    capturePreset: "ACOUSTIC_MIC",
    hpfHz: 26,
    lpfHz: 6400,
    transientFilterMs: 18,
    captureEq: Object.freeze({ lowDb: 0.5, midDb: 0.0, highDb: 0.5 }),
    masterEq: Object.freeze({ lowDb: 0.5, midDb: 0.0, highDb: 0.5 }),
    excitationModel: "waveguide",
    defaultRoomMix: 0.24,
    bodyFormants: Object.freeze([
      Object.freeze({ freqHz: 140, q: 1.4, gainDb: 2.0 }),
      Object.freeze({ freqHz: 460, q: 1.5, gainDb: 1.2 }),
      Object.freeze({ freqHz: 1850, q: 1.2, gainDb: 0.8 })
    ])
  })
]);

const BUILTIN_IDS = new Set(BUILTIN_PROFILES.map((p) => p.id));

/** @type {Map<string, InstrumentAudioProfile>} */
const registry = new Map(BUILTIN_PROFILES.map((p) => [p.id, p]));

/**
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 */
function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Normaliza e registra um novo perfil declarativo de instrumento no motor universal.
 * Permite acoplar futuros instrumentos sem alterar o DSP.
 * @param {Partial<InstrumentAudioProfile> & { id: string }} spec
 * @returns {InstrumentAudioProfile}
 */
export function registerInstrumentAudioProfile(spec) {
  const rawId = String(spec?.id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (!rawId) throw new Error("InstrumentAudioProfile requer id válido");

  const minHz = clampNum(spec.minHz ?? 52, 24, 600, 52);
  const maxHz = clampNum(spec.maxHz ?? 1200, minHz + 120, 4200, Math.max(minHz + 300, 1200));
  const bias = spec.bassBias === "BASS_BOOST" || spec.bassBias === "STRICT_TREBLE" ? spec.bassBias : "BALANCED";
  const family =
    spec.family === "bowed" || spec.family === "wind" || spec.family === "voice" || spec.family === "percussive"
      ? spec.family
      : "plucked";
  const model =
    spec.excitationModel === "waveguide" ||
    spec.excitationModel === "bowed" ||
    spec.excitationModel === "wind" ||
    spec.excitationModel === "plucked-harp"
      ? spec.excitationModel
      : "karplus-strong";
  const preset =
    spec.capturePreset === "FLAT" ||
    spec.capturePreset === "PIEZO_DI" ||
    spec.capturePreset === "ELECTRIC_DI" ||
    spec.capturePreset === "VOCAL_AIR"
      ? spec.capturePreset
      : "ACOUSTIC_MIC";

  /** @type {InstrumentAudioProfile} */
  const normalized = Object.freeze({
    id: rawId,
    family,
    namePt: String(spec.namePt || rawId).slice(0, 64),
    nameEn: String(spec.nameEn || spec.namePt || rawId).slice(0, 64),
    rangeLabel: String(spec.rangeLabel || `${Math.round(minHz)}-${Math.round(maxHz)}Hz`).slice(0, 24),
    minHz,
    maxHz,
    baseOctave: Math.round(clampNum(spec.baseOctave ?? 3, 1, 5, 3)),
    bassBias: bias,
    suggestedGate: Number(clampNum(spec.suggestedGate ?? 0.008, 0.002, 0.06, 0.008).toFixed(4)),
    capturePreset: preset,
    hpfHz: Math.round(clampNum(spec.hpfHz ?? minHz * 0.85, 24, 300, 48)),
    lpfHz: Math.round(clampNum(spec.lpfHz ?? maxHz * 2.4, 600, 12000, 3200)),
    transientFilterMs: Math.round(clampNum(spec.transientFilterMs ?? 24, 0, 80, 24)),
    captureEq: Object.freeze({
      lowDb: clampNum(spec.captureEq?.lowDb ?? 0, -12, 12, 0),
      midDb: clampNum(spec.captureEq?.midDb ?? 0, -12, 12, 0),
      highDb: clampNum(spec.captureEq?.highDb ?? 0, -12, 12, 0)
    }),
    masterEq: Object.freeze({
      lowDb: clampNum(spec.masterEq?.lowDb ?? 0, -12, 12, 0),
      midDb: clampNum(spec.masterEq?.midDb ?? 0, -12, 12, 0),
      highDb: clampNum(spec.masterEq?.highDb ?? 0, -12, 12, 0)
    }),
    excitationModel: model,
    defaultRoomMix: Number(clampNum(spec.defaultRoomMix ?? 0.2, 0, 0.65, 0.2).toFixed(2)),
    bodyFormants: Object.freeze(
      Array.isArray(spec.bodyFormants)
        ? spec.bodyFormants.slice(0, 6).map((f) =>
            Object.freeze({
              freqHz: Math.round(clampNum(f?.freqHz ?? 220, 60, 4800, 220)),
              q: Number(clampNum(f?.q ?? 1.8, 0.5, 8, 1.8).toFixed(2)),
              gainDb: Number(clampNum(f?.gainDb ?? 0, -12, 12, 0).toFixed(1))
            })
          )
        : []
    )
  });

  registry.set(rawId, normalized);
  return normalized;
}

/**
 * Remove apenas perfis customizados (protege os 10 perfis nativos da suíte).
 * @param {string} id
 * @returns {boolean}
 */
export function unregisterInstrumentAudioProfile(id) {
  const key = String(id || "").trim().toLowerCase();
  if (!key || BUILTIN_IDS.has(key)) return false;
  return registry.delete(key);
}

/**
 * @param {string} id
 * @returns {InstrumentAudioProfile}
 */
export function getInstrumentAudioProfile(id) {
  const key = String(id || "").trim().toLowerCase();
  return registry.get(key) || /** @type {InstrumentAudioProfile} */ (registry.get("oud"));
}

/**
 * @returns {InstrumentAudioProfile[]}
 */
export function listInstrumentAudioProfiles() {
  return Array.from(registry.values());
}

/**
 * Resolve parâmetros seguros de captura para qualquer sampleRate (incl. 16 kHz Bluetooth HFP).
 * @param {string} id
 * @param {number} [sampleRate=48000]
 */
export function resolveInstrumentCaptureSettings(id, sampleRate = 48000) {
  const prof = getInstrumentAudioProfile(id);
  const safeSr = clampNum(sampleRate, 8000, 192000, 48000);
  const nyquistSafe = Math.floor(safeSr * 0.44);
  const lpfHz = Math.max(500, Math.min(prof.lpfHz, nyquistSafe));
  const hpfHz = Math.max(24, Math.min(prof.hpfHz, Math.floor(lpfHz * 0.25)));
  return {
    profileId: prof.id,
    minHz: prof.minHz,
    maxHz: Math.min(prof.maxHz, nyquistSafe),
    hpfHz,
    lpfHz,
    bassBias: prof.bassBias,
    suggestedGate: prof.suggestedGate,
    presetId: prof.capturePreset,
    eqLowDb: prof.captureEq.lowDb,
    eqMidDb: prof.captureEq.midDb,
    eqHighDb: prof.captureEq.highDb
  };
}
