// @ts-check
/**
 * desktopStudio.js — Sayr Desktop Studio v4.0 (Sanctuary Architecture · Zero-Overlap Shell)
 * Grid 2D nativo: Rail Místico · Barra de Ressonância Viva · Palco 100% Livre · Telemetria
 * Ponte bidirecional com estúdios embutidos (atalhos globais ⌘K/⌘1-5/⌘\ dentro dos iframes)
 * Zero-Build ESM · Strict CSP · Zero innerHTML · Zero window.prompt · Zero Emojis
 */
import { THEMES, applyStudioThemeToDom, loadSavedThemePalette, saveThemePalette } from '../../core/themes/themes.js';
import { createSayrSyncBridge } from '../../core/hub/sayrSyncBridge.js';
import { SAYR_STUDIO_URLS, buildStudioDeepLinkHash } from '../../core/hub/sayrUrlCodec.js';
import { applyRuntimeProfileToDom } from '../../core/ui/runtimeProfile.js';
import { initSayrTermPopover } from '../../core/ui/termPopover.js';
import {
  clampRatio,
  loadWorkbenchState,
  saveWorkbenchState,
  serializeWorkbenchSayrpack,
  parseWorkbenchSayrpack
} from '../../core/hub/desktopWorkspaceStore.js';
import { createDesktopMidiRouter } from '../../core/audio/desktopMidiRouter.js';
import {
  loadDesktopScenes,
  upsertDesktopScene,
  deleteDesktopScene
} from '../../core/hub/desktopScenesStore.js';
import { createDesktopMasterDrone } from '../../core/audio/desktopMasterDrone.js';
import { createDesktopMasterClock, formatPracticeDuration } from '../../core/audio/desktopMasterClock.js';
import {
  estimateRoundtripLatencyMs,
  loadAudioHardwareConfig,
  probeDesktopAudioMidiDevices,
  applyDesktopAudioConfig
} from '../../core/audio/desktopNativeBridge.js';
import { createDesktopOscBridge, formatOscPreview } from '../../core/audio/desktopOscBridge.js';
import { createDesktopSessionRecorder, buildRecordedSessionSayrpack } from '../../core/audio/desktopSessionRecorder.js';
import {
  loadClassroomState,
  saveClassroomState,
  buildClassroomSayrpack,
  parseClassroomSayrpack,
  computeClassroomSummary,
  formatClassroomReportMarkdown
} from '../../core/hub/desktopClassroomEngine.js';
import { getDesktopCopy } from './desktopStudioI18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const STUDIO_LIST = Object.freeze([
  { id: 'oud', numeral: 'I', shortLabel: 'Oud', label: 'App Oud Visualizer', descKey: 'descOud', localPath: '../App-Oud-Visualizer/', glyph: 'oud' },
  { id: 'fretlab', numeral: 'II', shortLabel: 'FretLab', label: 'Sayr FretLab', descKey: 'descFretlab', localPath: '../app-sayr-fretlab/', glyph: 'fretlab' },
  { id: 'microlab', numeral: 'III', shortLabel: 'MicroLab', label: 'Sayr MicroLab', descKey: 'descMicrolab', localPath: '../app-sayr-microlab/', glyph: 'microlab' },
  { id: 'melograph', numeral: 'IV', shortLabel: 'Melograph', label: 'Sayr Melograph', descKey: 'descMelograph', localPath: '../App-Sayr-Melograph/', glyph: 'melograph' },
  { id: 'iqa', numeral: 'V', shortLabel: "Iqa'", label: "Sayr Iqa' Studio", descKey: 'descIqa', localPath: '../app-sayr-iqa/', glyph: 'iqa' },
  { id: 'basslab', numeral: 'VI', shortLabel: 'BassLab', label: 'Sayr BassLab', descKey: 'descBasslab', localPath: '../app-sayr-basslab/', glyph: 'basslab' }
]);

const RITUAL_PRESETS = Object.freeze([
  { id: 'intonation', code: 'I+IV', labelKey: 'ritualIntonation', primary: 'oud', mirror: 'melograph' },
  { id: 'rhythm', code: 'I+V', labelKey: 'ritualRhythm', primary: 'oud', mirror: 'iqa' },
  { id: 'luthier', code: 'II+I', labelKey: 'ritualLuthier', primary: 'fretlab', mirror: 'oud' },
  { id: 'micro', code: 'III+IV', labelKey: 'ritualMicro', primary: 'microlab', mirror: 'melograph' },
  { id: 'bass', code: 'VI+V', labelKey: 'ritualBass', primary: 'basslab', mirror: 'iqa' }
]);

const ARCH_OPTIONS = Object.freeze([
  { id: 'fluid', label: 'Fluid · Roseta' },
  { id: 'faceted', label: 'Faceted · Astrolábio' },
  { id: 'editorial', label: 'Editorial · Tezhip' },
  { id: 'monolith', label: 'Monolith · Kufic' }
]);

const MAQAM_OPTIONS = Object.freeze([
  { id: 'rast', label: 'Rast' },
  { id: 'bayati', label: 'Bayati' },
  { id: 'hijaz', label: 'Hijaz' },
  { id: 'nahawand', label: 'Nahawand' },
  { id: 'kurd', label: 'Kurd' },
  { id: 'saba', label: 'Saba' },
  { id: 'sikah', label: 'Sikah' },
  { id: 'ajam', label: 'Ajam' }
]);

const ROOT_OPTIONS = Object.freeze([
  { q: 0, label: 'C' }, { q: 2, label: 'C#' }, { q: 4, label: 'D' }, { q: 6, label: 'Eb' },
  { q: 8, label: 'E' }, { q: 10, label: 'F' }, { q: 12, label: 'F#' }, { q: 14, label: 'G' },
  { q: 16, label: 'Ab' }, { q: 18, label: 'A' }, { q: 20, label: 'Bb' }, { q: 22, label: 'B' }
]);

let state = loadWorkbenchState({
  themeId: loadSavedThemePalette() || 'baghdad_night'
});
let currentView = 'sanctuary'; // 'sanctuary' | 'portal'
let activeStudioId = state.panes?.[0] || 'oud';
let mirrorOpen = false;
let mirrorStudioId = state.panes?.[1] || 'melograph';
let mirrorAxisPref = 'auto'; // 'auto' | 'horizontal' | 'vertical'
let activeMirrorAxis = 'horizontal';
let activeViewportTier = 'wide';
let railExpanded = false;
let userRailExpandedPref = false;
let transportRunning = false;
let applyingRemoteSync = false;
/** @type {number[]} */
let tapTimestamps = [];
let scenes = loadDesktopScenes();
let hwConfig = loadAudioHardwareConfig();
let classroomState = loadClassroomState();
const masterDrone = createDesktopMasterDrone();
/** @type {Set<string>} */
const bundledOfflineStudios = new Set();
/** @type {Map<string, HTMLIFrameElement>} */
const portalFrames = new Map();
/** @type {ReturnType<typeof setTimeout> | null} */
let whisperTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let portalVeilTimer = null;

/** @type {Array<{ id: string, label: string, category: string, keywords: string, run: () => void }>} */
let filteredCommands = [];
let cmdSelectedIndex = 0;

function isTauriRuntime() {
  return Boolean(
    typeof window !== 'undefined' &&
    (typeof /** @type {any} */ (window).__TAURI__?.core?.invoke === 'function' || '__TAURI_INTERNALS__' in window)
  );
}

function invokeTauriNative(cmd, args = {}) {
  const fn = /** @type {any} */ (window).__TAURI__?.core?.invoke;
  if (typeof fn !== 'function') return Promise.resolve(null);
  return fn(cmd, args).catch(() => null);
}

function showWhisper(message, isError = false) {
  const toast = document.getElementById('desk-whisper-toast');
  if (!toast || !message) return;
  toast.textContent = String(message);
  toast.classList.toggle('is-error', Boolean(isError));
  toast.hidden = false;
  if (whisperTimer) clearTimeout(whisperTimer);
  whisperTimer = setTimeout(() => {
    toast.hidden = true;
  }, isError ? 3600 : 2400);
}

function showPortalVeil(studioLabel) {
  const veil = document.getElementById('desk-portal-veil');
  const label = document.getElementById('desk-portal-veil-label');
  const c = getDesktopCopy(state.lang);
  if (label) label.textContent = studioLabel ? `${c.portalLoading} ${studioLabel}` : c.portalLoading;
  if (veil) veil.hidden = false;
  if (portalVeilTimer) clearTimeout(portalVeilTimer);
  portalVeilTimer = setTimeout(() => {
    if (veil) veil.hidden = true;
  }, 1800);
}

function hidePortalVeil() {
  if (portalVeilTimer) {
    clearTimeout(portalVeilTimer);
    portalVeilTimer = null;
  }
  const veil = document.getElementById('desk-portal-veil');
  if (veil) veil.hidden = true;
}

function resolveStudioBaseUrl(studioId) {
  if (bundledOfflineStudios.has(studioId)) {
    return `./studios/${studioId}/index.html`;
  }
  const host = window.location.hostname;
  const isLocal = host === '127.0.0.1' || host === 'localhost' || window.location.protocol === 'file:';
  const item = STUDIO_LIST.find((s) => s.id === studioId) || STUDIO_LIST[0];
  if (isLocal && window.location.pathname.includes('/sayr-audio-labs/')) {
    return item.localPath;
  }
  return SAYR_STUDIO_URLS[studioId] || SAYR_STUDIO_URLS.oud;
}

function buildStudioUrl(studioId) {
  const base = resolveStudioBaseUrl(studioId);
  const hash = buildStudioDeepLinkHash(studioId, {
    entityId: state.entityId,
    rootQ: state.rootQ,
    a4Hz: state.a4Hz,
    themeId: state.themeId,
    archId: state.archId,
    lang: state.lang
  });
  return `${base}${hash}`;
}

function createStudioGlyphSvg(kind) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    svg.appendChild(el);
  };
  if (kind === 'oud') {
    add('path', { d: 'M12 3v8' });
    add('ellipse', { cx: 12, cy: 15.5, rx: 5.5, ry: 5.5 });
    add('circle', { cx: 12, cy: 15, r: 1.8 });
  } else if (kind === 'fretlab') {
    add('rect', { x: 4, y: 5, width: 16, height: 14, rx: 2 });
    add('line', { x1: 8, y1: 5, x2: 8, y2: 19 });
    add('line', { x1: 12, y1: 5, x2: 12, y2: 19 });
    add('line', { x1: 16, y1: 5, x2: 16, y2: 19 });
    add('line', { x1: 4, y1: 12, x2: 20, y2: 12 });
  } else if (kind === 'microlab') {
    add('polygon', { points: '12,3 20,8 20,16 12,21 4,16 4,8' });
    add('circle', { cx: 12, cy: 12, r: 3 });
  } else if (kind === 'melograph') {
    add('path', { d: 'M3 15c2.5-6 5-6 7.5 0s5 6 7.5-3 2.5-3 3-3' });
    add('line', { x1: 3, y1: 19, x2: 21, y2: 19 });
  } else if (kind === 'basslab') {
    add('circle', { cx: 8, cy: 8.5, r: 2.2 });
    add('path', { d: 'M8 6.5 C15 4, 18.5 9.5, 14.5 16 C12.5 19, 9.5 20.5, 6 21.5' });
    add('circle', { cx: 19, cy: 7.5, r: 1.2 });
    add('circle', { cx: 19, cy: 12.5, r: 1.2 });
  } else {
    add('circle', { cx: 12, cy: 12, r: 8.5 });
    add('circle', { cx: 12, cy: 12, r: 3.5 });
    add('line', { x1: 12, y1: 3.5, x2: 12, y2: 8.5 });
    add('line', { x1: 12, y1: 15.5, x2: 12, y2: 20.5 });
  }
  return svg;
}

