// @ts-check
/**
 * basslab.js — Controlador principal do Sayr BassLab Web v1.0
 * 6 modelos de contrabaixo (Elétrico 4/5/6, Fretless 24-TET, Acústico 3/4 & 4/4)
 * Iluminação criativa de cordas soltas (tarraxa + pestana + anel harmônico), clave de fá,
 * grooves modais, 16 temas WCAG × 4 arquiteturas × 6 idiomas, #s=... e SayrSync.
 * Zero-Build ESM · Strict CSP · Zero innerHTML · Zero Emojis
 */

import {
  THEMES,
  ARCHITECTURES,
  applyStudioThemeToDom,
  loadSavedThemePalette,
  saveThemePalette,
  normalizeShapeId
} from '../../core/themes/themes.js';
import { createSayrSyncBridge } from '../../core/hub/sayrSyncBridge.js';
import {
  decodeStudioDeepLinkPayload,
  buildStudioDeepLinkHash,
  VALID_SAYR_LANGS
} from '../../core/hub/sayrUrlCodec.js';
import {
  BASS_MODELS,
  BASS_TUNINGS,
  BASS_SCALES,
  BASS_ARTICULATIONS,
  BASS_GROOVES,
  QUARTER_STEP_LABELS,
  midiQuarterToFreq,
  formatMidiNote,
  getScaleSetQ,
  getSimandlFinger
} from './bassModels.js';
import { createBassAudioEngine } from './bassAudio.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STORAGE_KEY = 'sayr_basslab_state_v1';

const BASS_I18N = Object.freeze({
  pt: {
    back: '← Portal',
    kicker: 'SAYR AUDIO LABS · GRAVES & 24-TET',
    model: 'Modelo',
    tuning: 'Afinação',
    scale: 'Escala / Maqam',
    root: 'Tônica',
    theme: 'Tema',
    arch: 'Forma',
    lang: 'Idioma',
    copyLink: 'Copiar #s=...',
    copied: 'Link #s=... copiado',
    staff: 'CLAVE DE FÁ · ESCRITA REAL',
    spec: 'ESPECIFICAÇÃO DE LUTERIA',
    articulation: 'ARTICULAÇÃO & TIMBRE',
    sub: 'Sub-Grave',
    scaleBtn: 'Escala',
    openHaloBtn: 'Cordas Soltas',
    simandlBtn: 'Simandl 1-2-4',
    microBtn: 'Guias 24-TET',
    arpeggioBtn: 'Arpejar Escala',
    droneBtn: 'Drone 3:2',
    panicBtn: 'Silenciar',
    grooveLabel: 'LINHA DE BAIXO & PULSO',
    groovePlay: 'Tocar Groove',
    grooveStop: 'Parar Groove',
    legendRoot: 'Tônica',
    legendScale: 'Grau da Escala',
    legendOpen: 'Corda Solta na Escala (Pestana + Tarraxa)',
    legendMicro: 'Quarto de Tom (24-TET)',
    syncReady: 'SayrSync: conectado'
  },
  en: {
    back: '← Portal',
    kicker: 'SAYR AUDIO LABS · LOW-END & 24-TET',
    model: 'Model',
    tuning: 'Tuning',
    scale: 'Scale / Maqam',
    root: 'Tonic',
    theme: 'Theme',
    arch: 'Form',
    lang: 'Language',
    copyLink: 'Copy #s=...',
    copied: '#s=... link copied',
    staff: 'BASS CLEF · CONCERT PITCH',
    spec: 'LUTHIERY SPEC',
    articulation: 'ARTICULATION & TONE',
    sub: 'Sub-Bass',
    scaleBtn: 'Scale',
    openHaloBtn: 'Open Strings',
    simandlBtn: 'Simandl 1-2-4',
    microBtn: '24-TET Guides',
    arpeggioBtn: 'Play Scale',
    droneBtn: 'Drone 3:2',
    panicBtn: 'Silence',
    grooveLabel: 'BASSLINE & PULSE',
    groovePlay: 'Play Groove',
    grooveStop: 'Stop Groove',
    legendRoot: 'Tonic',
    legendScale: 'Scale Degree',
    legendOpen: 'Open String in Scale (Nut + Tuner)',
    legendMicro: 'Quarter-Tone (24-TET)',
    syncReady: 'SayrSync: connected'
  },
  es: {
    back: '← Portal',
    kicker: 'SAYR AUDIO LABS · GRAVES Y 24-TET',
    model: 'Modelo',
    tuning: 'Afinación',
    scale: 'Escala / Maqam',
    root: 'Tónica',
    theme: 'Tema',
    arch: 'Forma',
    lang: 'Idioma',
    copyLink: 'Copiar #s=...',
    copied: 'Enlace #s=... copiado',
    staff: 'CLAVE DE FA · SONIDO REAL',
    spec: 'ESPECIFICACIÓN DE LUTERÍA',
    articulation: 'ARTICULACIÓN Y TIMBRE',
    sub: 'Subgrave',
    scaleBtn: 'Escala',
    openHaloBtn: 'Cuerdas al Aire',
    simandlBtn: 'Simandl 1-2-4',
    microBtn: 'Guías 24-TET',
    arpeggioBtn: 'Tocar Escala',
    droneBtn: 'Bordón 3:2',
    panicBtn: 'Silenciar',
    grooveLabel: 'LÍNEA DE BAJO Y PULSO',
    groovePlay: 'Tocar Groove',
    grooveStop: 'Detener Groove',
    legendRoot: 'Tónica',
    legendScale: 'Grado de Escala',
    legendOpen: 'Cuerda al Aire en Escala (Cejuela + Clavija)',
    legendMicro: 'Cuarto de Tono (24-TET)',
    syncReady: 'SayrSync: conectado'
  },
  fr: {
    back: '← Portail',
    kicker: 'SAYR AUDIO LABS · GRAVES & 24-TET',
    model: 'Modèle',
    tuning: 'Accordage',
    scale: 'Gamme / Maqam',
    root: 'Tonique',
    theme: 'Thème',
    arch: 'Forme',
    lang: 'Langue',
    copyLink: 'Copier #s=...',
    copied: 'Lien #s=... copié',
    staff: 'CLÉ DE FA · SON RÉEL',
    spec: 'SPÉCIFICATION DE LUTHERIE',
    articulation: 'ARTICULATION & TIMBRE',
    sub: 'Sous-Grave',
    scaleBtn: 'Gamme',
    openHaloBtn: 'Cordes à Vide',
    simandlBtn: 'Simandl 1-2-4',
    microBtn: 'Repères 24-TET',
    arpeggioBtn: 'Jouer Gamme',
    droneBtn: 'Bourdon 3:2',
    panicBtn: 'Silence',
    grooveLabel: 'LIGNE DE BASSE & POULS',
    groovePlay: 'Jouer Groove',
    grooveStop: 'Arrêter Groove',
    legendRoot: 'Tonique',
    legendScale: 'Degré de Gamme',
    legendOpen: 'Corde à Vide dans la Gamme (Sillet + Mécanique)',
    legendMicro: 'Quart de Ton (24-TET)',
    syncReady: 'SayrSync : connecté'
  },
  ar: {
    back: '→ البوابة',
    kicker: 'SAYR AUDIO LABS · الباص و 24-TET',
    model: 'الطراز',
    tuning: 'الدوزان',
    scale: 'السلم / المقام',
    root: 'القرار',
    theme: 'السمة',
    arch: 'الشكل',
    lang: 'اللغة',
    copyLink: 'نسخ #s=...',
    copied: 'تم نسخ الرابط',
    staff: 'مفتاح فا · النغمة الحقيقية',
    spec: 'مواصفات صناعة الآلة',
    articulation: 'أسلوب العزف والجرس',
    sub: 'جهير عميق',
    scaleBtn: 'السلم',
    openHaloBtn: 'الأوتار المطلقة',
    simandlBtn: 'Simandl 1-2-4',
    microBtn: 'دليل 24-TET',
    arpeggioBtn: 'عزف السلم',
    droneBtn: 'قرار 3:2',
    panicBtn: 'إسكات',
    grooveLabel: 'خط الباص والإيقاع',
    groovePlay: 'تشغيل الإيقاع',
    grooveStop: 'إيقاف الإيقاع',
    legendRoot: 'درجة القرار',
    legendScale: 'درجة في السلم',
    legendOpen: 'وتر مطلق ضمن السلم',
    legendMicro: 'ربع نغمة (24-TET)',
    syncReady: 'SayrSync: متصل'
  },
  tr: {
    back: '← Portal',
    kicker: 'SAYR AUDIO LABS · BAS & 24-TET',
    model: 'Model',
    tuning: 'Akort',
    scale: 'Dizi / Makam',
    root: 'Karar',
    theme: 'Tema',
    arch: 'Biçim',
    lang: 'Dil',
    copyLink: 'Kopyala #s=...',
    copied: '#s=... bağlantısı kopyalandı',
    staff: 'FA ANAHTARI · GERÇEK PERDE',
    spec: 'LUTHİER ÖZELLİKLERİ',
    articulation: 'ARTİKÜLASYON & TINI',
    sub: 'Alt Bas',
    scaleBtn: 'Dizi',
    openHaloBtn: 'Boş Teller',
    simandlBtn: 'Simandl 1-2-4',
    microBtn: '24-TET Kılavuz',
    arpeggioBtn: 'Diziyi Çal',
    droneBtn: 'Dem 3:2',
    panicBtn: 'Sustur',
    grooveLabel: 'BAS HATTI & NABIZ',
    groovePlay: 'Groove Çal',
    grooveStop: 'Durdur',
    legendRoot: 'Karar Sesi',
    legendScale: 'Dizi Derecesi',
    legendOpen: 'Dizideki Boş Tel (Eşik + Burgu)',
    legendMicro: 'Çeyrek Ses (24-TET)',
    syncReady: 'SayrSync: bağlı'
  }
});

