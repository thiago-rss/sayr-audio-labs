// @ts-check
/**
 * desktopStudio.js — Controlador da Bancada Desktop Multi-Estudio v2.0 (sayr-core v2.18.0)
 * Recursos Desktop aprofundados mantendo 100% de acesso Web aberto:
 * - Splitters arrastaveis com persistencia local e presets de bancada
 * - Roteador Web MIDI / MPE 14-bit ao vivo para todos os estudios acoplados
 * - File System Access API nativo para abrir/salvar .sayrpack direto no disco (c/ fallback)
 * - Transporte Master sincronizado (Play/Stop + Tap Tempo) via BroadcastChannel
 */
import { THEMES, applyStudioThemeToDom, loadSavedThemePalette, saveThemePalette } from '../../core/themes/themes.js';
import { createSayrSyncBridge } from '../../core/hub/sayrSyncBridge.js';
import { SAYR_STUDIO_URLS, buildStudioDeepLinkHash } from '../../core/hub/sayrUrlCodec.js';
import { applyRuntimeProfileToDom } from '../../core/ui/runtimeProfile.js';
import { initSayrTermPopover } from '../../core/ui/termPopover.js';
import {
  DESKTOP_PRESETS,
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

const STUDIO_LIST = Object.freeze([
  { id: 'oud', label: 'App Oud Visualizer', localPath: '../App-Oud-Visualizer/' },
  { id: 'fretlab', label: 'Sayr FretLab', localPath: '../app-sayr-fretlab/' },
  { id: 'microlab', label: 'Sayr MicroLab', localPath: '../app-sayr-microlab/' },
  { id: 'melograph', label: 'Sayr Melograph', localPath: '../App-Sayr-Melograph/' },
  { id: 'iqa', label: "Sayr Iqa' Studio", localPath: '../app-sayr-iqa/' }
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
let transportRunning = false;
let applyingRemoteSync = false;
/** @type {number[]} */
let tapTimestamps = [];
let scenes = loadDesktopScenes();
let hwConfig = loadAudioHardwareConfig();
let classroomState = loadClassroomState();
const masterDrone = createDesktopMasterDrone();

const oscBridge = createDesktopOscBridge({
  onStatusChange: (status) => {
    const c = getDesktopCopy(state.lang);
    const btn = document.getElementById('desk-btn-osc-listen');
    const live = document.getElementById('desk-osc-live');
    if (btn) {
      btn.classList.toggle('is-active', status.listening);
      btn.textContent = status.listening ? c.oscStop : c.oscListen;
    }
    if (live) {
      live.classList.toggle('is-ok', status.listening);
      live.textContent = status.detail || (status.listening ? `OSC IN: 127.0.0.1:${status.port}` : 'OSC IN: inativo');
    }
  },
  onOscMessage: (msg) => {
    if (!msg) return;
    const live = document.getElementById('desk-osc-live');
    if (live) live.textContent = formatOscPreview(msg);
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
      if (beatLedTimer) clearTimeout(beatLedTimer);
      beatLedTimer = setTimeout(() => {
        led.classList.remove('is-beat', 'is-downbeat');
      }, 110);
    }
    syncBridge.publishTransportEvent({ action: 'beat', bpm, step, bar });
  }
});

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

function toggleMasterClick() {
  const next = !masterClock.isAudible();
  masterClock.setAudible(next);
  document.getElementById('desk-btn-click')?.classList.toggle('is-active', next);
}

/** @type {Set<string>} */
const bundledOfflineStudios = new Set();

function isTauriRuntime() {
  return typeof /** @type {any} */ (window).__TAURI__?.core?.invoke === 'function';
}

function invokeTauriNative(cmd, args = {}) {
  const fn = /** @type {any} */ (window).__TAURI__?.core?.invoke;
  if (typeof fn !== 'function') return Promise.resolve(null);
  return fn(cmd, args).catch(() => null);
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

async function probeOfflineStudioBundle() {
  const isNative = isTauriRuntime();
  document.body.dataset.sayrNative = isNative ? 'true' : 'false';
  const badge = document.getElementById('desk-edition-badge');
  if (badge) {
    badge.classList.toggle('is-native', isNative);
    badge.textContent = isNative ? 'DESKTOP NATIVE' : 'WEB WORKBENCH';
  }
  try {
    const resp = await fetch('./studios/manifest.json', { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data?.bundled)) {
        data.bundled.forEach((id) => bundledOfflineStudios.add(String(id)));
        if (bundledOfflineStudios.size > 0 && badge) {
          badge.classList.add('is-native');
          badge.textContent = isNative
            ? `DESKTOP NATIVE · ${bundledOfflineStudios.size} OFFLINE`
            : `WORKBENCH · ${bundledOfflineStudios.size} OFFLINE`;
        }
        if (bundledOfflineStudios.size > 0) renderPanes(true);
      }
    }
  } catch { /* manifest offline opcional fora do bundle */ }
}

function buildPaneUrl(studioId) {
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
    const el = document.getElementById('desk-sync-status');
    if (el) el.textContent = `Sync: ${Array.isArray(peers) ? peers.length : 0} estúdio(s)`;
  }
});