function broadcastStyleToChildren() {
  const msg = { type: 'SAYR_DESKTOP_STYLE', themeId: state.themeId, archId: state.archId || 'fluid' };
  portalFrames.forEach((frame) => {
    try { frame.contentWindow?.postMessage(msg, window.location.origin); } catch { /* ignore */ }
  });
  const mFrame = /** @type {HTMLIFrameElement | null} */ (document.getElementById('desk-mirror-frame'));
  if (mFrame && mirrorOpen) {
    try { mFrame.contentWindow?.postMessage(msg, window.location.origin); } catch { /* ignore */ }
  }
}

function broadcastViewportToChildren() {
  const msg = { type: 'SAYR_DESKTOP_VIEWPORT', tier: activeViewportTier, mirror: mirrorOpen, axis: activeMirrorAxis };
  portalFrames.forEach((frame) => {
    try { frame.contentWindow?.postMessage(msg, window.location.origin); } catch { /* ignore */ }
  });
  const mFrame = /** @type {HTMLIFrameElement | null} */ (document.getElementById('desk-mirror-frame'));
  if (mFrame && mirrorOpen) {
    try { mFrame.contentWindow?.postMessage(msg, window.location.origin); } catch { /* ignore */ }
  }
}

function applyResponsiveMirrorAxis() {
  const stage = document.getElementById('desk-stage-realm');
  const resizer = document.getElementById('desk-mirror-resizer');
  const axisBtn = document.getElementById('desk-btn-mirror-axis');
  const stageW = stage ? stage.getBoundingClientRect().width : window.innerWidth;
  const nextAxis = mirrorAxisPref === 'auto'
    ? (stageW > 0 && stageW < 960 ? 'vertical' : 'horizontal')
    : mirrorAxisPref;
  activeMirrorAxis = nextAxis;
  if (stage) stage.dataset.mirrorAxis = nextAxis;
  if (resizer) resizer.setAttribute('aria-orientation', nextAxis === 'vertical' ? 'horizontal' : 'vertical');
  if (axisBtn) axisBtn.textContent = nextAxis === 'vertical' ? '⇄' : '⇅';
}

/* ==========================================================================
   MASTER CLOCK · DRONE · OSC · RECORDER · SYNC · MIDI
   ========================================================================== */
/** @type {ReturnType<typeof setTimeout> | null} */
let beatLedTimer = null;
let practiceSeconds = 0;
/** @type {ReturnType<typeof setInterval> | null} */
let practiceTimerId = null;

const masterClock = createDesktopMasterClock({
  onBeat: ({ step, bar, isDownbeat, bpm }) => {
    const led = document.getElementById('desk-beat-led');
    if (led) {
      led.classList.remove('is-beat', 'is-downbeat');
      led.classList.add(isDownbeat ? 'is-downbeat' : 'is-beat');
    }
    if (beatLedTimer) clearTimeout(beatLedTimer);
    beatLedTimer = setTimeout(() => {
      led?.classList.remove('is-beat', 'is-downbeat');
    }, 110);
    syncBridge.publishTransportEvent({ action: 'beat', bpm, step, bar });
  }
});

const oscBridge = createDesktopOscBridge({
  onStatusChange: (status) => {
    const c = getDesktopCopy(state.lang);
    const btn = document.getElementById('desk-btn-osc-listen');
    const live = document.getElementById('desk-osc-live');
    const footerOsc = document.getElementById('desk-osc-footer-live');
    const footerBtn = document.getElementById('desk-footer-osc');
    if (btn) {
      btn.classList.toggle('is-active', status.listening);
      btn.textContent = status.listening ? c.oscStop : c.oscListen;
    }
    const label = status.detail || (status.listening ? `OSC IN: :${status.port}` : 'OSC: pronto');
    if (live) {
      live.classList.toggle('is-ok', status.listening);
      live.textContent = label;
    }
    if (footerOsc) footerOsc.textContent = label;
    footerBtn?.classList.toggle('is-active', status.listening);
  },
  onOscMessage: (msg) => {
    if (!msg) return;
    const preview = formatOscPreview(msg);
    const live = document.getElementById('desk-osc-live');
    const footerOsc = document.getElementById('desk-osc-footer-live');
    if (live) live.textContent = preview;
    if (footerOsc) footerOsc.textContent = preview;
    let changed = false;
    if (Number.isFinite(msg.bpm) && msg.bpm !== state.bpm) {
      state.bpm = /** @type {number} */ (msg.bpm);
      masterClock.setBpm(state.bpm);
      syncBridge.publishTransportEvent({ action: 'bpm', bpm: state.bpm });
      changed = true;
    }
    if (msg.entityId && msg.entityId !== state.entityId) {
      state.entityId = msg.entityId;
      changed = true;
    }
    if (Number.isFinite(msg.rootQ) && msg.rootQ !== state.rootQ) {
      state.rootQ = /** @type {number} */ (msg.rootQ);
      changed = true;
    }
    if (Number.isFinite(msg.a4Hz) && msg.a4Hz !== state.a4Hz) {
      state.a4Hz = /** @type {number} */ (msg.a4Hz);
      changed = true;
    }
    if (msg.action === 'start' && !transportRunning) toggleMasterTransport();
    else if (msg.action === 'stop' && transportRunning) toggleMasterTransport();
    if (changed) {
      syncFormValues();
      broadcastMasterState();
    }
  }
});

const sessionRecorder = createDesktopSessionRecorder({
  onStateChange: (info) => {
    const c = getDesktopCopy(state.lang);
    const recBtn = document.getElementById('desk-btn-rec');
    const mkBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById('desk-btn-marker'));
    const wavBtn = document.getElementById('desk-btn-export-wav');
    const pkBtn = document.getElementById('desk-btn-export-rec-pack');
    if (recBtn) {
      recBtn.classList.toggle('is-recording', info.recording);
      recBtn.textContent = info.recording ? c.btnRecStop : c.btnRec;
    }
    if (mkBtn) {
      mkBtn.disabled = !info.recording;
      mkBtn.textContent = info.markerCount > 0 ? `${c.btnMarker} (${info.markerCount})` : c.btnMarker;
    }
    if (wavBtn) wavBtn.hidden = !info.hasTake;
    if (pkBtn) pkBtn.hidden = !info.hasTake;
  }
});

async function toggleSessionRecording() {
  if (sessionRecorder.isRecording()) {
    sessionRecorder.stop();
    return;
  }
  try {
    const ok = await sessionRecorder.start();
    if (ok === false) {
      showWhisper(getDesktopCopy(state.lang).whisperRecError, true);
    }
  } catch {
    showWhisper(getDesktopCopy(state.lang).whisperRecError, true);
  }
}

const syncBridge = createSayrSyncBridge({
  appId: 'desktop-workbench',
  getSnapshot: () => ({
    themeId: state.themeId,
    archId: state.archId,
    lang: state.lang,
    entityId: state.entityId,
    rootQ: state.rootQ,
    a4Hz: state.a4Hz,
    bpm: state.bpm
  }),
  onContextPatch: (patch) => {
    if (!patch || applyingRemoteSync) return;
    applyingRemoteSync = true;
    try {
      let changed = false;
      if (patch.themeId && patch.themeId !== state.themeId) { state.themeId = patch.themeId; applyTheme(); changed = true; }
      if (patch.archId && patch.archId !== state.archId) { state.archId = patch.archId; applyTheme(); changed = true; }
      if (patch.lang && patch.lang !== state.lang) { state.lang = patch.lang; applyTheme(); changed = true; }
      if (Number.isFinite(patch.rootQ) && patch.rootQ !== state.rootQ) { state.rootQ = patch.rootQ; changed = true; }
      if (Number.isFinite(patch.a4Hz) && patch.a4Hz !== state.a4Hz) { state.a4Hz = patch.a4Hz; changed = true; }
      if (Number.isFinite(patch.bpm) && patch.bpm !== state.bpm) { state.bpm = patch.bpm; masterClock.setBpm(state.bpm); changed = true; }
      if (patch.entityId) {
        const cleanEntity = String(patch.entityId).replace(/^maqam_/, '');
        if (MAQAM_OPTIONS.some((m) => m.id === cleanEntity) && cleanEntity !== state.entityId) {
          state.entityId = cleanEntity;
          changed = true;
        }
      }
      if (changed) {
        saveWorkbenchState(state);
        syncFormValues();
      }
    } finally {
      applyingRemoteSync = false;
    }
  },
  onPeersChange: (peers) => {
    const c = getDesktopCopy(state.lang);
    const el = document.getElementById('desk-sync-status');
    if (el) el.textContent = `${c.syncPrefix}: ${Array.isArray(peers) ? peers.length : 0} ${c.studiosSuffix}`;
  }
});

const midiRouter = createDesktopMidiRouter({
  getA4Hz: () => state.a4Hz,
  onDevicesChange: (inputs) => {
    const c = getDesktopCopy(state.lang);
    const btn = document.getElementById('desk-btn-midi');
    const live = document.getElementById('desk-midi-live');
    btn?.classList.toggle('is-active', inputs.length > 0);
    if (live) {
      live.textContent = inputs.length > 0 ? `MIDI: ${inputs[0].name}` : c.midiWaiting;
    }
  },
  onNoteEvent: (kind, note) => {
    syncBridge.publishNoteEvent(kind, note);
    if (kind === 'on') sessionRecorder.recordMidiNote(note);
    const live = document.getElementById('desk-midi-live');
    if (live && kind === 'on') {
      const bendStr = note.centsFrom12Tet ? ` (${note.centsFrom12Tet > 0 ? '+' : ''}${note.centsFrom12Tet}¢)` : '';
      live.textContent = `MIDI: ${note.noteName}${bendStr} · ${note.freqHz} Hz`;
    }
  }
});