const audio = createBassAudioEngine();
let applyingRemote = false;
/** @type {ReturnType<typeof setInterval> | null} */
let grooveTimer = null;
let grooveStepIdx = -1;
/** @type {ReturnType<typeof setTimeout> | null} */
let toastTimer = null;

const state = {
  modelId: 'electric_4',
  tuningId: 'std_4',
  scaleId: 'major',
  rootQ: 0,
  a4Hz: 440,
  articulation: 'fingerstyle',
  subLevel: 0.35,
  showScale: true,
  showOpenHalo: true,
  showSimandl: false,
  showMicroGuides: false,
  grooveId: 'walking',
  bpm: 96,
  lang: 'pt',
  themeId: loadSavedThemePalette('dark') || 'damascus_oud',
  archId: 'fluid',
  lastMidi: 28
};

function getCopy() {
  return BASS_I18N[state.lang] || BASS_I18N.pt;
}

function getModel() {
  return BASS_MODELS.find((m) => m.id === state.modelId) || BASS_MODELS[0];
}

function getTuning() {
  const model = getModel();
  const exact = BASS_TUNINGS.find((t) => t.id === state.tuningId && t.strings === model.strings);
  if (exact) return exact;
  return BASS_TUNINGS.find((t) => t.id === model.defaultTuning) || BASS_TUNINGS[0];
}