const midiRouter = createDesktopMidiRouter({
  getA4Hz: () => state.a4Hz,
  onDevicesChange: (inputs) => {
    const btn = document.getElementById('desk-btn-midi');
    const live = document.getElementById('desk-midi-live');
    if (btn) {
      btn.classList.toggle('is-active', inputs.length > 0);
      btn.textContent = inputs.length > 0 ? `MIDI (${inputs.length})` : 'Conectar MIDI';
    }
    if (live) {
      live.textContent = inputs.length > 0 ? `MIDI: ${inputs[0].name}` : 'MIDI: aguardando';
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

function broadcastMasterState() {
  saveWorkbenchState(state);
  masterDrone.retune(state.rootQ, state.a4Hz);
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
    lessonId: `desktop_${state.presetId}`,
    lessonTitle: `Maqam ${state.entityId}`,
    ...payload
  });
  oscBridge.sendContext({ entityId: state.entityId, rootQ: state.rootQ, a4Hz: state.a4Hz }, hwConfig.oscPort);
}

function applyDesktopI18n() {
  const c = getDesktopCopy(state.lang);
  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  setText('desk-back-link', c.backPortal);
  setText('desk-btn-transport', transportRunning ? c.stopSync : c.playSync);
  setText('desk-btn-tap', c.tap);
  setText('desk-btn-drone', c.drone);
  setText('desk-btn-panic', c.panic);
  setText('desk-lbl-maqam', c.lblMaqam);
  setText('desk-lbl-root', c.lblRoot);
  setText('desk-lbl-bpm', c.lblBpm);
  setText('desk-lbl-a4', c.lblA4);
  setText('desk-lbl-theme', c.lblTheme);
  setText('desk-lbl-lang', c.lblLang);
  setText('desk-btn-open-pack', c.btnOpen);
  setText('desk-btn-save-pack', c.btnSave);
  setText('desk-lbl-scene', c.lblScene);
  setText('desk-btn-save-scene', c.btnSaveScene);
  setText('desk-mobile-notice-text', c.mobileNotice);
  setText('desk-mobile-notice-link', c.openMobilePortal);
  setText('desk-help-title', c.helpTitle);
  setText('desk-btn-help-close', c.helpClose);
  setText('desk-btn-audio-hw', c.btnAudioHw);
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
  setText('desk-btn-classroom', c.btnClassroom);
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
  document.querySelectorAll('[data-desk-layout]').forEach((b) => {
    const k = b.getAttribute('data-desk-layout');
    if (k === 'focus') b.textContent = c.layoutFocus;
    else if (k === 'dual') b.textContent = c.layoutDual;
    else if (k === 'trio') b.textContent = c.layoutTrio;
  });
  for (let i = 0; i < 3; i += 1) setText(`desk-popout-${i}`, c.openWindow);
  const selPreset = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-preset'));
  if (selPreset) {
    Array.from(selPreset.options).forEach((opt) => {
      const localized = c['preset_' + opt.value];
      if (localized) opt.textContent = localized;
    });
  }
  const helpList = document.getElementById('desk-help-list');
  if (helpList) {
    helpList.textContent = '';
    const rows = [
      ['1 / 2 / 3', c.hkLayouts],
      ['Space', c.hkTransport],
      ['C', 'Click'],
      ['D', c.hkDrone],
      ['M', c.hkMarker],
      ['L', c.hkClassroom],
      ['Esc', c.hkPanic],
      ['Alt + R', c.hkResetSplit],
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
  renderScenesSelect(/** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-scene'))?.value || '');
}

function setShortcutsModalOpen(open) {
  const modal = document.getElementById('desk-shortcuts-modal');
  if (modal) modal.hidden = !open;
}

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
  const bufEl = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-buf'));
  const srEl = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-hw-sr'));
  const oscEl = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-hw-osc'));
  const oscInEl = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-hw-osc-in'));
  if (bufEl) bufEl.value = String(hwConfig.bufferFrames);
  if (srEl) srEl.value = String(hwConfig.sampleRate);
  if (oscEl) oscEl.value = String(hwConfig.oscPort);
  if (oscInEl) oscInEl.value = String(hwConfig.oscListenPort || 9001);
  updateHwLatencyBadge();
}

function setHwModalOpen(open) {
  const modal = document.getElementById('desk-hw-modal');
  if (!modal) return;
  modal.hidden = !open;
  if (open) refreshHardwareModal();
}

function applyTheme() {
  applyStudioThemeToDom(state.themeId, state.archId);
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  saveThemePalette(state.themeId);
  applyDesktopI18n();
}

function applySplitRatios() {
  const ws = document.getElementById('desk-workspace');
  if (!ws) return;
  ws.style.setProperty('--desk-col-left', `${(state.colRatio * 100).toFixed(2)}%`);
  ws.style.setProperty('--desk-row-top', `${(state.rowRatio * 100).toFixed(2)}%`);
}

function syncFormValues() {
  const setVal = (id, v) => {
    const el = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (document.getElementById(id));
    if (el) el.value = String(v);
  };
  setVal('desk-sel-preset', state.presetId);
  setVal('desk-sel-maqam', state.entityId);
  setVal('desk-sel-root', state.rootQ);
  setVal('desk-inp-bpm', state.bpm);
  setVal('desk-inp-a4', state.a4Hz);
  setVal('desk-sel-theme', state.themeId);
  setVal('desk-sel-lang', state.lang);
  document.querySelectorAll('[data-desk-layout]').forEach((b) => {
    b.classList.toggle('is-active', b.getAttribute('data-desk-layout') === state.layout);
  });
}

function renderPanes(forceReload = false) {
  const ws = document.getElementById('desk-workspace');
  if (ws) ws.dataset.layout = state.layout;
  applySplitRatios();

  const visibleCount = state.layout === 'focus' ? 1 : (state.layout === 'dual' ? 2 : 3);
  for (let i = 0; i < 3; i += 1) {
    const frameEl = /** @type {HTMLIFrameElement | null} */ (document.getElementById(`desk-frame-${i}`));
    const popoutEl = /** @type {HTMLAnchorElement | null} */ (document.getElementById(`desk-popout-${i}`));
    const selEl = /** @type {HTMLSelectElement | null} */ (document.getElementById(`desk-sel-pane-${i}`));
    if (!frameEl) continue;

    const studioId = state.panes[i];
    if (selEl) selEl.value = studioId;
    const targetUrl = buildPaneUrl(studioId);
    if (popoutEl) popoutEl.href = targetUrl;

    if (i < visibleCount && (forceReload || frameEl.dataset.loadedStudio !== studioId)) {
      frameEl.dataset.loadedStudio = studioId;
      frameEl.src = targetUrl;
    }
  }
}

function setupResizers() {
  const ws = document.getElementById('desk-workspace');
  const colResizer = document.getElementById('desk-resizer-col');
  const rowResizer = document.getElementById('desk-resizer-row');
  const rightCol = document.querySelector('.desk-col-right');

  if (colResizer && ws) {
    colResizer.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      colResizer.setPointerCapture(ev.pointerId);
      document.body.classList.add('is-resizing');
      const onMove = (m) => {
        const rect = ws.getBoundingClientRect();
        if (rect.width <= 0) return;
        state.colRatio = clampRatio((m.clientX - rect.left) / rect.width, 0.28, 0.78, 0.56);
        applySplitRatios();
      };
      const onUp = () => {
        document.body.classList.remove('is-resizing');
        colResizer.removeEventListener('pointermove', onMove);
        colResizer.removeEventListener('pointerup', onUp);
        saveWorkbenchState(state);
      };
      colResizer.addEventListener('pointermove', onMove);
      colResizer.addEventListener('pointerup', onUp);
    });
  }

  if (rowResizer && rightCol) {
    rowResizer.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      rowResizer.setPointerCapture(ev.pointerId);
      document.body.classList.add('is-resizing-row');
      const onMove = (m) => {
        const rect = rightCol.getBoundingClientRect();
        if (rect.height <= 0) return;
        state.rowRatio = clampRatio((m.clientY - rect.top) / rect.height, 0.24, 0.76, 0.54);
        applySplitRatios();
      };
      const onUp = () => {
        document.body.classList.remove('is-resizing-row');
        rowResizer.removeEventListener('pointermove', onMove);
        rowResizer.removeEventListener('pointerup', onUp);
        saveWorkbenchState(state);
      };
      rowResizer.addEventListener('pointermove', onMove);
      rowResizer.addEventListener('pointerup', onUp);
    });
  }
}