async function downloadOrSaveBlob(blob, suggestedName, mimeType, ext) {
  if (typeof /** @type {any} */ (window).showSaveFilePicker === 'function') {
    try {
      const handle = await /** @type {any} */ (window).showSaveFilePicker({
        suggestedName,
        types: [{ description: suggestedName, accept: { [mimeType]: [ext] } }]
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch { return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ==========================================================================
   NAVEGAÇÃO ZERO-OVERLAP (Rail Místico · Santuário · Full-Canvas · Espelho)
   ========================================================================== */
function ensurePortalFrame(studioId) {
  const existing = portalFrames.get(studioId);
  if (existing) return existing;
  const well = document.getElementById('desk-primary-well');
  if (!well) return null;
  const item = STUDIO_LIST.find((s) => s.id === studioId) || STUDIO_LIST[0];
  showPortalVeil(item.label);
  const frame = document.createElement('iframe');
  frame.className = 'portal-frame';
  frame.title = item.label;
  frame.setAttribute('allow', 'microphone; midi');
  frame.dataset.studioId = studioId;
  frame.dataset.active = 'false';
  frame.addEventListener('load', () => {
    if (activeStudioId === studioId) hidePortalVeil();
    broadcastStyleToChildren();
  });
  frame.src = buildStudioUrl(studioId);
  well.appendChild(frame);
  portalFrames.set(studioId, frame);
  return frame;
}

function reloadPortalFrame(studioId) {
  const frame = portalFrames.get(studioId);
  const item = STUDIO_LIST.find((s) => s.id === studioId);
  if (!frame) return;
  showPortalVeil(item?.label || '');
  frame.src = buildStudioUrl(studioId);
  showWhisper(`${getDesktopCopy(state.lang).whisperReloaded}: ${item?.shortLabel || studioId}`);
}

function reloadMirrorFrame() {
  const frame = /** @type {HTMLIFrameElement | null} */ (document.getElementById('desk-mirror-frame'));
  if (!frame || !mirrorOpen) return;
  frame.dataset.loadedStudio = mirrorStudioId;
  frame.src = buildStudioUrl(mirrorStudioId);
  showWhisper(`${getDesktopCopy(state.lang).whisperReloaded}: ${mirrorStudioId}`);
}

function updateRailUi() {
  document.body.dataset.rail = railExpanded ? 'expanded' : 'compact';
  document.getElementById('desk-btn-home')?.classList.toggle('is-active', currentView === 'sanctuary');
  document.querySelectorAll('[data-rail-studio]').forEach((btn) => {
    const isThis = currentView === 'portal' && btn.getAttribute('data-rail-studio') === activeStudioId;
    btn.classList.toggle('is-active', isThis);
  });
  document.getElementById('desk-btn-mirror-toggle')?.classList.toggle('is-active', mirrorOpen && currentView === 'portal');
}

function toggleRailExpanded() {
  railExpanded = !railExpanded;
  userRailExpandedPref = railExpanded;
  updateRailUi();
  setTimeout(() => { applyResponsiveMirrorAxis(); broadcastViewportToChildren(); }, 220);
}

function showSanctuary() {
  currentView = 'sanctuary';
  document.body.dataset.view = 'sanctuary';
  const sanct = document.getElementById('desk-sanctuary');
  const stage = document.getElementById('desk-stage-realm');
  if (sanct) sanct.hidden = false;
  if (stage) stage.hidden = true;
  hidePortalVeil();
  updateRailUi();
}

function enterPortal(studioId) {
  if (!STUDIO_LIST.some((s) => s.id === studioId)) studioId = 'oud';
  const prevPrimary = activeStudioId;
  activeStudioId = studioId;
  state.panes[0] = studioId;
  saveWorkbenchState(state);

  currentView = 'portal';
  document.body.dataset.view = 'portal';
  const sanct = document.getElementById('desk-sanctuary');
  const stage = document.getElementById('desk-stage-realm');
  if (sanct) sanct.hidden = true;
  if (stage) stage.hidden = false;

  const alreadyLoaded = portalFrames.has(studioId);
  const targetFrame = ensurePortalFrame(studioId);
  portalFrames.forEach((frame, id) => {
    frame.dataset.active = id === studioId ? 'true' : 'false';
  });
  if (alreadyLoaded) hidePortalVeil();
  if (targetFrame && !targetFrame.src) {
    targetFrame.src = buildStudioUrl(studioId);
  }

  if (mirrorOpen && mirrorStudioId === activeStudioId) {
    const fallbackMirror = prevPrimary !== activeStudioId
      ? prevPrimary
      : (activeStudioId === 'melograph' ? 'iqa' : 'melograph');
    setMirrorOpen(true, fallbackMirror);
  }
  updateRailUi();
}

function setMirrorOpen(open, preferredStudioId = '') {
  if (preferredStudioId && STUDIO_LIST.some((s) => s.id === preferredStudioId)) {
    mirrorStudioId = preferredStudioId;
  }
  if (mirrorStudioId === activeStudioId) {
    mirrorStudioId = activeStudioId === 'melograph' ? 'iqa' : 'melograph';
  }
  mirrorOpen = Boolean(open);
  state.panes[1] = mirrorStudioId;
  saveWorkbenchState(state);

  const stage = document.getElementById('desk-stage-realm');
  const resizer = document.getElementById('desk-mirror-resizer');
  const well = document.getElementById('desk-mirror-well');
  const frame = /** @type {HTMLIFrameElement | null} */ (document.getElementById('desk-mirror-frame'));
  const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-mirror'));

  if (stage) {
    stage.dataset.mirror = mirrorOpen ? 'true' : 'false';
    stage.style.setProperty('--mirror-split', `${(state.colRatio * 100).toFixed(2)}%`);
  }
  if (resizer) resizer.hidden = !mirrorOpen;
  if (well) well.hidden = !mirrorOpen;
  if (sel) sel.value = mirrorStudioId;

  if (mirrorOpen && frame) {
    if (frame.dataset.loadedStudio !== mirrorStudioId) {
      frame.dataset.loadedStudio = mirrorStudioId;
      frame.src = buildStudioUrl(mirrorStudioId);
    }
  }
  applyResponsiveMirrorAxis();
  updateRailUi();
  broadcastViewportToChildren();
}

function launchRitual(primaryId, mirrorId) {
  enterPortal(primaryId);
  setMirrorOpen(true, mirrorId);
}

async function openStudioNativeOrTab(studioId) {
  const item = STUDIO_LIST.find((s) => s.id === studioId) || STUDIO_LIST[0];
  const url = buildStudioUrl(studioId);
  if (isTauriRuntime()) {
    const res = await invokeTauriNative('sayr_open_studio_window', {
      studioId,
      title: `Sayr Desktop Studio — ${item.label}`,
      url
    });
    if (res) {
      showWhisper(`${getDesktopCopy(state.lang).whisperNativeWindow}: ${item.shortLabel}`);
      return;
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

function renderPortalConstellation() {
  const c = getDesktopCopy(state.lang);
  const grid = document.getElementById('desk-portal-constellation');
  const railPortals = document.getElementById('desk-rail-portals');
  const railRituals = document.getElementById('desk-rail-rituals');
  const ritualsStrip = document.getElementById('desk-rituals-strip');

  if (grid) {
    grid.textContent = '';
    STUDIO_LIST.forEach((st) => {
      const card = document.createElement('article');
      card.className = 'portal-gateway';
      card.setAttribute('role', 'listitem');
      card.tabIndex = 0;

      const numeral = document.createElement('span');
      numeral.className = 'portal-gw-numeral';
      numeral.textContent = st.numeral;

      const emblem = document.createElement('div');
      emblem.className = 'portal-gw-emblem';
      emblem.appendChild(createStudioGlyphSvg(st.glyph));

      const title = document.createElement('h2');
      title.className = 'portal-gw-title';
      title.textContent = st.label;

      const desc = document.createElement('p');
      desc.className = 'portal-gw-desc';
      desc.textContent = c[st.descKey] || '';

      const actions = document.createElement('div');
      actions.className = 'portal-gw-actions';

      const enterBtn = document.createElement('button');
      enterBtn.type = 'button';
      enterBtn.className = 'rh-btn is-accent';
      enterBtn.textContent = c.enterPortal;
      enterBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        enterPortal(st.id);
      });

      const mirrorBtn = document.createElement('button');
      mirrorBtn.type = 'button';
      mirrorBtn.className = 'rh-btn';
      mirrorBtn.textContent = c.mirror;
      mirrorBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const primary = activeStudioId === st.id ? (st.id === 'oud' ? 'melograph' : 'oud') : activeStudioId;
        enterPortal(primary);
        setMirrorOpen(true, st.id);
      });

      const winBtn = document.createElement('button');
      winBtn.type = 'button';
      winBtn.className = 'rh-btn rh-btn-icon';
      winBtn.textContent = '↗';
      winBtn.title = c.openWindow;
      winBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        openStudioNativeOrTab(st.id);
      });

      actions.append(enterBtn, mirrorBtn, winBtn);
      card.append(numeral, emblem, title, desc, actions);

      card.addEventListener('click', () => enterPortal(st.id));
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          enterPortal(st.id);
        }
      });

      grid.appendChild(card);
    });
  }

  if (railPortals) {
    railPortals.textContent = '';
    STUDIO_LIST.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rail-portal-btn';
      btn.setAttribute('data-rail-studio', st.id);
      btn.title = `${st.label} (⌘${idx + 1})`;
      const iconWrap = document.createElement('span');
      iconWrap.className = 'rail-portal-icon';
      iconWrap.appendChild(createStudioGlyphSvg(st.glyph));
      const lbl = document.createElement('span');
      lbl.className = 'rail-label';
      lbl.textContent = `${st.numeral} · ${st.shortLabel}`;
      btn.append(iconWrap, lbl);
      btn.addEventListener('click', () => enterPortal(st.id));
      railPortals.appendChild(btn);
    });
  }

  if (railRituals) {
    railRituals.textContent = '';
    RITUAL_PRESETS.forEach((r) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rail-ritual-btn';
      btn.title = c[r.labelKey] || r.id;
      const code = document.createElement('span');
      code.className = 'rail-ritual-code';
      code.textContent = r.code;
      const lbl = document.createElement('span');
      lbl.className = 'rail-label';
      lbl.textContent = c[r.labelKey] || r.id;
      btn.append(code, lbl);
      btn.addEventListener('click', () => launchRitual(r.primary, r.mirror));
      railRituals.appendChild(btn);
    });
  }

  if (ritualsStrip) {
    ritualsStrip.textContent = '';
    RITUAL_PRESETS.forEach((r) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ritual-chip';
      const dot = document.createElement('span');
      dot.className = 'ritual-dot';
      dot.setAttribute('aria-hidden', 'true');
      const lbl = document.createElement('span');
      lbl.textContent = c[r.labelKey] || r.id;
      chip.append(dot, lbl);
      chip.addEventListener('click', () => launchRitual(r.primary, r.mirror));
      ritualsStrip.appendChild(chip);
    });
  }

  updateRailUi();
}

/* ==========================================================================
   ESPELHO DE COMANDOS (⌘K / Ctrl+K)
   ========================================================================== */