function showToast(msg) {
  const el = document.getElementById('bass-toast');
  if (!el || !msg) return;
  el.textContent = msg;
  el.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      modelId: state.modelId,
      tuningId: state.tuningId,
      scaleId: state.scaleId,
      rootQ: state.rootQ,
      a4Hz: state.a4Hz,
      articulation: state.articulation,
      subLevel: state.subLevel,
      grooveId: state.grooveId,
      bpm: state.bpm,
      lang: state.lang,
      themeId: state.themeId,
      archId: state.archId
    }));
  } catch { /* ignore */ }
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    if (BASS_MODELS.some((m) => m.id === parsed.modelId)) state.modelId = parsed.modelId;
    if (BASS_TUNINGS.some((t) => t.id === parsed.tuningId)) state.tuningId = parsed.tuningId;
    if (BASS_SCALES.some((s) => s.id === parsed.scaleId)) state.scaleId = parsed.scaleId;
    if (Number.isFinite(Number(parsed.rootQ))) state.rootQ = ((Math.trunc(Number(parsed.rootQ)) % 24) + 24) % 24;
    if (Number.isFinite(Number(parsed.a4Hz))) state.a4Hz = Math.max(415, Math.min(446, Math.round(Number(parsed.a4Hz))));
    if (BASS_ARTICULATIONS.some((a) => a.id === parsed.articulation)) state.articulation = parsed.articulation;
    if (Number.isFinite(Number(parsed.subLevel))) state.subLevel = Math.max(0, Math.min(1, Number(parsed.subLevel)));
    if (BASS_GROOVES.some((g) => g.id === parsed.grooveId)) state.grooveId = parsed.grooveId;
    if (Number.isFinite(Number(parsed.bpm))) state.bpm = Math.max(48, Math.min(200, Math.round(Number(parsed.bpm))));
    if (VALID_SAYR_LANGS.includes(parsed.lang)) state.lang = parsed.lang;
    if (THEMES.some((t) => t.id === parsed.themeId)) state.themeId = parsed.themeId;
    if (parsed.archId) state.archId = normalizeShapeId(parsed.archId);
  } catch { /* ignore */ }
}

function hydrateFromHash() {
  const payload = decodeStudioDeepLinkPayload(window.location.hash || '', (txt) => JSON.parse(txt));
  if (!payload) return;
  const cleanEntity = String(payload.e || '').replace(/^maqam_/, '');
  if (BASS_SCALES.some((s) => s.id === cleanEntity)) state.scaleId = cleanEntity;
  if (Number.isFinite(Number(payload.r))) state.rootQ = ((Math.trunc(Number(payload.r)) % 24) + 24) % 24;
  if (Number.isFinite(Number(payload.a))) state.a4Hz = Math.max(415, Math.min(446, Math.round(Number(payload.a))));
  const lg = String(payload.lang || payload.l || '');
  if (VALID_SAYR_LANGS.includes(lg)) state.lang = lg;
  if (typeof payload.th === 'string' && THEMES.some((t) => t.id === payload.th)) state.themeId = payload.th;
  if (typeof payload.arch === 'string') state.archId = normalizeShapeId(payload.arch);
}

const syncBridge = createSayrSyncBridge({
  appId: 'basslab',
  getSnapshot: () => ({
    themeId: state.themeId,
    archId: state.archId,
    lang: state.lang,
    entityId: state.scaleId,
    rootQ: state.rootQ,
    a4Hz: state.a4Hz,
    bpm: state.bpm
  }),
  onContextPatch: (patch) => {
    if (!patch || applyingRemote) return;
    applyingRemote = true;
    try {
      let dirty = false;
      if (patch.themeId && THEMES.some((t) => t.id === patch.themeId) && patch.themeId !== state.themeId) {
        state.themeId = patch.themeId;
        dirty = true;
      }
      if (patch.archId && normalizeShapeId(patch.archId) !== state.archId) {
        state.archId = normalizeShapeId(patch.archId);
        dirty = true;
      }
      if (patch.lang && VALID_SAYR_LANGS.includes(patch.lang) && patch.lang !== state.lang) {
        state.lang = patch.lang;
        dirty = true;
      }
      if (Number.isFinite(patch.rootQ) && patch.rootQ !== state.rootQ) {
        state.rootQ = ((Math.trunc(patch.rootQ) % 24) + 24) % 24;
        dirty = true;
      }
      if (Number.isFinite(patch.a4Hz) && patch.a4Hz !== state.a4Hz) {
        state.a4Hz = Math.max(415, Math.min(446, Math.round(patch.a4Hz)));
        dirty = true;
      }
      if (patch.entityId) {
        const clean = String(patch.entityId).replace(/^maqam_/, '');
        if (BASS_SCALES.some((s) => s.id === clean) && clean !== state.scaleId) {
          state.scaleId = clean;
          dirty = true;
        }
      }
      if (dirty) renderAll();
    } finally {
      applyingRemote = false;
    }
  },
  onPeersChange: (peers) => {
    const el = document.getElementById('bass-sync-badge');
    if (el) {
      const count = Array.isArray(peers) ? peers.length : 0;
      el.textContent = `${getCopy().syncReady} (${count})`;
    }
  }
});

function publishContext() {
  saveState();
  if (audio.isDroneOn()) {
    const droneMidi = 24 + state.rootQ / 2;
    audio.retuneDrone(midiQuarterToFreq(droneMidi, state.a4Hz));
  }
  if (!applyingRemote) {
    syncBridge.publishContext({
      themeId: state.themeId,
      archId: state.archId,
      lang: state.lang,
      entityId: state.scaleId,
      rootQ: state.rootQ,
      a4Hz: state.a4Hz,
      bpm: state.bpm
    });
  }
}