function toggleMasterTransport() {
  transportRunning = !transportRunning;
  const c = getDesktopCopy(state.lang);
  const btn = document.getElementById('desk-btn-transport');
  if (btn) {
    btn.classList.toggle('is-active', transportRunning);
    btn.textContent = transportRunning ? c.stopSync : c.playSync;
  }
  if (transportRunning) {
    masterClock.start(state.bpm);
  } else {
    masterClock.stop();
    document.getElementById('desk-beat-led')?.classList.remove('is-beat', 'is-downbeat');
  }
  const action = transportRunning ? 'start' : 'stop';
  syncBridge.publishTransportEvent({ action, bpm: state.bpm });
  invokeTauriNative('sayr_send_osc_transport', { action, bpm: state.bpm, port: hwConfig.oscPort });
}

function panicStopAll() {
  masterDrone.stop();
  masterClock.stop();
  document.getElementById('desk-beat-led')?.classList.remove('is-beat', 'is-downbeat');
  const droneBtn = document.getElementById('desk-btn-drone');
  if (droneBtn) droneBtn.classList.remove('is-active');
  if (transportRunning) {
    transportRunning = false;
    const c = getDesktopCopy(state.lang);
    const trBtn = document.getElementById('desk-btn-transport');
    if (trBtn) {
      trBtn.classList.remove('is-active');
      trBtn.textContent = c.playSync;
    }
  }
  syncBridge.publishTransportEvent({ action: 'stop', bpm: state.bpm });
  invokeTauriNative('sayr_send_osc_transport', { action: 'stop', bpm: state.bpm, port: hwConfig.oscPort });
}

