// @ts-check
/**
 * desktopStudio.js — Controlador da Bancada Desktop Multi-Estudio (sayr-core v2.17.0)
 * Permite operar 1, 2 ou 3 estudios acoplados na mesma janela Web Desktop (ou Tauri v2)
 * com contexto sincronizado ao vivo via BroadcastChannel, mantendo 100% de acesso Web.
 */
import { THEMES, applyStudioThemeToDom, loadSavedThemePalette, saveThemePalette } from '../../core/themes/themes.js';
import { createSayrSyncBridge } from '../../core/hub/sayrSyncBridge.js';
import { SAYR_STUDIO_URLS, buildStudioDeepLinkHash } from '../../core/hub/sayrUrlCodec.js';
import { applyRuntimeProfileToDom } from '../../core/ui/runtimeProfile.js';
import { initSayrTermPopover } from '../../core/ui/termPopover.js';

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
  { q: 0, label: 'C' },
  { q: 2, label: 'C#' },
  { q: 4, label: 'D' },
  { q: 6, label: 'Eb' },
  { q: 8, label: 'E' },
  { q: 10, label: 'F' },
  { q: 12, label: 'F#' },
  { q: 14, label: 'G' },
  { q: 16, label: 'Ab' },
  { q: 18, label: 'A' },
  { q: 20, label: 'Bb' },
  { q: 22, label: 'B' }
]);

const state = {
  layout: 'trio',
  themeId: loadSavedThemePalette() || 'baghdad_night',
  archId: 'fluid',
  lang: 'pt',
  entityId: 'rast',
  rootQ: 0,
  bpm: 108,
  a4Hz: 440,
  panes: ['oud', 'melograph', 'iqa']
};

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
  onPeersChange: (peers) => {
    const el = document.getElementById('desk-sync-status');
    if (el) {
      el.textContent = `Sync: ${Array.isArray(peers) ? peers.length : 0} estúdio(s)`;
    }
  }
});

function broadcastMasterState() {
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
    lessonId: 'desktop_workbench',
    lessonTitle: `Maqam ${state.entityId}`,
    ...payload
  });
}

function applyTheme() {
  applyStudioThemeToDom(state.themeId, state.archId);
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  saveThemePalette(state.themeId);
}

function renderPanes(forceReload = false) {
  const grid = document.getElementById('desk-grid');
  if (grid) grid.dataset.layout = state.layout;

  const visibleCount = state.layout === 'focus' ? 1 : (state.layout === 'dual' ? 2 : 3);

  for (let i = 0; i < 3; i += 1) {
    const paneEl = document.getElementById(`desk-pane-${i}`);
    const frameEl = /** @type {HTMLIFrameElement | null} */ (document.getElementById(`desk-frame-${i}`));
    const popoutEl = /** @type {HTMLAnchorElement | null} */ (document.getElementById(`desk-popout-${i}`));
    const selEl = /** @type {HTMLSelectElement | null} */ (document.getElementById(`desk-sel-pane-${i}`));
    if (!paneEl || !frameEl) continue;

    const show = i < visibleCount;
    paneEl.hidden = !show;
    const studioId = state.panes[i];
    if (selEl) selEl.value = studioId;
    const targetUrl = buildPaneUrl(studioId);
    if (popoutEl) popoutEl.href = targetUrl;

    if (show && (forceReload || frameEl.dataset.loadedStudio !== studioId)) {
      frameEl.dataset.loadedStudio = studioId;
      frameEl.src = targetUrl;
    }
  }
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

  badges.forEach((b) => {
    const span = document.createElement('span');
    span.className = `desk-cap-pill${b.ok ? ' is-ok' : ''}`;
    span.textContent = b.label;
    list.appendChild(span);
  });
}

function populateSelects() {
  const selMaqam = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-maqam'));
  const selRoot = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-root'));
  const selTheme = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-theme'));
  const selLang = /** @type {HTMLSelectElement | null} */ (document.getElementById('desk-sel-lang'));
  const inpBpm = /** @type {HTMLInputElement | null} */ (document.getElementById('desk-inp-bpm'));

  if (selMaqam) {
    MAQAM_OPTIONS.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      selMaqam.appendChild(opt);
    });
    selMaqam.value = state.entityId;
    selMaqam.addEventListener('change', () => {
      state.entityId = selMaqam.value;
      broadcastMasterState();
    });
  }

  if (selRoot) {
    ROOT_OPTIONS.forEach((r) => {
      const opt = document.createElement('option');
      opt.value = String(r.q);
      opt.textContent = r.label;
      selRoot.appendChild(opt);
    });
    selRoot.value = String(state.rootQ);
    selRoot.addEventListener('change', () => {
      state.rootQ = Number(selRoot.value) || 0;
      broadcastMasterState();
    });
  }

  if (selTheme) {
    THEMES.forEach((th) => {
      const opt = document.createElement('option');
      opt.value = th.id;
      opt.textContent = th.name;
      selTheme.appendChild(opt);
    });
    selTheme.value = state.themeId;
    selTheme.addEventListener('change', () => {
      state.themeId = selTheme.value;
      applyTheme();
      broadcastMasterState();
    });
  }

  if (selLang) {
    selLang.value = state.lang;
    selLang.addEventListener('change', () => {
      state.lang = selLang.value;
      applyTheme();
      broadcastMasterState();
    });
  }

  if (inpBpm) {
    inpBpm.value = String(state.bpm);
    inpBpm.addEventListener('change', () => {
      state.bpm = Math.max(40, Math.min(220, Math.round(Number(inpBpm.value) || 108)));
      inpBpm.value = String(state.bpm);
      broadcastMasterState();
    });
  }

  for (let i = 0; i < 3; i += 1) {
    const sel = /** @type {HTMLSelectElement | null} */ (document.getElementById(`desk-sel-pane-${i}`));
    if (!sel) continue;
    STUDIO_LIST.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.label;
      sel.appendChild(opt);
    });
    sel.value = state.panes[i];
    sel.addEventListener('change', () => {
      state.panes[i] = sel.value;
      renderPanes(false);
    });
  }

  document.querySelectorAll('[data-desk-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-desk-layout') || 'trio';
      state.layout = next;
      document.querySelectorAll('[data-desk-layout]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-desk-layout') === next);
      });
      renderPanes(false);
    });
  });
}

applyTheme();
populateSelects();
renderCapabilities();
renderPanes(true);
initSayrTermPopover({ getLang: () => state.lang });
