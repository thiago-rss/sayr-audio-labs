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
const masterDrone = createDesktopMasterDrone();

function invokeTauriNative(cmd, args = {}) {
  const fn = /** @type {any} */ (window).__TAURI__?.core?.invoke;
  if (typeof fn !== 'function') return Promise.resolve(null);
  return fn(cmd, args).catch(() => null);
}

function resolveStudioBaseUrl(studioId) {
  const host = window.location.hostname;
  const isLocal = host === '127.0.0.1' || host === 'localhost' || window.location.protocol === 'file:';
  const item = STUDIO_LIST.find((s) => s.id === studioId) || STUDIO_LIST[0];
  if (isLocal && window.location.pathname.includes('/sayr-audio-labs/')) {
    return item.localPath;
  }
  return SAYR_STUDIO_URLS[studioId] || SAYR_STUDIO_URLS.oud;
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
      if (Number.isFinite(patch.bpm) && patch.bpm !== state.bpm) { state.bpm = patch.bpm; changed = true; }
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
      ['D', c.hkDrone],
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
  const btn = document.getElementById('desk-btn-transport');
  if (btn) {
    btn.classList.toggle('is-active', transportRunning);
    btn.textContent = transportRunning ? 'Stop Sync' : 'Play Sync';
  }
  const action = transportRunning ? 'start' : 'stop';
  syncBridge.publishTransportEvent({ action, bpm: state.bpm });
  invokeTauriNative('sayr_send_osc_transport', { action, bpm: state.bpm });
}

function panicStopAll() {
  masterDrone.stop();
  const droneBtn = document.getElementById('desk-btn-drone');
  if (droneBtn) droneBtn.classList.remove('is-active');
  if (transportRunning) {
    transportRunning = false;
    const trBtn = document.getElementById('desk-btn-transport');
    if (trBtn) {
      trBtn.classList.remove('is-active');
      trBtn.textContent = 'Play Sync';
    }
  }
  syncBridge.publishTransportEvent({ action: 'stop', bpm: state.bpm });
  invokeTauriNative('sayr_send_osc_transport', { action: 'stop', bpm: state.bpm });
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

function applyImportedPackText(rawText) {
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
  document.getElementById('desk-btn-tap')?.addEventListener('click', handleTapTempo);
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

  document.addEventListener('keydown', (ev) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const modal = document.getElementById('desk-shortcuts-modal');
    if (ev.key === 'Escape') {
      if (modal && !modal.hidden) { setShortcutsModalOpen(false); return; }
      panicStopAll();
      return;
    }
    if (ev.key === '?') { setShortcutsModalOpen(Boolean(modal?.hidden)); return; }
    if (ev.key === '1') { state.layout = 'focus'; syncFormValues(); renderPanes(false); saveWorkbenchState(state); }
    else if (ev.key === '2') { state.layout = 'dual'; syncFormValues(); renderPanes(false); saveWorkbenchState(state); }
    else if (ev.key === '3') { state.layout = 'trio'; syncFormValues(); renderPanes(false); saveWorkbenchState(state); }
    else if (ev.code === 'Space') { ev.preventDefault(); toggleMasterTransport(); }
    else if (ev.key.toLowerCase() === 'd' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      const isOn = masterDrone.toggle(state.rootQ, state.a4Hz);
      document.getElementById('desk-btn-drone')?.classList.toggle('is-active', isOn);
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
initSayrTermPopover({ getLang: () => state.lang });