function renderScenesSelect(selectedId = '') {
  const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-scene'));
  if (!sel) return;
  sel.textContent = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = `Cenas (${scenes.length})`;
  sel.appendChild(placeholder);
  scenes.forEach((sc) => {
    const opt = document.createElement('option');
    opt.value = sc.id;
    opt.textContent = sc.name;
    sel.appendChild(opt);
  });
  if (selectedId && scenes.some((s) => s.id === selectedId)) sel.value = selectedId;
}

function handleTapTempo() {
  const now = Date.now();
  if (tapTimestamps.length && now - tapTimestamps[tapTimestamps.length - 1] > 2200) {
    tapTimestamps = [];
  }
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

async function saveWorkbenchToDisk() {
  const jsonText = serializeWorkbenchSayrpack(state);
  const suggestedName = `sayr-desktop-${state.entityId}-${state.bpm}bpm.sayrpack`;
  if (typeof /** @type {any} */ (window).showSaveFilePicker === 'function') {
    try {
      const handle = await /** @type {any} */ (window).showSaveFilePicker({
        suggestedName,
        types: [{ description: 'Sayr Session Pack', accept: { 'application/json': ['.sayrpack', '.json'] } }]
      });
      const writable = await handle.createWritable();
      await writable.write(jsonText);
      await writable.close();
      return;
    } catch { return; }
  }
  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderClassroomModal() {
  const a = classroomState.assignment;
  const titleEl = document.getElementById('desk-cls-active-title');
  if (titleEl) titleEl.textContent = a.title;
  const metaEl = document.getElementById('desk-cls-meta');
  if (metaEl) {
    metaEl.textContent = '';
    const pills = [
      a.teacher ? `Prof: ${a.teacher}` : '',
      a.student ? `Aluno: ${a.student}` : '',
      `±${a.targetToleranceCents}¢`,
      `${a.targetDurationMin} min`,
      `Maqam ${state.entityId} · ${state.bpm} BPM`
    ].filter(Boolean);
    pills.forEach((txt) => {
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
  setIn('desk-cls-inp-list', a.checklist.map((i) => i.text).join('\\n'));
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
  const lines = getV('desk-cls-inp-list').split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);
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

function applyImportedPackText(rawText) {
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
    renderPanes(true);
    broadcastMasterState();
    setClassroomTab('student');
    setClassroomModalOpen(true);
    return;
  }
  const parsed = parseWorkbenchSayrpack(rawText, state);
  if (!parsed.ok || !parsed.state) return;
  state = parsed.state;
  applyTheme();
  syncFormValues();
  renderPanes(true);
  broadcastMasterState();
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

function renderCapabilities() {
  const runtime = applyRuntimeProfileToDom();
  const list = document.getElementById('desk-caps-list');
  const mobileNotice = document.getElementById('desk-mobile-notice');
  if (mobileNotice) mobileNotice.hidden = !runtime.isMobileCompanion;
  if (!list) return;
  list.textContent = '';

  const badges = [
    { label: runtime.capabilities.isTauriDesktop ? 'Runtime: Tauri Desktop' : 'Runtime: Web Desktop', ok: true },
    { label: `Web MIDI: ${runtime.capabilities.hasWebMidi ? 'Ativo' : 'Indisponível'}`, ok: runtime.capabilities.hasWebMidi },
    { label: `AudioWorklet: ${runtime.capabilities.hasAudioWorklet ? 'Ativo' : 'Fallback'}`, ok: runtime.capabilities.hasAudioWorklet },
    { label: `File System: ${runtime.capabilities.hasFileSystemAccess ? 'Direto' : 'Download'}`, ok: runtime.capabilities.hasFileSystemAccess },
    { label: `BroadcastChannel: ${runtime.capabilities.hasBroadcastChannel ? 'Ativo' : 'Off'}`, ok: runtime.capabilities.hasBroadcastChannel }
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
      const oscTag = info.osc_udp_ready ? ' · OSC' : '';
      rtEl.textContent = `Tauri ${info.platform}/${info.arch}${oscTag}`;
    }
  });
  invokeTauriNative('sayr_list_native_devices').then((devs) => {
    if (!devs || !devs.native_audio_compiled || !list) return;
    const pill = document.createElement('span');
    pill.className = 'desk-cap-pill is-ok';
    pill.textContent = `Nativo: ${devs.audio_outputs.length} Áudio · ${devs.midi_inputs.length} MIDI`;
    list.appendChild(pill);
  });
}

function populateControls() {
  const selPreset = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-preset'));
  const selMaqam = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-maqam'));
  const selRoot = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-root'));
  const selTheme = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-theme'));
  const selLang = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-lang'));
  const inpBpm = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-bpm'));

  if (selPreset) {
    DESKTOP_PRESETS.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.label;
      selPreset.appendChild(opt);
    });
    selPreset.addEventListener('change', () => {
      const found = DESKTOP_PRESETS.find((p) => p.id === selPreset.value);
      if (!found) return;
      state.presetId = found.id;
      state.layout = found.layout;
      state.panes = found.panes.slice();
      state.colRatio = found.colRatio;
      state.rowRatio = found.rowRatio;
      syncFormValues();
      renderPanes(false);
      saveWorkbenchState(state);
    });
  }

  if (selMaqam) {
    MAQAM_OPTIONS.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      selMaqam.appendChild(opt);
    });
    selMaqam.addEventListener('change', () => { state.entityId = selMaqam.value; broadcastMasterState(); });
  }

  if (selRoot) {
    ROOT_OPTIONS.forEach((r) => {
      const opt = document.createElement('option');
      opt.value = String(r.q);
      opt.textContent = r.label;
      selRoot.appendChild(opt);
    });
    selRoot.addEventListener('change', () => { state.rootQ = Number(selRoot.value) || 0; broadcastMasterState(); });
  }

  if (selTheme) {
    THEMES.forEach((th) => {
      const opt = document.createElement('option');
      opt.value = th.id;
      opt.textContent = th.name;
      selTheme.appendChild(opt);
    });
    selTheme.addEventListener('change', () => { state.themeId = selTheme.value; applyTheme(); broadcastMasterState(); });
  }

  if (selLang) {
    selLang.addEventListener('change', () => { state.lang = selLang.value; applyTheme(); broadcastMasterState(); });
  }

  if (inpBpm) {
    inpBpm.addEventListener('change', () => {
      state.bpm = Math.max(40, Math.min(220, Math.round(Number(inpBpm.value) || 108)));
      inpBpm.value = String(state.bpm);
      masterClock.setBpm(state.bpm);
      broadcastMasterState();
      syncBridge.publishTransportEvent({ action: 'bpm', bpm: state.bpm });
    });
  }

  const inpA4 = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-a4'));
  if (inpA4) {
    inpA4.addEventListener('change', () => {
      state.a4Hz = Math.max(415, Math.min(446, Math.round((Number(inpA4.value) || 440) * 10) / 10));
      inpA4.value = String(state.a4Hz);
      broadcastMasterState();
    });
  }

  document.querySelectorAll('[data-desk-swap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-desk-swap'));
      if (idx !== 1 && idx !== 2) return;
      const tmp = state.panes[0];
      state.panes[0] = state.panes[idx];
      state.panes[idx] = tmp;
      saveWorkbenchState(state);
      renderPanes(false);
    });
  });

  document.querySelectorAll('[data-desk-reload]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-desk-reload'));
      const frameEl = /** @type {HTMLIFrameElement | null} */ (document.getElementById(`desk-frame-${idx}`));
      if (!frameEl) return;
      frameEl.dataset.loadedStudio = '';
      renderPanes(false);
    });
  });

  for (let i = 0; i < 3; i += 1) {
    const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById(`desk-sel-pane-${i}`));
    if (!sel) continue;
    STUDIO_LIST.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.label;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => {
      state.panes[i] = sel.value;
      saveWorkbenchState(state);
      renderPanes(false);
    });
  }

  document.querySelectorAll('[data-desk-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.layout = btn.getAttribute('data-desk-layout') || 'trio';
      syncFormValues();
      renderPanes(false);
      saveWorkbenchState(state);
    });
  });

  document.getElementById('desk-btn-transport')?.addEventListener('click', toggleMasterTransport);
  document.getElementById('desk-btn-click')?.addEventListener('click', toggleMasterClick);
  document.getElementById('desk-btn-tap')?.addEventListener('click', handleTapTempo);
  document.getElementById('desk-btn-rec')?.addEventListener('click', async () => {
    if (sessionRecorder.isRecording()) sessionRecorder.stop();
    else await sessionRecorder.start();
  });
  document.getElementById('desk-btn-marker')?.addEventListener('click', () => {
    sessionRecorder.addMarker();
  });
  document.getElementById('desk-btn-export-wav')?.addEventListener('click', async () => {
    const take = sessionRecorder.getLastTake();
    if (!take) return;
    const fname = `sayr-rec-${state.entityId}-${state.bpm}bpm.wav`;
    await downloadOrSaveBlob(new Blob([take.wavBytes], { type: 'audio/wav' }), fname, 'audio/wav', '.wav');
  });
  document.getElementById('desk-btn-export-rec-pack')?.addEventListener('click', async () => {
    const take = sessionRecorder.getLastTake();
    if (!take) return;
    const wavFilename = `sayr-rec-${state.entityId}-${state.bpm}bpm.wav`;
    const pack = buildRecordedSessionSayrpack({ state, durationSec: take.durationSec, sampleRate: take.sampleRate, markers: take.markers, midiNotes: take.midiNotes, wavFilename });
    const fname = `sayr-rec-${state.entityId}-${state.bpm}bpm.sayrpack`;
    await downloadOrSaveBlob(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }), fname, 'application/json', '.sayrpack');
  });
  document.getElementById('desk-btn-timer')?.addEventListener('click', togglePracticeTimer);
  document.getElementById('desk-btn-timer')?.addEventListener('dblclick', resetPracticeTimer);
  document.getElementById('desk-btn-drone')?.addEventListener('click', () => {
    const isOn = masterDrone.toggle(state.rootQ, state.a4Hz);
    document.getElementById('desk-btn-drone')?.classList.toggle('is-active', isOn);
  });
  document.getElementById('desk-rng-vol')?.addEventListener('input', (ev) => {
    const pct = Number(/** @type {HTMLInputElement} */ (ev.target).value) || 0;
    masterDrone.setVolume(pct / 100);
  });
  document.getElementById('desk-btn-panic')?.addEventListener('click', panicStopAll);

  renderScenesSelect();
  document.getElementById('desk-sel-scene')?.addEventListener('change', (ev) => {
    const id = /** @type {HTMLSelectElement} */ (ev.target).value;
    const found = scenes.find((s) => s.id === id);
    if (!found) return;
    state = { ...state, ...found, panes: found.panes.slice() };
    applyTheme();
    syncFormValues();
    renderPanes(true);
    broadcastMasterState();
  });
  document.getElementById('desk-btn-save-scene')?.addEventListener('click', () => {
    const rootLabel = ROOT_OPTIONS.find((r) => r.q === state.rootQ)?.label || 'C';
    const maqamLabel = MAQAM_OPTIONS.find((m) => m.id === state.entityId)?.label || state.entityId;
    const defaultName = `${maqamLabel} · ${rootLabel} · ${state.bpm} BPM`;
    const chosen = typeof window.prompt === 'function' ? window.prompt('Nome da cena de estudo:', defaultName) : defaultName;
    if (!chosen) return;
    scenes = upsertDesktopScene(scenes, chosen, state);
    renderScenesSelect(scenes[0]?.id || '');
  });
  document.getElementById('desk-btn-del-scene')?.addEventListener('click', () => {
    const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-scene'));
    if (!sel || !sel.value) return;
    scenes = deleteDesktopScene(scenes, sel.value);
    renderScenesSelect();
  });

  document.getElementById('desk-btn-midi')?.addEventListener('click', async () => {
    const res = await midiRouter.connect();
    const live = document.getElementById('desk-midi-live');
    if (!res.ok && live) live.textContent = 'MIDI: indisponível neste navegador';
  });
  document.getElementById('desk-btn-save-pack')?.addEventListener('click', saveWorkbenchToDisk);
  document.getElementById('desk-btn-open-pack')?.addEventListener('click', openWorkbenchFromDisk);
  document.getElementById('desk-file-fallback')?.addEventListener('change', async (ev) => {
    const input = /** @type {HTMLInputElement} */ (ev.target);
    const file = input.files?.[0];
    if (file) applyImportedPackText(await file.text());
    input.value = '';
  });

  document.getElementById('desk-btn-help')?.addEventListener('click', () => {
    const modal = document.getElementById('desk-shortcuts-modal');
    setShortcutsModalOpen(Boolean(modal?.hidden));
  });
  document.getElementById('desk-btn-help-close')?.addEventListener('click', () => setShortcutsModalOpen(false));
  document.getElementById('desk-shortcuts-modal')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) setShortcutsModalOpen(false);
  });

  document.getElementById('desk-btn-audio-hw')?.addEventListener('click', () => setHwModalOpen(true));
  document.getElementById('desk-btn-hw-close')?.addEventListener('click', () => setHwModalOpen(false));
  document.getElementById('desk-hw-modal')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) setHwModalOpen(false);
  });
  document.getElementById('desk-btn-hw-refresh')?.addEventListener('click', refreshHardwareModal);
  document.getElementById('desk-sel-hw-buf')?.addEventListener('change', updateHwLatencyBadge);
  document.getElementById('desk-sel-hw-sr')?.addEventListener('change', updateHwLatencyBadge);
  document.getElementById('desk-btn-osc-listen')?.addEventListener('click', async () => {
    const inPort = Number(/** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-hw-osc-in'))?.value || hwConfig.oscListenPort || 9001);
    if (oscBridge.isListening()) {
      await oscBridge.stopListener();
    } else {
      await oscBridge.startListener(inPort);
    }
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
  });

  document.getElementById('desk-btn-classroom')?.addEventListener('click', () => setClassroomModalOpen(true));
  document.getElementById('desk-btn-cls-close')?.addEventListener('click', () => setClassroomModalOpen(false));
  document.getElementById('desk-classroom-modal')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) setClassroomModalOpen(false);
  });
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
  });
  document.getElementById('desk-btn-cls-export-task')?.addEventListener('click', async () => {
    readTeacherFormIntoClassroom();
    const pack = buildClassroomSayrpack({ kind: 'teacher-assignment', session: state, assignment: classroomState.assignment });
    const fname = `sayr-tarefa-${state.entityId}-${state.bpm}bpm.sayrpack`;
    await downloadOrSaveBlob(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }), fname, 'application/json', '.sayrpack');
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
    const fname = `sayr-entrega-${state.entityId}-${state.bpm}bpm.sayrpack`;
    await downloadOrSaveBlob(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }), fname, 'application/json', '.sayrpack');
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
    const fname = `sayr-relatorio-${state.entityId}-${state.bpm}bpm.md`;
    await downloadOrSaveBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), fname, 'text/markdown', '.md');
  });

  document.querySelectorAll('[data-desk-popout]').forEach((link) => {
    link.addEventListener('click', async (ev) => {
      if (!isTauriRuntime()) return;
      ev.preventDefault();
      const idx = Number(link.getAttribute('data-desk-popout'));
      const studioId = state.panes[idx] || 'oud';
      const item = STUDIO_LIST.find((s) => s.id === studioId) || STUDIO_LIST[0];
      await invokeTauriNative('sayr_open_studio_window', {
        studioId,
        title: `Sayr Desktop Studio — ${item.label}`,
        url: buildPaneUrl(studioId)
      });
    });
  });

  async function refreshLibraryModal() {
    const listEl = document.getElementById('desk-lib-list');
    const pathEl = document.getElementById('desk-lib-path');
    if (!listEl) return;
    listEl.textContent = '';
    const info = await invokeTauriNative('sayr_library_info');
    if (!info || !Array.isArray(info.entries)) {
      if (pathEl) pathEl.textContent = 'Modo Web: use Abrir / Salvar na barra superior para gerenciar .sayrpack no disco.';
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
        openBtn.className = 'desk-pane-btn';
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

  document.getElementById('desk-btn-library')?.addEventListener('click', () => setLibraryModalOpen(true));
  document.getElementById('desk-btn-lib-close')?.addEventListener('click', () => setLibraryModalOpen(false));
  document.getElementById('desk-library-modal')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) setLibraryModalOpen(false);
  });
  document.getElementById('desk-btn-lib-refresh')?.addEventListener('click', refreshLibraryModal);
  document.getElementById('desk-btn-lib-save-current')?.addEventListener('click', async () => {
    const fname = `sayr-session-${state.entityId}-${state.bpm}bpm.sayrpack`;
    const saved = await invokeTauriNative('sayr_library_save_text', {
      subdir: 'sessions',
      filename: fname,
      content: serializeWorkbenchSayrpack(state)
    });
    if (saved) refreshLibraryModal();
    else saveWorkbenchToDisk();
  });

  const tauriListen = /** @type {any} */ (window).__TAURI__?.event?.listen;
  if (typeof tauriListen === 'function') {
    tauriListen('sayr://open-file', (ev) => {
      const payload = ev?.payload;
      if (payload && typeof payload.content === 'string') {
        applyImportedPackText(payload.content);
      }
    }).catch(() => {});
  }

  document.addEventListener('keydown', (ev) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const modal = document.getElementById('desk-shortcuts-modal');
    const hwModal = document.getElementById('desk-hw-modal');
    const clsModal = document.getElementById('desk-classroom-modal');
    const libModal = document.getElementById('desk-library-modal');
    if (ev.key === 'Escape') {
      if (libModal && !libModal.hidden) { setLibraryModalOpen(false); return; }
      if (clsModal && !clsModal.hidden) { setClassroomModalOpen(false); return; }
      if (hwModal && !hwModal.hidden) { setHwModalOpen(false); return; }
      if (modal && !modal.hidden) { setShortcutsModalOpen(false); return; }
      panicStopAll();
      return;
    }
    if (ev.key === '?') { setShortcutsModalOpen(Boolean(modal?.hidden)); return; }
    if (ev.key === '1') { state.layout = 'focus'; syncFormValues(); renderPanes(false); saveWorkbenchState(state); }
    else if (ev.key === '2') { state.layout = 'dual'; syncFormValues(); renderPanes(false); saveWorkbenchState(state); }
    else if (ev.key === '3') { state.layout = 'trio'; syncFormValues(); renderPanes(false); saveWorkbenchState(state); }
    else if (ev.code === 'Space') { ev.preventDefault(); toggleMasterTransport(); }
    else if (ev.key.toLowerCase() === 'c' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      toggleMasterClick();
    }
    else if (ev.key.toLowerCase() === 'd' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      const isOn = masterDrone.toggle(state.rootQ, state.a4Hz);
      document.getElementById('desk-btn-drone')?.classList.toggle('is-active', isOn);
    }
    else if (ev.key.toLowerCase() === 'm' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      sessionRecorder.addMarker();
    }
    else if (ev.key.toLowerCase() === 'l' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      setClassroomModalOpen(Boolean(clsModal?.hidden));
    }
    else if (ev.altKey && ev.key.toLowerCase() === 'r') {
      state.colRatio = 0.56;
      state.rowRatio = 0.54;
      applySplitRatios();
      saveWorkbenchState(state);
    }
  });
}

applyTheme();
populateControls();
syncFormValues();
renderCapabilities();
setupResizers();
renderPanes(true);
probeOfflineStudioBundle();
initSayrTermPopover({ getLang: () => state.lang });