function applyTheme() {
  applyStudioThemeToDom(state.themeId, state.archId);
  document.documentElement.dataset.shape = state.archId;
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  saveThemePalette(state.themeId);
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Renderiza a Clave de Fá (𝄢) com a nota ativa e o contorno da escala.
 */
function renderBassStaff() {
  const mount = document.getElementById('bass-staff-mount');
  if (!mount) return;
  const svg = createSvgEl('svg', { viewBox: '0 0 340 82', class: 'bass-staff-svg', role: 'img', 'aria-label': 'Clave de Fá' });

  // 5 linhas da pauta (G2=43, B2=47, D3=50, F3=53, A3=57 em som real; baixo soa 1 oitava abaixo da escrita)
  const lineYs = [18, 28, 38, 48, 58];
  lineYs.forEach((y) => {
    svg.appendChild(createSvgEl('line', {
      x1: 14, y1: y, x2: 326, y2: y,
      stroke: 'currentColor', 'stroke-opacity': 0.34, 'stroke-width': 1.1
    }));
  });

  // Símbolo geométrico da Clave de Fá ancorada na 4ª linha (y=28)
  svg.appendChild(createSvgEl('circle', { cx: 28, cy: 28, r: 3.4, fill: 'var(--bass-accent)' }));
  svg.appendChild(createSvgEl('path', {
    d: 'M28 24.5 C40 16, 48 26, 42 42 C39 50, 32 56, 24 60',
    fill: 'none', stroke: 'var(--bass-accent)', 'stroke-width': 2.6, 'stroke-linecap': 'round'
  }));
  svg.appendChild(createSvgEl('circle', { cx: 50, cy: 23, r: 1.9, fill: 'var(--bass-accent)' }));
  svg.appendChild(createSvgEl('circle', { cx: 50, cy: 33, r: 1.9, fill: 'var(--bass-accent)' }));

  // Desenhar graus da escala ativa ao longo da pauta
  const { scale, rootQ } = getScaleSetQ(state.scaleId, state.rootQ);
  const startMidi = 24 + rootQ / 2;
  const mapMidiToY = (midi) => {
    // E1 (MIDI 28) -> escrita E2 -> abaixo da 1ª linha (y=68); A2 (MIDI 45) -> escrita A3 -> linha superior (y=18)
    const clamped = Math.max(21, Math.min(55, midi));
    return 72 - (clamped - 24) * 2.05;
  };

  scale.stepsQ.forEach((stepQ, idx) => {
    const m = startMidi + stepQ / 2;
    const x = 82 + idx * 32;
    const y = mapMidiToY(m);
    const isRoot = stepQ === 0;
    const isMicro = stepQ % 2 !== 0;

    if (y > 62) {
      svg.appendChild(createSvgEl('line', { x1: x - 10, y1: 68, x2: x + 10, y2: 68, stroke: 'currentColor', 'stroke-opacity': 0.35, 'stroke-width': 1 }));
    }
    svg.appendChild(createSvgEl('ellipse', {
      cx: x, cy: y, rx: 6.2, ry: 4.5,
      transform: `rotate(-18 ${x} ${y})`,
      fill: isRoot ? 'var(--bass-accent)' : (isMicro ? 'var(--bass-micro)' : 'var(--bass-info)'),
      'fill-opacity': isRoot ? 1 : 0.85
    }));
    const lbl = createSvgEl('text', {
      x, y: 79, 'text-anchor': 'middle',
      fill: 'var(--bass-muted)', 'font-size': 8.5, 'font-weight': 700
    });
    lbl.textContent = QUARTER_STEP_LABELS[(rootQ + stepQ) % 24];
    svg.appendChild(lbl);
  });

  // Nota tocada por último destacada à direita
  const activeY = mapMidiToY(state.lastMidi);
  svg.appendChild(createSvgEl('circle', {
    cx: 306, cy: activeY, r: 7.5,
    fill: 'none', stroke: 'var(--bass-accent)', 'stroke-width': 2
  }));
  svg.appendChild(createSvgEl('circle', {
    cx: 306, cy: activeY, r: 4,
    fill: 'var(--bass-accent)'
  }));

  mount.replaceChildren(svg);
}

/**
 * Renderiza o braço escultórico do contrabaixo com:
 * - Cabeçote ergonômico (2+2, 3+2, 3+3 ou voluta acústica 2+2) com encaminhamento explícito de cada corda
 * - Iluminação criativa das cordas soltas: quando uma corda solta pertence à escala, iluminamos a tarraxa,
 *   o traço da corda até a pestana e um anel harmônico luminoso na pestana — evitando duplicação confusa.
 * - Guias 24-TET de quartos de tom (especialmente no Fretless) e digitação Simandl 1-2-4 (Acústico 3/4 & 4/4).
 */
function renderBassNeck() {
  const wrap = document.getElementById('bass-neck-wrap');
  if (!wrap) return;
  const model = getModel();
  const tuning = getTuning();
  const { rootQ, set: scaleSet } = getScaleSetQ(state.scaleId, state.rootQ);

  const numStrings = tuning.midi.length;
  const frets = model.frets;
  const W = 1240;
  const H = 260 + (numStrings - 4) * 28;
  const headX = 16;
  const nutX = 196;
  const bridgeX = 1170;
  const boardTop = 44;
  const boardH = H - 88;
  const boardBot = boardTop + boardH;

  const svg = createSvgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'bass-neck-svg',
    role: 'group',
    'aria-label': model.name
  });

  // Fundo sutil de corpo do instrumento à direita da escala
  const bodyPath = model.bodyStyle.startsWith('upright')
    ? `M ${bridgeX - 75} ${boardTop - 24} C ${bridgeX - 18} ${boardTop - 42}, ${W - 14} ${boardTop + 8}, ${W - 14} ${H / 2} C ${W - 14} ${boardBot - 8}, ${bridgeX - 18} ${boardBot + 42}, ${bridgeX - 75} ${boardBot + 24} Z`
    : `M ${bridgeX - 95} ${boardTop - 20} C ${bridgeX - 30} ${boardTop - 36}, ${W - 16} ${boardTop - 10}, ${W - 16} ${H / 2} C ${W - 16} ${boardBot + 10}, ${bridgeX - 30} ${boardBot + 36}, ${bridgeX - 95} ${boardBot + 20} Z`;
  svg.appendChild(createSvgEl('path', {
    d: bodyPath,
    fill: model.woodTone,
    stroke: 'var(--bass-accent)',
    'stroke-opacity': 0.28,
    'stroke-width': 1.5
  }));

  // Cabeçote diferenciado por família (elétrico simétrico vs voluta sinfônica acústica)
  if (model.headstockLayout === 'scroll_2+2') {
    svg.appendChild(createSvgEl('path', {
      d: `M ${nutX} ${boardTop + 10} L 86 ${boardTop + 6} C 50 ${boardTop + 4}, 24 ${H / 2 - 22}, 24 ${H / 2} C 24 ${H / 2 + 22}, 50 ${boardBot - 4}, 86 ${boardBot - 6} L ${nutX} ${boardBot - 10} Z`,
      fill: model.woodTone,
      stroke: 'var(--bass-accent)',
      'stroke-opacity': 0.42,
      'stroke-width': 1.6
    }));
    // Espiral da voluta
    svg.appendChild(createSvgEl('circle', {
      cx: 48, cy: H / 2, r: 14,
      fill: 'none', stroke: 'var(--bass-accent)', 'stroke-opacity': 0.55, 'stroke-width': 1.6
    }));
    svg.appendChild(createSvgEl('circle', {
      cx: 48, cy: H / 2, r: 6,
      fill: 'var(--bass-accent)', 'fill-opacity': 0.35
    }));
  } else {
    svg.appendChild(createSvgEl('path', {
      d: `M ${nutX} ${boardTop + 4} L 68 ${boardTop - 10} C 36 ${boardTop - 12}, 22 ${boardTop + 16}, 22 ${H / 2} C 22 ${boardBot - 16}, 36 ${boardBot + 12}, 68 ${boardBot + 10} L ${nutX} ${boardBot - 4} Z`,
      fill: model.woodTone,
      stroke: 'var(--bass-accent)',
      'stroke-opacity': 0.38,
      'stroke-width': 1.5
    }));
  }

  // Escala (fingerboard)
  svg.appendChild(createSvgEl('rect', {
    x: nutX, y: boardTop, width: bridgeX - nutX, height: boardH, rx: 4,
    fill: model.boardTone, stroke: 'var(--bass-border)', 'stroke-width': 1.2
  }));

  // Posições de traste segundo proporção logarítmica real (regra de 12√2)
  const scaleSpan = bridgeX - nutX;
  const maxFrac = 1 - Math.pow(2, -frets / 12);
  const fretX = (f) => {
    if (f <= 0) return nutX;
    const frac = (1 - Math.pow(2, -f / 12)) / maxFrac;
    return nutX + frac * scaleSpan;
  };

  // Trastes (ou linhas sutis no fretless) e marcadores de posição
  const markers = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
  for (let f = 1; f <= frets; f += 1) {
    const x = fretX(f);
    svg.appendChild(createSvgEl('line', {
      x1: x, y1: boardTop, x2: x, y2: boardBot,
      stroke: model.fretless ? 'var(--bass-accent)' : '#d7cfc4',
      'stroke-opacity': model.fretless ? 0.22 : 0.48,
      'stroke-width': model.fretless ? 1 : 1.7,
      'stroke-dasharray': model.fretless ? '3 5' : 'none'
    }));

    if (markers.has(f)) {
      const cx = (fretX(f - 1) + x) / 2;
      if (f === 12 || f === 24) {
        svg.appendChild(createSvgEl('circle', { cx, cy: boardTop + boardH * 0.3, r: 4, fill: 'var(--bass-accent)', 'fill-opacity': 0.24 }));
        svg.appendChild(createSvgEl('circle', { cx, cy: boardTop + boardH * 0.7, r: 4, fill: 'var(--bass-accent)', 'fill-opacity': 0.24 }));
      } else {
        svg.appendChild(createSvgEl('circle', { cx, cy: H / 2, r: 4.2, fill: 'var(--bass-accent)', 'fill-opacity': 0.24 }));
      }
      const num = createSvgEl('text', {
        x: cx, y: boardBot + 19, 'text-anchor': 'middle',
        fill: 'var(--bass-muted)', 'font-size': 10.5, 'font-weight': 700
      });
      num.textContent = String(f);
      svg.appendChild(num);
    }

    // Guias 24-TET (quartos de tom entre trastes)
    if (state.showMicroGuides || model.fretless) {
      const mx = (fretX(f - 1) + x) / 2;
      svg.appendChild(createSvgEl('line', {
        x1: mx, y1: boardTop + 6, x2: mx, y2: boardBot - 6,
        stroke: 'var(--bass-micro)',
        'stroke-opacity': state.showMicroGuides ? 0.28 : 0.11,
        'stroke-width': 1,
        'stroke-dasharray': '2 4'
      }));
    }
  }

  // Pestana (nut)
  svg.appendChild(createSvgEl('rect', {
    x: nutX - 4, y: boardTop - 2, width: 8, height: boardH + 4, rx: 2,
    fill: '#efe7da'
  }));

  // Cordas (índice 0 na tela = corda mais aguda no topo; índice numStrings-1 = mais grave embaixo)
  const stringSpacing = boardH / (numStrings + 1);
  const topSideCount = Math.ceil(numStrings / 2);

  for (let row = 0; row < numStrings; row += 1) {
    const stringIndexFromLow = numStrings - 1 - row;
    const openMidi = tuning.midi[stringIndexFromLow];
    const openPcQ = ((openMidi * 2) % 24 + 24) % 24;
    const openInScale = state.showScale && scaleSet.has(openPcQ);
    const openIsRoot = state.showScale && openPcQ === rootQ;
    const y = boardTop + stringSpacing * (row + 1);
    const thickness = 1.6 + (row / Math.max(1, numStrings - 1)) * 2.8;

    // Distribuição ergonômica das tarraxas nos dois lados do cabeçote (2+2, 3+2, 3+3)
    const isTopPeg = row < topSideCount;
    const sideSlot = isTopPeg ? row : (row - topSideCount);
    const pegX = 148 - sideSlot * 38;
    const pegY = isTopPeg ? (boardTop + 10 + sideSlot * 10) : (boardBot - 10 - sideSlot * 10);

    // Traço da corda da tarraxa até a pestana (iluminado quando corda solta pertence à escala!)
    svg.appendChild(createSvgEl('line', {
      x1: pegX, y1: pegY, x2: nutX, y2: y,
      stroke: (openInScale && state.showOpenHalo)
        ? (openIsRoot ? 'var(--bass-accent)' : 'var(--bass-info)')
        : '#c9c2b8',
      'stroke-opacity': (openInScale && state.showOpenHalo) ? 0.95 : 0.55,
      'stroke-width': (openInScale && state.showOpenHalo) ? Math.max(2.6, thickness) : Math.max(1.5, thickness * 0.8)
    }));

    // Corda ao longo da escala
    svg.appendChild(createSvgEl('line', {
      x1: nutX, y1: y, x2: bridgeX, y2: y,
      stroke: (openInScale && state.showOpenHalo)
        ? (openIsRoot ? 'var(--bass-accent)' : '#e7decb')
        : '#c4bcb0',
      'stroke-opacity': (openInScale && state.showOpenHalo) ? 0.9 : 0.72,
      'stroke-width': thickness
    }));

    // Tarraxa interativa + indicador de corda solta (solução criativa integrada sem poluir a pestana)
    const openGroup = createSvgEl('g', { class: 'bass-note-hit', tabindex: 0, role: 'button' });
    const openNoteName = formatMidiNote(openMidi);
    openGroup.setAttribute('aria-label', `${openNoteName}`);

    if (openInScale && state.showOpenHalo) {
      // Halo harmônico na pestana + pino da tarraxa aceso
      openGroup.appendChild(createSvgEl('circle', {
        cx: nutX, cy: y, r: 10.5,
        fill: openIsRoot ? 'var(--bass-accent)' : 'var(--bass-info)',
        'fill-opacity': 0.22,
        stroke: openIsRoot ? 'var(--bass-accent)' : 'var(--bass-info)',
        'stroke-width': 2
      }));
    }

    openGroup.appendChild(createSvgEl('circle', {
      cx: pegX, cy: pegY, r: 12.5,
      class: 'bass-note-disc',
      fill: (openInScale && state.showOpenHalo)
        ? (openIsRoot ? 'var(--bass-accent)' : 'var(--bass-info)')
        : 'var(--bass-panel)',
      stroke: openIsRoot ? 'var(--bass-accent)' : 'var(--bass-border)',
      'stroke-width': 1.8
    }));

    const pegTxt = createSvgEl('text', {
      x: pegX, y: pegY + 3.5, 'text-anchor': 'middle',
      fill: (openInScale && state.showOpenHalo) ? '#14100c' : 'var(--bass-text)',
      'font-size': 9.5, 'font-weight': 800
    });
    pegTxt.textContent = openNoteName.replace(/[0-9]/g, '');
    openGroup.appendChild(pegTxt);

    const triggerOpen = () => triggerMidiNote(openMidi);
    openGroup.addEventListener('pointerdown', (ev) => { ev.preventDefault(); triggerOpen(); });
    openGroup.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); triggerOpen(); }
    });
    svg.appendChild(openGroup);

    // Casas / Posições ao longo do braço (incluindo quartos de tom quando 24-TET está ativo)
    const stepInc = (state.showMicroGuides || model.fretless) ? 0.5 : 1;
    for (let f = stepInc; f <= frets; f += stepInc) {
      const midiFloat = openMidi + f;
      const pcQ = ((Math.round(midiFloat * 2) % 24) + 24) % 24;
      const isQuarter = Math.abs(f - Math.round(f)) > 0.1;
      const inScale = state.showScale && scaleSet.has(pcQ);
      const isRoot = state.showScale && pcQ === rootQ;

      if (isQuarter && !inScale) continue;

      const x = isQuarter
        ? (fretX(Math.floor(f)) + fretX(Math.ceil(f))) * 0.5
        : (fretX(f - 1) + fretX(f)) * 0.52;

      const hit = createSvgEl('g', { class: 'bass-note-hit' });
      hit.appendChild(createSvgEl('circle', {
        cx: x, cy: y, r: inScale ? (isRoot ? 11.5 : 9.8) : 8.5,
        class: 'bass-note-disc',
        fill: inScale
          ? (isRoot ? 'var(--bass-accent)' : (isQuarter ? 'var(--bass-micro)' : 'var(--bass-info)'))
          : 'transparent',
        'fill-opacity': inScale ? (isRoot ? 1 : 0.88) : 0,
        stroke: inScale ? '#14100c' : 'transparent',
        'stroke-width': inScale ? 1.2 : 0
      }));

      if (inScale) {
        const lbl = createSvgEl('text', {
          x, y: y + 3.2, 'text-anchor': 'middle',
          fill: '#14100c', 'font-size': isQuarter ? 8 : 9, 'font-weight': 800
        });
        lbl.textContent = state.showSimandl && !isQuarter
          ? getSimandlFinger(Math.round(f))
          : QUARTER_STEP_LABELS[pcQ];
        hit.appendChild(lbl);
      }

      hit.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        triggerMidiNote(midiFloat);
      });
      svg.appendChild(hit);
    }
  }

  wrap.replaceChildren(svg);
}