function buildCommandRegistry() {
  const c = getDesktopCopy(state.lang);
  /** @type {Array<{ id: string, label: string, category: string, keywords: string, run: () => void }>} */
  const items = [];

  STUDIO_LIST.forEach((st, idx) => {
    items.push({
      id: `portal-${st.id}`,
      label: `${st.numeral} · ${st.label}`,
      category: 'Portal',
      keywords: `${st.id} ${st.shortLabel} ${st.label} ${idx + 1}`,
      run: () => enterPortal(st.id)
    });
  });

  RITUAL_PRESETS.forEach((r) => {
    items.push({
      id: `ritual-${r.id}`,
      label: c[r.labelKey] || r.id,
      category: c.mirror,
      keywords: `espelho mirror ritual ${r.primary} ${r.mirror} ${c[r.labelKey] || ''}`,
      run: () => launchRitual(r.primary, r.mirror)
    });
  });

  items.push(
    { id: 'act-home', label: c.sanctuaryBtn, category: 'Nav', keywords: 'home santuario sanctuary 0', run: () => showSanctuary() },
    { id: 'act-mirror', label: `${c.mirror} (Toggle)`, category: 'Nav', keywords: 'espelho mirror split dual', run: () => { if (currentView !== 'portal') enterPortal(activeStudioId); setMirrorOpen(!mirrorOpen); } },
    { id: 'act-rail', label: 'Expandir / Recolher Barra Lateral (⌘\\)', category: 'Nav', keywords: 'rail sidebar lateral', run: () => toggleRailExpanded() },
    { id: 'act-drone', label: `${c.drone} (D)`, category: 'Audio', keywords: 'drone bordon dem sound', run: () => toggleDroneMaster() },
    { id: 'act-play', label: transportRunning ? c.stopSync : c.playSync, category: 'Audio', keywords: 'play stop sync tempo bpm', run: () => toggleMasterTransport() },
    { id: 'act-rec', label: sessionRecorder.isRecording() ? c.btnRecStop : c.btnRec, category: 'Audio', keywords: 'rec gravar record wav', run: () => { toggleSessionRecording(); } },
    { id: 'act-panic', label: c.panic, category: 'Audio', keywords: 'panic silenciar mute silence stop', run: () => panicStopAll() },
    { id: 'act-chamber', label: c.chamberBtn, category: 'Atelier', keywords: 'camara chamber drawer settings', run: () => setChamberOpen(true) },
    { id: 'act-classroom', label: c.btnClassroom, category: 'Atelier', keywords: 'sala aula classroom teacher student', run: () => setClassroomModalOpen(true) },
    { id: 'act-library', label: c.libraryBtn, category: 'Atelier', keywords: 'acervo library arquivos files', run: () => setLibraryModalOpen(true) },
    { id: 'act-hw', label: c.btnAudioHw, category: 'Atelier', keywords: 'hardware audio midi osc latency', run: () => setHwModalOpen(true) },
    { id: 'act-open', label: c.btnOpen, category: 'Atelier', keywords: 'open abrir sayrpack', run: () => { openWorkbenchFromDisk(); } }
  );

  MAQAM_OPTIONS.forEach((m) => {
    items.push({
      id: `maqam-${m.id}`,
      label: `Maqam ${m.label}`,
      category: c.lblMaqam,
      keywords: `maqam scale mode ${m.id} ${m.label}`,
      run: () => {
        state.entityId = m.id;
        syncFormValues();
        broadcastMasterState();
        showWhisper(`Maqam ${m.label}`);
      }
    });
  });

  THEMES.forEach((th) => {
    items.push({
      id: `theme-${th.id}`,
      label: th.name,
      category: c.themeQuick,
      keywords: `tema theme palette paleta ${th.id} ${th.name}`,
      run: () => {
        state.themeId = th.id;
        applyTheme();
        syncFormValues();
        broadcastMasterState();
        showWhisper(`${c.themeQuick}: ${th.name}`);
      }
    });
  });

  ARCH_OPTIONS.forEach((ar) => {
    items.push({
      id: `arch-${ar.id}`,
      label: ar.label,
      category: c.archQuick,
      keywords: `arquitetura architecture forma shape ${ar.id} ${ar.label}`,
      run: () => {
        state.archId = ar.id;
        applyTheme();
        syncFormValues();
        broadcastMasterState();
        showWhisper(`${c.archQuick}: ${ar.label}`);
      }
    });
  });

  return items;
}