function triggerMidiNote(midiFloat) {
  state.lastMidi = midiFloat;
  const freq = midiQuarterToFreq(midiFloat, state.a4Hz);
  audio.playNote({
    freqHz: freq,
    articulation: state.articulation,
    subLevel: state.subLevel
  });
  const pill = document.getElementById('bass-active-note');
  if (pill) pill.textContent = `${formatMidiNote(midiFloat)} · ${freq.toFixed(1)} Hz`;
  renderBassStaff();
}

function playScaleArpeggio() {
  const { scale, rootQ } = getScaleSetQ(state.scaleId, state.rootQ);
  const baseMidi = 24 + rootQ / 2;
  const seq = [...scale.stepsQ, 24];
  seq.forEach((stepQ, idx) => {
    setTimeout(() => {
      triggerMidiNote(baseMidi + stepQ / 2);
    }, idx * 240);
  });
}

function stopGroove() {
  if (grooveTimer !== null) {
    clearInterval(grooveTimer);
    grooveTimer = null;
  }
  grooveStepIdx = -1;
  const btn = document.getElementById('btn-groove-toggle');
  if (btn) {
    btn.classList.remove('is-active');
    btn.textContent = getCopy().groovePlay;
  }
  renderGrooveSteps();
}

function toggleGroove() {
  if (grooveTimer !== null) {
    stopGroove();
    return;
  }
  const groove = BASS_GROOVES.find((g) => g.id === state.grooveId) || BASS_GROOVES[0];
  const { scale, rootQ } = getScaleSetQ(state.scaleId, state.rootQ);
  const baseMidi = 24 + rootQ / 2;
  const stepMs = Math.round((60000 / state.bpm) / 2);

  const btn = document.getElementById('btn-groove-toggle');
  if (btn) {
    btn.classList.add('is-active');
    btn.textContent = getCopy().grooveStop;
  }

  const tick = () => {
    grooveStepIdx = (grooveStepIdx + 1) % groove.degrees.length;
    const deg = groove.degrees[grooveStepIdx];
    if (deg >= 0) {
      const stepQ = scale.stepsQ[deg % scale.stepsQ.length];
      triggerMidiNote(baseMidi + stepQ / 2);
    }
    renderGrooveSteps();
  };

  tick();
  grooveTimer = setInterval(tick, stepMs);
}

function renderGrooveSteps() {
  const box = document.getElementById('bass-groove-steps');
  if (!box) return;
  const groove = BASS_GROOVES.find((g) => g.id === state.grooveId) || BASS_GROOVES[0];
  const { scale, rootQ } = getScaleSetQ(state.scaleId, state.rootQ);
  const frag = document.createDocumentFragment();
  groove.degrees.forEach((deg, idx) => {
    const pill = document.createElement('span');
    pill.className = 'bass-step-pill' + (idx === grooveStepIdx ? ' is-now' : '');
    if (deg < 0) {
      pill.textContent = '·';
    } else {
      const stepQ = scale.stepsQ[deg % scale.stepsQ.length];
      pill.textContent = QUARTER_STEP_LABELS[(rootQ + stepQ) % 24];
    }
    frag.appendChild(pill);
  });
  box.replaceChildren(frag);
}

function renderSpecCard() {
  const model = getModel();
  const tuning = getTuning();
  const scaleBadge = document.getElementById('bass-scale-length');
  if (scaleBadge) scaleBadge.textContent = `${model.scaleInches}" · ${model.scaleMm} mm`;

  const desc = document.getElementById('bass-spec-desc');
  if (desc) desc.textContent = state.lang === 'pt' ? model.descPt : model.descEn;

  const badges = document.getElementById('bass-spec-badges');
  if (badges) {
    const items = [
      `${model.strings}c · ${model.headstockLayout}`,
      model.fretless ? 'Fretless 24-TET' : `${model.frets} trastes`,
      tuning.midi.map((m) => formatMidiNote(m)).join(' · ')
    ];
    const frag = document.createDocumentFragment();
    items.forEach((txt) => {
      const span = document.createElement('span');
      span.className = 'bass-spec-badge';
      span.textContent = txt;
      frag.appendChild(span);
    });
    badges.replaceChildren(frag);
  }
}