function renderCommandList(query = '') {
  const list = document.getElementById('desk-cmd-list');
  if (!list) return;
  const q = query.trim().toLowerCase();
  const all = buildCommandRegistry();
  filteredCommands = q
    ? all.filter((it) => it.label.toLowerCase().includes(q) || it.keywords.toLowerCase().includes(q) || it.category.toLowerCase().includes(q))
    : all.slice(0, 14);
  if (cmdSelectedIndex >= filteredCommands.length) cmdSelectedIndex = 0;

  list.textContent = '';
  if (filteredCommands.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'desk-cmd-empty';
    empty.textContent = getDesktopCopy(state.lang).cmdEmpty;
    list.appendChild(empty);
    return;
  }

  filteredCommands.forEach((cmd, idx) => {
    const li = document.createElement('li');
    li.className = `desk-cmd-item${idx === cmdSelectedIndex ? ' is-selected' : ''}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(idx === cmdSelectedIndex));
    const left = document.createElement('span');
    left.textContent = cmd.label;
    const cat = document.createElement('span');
    cat.className = 'desk-cmd-cat';
    cat.textContent = cmd.category;
    li.append(left, cat);
    li.addEventListener('mouseenter', () => {
      cmdSelectedIndex = idx;
      list.querySelectorAll('.desk-cmd-item').forEach((el, i) => {
        el.classList.toggle('is-selected', i === idx);
      });
    });
    li.addEventListener('click', () => {
      setCommandMirrorOpen(false);
      cmd.run();
    });
    list.appendChild(li);
  });
}

function setCommandMirrorOpen(open) {
  const modal = document.getElementById('desk-cmd-modal');
  const inp = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-cmd-input'));
  if (!modal) return;
  modal.hidden = !open;
  if (open) {
    cmdSelectedIndex = 0;
    if (inp) {
      inp.value = '';
      renderCommandList('');
      setTimeout(() => inp.focus(), 10);
    }
  }
}

/* ==========================================================================
   ESTADO GLOBAL, TEMAS, I18N & MODAIS
   ========================================================================== */
function broadcastMasterState() {
  saveWorkbenchState(state);
  masterDrone.retune(state.rootQ, state.a4Hz);
  broadcastStyleToChildren();
  const payload = {
    themeId: state.themeId,
    archId: state.archId,
    lang: state.lang,
    entityId: state.entityId,
    rootQ: state.rootQ,
    a4Hz: state.a4Hz,
    bpm: state.bpm
  };
  syncBridge.publishContext(payload);
  syncBridge.publishPracticeSession({
    lessonId: `desktop_${activeStudioId}`,
    lessonTitle: `Maqam ${state.entityId}`,
    ...payload
  });
  oscBridge.sendContext({ entityId: state.entityId, rootQ: state.rootQ, a4Hz: state.a4Hz }, hwConfig.oscPort);
}

function applyDesktopI18n() {
  const c = getDesktopCopy(state.lang);
  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };

  setText('desk-lbl-home-btn', c.sanctuaryBtn);
  setText('desk-lbl-util-classroom', c.btnClassroom);
  setText('desk-lbl-util-library', c.libraryBtn);
  setText('desk-lbl-util-hw', c.btnAudioHw);
  setText('desk-lbl-util-help', c.btnHelp);
  setText('desk-lbl-back-link', c.backPortal);
  setText('desk-sanctuary-subtitle', c.sanctuarySubtitle);
  setText('desk-rituals-kicker', c.ritualsKicker);
  setText('desk-btn-mirror-toggle', c.mirror);
  setText('desk-btn-popout-active', c.openWindow);
  setText('desk-btn-quick-theme', c.themeQuick);
  setText('desk-btn-chamber', c.chamberBtn);
  setText('desk-mirror-tag', c.mirrorTag);
  setText('desk-chamber-title', c.chamberTitle);
  setText('desk-btn-chamber-close', c.helpClose);
  setText('desk-cmd-title', c.cmdTitle.toUpperCase());

  const cmdInp = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-cmd-input'));
  if (cmdInp) cmdInp.placeholder = c.cmdPlaceholder;
  const sceneInp = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-scene-name'));
  if (sceneInp) sceneInp.placeholder = c.promptSceneName;

  setText('desk-btn-transport', transportRunning ? c.stopSync : c.playSync);
  setText('desk-btn-tap', c.tap);
  setText('desk-btn-drone', c.drone);
  setText('desk-btn-panic', c.panic);
  setText('desk-lbl-maqam', c.lblMaqam);
  setText('desk-lbl-root', c.lblRoot);
  setText('desk-lbl-bpm', c.lblBpm);
  setText('desk-lbl-a4', c.lblA4);
  setText('desk-lbl-theme', c.lblTheme);
  setText('desk-lbl-arch', c.lblArch);
  setText('desk-lbl-lang', c.lblLang);
  setText('desk-btn-open-pack', c.btnOpen);
  setText('desk-btn-save-pack', c.btnSave);
  setText('desk-btn-save-scene', c.btnSaveScene);
  setText('desk-help-title', c.helpTitle);
  setText('desk-btn-help-close', c.helpClose);
  setText('desk-hw-title', c.hwTitle);
  setText('desk-btn-hw-close', c.helpClose);
  setText('desk-lbl-hw-in', c.hwIn);
  setText('desk-lbl-hw-out', c.hwOut);
  setText('desk-lbl-hw-midi', c.hwMidi);
  setText('desk-lbl-hw-buf', c.hwBuf);
  setText('desk-lbl-hw-sr', c.hwSr);
  setText('desk-lbl-hw-osc', c.hwOsc);
  setText('desk-lbl-hw-osc-in', c.hwOscIn);
  setText('desk-btn-osc-listen', oscBridge.isListening() ? c.oscStop : c.oscListen);
  setText('desk-btn-hw-refresh', c.hwRefresh);
  setText('desk-btn-hw-apply', c.hwApply);
  setText('desk-btn-rec', sessionRecorder.isRecording() ? c.btnRecStop : c.btnRec);
  setText('desk-btn-marker', c.btnMarker);
  setText('desk-cls-title', c.clsTitle);
  setText('desk-btn-cls-close', c.helpClose);
  setText('desk-cls-tab-student', c.clsTabStudent);
  setText('desk-cls-tab-teacher', c.clsTabTeacher);
  setText('desk-lbl-cls-reflections', c.clsReflections);
  setText('desk-btn-cls-import', c.clsImportTask);
  setText('desk-btn-cls-export-sub', c.clsExportSub);
  setText('desk-btn-cls-export-md', c.clsExportMd);
  setText('desk-lbl-cls-title', c.clsInpTitle);
  setText('desk-lbl-cls-teacher', c.clsTeacher);
  setText('desk-lbl-cls-student', c.clsStudent);
  setText('desk-lbl-cls-tol', c.clsTol);
  setText('desk-lbl-cls-min', c.clsMin);
  setText('desk-lbl-cls-notes', c.clsNotes);
  setText('desk-lbl-cls-list', c.clsChecklist);
  setText('desk-btn-cls-save', c.clsSaveBench);
  setText('desk-btn-cls-export-task', c.clsExportTask);
  setText('desk-btn-lib-close', c.helpClose);

  const helpList = document.getElementById('desk-help-list');
  if (helpList) {
    helpList.textContent = '';
    const rows = [
      ['⌘K / Ctrl+K', c.hkCommandMirror],
      ['⌘0 / 0', c.hkSanctuary],
      ['⌘1 – ⌘6', c.hkPortals],
      ['⌘\\', c.hkVeil],
      ['⌘⇧M', `${c.mirror} (Toggle)`],
      ['⌘⇧D / D', c.hkDrone],
      ['C', c.hkChamber],
      ['Space', c.hkTransport],
      ['M', c.hkMarker],
      ['L', c.hkClassroom],
      ['Esc', c.hkPanic],
      ['?', c.hkHelp]
    ];
    rows.forEach(([keyLabel, desc]) => {
      const li = document.createElement('li');
      li.className = 'desk-help-row';
      const spanDesc = document.createElement('span');
      spanDesc.textContent = desc;
      const kbd = document.createElement('kbd');
      kbd.className = 'desk-kbd';
      kbd.textContent = keyLabel;
      li.append(spanDesc, kbd);
      helpList.appendChild(li);
    });
  }
  renderPortalConstellation();
  renderScenesSelect(/** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-scene'))?.value || '');
}

function applyTheme() {
  applyStudioThemeToDom(state.themeId, state.archId);
  document.documentElement.dataset.shape = state.archId || 'fluid';
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  saveThemePalette(state.themeId);
  broadcastStyleToChildren();
  applyDesktopI18n();
}

function syncFormValues() {
  const setVal = (id, v) => {
    const el = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (document.getElementById(id));
    if (el) el.value = String(v);
  };
  setVal('desk-sel-maqam', state.entityId);
  setVal('desk-sel-root', state.rootQ);
  setVal('desk-inp-bpm', state.bpm);
  setVal('desk-inp-a4', state.a4Hz);
  setVal('desk-sel-theme', state.themeId);
  setVal('desk-sel-arch', state.archId || 'fluid');
  setVal('desk-sel-lang', state.lang);
}

function setChamberOpen(open) {
  const backdrop = document.getElementById('desk-chamber-backdrop');
  if (backdrop) backdrop.hidden = !open;
}

function setShortcutsModalOpen(open) {
  const modal = document.getElementById('desk-shortcuts-modal');
  if (modal) modal.hidden = !open;
}

function updatePracticeTimerUi() {
  const btn = document.getElementById('desk-btn-timer');
  if (!btn) return;
  btn.textContent = formatPracticeDuration(practiceSeconds);
  btn.classList.toggle('is-running', practiceTimerId !== null);
}

function togglePracticeTimer() {
  if (practiceTimerId !== null) {
    clearInterval(practiceTimerId);
    practiceTimerId = null;
  } else {
    practiceTimerId = setInterval(() => {
      practiceSeconds += 1;
      updatePracticeTimerUi();
    }, 1000);
  }
  updatePracticeTimerUi();
}

function resetPracticeTimer() {
  if (practiceTimerId !== null) {
    clearInterval(practiceTimerId);
    practiceTimerId = null;
  }
  practiceSeconds = 0;
  updatePracticeTimerUi();
}

function toggleMasterTransport() {
  transportRunning = !transportRunning;
  document.body.dataset.transport = transportRunning ? 'on' : 'off';
  const c = getDesktopCopy(state.lang);
  const btn = document.getElementById('desk-btn-transport');
  if (btn) {
    btn.classList.toggle('is-active', transportRunning);
    btn.textContent = transportRunning ? c.stopSync : c.playSync;
  }
  if (transportRunning) masterClock.start(state.bpm);
  else masterClock.stop();
  const action = transportRunning ? 'start' : 'stop';
  syncBridge.publishTransportEvent({ action, bpm: state.bpm });
  invokeTauriNative('sayr_send_osc_transport', { action, bpm: state.bpm, port: hwConfig.oscPort });
}

function toggleDroneMaster() {
  const isOn = masterDrone.toggle(state.rootQ, state.a4Hz);
  document.body.dataset.drone = isOn ? 'on' : 'off';
  document.getElementById('desk-btn-drone')?.classList.toggle('is-active', isOn);
}

function panicStopAll() {
  masterDrone.stop();
  masterClock.stop();
  document.body.dataset.drone = 'off';
  document.body.dataset.transport = 'off';
  document.getElementById('desk-btn-drone')?.classList.remove('is-active');
  if (transportRunning) {
    transportRunning = false;
    const c = getDesktopCopy(state.lang);
    const btn = document.getElementById('desk-btn-transport');
    if (btn) {
      btn.classList.remove('is-active');
      btn.textContent = c.playSync;
    }
  }
  syncBridge.publishTransportEvent({ action: 'stop', bpm: state.bpm });
  invokeTauriNative('sayr_send_osc_transport', { action: 'stop', bpm: state.bpm, port: hwConfig.oscPort });
  showWhisper(getDesktopCopy(state.lang).whisperPanic);
}

function handleTapTempo() {
  const now = Date.now();
  if (tapTimestamps.length && now - tapTimestamps[tapTimestamps.length - 1] > 2200) tapTimestamps = [];
  tapTimestamps.push(now);
  if (tapTimestamps.length > 6) tapTimestamps.shift();
  if (tapTimestamps.length >= 2) {
    let sum = 0;
    for (let i = 1; i < tapTimestamps.length; i += 1) sum += tapTimestamps[i] - tapTimestamps[i - 1];
    const avgMs = sum / (tapTimestamps.length - 1);
    if (avgMs > 250 && avgMs < 1600) {
      state.bpm = Math.max(40, Math.min(220, Math.round(60000 / avgMs)));
      masterClock.setBpm(state.bpm);
      syncFormValues();
      broadcastMasterState();
      syncBridge.publishTransportEvent({ action: 'bpm', bpm: state.bpm });
    }
  }
}

function renderScenesSelect(selectedId = '') {
  const c = getDesktopCopy(state.lang);
  const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-scene'));
  if (!sel) return;
  sel.textContent = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = `${c.scenesHeader} (${scenes.length})`;
  sel.appendChild(placeholder);
  scenes.forEach((sc) => {
    const opt = document.createElement('option');
    opt.value = sc.id;
    opt.textContent = sc.name;
    sel.appendChild(opt);
  });
  if (selectedId && scenes.some((s) => s.id === selectedId)) sel.value = selectedId;
}

function saveCurrentSceneFromInput() {
  const inp = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-scene-name'));
  const rootLabel = ROOT_OPTIONS.find((r) => r.q === state.rootQ)?.label || 'C';
  const maqamLabel = MAQAM_OPTIONS.find((m) => m.id === state.entityId)?.label || state.entityId;
  const fallbackName = `${maqamLabel} · ${rootLabel} · ${state.bpm} BPM`;
  const chosen = (inp?.value || '').trim() || fallbackName;
  scenes = upsertDesktopScene(scenes, chosen, state);
  renderScenesSelect(scenes[0]?.id || '');
  if (inp) inp.value = '';
  showWhisper(`${getDesktopCopy(state.lang).whisperSceneSaved}: ${chosen}`);
}

/* ==========================================================================
   HARDWARE / OSC · SALA DE AULA · ACERVO LOCAL · .SAYRPACK
   ========================================================================== */
function updateHwLatencyBadge() {
  const c = getDesktopCopy(state.lang);
  const buf = Number(/** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-buf'))?.value || hwConfig.bufferFrames);
  const sr = Number(/** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-sr'))?.value || hwConfig.sampleRate);
  const ms = estimateRoundtripLatencyMs(buf, sr);
  const badge = document.getElementById('desk-hw-latency');
  if (badge) badge.textContent = `${c.hwLatency}: ${ms.toFixed(2)} ms`;
}

function fillSelectOptions(el, items, defaultLabel, selectedVal) {
  if (!el) return;
  el.textContent = '';
  const def = document.createElement('option');
  def.value = defaultLabel === 'all' ? 'all' : 'default';
  def.textContent = defaultLabel;
  el.appendChild(def);
  items.forEach((name) => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    el.appendChild(opt);
  });
  if (Array.from(el.options).some((o) => o.value === selectedVal)) el.value = selectedVal;
}

async function refreshHardwareModal() {
  const probed = await probeDesktopAudioMidiDevices();
  const backendEl = document.getElementById('desk-hw-backend');
  if (backendEl) backendEl.textContent = `Backend: ${probed.backend}`;
  fillSelectOptions(document.getElementById('desk-sel-hw-in'), probed.audioInputs, 'Default', hwConfig.inputDevice);
  fillSelectOptions(document.getElementById('desk-sel-hw-out'), probed.audioOutputs, 'Default', hwConfig.outputDevice);
  fillSelectOptions(document.getElementById('desk-sel-hw-midi'), probed.midiInputs, 'all', hwConfig.midiInput);
  const setV = (id, v) => { const el = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (document.getElementById(id)); if (el) el.value = String(v); };
  setV('desk-sel-hw-buf', hwConfig.bufferFrames);
  setV('desk-sel-hw-sr', hwConfig.sampleRate);
  setV('desk-inp-hw-osc', hwConfig.oscPort);
  setV('desk-inp-hw-osc-in', hwConfig.oscListenPort || 9001);
  updateHwLatencyBadge();
}

function setHwModalOpen(open) {
  const modal = document.getElementById('desk-hw-modal');
  if (!modal) return;
  modal.hidden = !open;
  if (open) refreshHardwareModal();
}

function renderClassroomModal() {
  const a = classroomState.assignment;
  const titleEl = document.getElementById('desk-cls-active-title');
  if (titleEl) titleEl.textContent = a.title;
  const metaEl = document.getElementById('desk-cls-meta');
  if (metaEl) {
    metaEl.textContent = '';
    [
      a.teacher ? `Prof: ${a.teacher}` : '',
      a.student ? `Aluno: ${a.student}` : '',
      `±${a.targetToleranceCents}¢`,
      `${a.targetDurationMin} min`,
      `Maqam ${state.entityId} · ${state.bpm} BPM`
    ].filter(Boolean).forEach((txt) => {
      const span = document.createElement('span');
      span.className = 'desk-cap-pill is-ok';
      span.textContent = txt;
      metaEl.appendChild(span);
    });
  }
  const notesEl = document.getElementById('desk-cls-notes-view');
  if (notesEl) notesEl.textContent = a.notes || '';
  const take = sessionRecorder.getLastTake();
  const summary = computeClassroomSummary({
    checklist: a.checklist,
    practiceSeconds,
    midiNotes: take?.midiNotes || [],
    targetToleranceCents: a.targetToleranceCents
  });
  const progTxt = document.getElementById('desk-cls-progress-text');
  if (progTxt) progTxt.textContent = `${summary.completedCount}/${summary.totalCount} (${summary.completionPct}%)`;
  const progFill = document.getElementById('desk-cls-progress-fill');
  if (progFill) progFill.style.width = `${summary.completionPct}%`;
  const recStatus = document.getElementById('desk-cls-rec-status');
  if (recStatus) {
    recStatus.classList.toggle('is-ok', Boolean(take));
    recStatus.textContent = take
      ? `Take: ${take.durationSec.toFixed(1)}s · ${take.markers.length} marca(s) · ${take.midiNotes.length} MIDI`
      : 'Sem gravação vinculada';
  }
  const listEl = document.getElementById('desk-cls-checklist');
  if (listEl) {
    listEl.textContent = '';
    a.checklist.forEach((item, idx) => {
      const label = document.createElement('label');
      label.className = `desk-cls-check-row${item.done ? ' is-done' : ''}`;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(item.done);
      cb.addEventListener('change', () => {
        classroomState.assignment.checklist[idx].done = cb.checked;
        classroomState = saveClassroomState(classroomState);
        renderClassroomModal();
      });
      const span = document.createElement('span');
      span.textContent = item.text;
      label.append(cb, span);
      listEl.appendChild(label);
    });
  }
  const reflEl = /** @type {HTMLTextAreaElement | null} */ (document.getElementById('desk-cls-reflections'));
  if (reflEl && document.activeElement !== reflEl) reflEl.value = classroomState.reflections || '';
  const setIn = (id, v) => {
    const el = /** @type {HTMLInputElement | HTMLTextAreaElement | null} */ (document.getElementById(id));
    if (el) el.value = String(v ?? '');
  };
  setIn('desk-cls-inp-title', a.title);
  setIn('desk-cls-inp-teacher', a.teacher);
  setIn('desk-cls-inp-student', a.student);
  setIn('desk-cls-inp-tol', a.targetToleranceCents);
  setIn('desk-cls-inp-min', a.targetDurationMin);
  setIn('desk-cls-inp-notes', a.notes);
  setIn('desk-cls-inp-list', a.checklist.map((i) => i.text).join('\n'));
}

function setClassroomTab(tab) {
  const isTeacher = tab === 'teacher';
  document.getElementById('desk-cls-tab-student')?.classList.toggle('is-active', !isTeacher);
  document.getElementById('desk-cls-tab-teacher')?.classList.toggle('is-active', isTeacher);
  document.getElementById('desk-cls-tab-student')?.setAttribute('aria-selected', String(!isTeacher));
  document.getElementById('desk-cls-tab-teacher')?.setAttribute('aria-selected', String(isTeacher));
  const pStu = document.getElementById('desk-cls-panel-student');
  const pTch = document.getElementById('desk-cls-panel-teacher');
  if (pStu) pStu.hidden = isTeacher;
  if (pTch) pTch.hidden = !isTeacher;
}

function setClassroomModalOpen(open) {
  const modal = document.getElementById('desk-classroom-modal');
  if (!modal) return;
  modal.hidden = !open;
  if (open) renderClassroomModal();
}

function readTeacherFormIntoClassroom() {
  const getV = (id) => /** @type {HTMLInputElement | HTMLTextAreaElement | null} */ (document.getElementById(id))?.value || '';
  const lines = getV('desk-cls-inp-list').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  classroomState = saveClassroomState({
    ...classroomState,
    assignment: {
      title: getV('desk-cls-inp-title'),
      teacher: getV('desk-cls-inp-teacher'),
      student: getV('desk-cls-inp-student'),
      targetToleranceCents: Number(getV('desk-cls-inp-tol')) || 15,
      targetDurationMin: Number(getV('desk-cls-inp-min')) || 15,
      notes: getV('desk-cls-inp-notes'),
      checklist: lines.length ? lines : classroomState.assignment.checklist
    }
  });
  renderClassroomModal();
}

async function refreshLibraryModal() {
  const listEl = document.getElementById('desk-lib-list');
  const pathEl = document.getElementById('desk-lib-path');
  if (!listEl) return;
  listEl.textContent = '';
  const info = await invokeTauriNative('sayr_library_info');
  if (!info || !Array.isArray(info.entries)) {
    if (pathEl) pathEl.textContent = 'Modo Web: use Abrir / Salvar .sayrpack na barra inferior.';
    return;
  }
  if (pathEl) pathEl.textContent = info.root_path;
  if (info.entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'desk-lib-row';
    empty.textContent = 'Nenhum arquivo salvo ainda. Clique em Salvar Sessão no Acervo.';
    listEl.appendChild(empty);
    return;
  }
  info.entries.forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'desk-lib-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = entry.name;
    const meta = document.createElement('div');
    meta.className = 'desk-lib-meta';
    meta.textContent = `${entry.subdir} · ${(entry.size_bytes / 1024).toFixed(1)} KB`;
    left.append(title, meta);
    row.appendChild(left);
    if (entry.name.endsWith('.sayrpack') || entry.name.endsWith('.json')) {
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'rh-btn';
      openBtn.textContent = 'Abrir';
      openBtn.addEventListener('click', async () => {
        const txt = await invokeTauriNative('sayr_library_read_text', { subdir: entry.subdir, filename: entry.name });
        if (typeof txt === 'string' && txt.trim()) {
          applyImportedPackText(txt);
          setLibraryModalOpen(false);
        }
      });
      row.appendChild(openBtn);
    }
    listEl.appendChild(row);
  });
}

function setLibraryModalOpen(open) {
  const modal = document.getElementById('desk-library-modal');
  if (!modal) return;
  modal.hidden = !open;
  if (open) refreshLibraryModal();
}

function applyImportedPackText(rawText) {
  const c = getDesktopCopy(state.lang);
  const clsParsed = parseClassroomSayrpack(rawText);
  if (clsParsed.ok && clsParsed.assignment) {
    classroomState = saveClassroomState({
      assignment: clsParsed.assignment,
      reflections: clsParsed.reflections || classroomState.reflections
    });
    const s = clsParsed.session || {};
    if (s.entityId && MAQAM_OPTIONS.some((m) => m.id === s.entityId)) state.entityId = s.entityId;
    if (Number.isFinite(s.rootQ)) state.rootQ = /** @type {number} */ (s.rootQ);
    if (Number.isFinite(s.a4Hz)) state.a4Hz = /** @type {number} */ (s.a4Hz);
    if (Number.isFinite(s.bpm)) { state.bpm = /** @type {number} */ (s.bpm); masterClock.setBpm(state.bpm); }
    applyTheme();
    syncFormValues();
    broadcastMasterState();
    setClassroomTab('student');
    setClassroomModalOpen(true);
    showWhisper(c.whisperPackLoaded);
    return;
  }
  const parsed = parseWorkbenchSayrpack(rawText, state);
  if (!parsed.ok || !parsed.state) {
    showWhisper(c.whisperPackError, true);
    return;
  }
  state = parsed.state;
  applyTheme();
  syncFormValues();
  broadcastMasterState();
  enterPortal(state.panes?.[0] || 'oud');
  showWhisper(c.whisperPackLoaded);
}

async function saveWorkbenchToDisk() {
  const jsonText = serializeWorkbenchSayrpack(state);
  const suggestedName = `sayr-desktop-${state.entityId}-${state.bpm}bpm.sayrpack`;
  await downloadOrSaveBlob(new Blob([jsonText], { type: 'application/json' }), suggestedName, 'application/json', '.sayrpack');
  showWhisper(getDesktopCopy(state.lang).whisperPackSaved);
}

async function openWorkbenchFromDisk() {
  if (typeof /** @type {any} */ (window).showOpenFilePicker === 'function') {
    try {
      const [handle] = await /** @type {any} */ (window).showOpenFilePicker({
        multiple: false,
        types: [{ description: 'Sayr Session Pack', accept: { 'application/json': ['.sayrpack', '.json'] } }]
      });
      const file = await handle.getFile();
      applyImportedPackText(await file.text());
      return;
    } catch { return; }
  }
  const inp = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-file-fallback'));
  inp?.click();
}

function setupMirrorResizer() {
  const stage = document.getElementById('desk-stage-realm');
  const resizer = document.getElementById('desk-mirror-resizer');
  if (!stage || !resizer) return;
  resizer.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    resizer.setPointerCapture(ev.pointerId);
    const isVertical = activeMirrorAxis === 'vertical';
    const cls = isVertical ? 'is-resizing-v' : 'is-resizing';
    document.body.classList.add(cls);
    const onMove = (m) => {
      const rect = stage.getBoundingClientRect();
      if (isVertical) {
        if (rect.height <= 0) return;
        state.colRatio = clampRatio((m.clientY - rect.top) / rect.height, 0.28, 0.72, 0.52);
      } else {
        if (rect.width <= 0) return;
        state.colRatio = clampRatio((m.clientX - rect.left) / rect.width, 0.28, 0.72, 0.54);
      }
      stage.style.setProperty('--mirror-split', `${(state.colRatio * 100).toFixed(2)}%`);
    };
    const onDone = () => {
      document.body.classList.remove('is-resizing', 'is-resizing-v');
      resizer.removeEventListener('pointermove', onMove);
      resizer.removeEventListener('pointerup', onDone);
      resizer.removeEventListener('pointercancel', onDone);
      saveWorkbenchState(state);
      broadcastViewportToChildren();
    };
    resizer.addEventListener('pointermove', onMove);
    resizer.addEventListener('pointerup', onDone);
    resizer.addEventListener('pointercancel', onDone);
  });
}

function setupWindowResizeObserver() {
  const shell = document.getElementById('desk-shell') || document.body;
  const applyViewportMetrics = (width) => {
    const nextTier = width >= 1360 ? 'wide' : width >= 1080 ? 'medium' : width >= 820 ? 'compact' : 'narrow';
    const tierChanged = nextTier !== activeViewportTier;
    activeViewportTier = nextTier;
    document.body.dataset.viewportTier = nextTier;
    if (width < 1040 && railExpanded) {
      railExpanded = false;
      updateRailUi();
    } else if (width >= 1200 && userRailExpandedPref && !railExpanded) {
      railExpanded = true;
      updateRailUi();
    }
    applyResponsiveMirrorAxis();
    if (tierChanged) broadcastViewportToChildren();
  };

  applyViewportMetrics(window.innerWidth);
  if (typeof ResizeObserver === 'function') {
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || window.innerWidth;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => applyViewportMetrics(w));
    });
    ro.observe(shell);
  } else {
    window.addEventListener('resize', () => applyViewportMetrics(window.innerWidth));
  }
}

function renderCapabilities() {
  const runtime = applyRuntimeProfileToDom();
  const list = document.getElementById('desk-caps-list');
  if (!list) return;
  list.textContent = '';

  const badges = [
    { label: runtime.capabilities.isTauriDesktop ? 'Tauri Native' : 'Web Sanctuary', ok: true },
    { label: `MIDI: ${runtime.capabilities.hasWebMidi ? 'Ativo' : 'Indisponível'}`, ok: runtime.capabilities.hasWebMidi },
    { label: `AudioWorklet: ${runtime.capabilities.hasAudioWorklet ? 'Ativo' : 'Fallback'}`, ok: runtime.capabilities.hasAudioWorklet },
    { label: `Sync: ${runtime.capabilities.hasBroadcastChannel ? 'Ativo' : 'Off'}`, ok: runtime.capabilities.hasBroadcastChannel }
  ];
  badges.forEach((b, idx) => {
    const span = document.createElement('span');
    span.className = `desk-cap-pill${b.ok ? ' is-ok' : ''}`;
    if (idx === 0) span.id = 'desk-cap-runtime';
    span.textContent = b.label;
    list.appendChild(span);
  });

  invokeTauriNative('sayr_runtime_info').then((info) => {
    const rtEl = document.getElementById('desk-cap-runtime');
    if (rtEl && info && typeof info === 'object') {
      rtEl.textContent = `Tauri ${info.platform}/${info.arch} · OSC`;
    }
  });
  invokeTauriNative('sayr_dsp_status').then((dsp) => {
    if (!dsp || !list) return;
    const pill = document.createElement('span');
    pill.className = `desk-cap-pill${dsp.kernel_feature_enabled ? ' is-ok' : ''}`;
    pill.textContent = dsp.kernel_feature_enabled
      ? `C++20 DSP v${dsp.abi_version} (${dsp.initialized ? 'Ativo' : 'Pronto'})`
      : `C++20 DSP v${dsp.abi_version} (Web Fallback)`;
    list.appendChild(pill);
  });
  invokeTauriNative('sayr_list_native_devices').then((devs) => {
    if (!devs || !devs.native_audio_compiled || !list) return;
    const pill = document.createElement('span');
    pill.className = 'desk-cap-pill is-ok';
    pill.textContent = `Nativo: ${devs.audio_outputs.length} Áudio · ${devs.midi_inputs.length} MIDI`;
    list.appendChild(pill);
  });
}

// Ponte JS oficial para os 8 comandos nativos C++20 DSP do Tauri (Fase 10C)
if (typeof window !== 'undefined') {
  /** @type {any} */ (window).sayrNativeDsp = Object.freeze({
    status: () => invokeTauriNative('sayr_dsp_status'),
    init: (sampleRate = 48000) => invokeTauriNative('sayr_dsp_init', { sampleRate }),
    setModel: (timbreId = 0, rishaPosition = 0.42, roomAmbience = 0.24, irMix = 0.58) =>
      invokeTauriNative('sayr_dsp_set_model', { timbreId, rishaPosition, roomAmbience, irMix }),
    pluck: (frequencyHz = 220, velocity = 0.85) =>
      invokeTauriNative('sayr_dsp_pluck', { frequencyHz, velocity }),
    setFxV2: (params) => invokeTauriNative('sayr_dsp_set_fx_v2', { params }),
    setFxV3: (params) => invokeTauriNative('sayr_dsp_set_fx_v3', { params }),
    setPhase9: (params) => invokeTauriNative('sayr_dsp_set_phase9', { params }),
    renderPreview: (frames = 512) => invokeTauriNative('sayr_dsp_render_preview', { frames })
  });
}

async function probeOfflineStudioBundle() {
  const isNative = isTauriRuntime();
  document.body.dataset.sayrNative = isNative ? 'true' : 'false';
  const backLink = document.getElementById('desk-back-link');
  if (backLink && isNative) backLink.hidden = true;

  const badge = document.getElementById('desk-edition-badge');
  if (badge) badge.textContent = isNative ? 'DESKTOP NATIVE' : 'WEB SANCTUARY';
  try {
    const resp = await fetch('./studios/manifest.json', { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data?.bundled)) {
        data.bundled.forEach((id) => bundledOfflineStudios.add(String(id)));
        if (bundledOfflineStudios.size > 0 && badge) {
          badge.textContent = isNative
            ? `NATIVE · ${bundledOfflineStudios.size} OFFLINE`
            : `SANCTUARY · ${bundledOfflineStudios.size} OFFLINE`;
        }
      }
    }
  } catch { /* manifest offline opcional fora do bundle Tauri */ }
}

function cycleThemeQuick() {
  const idx = THEMES.findIndex((t) => t.id === state.themeId);
  const next = THEMES[(idx + 1) % THEMES.length];
  if (!next) return;
  state.themeId = next.id;
  applyTheme();
  syncFormValues();
  broadcastMasterState();
  showWhisper(`${getDesktopCopy(state.lang).themeQuick}: ${next.name}`);
}

function wireControls() {
  const selMaqam = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-maqam'));
  const selRoot = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-root'));
  const selTheme = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-theme'));
  const selArch = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-arch'));
  const selLang = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-lang'));
  const selMirror = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-mirror'));

  if (selMaqam) {
    MAQAM_OPTIONS.forEach((m) => { const o = document.createElement('option'); o.value = m.id; o.textContent = m.label; selMaqam.appendChild(o); });
    selMaqam.addEventListener('change', () => { state.entityId = selMaqam.value; broadcastMasterState(); });
  }
  if (selRoot) {
    ROOT_OPTIONS.forEach((r) => { const o = document.createElement('option'); o.value = String(r.q); o.textContent = r.label; selRoot.appendChild(o); });
    selRoot.addEventListener('change', () => { state.rootQ = Number(selRoot.value) || 0; broadcastMasterState(); });
  }
  if (selTheme) {
    THEMES.forEach((th) => { const o = document.createElement('option'); o.value = th.id; o.textContent = th.name; selTheme.appendChild(o); });
    selTheme.addEventListener('change', () => { state.themeId = selTheme.value; applyTheme(); broadcastMasterState(); });
  }
  if (selArch) {
    selArch.addEventListener('change', () => { state.archId = selArch.value; applyTheme(); broadcastMasterState(); });
  }
  if (selLang) {
    selLang.addEventListener('change', () => { state.lang = selLang.value; applyTheme(); broadcastMasterState(); });
  }
  if (selMirror) {
    STUDIO_LIST.forEach((s) => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.label; selMirror.appendChild(o); });
    selMirror.addEventListener('change', () => setMirrorOpen(true, selMirror.value));
  }

  const inpBpm = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-bpm'));
  inpBpm?.addEventListener('change', () => {
    state.bpm = Math.max(40, Math.min(220, Math.round(Number(inpBpm.value) || 108)));
    inpBpm.value = String(state.bpm);
    masterClock.setBpm(state.bpm);
    broadcastMasterState();
    syncBridge.publishTransportEvent({ action: 'bpm', bpm: state.bpm });
  });

  const inpA4 = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-a4'));
  inpA4?.addEventListener('change', () => {
    state.a4Hz = Math.max(415, Math.min(446, Math.round((Number(inpA4.value) || 440) * 10) / 10));
    inpA4.value = String(state.a4Hz);
    broadcastMasterState();
  });

  // Rail Místico
  document.getElementById('desk-btn-home')?.addEventListener('click', showSanctuary);
  document.getElementById('desk-btn-rail-toggle')?.addEventListener('click', toggleRailExpanded);
  document.getElementById('desk-btn-classroom')?.addEventListener('click', () => setClassroomModalOpen(true));
  document.getElementById('desk-btn-library')?.addEventListener('click', () => setLibraryModalOpen(true));
  document.getElementById('desk-btn-audio-hw')?.addEventListener('click', () => setHwModalOpen(true));
  document.getElementById('desk-btn-help')?.addEventListener('click', () => setShortcutsModalOpen(true));

  // Barra Superior de Ressonância Viva
  document.getElementById('desk-btn-transport')?.addEventListener('click', toggleMasterTransport);
  document.getElementById('desk-btn-click')?.addEventListener('click', () => {
    const next = !masterClock.isAudible();
    masterClock.setAudible(next);
    document.getElementById('desk-btn-click')?.classList.toggle('is-active', next);
  });
  document.getElementById('desk-btn-tap')?.addEventListener('click', handleTapTempo);
  document.getElementById('desk-btn-drone')?.addEventListener('click', toggleDroneMaster);
  document.getElementById('desk-rng-vol')?.addEventListener('input', (ev) => {
    masterDrone.setVolume((Number(/** @type {HTMLInputElement} */ (ev.target).value) || 0) / 100);
  });
  document.getElementById('desk-btn-panic')?.addEventListener('click', panicStopAll);

  document.getElementById('desk-btn-rec')?.addEventListener('click', toggleSessionRecording);
  document.getElementById('desk-btn-marker')?.addEventListener('click', () => sessionRecorder.addMarker());
  document.getElementById('desk-btn-export-wav')?.addEventListener('click', async () => {
    const take = sessionRecorder.getLastTake();
    if (!take) return;
    await downloadOrSaveBlob(new Blob([take.wavBytes], { type: 'audio/wav' }), `sayr-rec-${state.entityId}-${state.bpm}bpm.wav`, 'audio/wav', '.wav');
  });
  document.getElementById('desk-btn-export-rec-pack')?.addEventListener('click', async () => {
    const take = sessionRecorder.getLastTake();
    if (!take) return;
    const wavFilename = `sayr-rec-${state.entityId}-${state.bpm}bpm.wav`;
    const pack = buildRecordedSessionSayrpack({ state, durationSec: take.durationSec, sampleRate: take.sampleRate, markers: take.markers, midiNotes: take.midiNotes, wavFilename });
    await downloadOrSaveBlob(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }), `sayr-rec-${state.entityId}-${state.bpm}bpm.sayrpack`, 'application/json', '.sayrpack');
  });
  document.getElementById('desk-btn-timer')?.addEventListener('click', togglePracticeTimer);
  document.getElementById('desk-btn-timer')?.addEventListener('dblclick', resetPracticeTimer);

  document.getElementById('desk-btn-mirror-toggle')?.addEventListener('click', () => {
    if (currentView !== 'portal') enterPortal(activeStudioId);
    setMirrorOpen(!mirrorOpen);
  });
  document.getElementById('desk-btn-popout-active')?.addEventListener('click', () => openStudioNativeOrTab(activeStudioId));
  document.getElementById('desk-btn-reload-portal')?.addEventListener('click', () => reloadPortalFrame(activeStudioId));
  document.getElementById('desk-btn-cmd')?.addEventListener('click', () => setCommandMirrorOpen(true));
  document.getElementById('desk-btn-quick-theme')?.addEventListener('click', cycleThemeQuick);
  document.getElementById('desk-btn-chamber')?.addEventListener('click', () => setChamberOpen(true));

  // Espelho Duplo controls
  document.getElementById('desk-btn-mirror-axis')?.addEventListener('click', () => {
    mirrorAxisPref = activeMirrorAxis === 'vertical' ? 'horizontal' : 'vertical';
    applyResponsiveMirrorAxis();
    broadcastViewportToChildren();
  });
  document.getElementById('desk-btn-mirror-reload')?.addEventListener('click', reloadMirrorFrame);
  document.getElementById('desk-btn-mirror-close')?.addEventListener('click', () => setMirrorOpen(false));
  document.getElementById('desk-btn-mirror-popout')?.addEventListener('click', () => openStudioNativeOrTab(mirrorStudioId));
  document.getElementById('desk-btn-mirror-swap')?.addEventListener('click', () => {
    const prevPrimary = activeStudioId;
    const prevMirror = mirrorStudioId;
    enterPortal(prevMirror);
    setMirrorOpen(true, prevPrimary);
    showWhisper(getDesktopCopy(state.lang).whisperMirrorSwapped);
  });

  // Barra Inferior: Cenas, .sayrpack, MIDI & OSC
  renderScenesSelect();
  document.getElementById('desk-sel-scene')?.addEventListener('change', (ev) => {
    const id = /** @type {HTMLSelectElement} */ (ev.target).value;
    const found = scenes.find((s) => s.id === id);
    if (!found) return;
    state = { ...state, ...found, panes: found.panes.slice() };
    applyTheme();
    syncFormValues();
    broadcastMasterState();
    showWhisper(`${found.name}`);
  });
  document.getElementById('desk-btn-save-scene')?.addEventListener('click', saveCurrentSceneFromInput);
  document.getElementById('desk-inp-scene-name')?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      saveCurrentSceneFromInput();
    }
  });
  document.getElementById('desk-btn-del-scene')?.addEventListener('click', () => {
    const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-scene'));
    if (!sel || !sel.value) return;
    scenes = deleteDesktopScene(scenes, sel.value);
    renderScenesSelect();
  });
  document.getElementById('desk-btn-save-pack')?.addEventListener('click', saveWorkbenchToDisk);
  document.getElementById('desk-btn-open-pack')?.addEventListener('click', openWorkbenchFromDisk);
  document.getElementById('desk-file-fallback')?.addEventListener('change', async (ev) => {
    const input = /** @type {HTMLInputElement} */ (ev.target);
    const file = input.files?.[0];
    if (file) applyImportedPackText(await file.text());
    input.value = '';
  });
  document.getElementById('desk-btn-midi')?.addEventListener('click', async () => {
    const res = await midiRouter.connect();
    const live = document.getElementById('desk-midi-live');
    if (!res.ok) {
      const msg = getDesktopCopy(state.lang).midiUnavailable;
      if (live) live.textContent = msg;
      showWhisper(msg, true);
    }
  });
  document.getElementById('desk-footer-osc')?.addEventListener('click', () => setHwModalOpen(true));

  // Espelho de Comandos (⌘K)
  const cmdModal = document.getElementById('desk-cmd-modal');
  const cmdInput = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-cmd-input'));
  cmdModal?.addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) setCommandMirrorOpen(false); });
  cmdInput?.addEventListener('input', () => {
    cmdSelectedIndex = 0;
    renderCommandList(cmdInput.value);
  });
  cmdInput?.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (filteredCommands.length) {
        cmdSelectedIndex = (cmdSelectedIndex + 1) % filteredCommands.length;
        renderCommandList(cmdInput.value);
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (filteredCommands.length) {
        cmdSelectedIndex = (cmdSelectedIndex - 1 + filteredCommands.length) % filteredCommands.length;
        renderCommandList(cmdInput.value);
      }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const target = filteredCommands[cmdSelectedIndex];
      if (target) {
        setCommandMirrorOpen(false);
        target.run();
      }
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      setCommandMirrorOpen(false);
    }
  });

  // Câmara Drawer & Modais
  document.getElementById('desk-btn-chamber-close')?.addEventListener('click', () => setChamberOpen(false));
  document.getElementById('desk-chamber-backdrop')?.addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) setChamberOpen(false); });
  document.getElementById('desk-btn-help-close')?.addEventListener('click', () => setShortcutsModalOpen(false));
  document.getElementById('desk-shortcuts-modal')?.addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) setShortcutsModalOpen(false); });
  document.getElementById('desk-btn-hw-close')?.addEventListener('click', () => setHwModalOpen(false));
  document.getElementById('desk-hw-modal')?.addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) setHwModalOpen(false); });
  document.getElementById('desk-btn-hw-refresh')?.addEventListener('click', refreshHardwareModal);
  document.getElementById('desk-sel-hw-buf')?.addEventListener('change', updateHwLatencyBadge);
  document.getElementById('desk-sel-hw-sr')?.addEventListener('change', updateHwLatencyBadge);
  document.getElementById('desk-btn-osc-listen')?.addEventListener('click', async () => {
    const inPort = Number(/** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-hw-osc-in'))?.value || hwConfig.oscListenPort || 9001);
    if (oscBridge.isListening()) await oscBridge.stopListener();
    else await oscBridge.startListener(inPort);
  });
  document.getElementById('desk-btn-hw-apply')?.addEventListener('click', async () => {
    const nextCfg = {
      inputDevice: /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-in'))?.value || 'default',
      outputDevice: /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-out'))?.value || 'default',
      midiInput: /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-midi'))?.value || 'all',
      bufferFrames: Number(/** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-buf'))?.value || 128),
      sampleRate: Number(/** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-sr'))?.value || 48000),
      oscPort: Number(/** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-hw-osc'))?.value || 9000),
      oscListenPort: Number(/** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-hw-osc-in'))?.value || 9001)
    };
    hwConfig = await applyDesktopAudioConfig(nextCfg);
    updateHwLatencyBadge();
    setHwModalOpen(false);
    showWhisper(getDesktopCopy(state.lang).whisperHwApplied);
  });

  document.getElementById('desk-btn-cls-close')?.addEventListener('click', () => setClassroomModalOpen(false));
  document.getElementById('desk-classroom-modal')?.addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) setClassroomModalOpen(false); });
  document.getElementById('desk-cls-tab-student')?.addEventListener('click', () => setClassroomTab('student'));
  document.getElementById('desk-cls-tab-teacher')?.addEventListener('click', () => setClassroomTab('teacher'));
  document.getElementById('desk-cls-reflections')?.addEventListener('input', (ev) => {
    classroomState.reflections = /** @type {HTMLTextAreaElement} */ (ev.target).value;
    classroomState = saveClassroomState(classroomState);
  });
  document.getElementById('desk-btn-cls-import')?.addEventListener('click', openWorkbenchFromDisk);
  document.getElementById('desk-btn-cls-save')?.addEventListener('click', () => {
    readTeacherFormIntoClassroom();
    setClassroomTab('student');
    showWhisper(getDesktopCopy(state.lang).whisperSceneSaved);
  });
  document.getElementById('desk-btn-cls-export-task')?.addEventListener('click', async () => {
    readTeacherFormIntoClassroom();
    const pack = buildClassroomSayrpack({ kind: 'teacher-assignment', session: state, assignment: classroomState.assignment });
    await downloadOrSaveBlob(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }), `sayr-tarefa-${state.entityId}-${state.bpm}bpm.sayrpack`, 'application/json', '.sayrpack');
  });
  document.getElementById('desk-btn-cls-export-sub')?.addEventListener('click', async () => {
    const take = sessionRecorder.getLastTake();
    const pack = buildClassroomSayrpack({
      kind: 'student-submission',
      session: state,
      assignment: classroomState.assignment,
      reflections: classroomState.reflections,
      practiceSeconds,
      recording: take ? { ...take, wavFilename: `sayr-rec-${state.entityId}-${state.bpm}bpm.wav` } : null
    });
    await downloadOrSaveBlob(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }), `sayr-entrega-${state.entityId}-${state.bpm}bpm.sayrpack`, 'application/json', '.sayrpack');
  });
  document.getElementById('desk-btn-cls-export-md')?.addEventListener('click', async () => {
    const take = sessionRecorder.getLastTake();
    const md = formatClassroomReportMarkdown({
      assignment: classroomState.assignment,
      session: state,
      recording: take,
      practiceSeconds,
      reflections: classroomState.reflections
    });
    await downloadOrSaveBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `sayr-relatorio-${state.entityId}-${state.bpm}bpm.md`, 'text/markdown', '.md');
  });

  document.getElementById('desk-btn-lib-close')?.addEventListener('click', () => setLibraryModalOpen(false));
  document.getElementById('desk-library-modal')?.addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) setLibraryModalOpen(false); });
  document.getElementById('desk-btn-lib-refresh')?.addEventListener('click', refreshLibraryModal);
  document.getElementById('desk-btn-lib-save-current')?.addEventListener('click', async () => {
    const fname = `sayr-session-${state.entityId}-${state.bpm}bpm.sayrpack`;
    const saved = await invokeTauriNative('sayr_library_save_text', {
      subdir: 'sessions',
      filename: fname,
      content: serializeWorkbenchSayrpack(state)
    });
    if (saved) {
      refreshLibraryModal();
      showWhisper(`${getDesktopCopy(state.lang).whisperPackSaved}: ${fname}`);
    } else {
      saveWorkbenchToDisk();
    }
  });

  // Ponte postMessage com estúdios embutidos (atalhos globais funcionam mesmo com foco no iframe!)
  window.addEventListener('message', (ev) => {
    const data = ev?.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'SAYR_DESKTOP_CHILD_READY') {
      broadcastStyleToChildren();
      broadcastViewportToChildren();
      return;
    }
    if (data.type === 'SAYR_DESKTOP_HOTKEY') {
      if (data.action === 'command-mirror') setCommandMirrorOpen(Boolean(document.getElementById('desk-cmd-modal')?.hidden));
      else if (data.action === 'sanctuary') showSanctuary();
      else if (data.action === 'portal' && STUDIO_LIST[data.index]) enterPortal(STUDIO_LIST[data.index].id);
      else if (data.action === 'toggle-rail') toggleRailExpanded();
      else if (data.action === 'toggle-drone') toggleDroneMaster();
      else if (data.action === 'toggle-mirror') { if (currentView !== 'portal') enterPortal(activeStudioId); setMirrorOpen(!mirrorOpen); }
    }
  });

  // Finder .sayrpack double-click listener (Tauri macOS)
  const tauriListen = /** @type {any} */ (window).__TAURI__?.event?.listen;
  if (typeof tauriListen === 'function') {
    tauriListen('sayr://open-file', (ev) => {
      const payload = ev?.payload;
      if (payload && typeof payload.content === 'string') applyImportedPackText(payload.content);
    }).catch(() => {});
  }

  // Atalhos globais
  document.addEventListener('keydown', (ev) => {
    const mod = ev.metaKey || ev.ctrlKey;
    const keyLower = (ev.key || '').toLowerCase();

    if (mod && keyLower === 'k') {
      ev.preventDefault();
      setCommandMirrorOpen(Boolean(document.getElementById('desk-cmd-modal')?.hidden));
      return;
    }
    if (mod && keyLower === '\\') {
      ev.preventDefault();
      toggleRailExpanded();
      return;
    }
    if (mod && ev.shiftKey && keyLower === 'd') {
      ev.preventDefault();
      toggleDroneMaster();
      return;
    }
    if (mod && ev.shiftKey && keyLower === 'm') {
      ev.preventDefault();
      if (currentView !== 'portal') enterPortal(activeStudioId);
      setMirrorOpen(!mirrorOpen);
      return;
    }
    if (mod && keyLower === '0') {
      ev.preventDefault();
      showSanctuary();
      return;
    }
    if (mod && keyLower >= '1' && keyLower <= '6') {
      ev.preventDefault();
      const st = STUDIO_LIST[Number(keyLower) - 1];
      if (st) enterPortal(st.id);
      return;
    }

    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const modal = document.getElementById('desk-shortcuts-modal');
    const hwModal = document.getElementById('desk-hw-modal');
    const clsModal = document.getElementById('desk-classroom-modal');
    const libModal = document.getElementById('desk-library-modal');
    const cmdModalEl = document.getElementById('desk-cmd-modal');
    const chamber = document.getElementById('desk-chamber-backdrop');

    if (ev.key === 'Escape') {
      if (cmdModalEl && !cmdModalEl.hidden) { setCommandMirrorOpen(false); return; }
      if (libModal && !libModal.hidden) { setLibraryModalOpen(false); return; }
      if (clsModal && !clsModal.hidden) { setClassroomModalOpen(false); return; }
      if (hwModal && !hwModal.hidden) { setHwModalOpen(false); return; }
      if (modal && !modal.hidden) { setShortcutsModalOpen(false); return; }
      if (chamber && !chamber.hidden) { setChamberOpen(false); return; }
      panicStopAll();
      return;
    }
    if (ev.key === '?') { setShortcutsModalOpen(Boolean(modal?.hidden)); return; }
    if (ev.key === '0') { showSanctuary(); return; }
    if (ev.key >= '1' && ev.key <= '6') {
      const st = STUDIO_LIST[Number(ev.key) - 1];
      if (st) enterPortal(st.id);
      return;
    }
    if (ev.code === 'Space') { ev.preventDefault(); toggleMasterTransport(); }
    else if (keyLower === 'c' && !mod && !ev.altKey) {
      setChamberOpen(Boolean(chamber?.hidden));
    }
    else if (keyLower === 'd' && !mod && !ev.altKey) {
      toggleDroneMaster();
    }
    else if (keyLower === 'm' && !mod && !ev.altKey) {
      sessionRecorder.addMarker();
    }
    else if (keyLower === 'l' && !mod && !ev.altKey) {
      setClassroomModalOpen(Boolean(clsModal?.hidden));
    }
  });
}

async function bootSanctuaryDesktop() {
  applyTheme();
  wireControls();
  syncFormValues();
  renderCapabilities();
  setupMirrorResizer();
  setupWindowResizeObserver();
  await probeOfflineStudioBundle();
  showSanctuary();
  initSayrTermPopover({ getLang: () => state.lang });
}

bootSanctuaryDesktop();