function renderArticulationChips() {
  const row = document.getElementById('bass-articulation-row');
  if (!row) return;
  const frag = document.createDocumentFragment();
  BASS_ARTICULATIONS.forEach((art) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bass-chip' + (art.id === state.articulation ? ' is-active' : '');
    btn.textContent = state.lang === 'pt' ? art.labelPt : art.labelEn;
    btn.addEventListener('click', () => {
      state.articulation = art.id;
      saveState();
      renderArticulationChips();
    });
    frag.appendChild(btn);
  });
  row.replaceChildren(frag);
}

function renderLegend() {
  const box = document.getElementById('bass-stage-legend');
  if (!box) return;
  const c = getCopy();
  const entries = [
    ['var(--bass-accent)', c.legendRoot],
    ['var(--bass-info)', c.legendScale],
    ['var(--bass-accent)', c.legendOpen],
    ['var(--bass-micro)', c.legendMicro]
  ];
  const frag = document.createDocumentFragment();
  entries.forEach(([color, label]) => {
    const item = document.createElement('span');
    item.className = 'bass-legend-item';
    const dot = document.createElement('span');
    dot.className = 'bass-legend-dot';
    dot.style.background = color;
    const txt = document.createElement('span');
    txt.textContent = label;
    item.append(dot, txt);
    frag.appendChild(item);
  });
  box.replaceChildren(frag);
}

function populateTuningSelect() {
  const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-tuning'));
  if (!sel) return;
  const model = getModel();
  const validTunings = BASS_TUNINGS.filter((t) => t.strings === model.strings);
  sel.replaceChildren();
  validTunings.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.label;
    sel.appendChild(opt);
  });
  const active = getTuning();
  state.tuningId = active.id;
  sel.value = active.id;
}

function applyI18nLabels() {
  const c = getCopy();
  const setText = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };
  setText('bass-back-link', c.back);
  setText('bass-kicker', c.kicker);
  setText('lbl-model', c.model);
  setText('lbl-tuning', c.tuning);
  setText('lbl-scale', c.scale);
  setText('lbl-root', c.root);
  setText('lbl-theme', c.theme);
  setText('lbl-arch', c.arch);
  setText('lbl-lang', c.lang);
  setText('btn-copy-link', c.copyLink);
  setText('lbl-staff', c.staff);
  setText('lbl-instrument-spec', c.spec);
  setText('lbl-articulation', c.articulation);
  setText('lbl-sub', c.sub);
  setText('btn-toggle-scale', c.scaleBtn);
  setText('btn-toggle-open-halo', c.openHaloBtn);
  setText('btn-toggle-simandl', c.simandlBtn);
  setText('btn-toggle-micro', c.microBtn);
  setText('btn-play-scale', c.arpeggioBtn);
  setText('btn-drone', c.droneBtn);
  setText('btn-panic', c.panicBtn);
  setText('lbl-groove', c.grooveLabel);
  setText('btn-groove-toggle', grooveTimer !== null ? c.grooveStop : c.groovePlay);
  setText('bass-a4-badge', `A4 = ${state.a4Hz} Hz`);
}

function syncSelectors() {
  const setVal = (id, v) => {
    const el = /** @type {HTMLSelectElement | HTMLInputElement | null} */ (document.getElementById(id));
    if (el) el.value = String(v);
  };
  setVal('sel-model', state.modelId);
  populateTuningSelect();
  setVal('sel-scale', state.scaleId);
  setVal('sel-root', state.rootQ);
  setVal('sel-theme', state.themeId);
  setVal('sel-arch', state.archId);
  setVal('sel-lang', state.lang);
  setVal('sel-groove', state.grooveId);
  setVal('inp-bpm', state.bpm);
  setVal('inp-a4', state.a4Hz);
  setVal('rng-sub', Math.round(state.subLevel * 100));

  document.getElementById('btn-toggle-scale')?.classList.toggle('is-active', state.showScale);
  document.getElementById('btn-toggle-open-halo')?.classList.toggle('is-active', state.showOpenHalo);
  document.getElementById('btn-toggle-simandl')?.classList.toggle('is-active', state.showSimandl);
  document.getElementById('btn-toggle-micro')?.classList.toggle('is-active', state.showMicroGuides);
  document.getElementById('btn-drone')?.classList.toggle('is-active', audio.isDroneOn());
}

function renderAll() {
  applyTheme();
  applyI18nLabels();
  syncSelectors();
  renderSpecCard();
  renderArticulationChips();
  renderBassStaff();
  renderBassNeck();
  renderLegend();
  renderGrooveSteps();
}

function wireEvents() {
  const fill = (id, list, getVal, getLbl) => {
    const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById(id));
    if (!sel) return;
    sel.replaceChildren();
    list.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = String(getVal(item));
      opt.textContent = String(getLbl(item));
      sel.appendChild(opt);
    });
  };

  fill('sel-model', BASS_MODELS, (m) => m.id, (m) => m.name);
  fill('sel-scale', BASS_SCALES, (s) => s.id, (s) => s.label);
  fill('sel-root', [0, 2, 4, 6, 7, 8, 10, 12, 14, 16, 18, 20, 22], (q) => q, (q) => QUARTER_STEP_LABELS[q]);
  fill('sel-theme', THEMES, (t) => t.id, (t) => t.name || t.labelPt || t.id);
  fill('sel-arch', ARCHITECTURES, (a) => a.id, (a) => a.labelPt || a.id);
  fill('sel-lang', VALID_SAYR_LANGS, (l) => l, (l) => l.toUpperCase());
  fill('sel-groove', BASS_GROOVES, (g) => g.id, (g) => g.labelPt);

  document.getElementById('sel-model')?.addEventListener('change', (ev) => {
    state.modelId = /** @type {HTMLSelectElement} */ (ev.target).value;
    const m = getModel();
    state.tuningId = m.defaultTuning;
    state.articulation = m.defaultArticulation;
    state.showSimandl = m.bodyStyle.startsWith('upright');
    state.showMicroGuides = m.id === 'fretless_24tet';
    publishContext();
    renderAll();
  });

  document.getElementById('sel-tuning')?.addEventListener('change', (ev) => {
    state.tuningId = /** @type {HTMLSelectElement} */ (ev.target).value;
    saveState();
    renderAll();
  });

  document.getElementById('sel-scale')?.addEventListener('change', (ev) => {
    state.scaleId = /** @type {HTMLSelectElement} */ (ev.target).value;
    publishContext();
    renderAll();
  });

  document.getElementById('sel-root')?.addEventListener('change', (ev) => {
    state.rootQ = Number(/** @type {HTMLSelectElement} */ (ev.target).value) || 0;
    publishContext();
    renderAll();
  });

  document.getElementById('sel-theme')?.addEventListener('change', (ev) => {
    state.themeId = /** @type {HTMLSelectElement} */ (ev.target).value;
    publishContext();
    renderAll();
  });

  document.getElementById('sel-arch')?.addEventListener('change', (ev) => {
    state.archId = normalizeShapeId(/** @type {HTMLSelectElement} */ (ev.target).value);
    publishContext();
    renderAll();
  });

  document.getElementById('sel-lang')?.addEventListener('change', (ev) => {
    state.lang = /** @type {HTMLSelectElement} */ (ev.target).value;
    publishContext();
    renderAll();
  });

  document.getElementById('inp-a4')?.addEventListener('change', (ev) => {
    const val = Math.max(415, Math.min(446, Math.round(Number(/** @type {HTMLInputElement} */ (ev.target).value) || 440)));
    state.a4Hz = val;
    publishContext();
    renderAll();
  });

  document.getElementById('rng-sub')?.addEventListener('input', (ev) => {
    state.subLevel = (Number(/** @type {HTMLInputElement} */ (ev.target).value) || 0) / 100;
    saveState();
  });

  document.getElementById('btn-toggle-scale')?.addEventListener('click', () => {
    state.showScale = !state.showScale;
    renderAll();
  });

  document.getElementById('btn-toggle-open-halo')?.addEventListener('click', () => {
    state.showOpenHalo = !state.showOpenHalo;
    renderAll();
  });

  document.getElementById('btn-toggle-simandl')?.addEventListener('click', () => {
    state.showSimandl = !state.showSimandl;
    renderAll();
  });

  document.getElementById('btn-toggle-micro')?.addEventListener('click', () => {
    state.showMicroGuides = !state.showMicroGuides;
    renderAll();
  });

  document.getElementById('btn-play-scale')?.addEventListener('click', playScaleArpeggio);

  document.getElementById('btn-drone')?.addEventListener('click', () => {
    const droneMidi = 24 + state.rootQ / 2;
    audio.toggleDrone(midiQuarterToFreq(droneMidi, state.a4Hz));
    syncSelectors();
  });

  document.getElementById('btn-panic')?.addEventListener('click', () => {
    stopGroove();
    audio.panic();
    syncSelectors();
  });

  document.getElementById('sel-groove')?.addEventListener('change', (ev) => {
    state.grooveId = /** @type {HTMLSelectElement} */ (ev.target).value;
    saveState();
    if (grooveTimer !== null) {
      stopGroove();
      toggleGroove();
    } else {
      renderGrooveSteps();
    }
  });

  document.getElementById('inp-bpm')?.addEventListener('change', (ev) => {
    state.bpm = Math.max(48, Math.min(200, Math.round(Number(/** @type {HTMLInputElement} */ (ev.target).value) || 96)));
    publishContext();
    if (grooveTimer !== null) {
      stopGroove();
      toggleGroove();
    }
  });

  document.getElementById('btn-groove-toggle')?.addEventListener('click', toggleGroove);

  document.getElementById('btn-copy-link')?.addEventListener('click', async () => {
    const hash = buildStudioDeepLinkHash('basslab', {
      entityId: state.scaleId,
      rootQ: state.rootQ,
      a4Hz: state.a4Hz,
      themeId: state.themeId,
      archId: state.archId,
      lang: state.lang
    });
    const full = `${window.location.origin}${window.location.pathname}${hash}`;
    try { await navigator.clipboard.writeText(full); } catch { /* ignore */ }
    showToast(getCopy().copied);
  });

  window.addEventListener('pagehide', () => {
    stopGroove();
    audio.panic();
    syncBridge.close();
  }, { once: true });
}

loadSavedState();
hydrateFromHash();
wireEvents();
renderAll();
