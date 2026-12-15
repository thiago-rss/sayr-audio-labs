// @ts-check
/**
 * portal.js — Controlador do Portal Vitrine Sayr Audio Labs (100% DOM API, 16 Temas × 4 Arquiteturas × 6 Idiomas)
 */
import {
  THEMES,
  ARCHITECTURES,
  applyStudioThemeToDom,
  loadSavedThemePalette,
  saveThemePalette,
  normalizeShapeId
} from '../../core/themes/themes.js';
import {
  SAYR_STUDIOS,
  PORTAL_MAQAMAT,
  PORTAL_ROOTS,
  PORTAL_TEMPERAMENTS,
  VALID_LANG_IDS,
  buildPortalStudioUrls,
  parsePortalSessionHash
} from '../../core/hub/studioRegistry.js';
import { createSayrSyncBridge } from '../../core/hub/sayrSyncBridge.js';
import { getPortalCopy } from './portalI18n.js';
import { inspectSayrpackForPortal } from './packRouter.js';

const STORAGE_LANG = 'sayr_portal_lang_v1';
const STORAGE_ARCH = 'sayr_portal_arch_v1';
const SVG_NS = 'http://www.w3.org/2000/svg';

let applyingRemoteSync = false;
/** @type {ReturnType<typeof createSayrSyncBridge> | null} */
let portalSyncBridge = null;

const state = {
  lang: 'pt',
  themeId: 'damascus_oud',
  archId: 'fluid',
  entityId: 'rast',
  rootQ: 0,
  a4Hz: 440,
  temperamentId: 'arabic_24tet',
  /** @type {any} */
  inspectedPack: null,
  packError: false
};

function safeReadStorage(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function mkEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function createSayrMedallionSvg(accent) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('width', '40');
  svg.setAttribute('height', '40');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('portal-medallion');

  const outer = document.createElementNS(SVG_NS, 'polygon');
  outer.setAttribute('points', '24,3 38.8,9.2 45,24 38.8,38.8 24,45 9.2,38.8 3,24 9.2,9.2');
  outer.setAttribute('fill', 'none');
  outer.setAttribute('stroke', accent || 'currentColor');
  outer.setAttribute('stroke-width', '2.2');

  const inner = document.createElementNS(SVG_NS, 'circle');
  inner.setAttribute('cx', '24');
  inner.setAttribute('cy', '24');
  inner.setAttribute('r', '10');
  inner.setAttribute('fill', 'none');
  inner.setAttribute('stroke', accent || 'currentColor');
  inner.setAttribute('stroke-width', '1.8');

  const wave = document.createElementNS(SVG_NS, 'path');
  wave.setAttribute('d', 'M14 24 Q19 16 24 24 T34 24');
  wave.setAttribute('fill', 'none');
  wave.setAttribute('stroke', accent || 'currentColor');
  wave.setAttribute('stroke-width', '2.2');
  wave.setAttribute('stroke-linecap', 'round');

  svg.append(outer, inner, wave);
  return svg;
}


function createStudioEmblemSvg(studioId) {
  const wrap = mkEl('span', 'portal-studio-emblem');
  wrap.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const add = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    svg.append(el);
  };
  if (studioId === 'oud') {
    add('path', { d: 'M12 20c-4 0-6.5-2.6-6.5-6.2 0-2.8 1.8-5.1 4.2-6.4L12 3l2.3 4.4c2.4 1.3 4.2 3.6 4.2 6.4 0 3.6-2.5 6.2-6.5 6.2Z' });
    add('circle', { cx: 12, cy: 13.5, r: 2.2 });
  } else if (studioId === 'melograph') {
    add('path', { d: 'M3 13c2.5-5 4.5-5 7 0s4.5 5 7 0 2.5-3 4-3' });
    add('circle', { cx: 12, cy: 12, r: 9, 'stroke-opacity': '0.35' });
  } else if (studioId === 'fretlab') {
    add('rect', { x: 4, y: 4, width: 16, height: 16, rx: 2 });
    add('line', { x1: 9, y1: 4, x2: 9, y2: 20 });
    add('line', { x1: 15, y1: 4, x2: 15, y2: 20 });
    add('line', { x1: 4, y1: 10, x2: 20, y2: 10 });
    add('line', { x1: 4, y1: 15, x2: 20, y2: 15 });
  } else {
    add('rect', { x: 3, y: 6, width: 18, height: 12, rx: 2 });
    add('line', { x1: 8, y1: 6, x2: 8, y2: 18 });
    add('line', { x1: 12, y1: 6, x2: 12, y2: 18 });
    add('line', { x1: 16, y1: 6, x2: 16, y2: 18 });
    add('rect', { x: 6.7, y: 6, width: 2.6, height: 7, fill: 'currentColor', stroke: 'none' });
    add('rect', { x: 14.7, y: 6, width: 2.6, height: 7, fill: 'currentColor', stroke: 'none' });
  }
  wrap.append(svg);
  return wrap;
}

function syncPortalCssVars(themeObj) {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const pick = (...names) => {
    for (const n of names) {
      const v = cs.getPropertyValue(n).trim();
      if (v) return v;
    }
    return '';
  };
  const isLight = themeObj?.mode === 'light' || themeObj?.isLight === true;
  const bg = pick('--bg-app', '--bg-deep', '--bg-primary', '--bg-canvas') || (isLight ? '#f4efe6' : '#12100d');
  const surface = pick('--bg-panel', '--bg-card', '--bg-surface', '--surface-elevated') || (isLight ? '#fcf9f2' : '#1b1713');
  const text = pick('--text-main', '--text-primary', '--fg-main') || (isLight ? '#1f1a14' : '#f3ebe0');
  const muted = pick('--text-secondary', '--text-muted', '--fg-muted') || (isLight ? '#574c3e' : '#b7aa97');
  const accent = pick('--accent-gold', '--accent-primary', '--accent') || (themeObj?.swatch?.[1] || '#d4a654');
  const border = pick('--border-subtle', '--border-color', '--line-subtle') || (isLight ? 'rgba(31,26,20,0.16)' : 'rgba(243,235,224,0.16)');

  root.style.setProperty('--portal-bg', bg);
  root.style.setProperty('--portal-surface', surface);
  root.style.setProperty('--portal-text', text);
  root.style.setProperty('--portal-muted', muted);
  root.style.setProperty('--portal-accent', accent);
  root.style.setProperty('--portal-border', border);
  root.dataset.portalMode = isLight ? 'light' : 'dark';
}

function applyVisualState() {
  const applied = applyStudioThemeToDom(state.themeId, state.archId);
  state.archId = normalizeShapeId(state.archId);
  document.documentElement.dataset.shape = state.archId;
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  syncPortalCssVars(applied);
  saveThemePalette(state.themeId);
  safeWriteStorage(STORAGE_ARCH, state.archId);
  safeWriteStorage(STORAGE_LANG, state.lang);
}

function updateStudioLinks() {
  const urls = buildPortalStudioUrls({
    entityId: state.entityId,
    rootQ: state.rootQ,
    a4Hz: state.a4Hz,
    lang: state.lang,
    themeId: state.themeId,
    archId: state.archId,
    temperamentId: state.temperamentId
  });
  for (const [id, url] of Object.entries(urls)) {
    const link = document.getElementById('studio-link-' + id);
    if (link instanceof HTMLAnchorElement) {
      link.href = url;
    }
  }
  if (!applyingRemoteSync && portalSyncBridge) {
    portalSyncBridge.publishContext({
      themeId: state.themeId,
      archId: state.archId,
      lang: state.lang,
      a4Hz: state.a4Hz,
      rootQ: state.rootQ,
      entityId: state.entityId,
      temperamentId: state.temperamentId
    });
  }
  return urls;
}

function renderPackResult() {
  const box = document.getElementById('pack-result');
  if (!box) return;
  const c = getPortalCopy(state.lang);

  if (state.packError) {
    box.replaceChildren(mkEl('p', 'portal-pack-warn', c.packInvalid));
    return;
  }
  if (!state.inspectedPack) {
    box.replaceChildren(mkEl('p', 'portal-muted', c.packEmpty));
    return;
  }

  const p = state.inspectedPack;
  const kindLabel = p.kind === 'teacher-assignment'
    ? c.packKindAssignment
    : p.kind === 'student-report'
      ? c.packKindReport
      : c.packKindSession;

  const wrap = mkEl('div', 'portal-pack-summary');
  const head = mkEl('div', 'portal-pack-head');
  head.append(
    mkEl('span', 'portal-badge', kindLabel),
    mkEl('strong', '', p.title)
  );
  if (p.author) head.append(mkEl('span', 'portal-muted', '· ' + p.author));
  if (p.scorePct !== null) head.append(mkEl('code', 'portal-code', p.scorePct + '% (' + p.stepsSummary + ')'));
  wrap.append(head);

  if (p.notes) {
    wrap.append(mkEl('p', 'portal-pack-notes', p.notes));
  }

  const urls = buildPortalStudioUrls({
    entityId: p.context.entityId,
    rootQ: p.context.rootQ,
    a4Hz: p.context.a4Hz,
    lang: state.lang,
    themeId: state.themeId,
    archId: state.archId,
    temperamentId: p.context.temperamentId || state.temperamentId
  });

  const actions = mkEl('div', 'portal-pack-actions');
  actions.append(mkEl('span', 'portal-muted', c.packOpenIn + ':'));
  for (const studio of SAYR_STUDIOS.filter((s) => s.status === 'live')) {
    const a = document.createElement('a');
    a.className = 'portal-btn' + (studio.id === p.recommendedStudio ? ' is-primary' : '');
    a.href = urls[studio.id];
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = studio.name;
    actions.append(a);
  }
  wrap.append(actions);
  box.replaceChildren(wrap);
}

function renderAll() {
  applyVisualState();
  const c = getPortalCopy(state.lang);
  const urls = buildPortalStudioUrls({
    entityId: state.entityId,
    rootQ: state.rootQ,
    a4Hz: state.a4Hz,
    lang: state.lang,
    themeId: state.themeId,
    archId: state.archId,
    temperamentId: state.temperamentId
  });

  // Cabeçalho & Marca
  const brandSlot = document.getElementById('brand-medallion-slot');
  if (brandSlot) {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--portal-accent').trim();
    brandSlot.replaceChildren(createSayrMedallionSvg(accent));
  }

  const setText = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };
  setText('portal-kicker', c.kicker);
  setText('portal-title', c.title);
  setText('portal-subtitle', c.subtitle);
  setText('session-heading', c.sessionHeading);
  setText('session-hint', c.sessionHint);
  setText('lbl-maqam', c.lblMaqam);
  setText('lbl-root', c.lblRoot);
  setText('lbl-a4', c.lblA4);
  setText('lbl-temp', c.lblTemp);
  setText('lbl-theme', c.lblTheme);
  setText('lbl-arch', c.lblArch);
  setText('lbl-lang', c.lblLang);
  setText('studios-heading', c.studiosHeading);
  setText('pack-heading', c.packHeading);
  setText('pack-hint', c.packHint);
  setText('pack-btn-label', c.packBtn);
  setText('portal-footer-note', c.footerNote);
  setText('btn-copy-session', c.copySessionBtn);

  // Pílulas de Idioma
  const langRow = document.getElementById('portal-lang-row');
  if (langRow) {
    const frag = document.createDocumentFragment();
    VALID_LANG_IDS.forEach((lg) => {
      const btn = mkEl('button', 'portal-chip' + (lg === state.lang ? ' is-active' : ''), lg.toUpperCase());
      btn.type = 'button';
      btn.dataset.lang = lg;
      btn.setAttribute('aria-pressed', String(lg === state.lang));
      btn.addEventListener('click', () => {
        state.lang = lg;
        renderAll();
      });
      frag.append(btn);
    });
    langRow.replaceChildren(frag);
  }

  // Pílulas de Arquitetura
  const archRow = document.getElementById('portal-arch-row');
  if (archRow) {
    const frag = document.createDocumentFragment();
    ARCHITECTURES.forEach((a) => {
      const lbl = state.lang === 'pt' ? a.labelPt : a.labelEn;
      const btn = mkEl('button', 'portal-chip' + (a.id === state.archId ? ' is-active' : ''), lbl);
      btn.type = 'button';
      btn.dataset.arch = a.id;
      btn.setAttribute('aria-pressed', String(a.id === state.archId));
      btn.addEventListener('click', () => {
        state.archId = a.id;
        renderAll();
      });
      frag.append(btn);
    });
    archRow.replaceChildren(frag);
  }

  // Galeria dos 16 temas
  const themeGrid = document.getElementById('portal-theme-grid');
  if (themeGrid) {
    const frag = document.createDocumentFragment();
    THEMES.forEach((t) => {
      const btn = mkEl('button', 'portal-swatch' + (t.id === state.themeId ? ' is-active' : ''));
      btn.type = 'button';
      btn.dataset.themeId = t.id;
      btn.title = t.name || t.labelPt || t.id;
      btn.setAttribute('aria-pressed', String(t.id === state.themeId));
      const dot = mkEl('span', 'portal-swatch-dot');
      const sw = Array.isArray(t.swatch) ? t.swatch : [];
      if (sw[0]) dot.style.background = sw[0];
      if (sw[1]) dot.style.borderColor = sw[1];
      const lbl = mkEl('span', 'portal-swatch-name', t.labelPt || t.name || t.id);
      btn.append(dot, lbl);
      btn.addEventListener('click', () => {
        state.themeId = t.id;
        renderAll();
      });
      frag.append(btn);
    });
    themeGrid.replaceChildren(frag);
  }

  // Cards dos Estúdios
  const studioGrid = document.getElementById('portal-studios-grid');
  if (studioGrid) {
    const descMap = {
      oud: c.oudDesc,
      melograph: c.meloDesc,
      fretlab: c.fretDesc,
      microlab: c.microDesc
    };
    const frag = document.createDocumentFragment();
    SAYR_STUDIOS.forEach((st) => {
      const card = mkEl('article', 'portal-studio-card' + (st.status === 'roadmap' ? ' is-roadmap' : ''));
      const top = mkEl('div', 'portal-card-top');
      const ident = mkEl('div', 'portal-card-identity');
      ident.append(createStudioEmblemSvg(st.id), mkEl('h3', '', st.name));
      top.append(
        ident,
        mkEl('span', 'portal-badge' + (st.status === 'live' ? ' is-live' : ''), (st.version ? 'v' + st.version + ' · ' : '') + (st.status === 'live' ? c.liveBadge : (st.id === 'microlab' ? c.nextBadge : c.roadmapBadge)))
      );
      const desc = mkEl('p', 'portal-card-desc', descMap[st.id] || '');
      const caps = mkEl('div', 'portal-caps');
      st.capabilities.forEach((cap) => caps.append(mkEl('span', 'portal-cap-pill', cap)));

      const foot = mkEl('div', 'portal-card-foot');
      if (st.status === 'live') {
        const a = document.createElement('a');
        a.id = 'studio-link-' + st.id;
        a.className = 'portal-btn is-primary';
        a.href = urls[st.id];
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = c.openStudio;
        foot.append(a);
      } else {
        const span = mkEl('span', 'portal-muted', st.id === 'microlab' ? c.nextBadge : c.roadmapBadge);
        foot.append(span);
      }

      card.append(top, desc, caps, foot);
      frag.append(card);
    });
    studioGrid.replaceChildren(frag);
  }

  if (!applyingRemoteSync && portalSyncBridge) {
    portalSyncBridge.publishContext({
      themeId: state.themeId,
      archId: state.archId,
      lang: state.lang,
      a4Hz: state.a4Hz,
      rootQ: state.rootQ,
      entityId: state.entityId,
      temperamentId: state.temperamentId
    });
  }
  renderPackResult();
}

function hydrateSelectors() {
  const selMaqam = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-maqam'));
  if (selMaqam) {
    PORTAL_MAQAMAT.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      selMaqam.append(opt);
    });
    selMaqam.value = state.entityId;
    selMaqam.addEventListener('change', () => {
      state.entityId = selMaqam.value;
      const found = PORTAL_MAQAMAT.find((m) => m.id === state.entityId);
      if (found) {
        state.rootQ = found.rootQ;
        const selRoot = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-root'));
        if (selRoot) selRoot.value = String(state.rootQ);
      }
      updateStudioLinks();
    });
  }

  const selRoot = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-root'));
  if (selRoot) {
    PORTAL_ROOTS.forEach((r) => {
      const opt = document.createElement('option');
      opt.value = String(r.q);
      opt.textContent = r.label;
      selRoot.append(opt);
    });
    selRoot.value = String(state.rootQ);
    selRoot.addEventListener('change', () => {
      state.rootQ = Number(selRoot.value) || 0;
      updateStudioLinks();
    });
  }

  const selA4 = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-a4'));
  if (selA4) {
    [415, 432, 440, 442].forEach((hz) => {
      const opt = document.createElement('option');
      opt.value = String(hz);
      opt.textContent = hz + ' Hz';
      selA4.append(opt);
    });
    selA4.value = String(state.a4Hz);
    selA4.addEventListener('change', () => {
      state.a4Hz = Number(selA4.value) || 440;
      updateStudioLinks();
    });
  }

  const selTemp = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-temp'));
  if (selTemp) {
    PORTAL_TEMPERAMENTS.forEach((tp) => {
      const opt = document.createElement('option');
      opt.value = tp.id;
      opt.textContent = tp.label;
      selTemp.append(opt);
    });
    selTemp.value = state.temperamentId;
    selTemp.addEventListener('change', () => {
      state.temperamentId = selTemp.value;
      updateStudioLinks();
    });
  }

  const btnCopySession = document.getElementById('btn-copy-session');
  if (btnCopySession) {
    btnCopySession.addEventListener('click', async () => {
      const urls = updateStudioLinks();
      const shareHash = urls.melograph.slice(urls.melograph.indexOf('#s='));
      const fullUrl = window.location.origin + window.location.pathname + shareHash;
      try {
        await navigator.clipboard.writeText(fullUrl);
      } catch {}
      const c = getPortalCopy(state.lang);
      btnCopySession.textContent = c.copySessionCopied;
      setTimeout(() => {
        btnCopySession.textContent = getPortalCopy(state.lang).copySessionBtn;
      }, 2000);
    });
  }

  const inpPack = /** @type {HTMLInputElement | null} */ (document.getElementById('inp-portal-pack'));
  if (inpPack) {
    inpPack.addEventListener('change', async () => {
      const file = inpPack.files?.[0];
      inpPack.value = '';
      if (!file) return;
      const text = await file.text();
      const res = inspectSayrpackForPortal(text);
      if (!res.ok) {
        state.inspectedPack = null;
        state.packError = true;
      } else {
        state.inspectedPack = res;
        state.packError = false;
      }
      renderPackResult();
    });
  }
}

function initPortal() {
  state.themeId = loadSavedThemePalette('dark') || 'damascus_oud';
  const savedLang = safeReadStorage(STORAGE_LANG, 'pt');
  state.lang = VALID_LANG_IDS.includes(savedLang) ? savedLang : 'pt';
  state.archId = normalizeShapeId(safeReadStorage(STORAGE_ARCH, 'fluid'));

  const hashState = parsePortalSessionHash(window.location.hash || '');
  if (hashState) {
    if (hashState.entityId) state.entityId = hashState.entityId;
    if (hashState.rootQ !== null) state.rootQ = hashState.rootQ;
    if (hashState.a4Hz !== null) state.a4Hz = hashState.a4Hz;
    if (hashState.temperamentId) state.temperamentId = hashState.temperamentId;
    if (hashState.lang) state.lang = hashState.lang;
    if (hashState.themeId && THEMES.some((t) => t.id === hashState.themeId)) state.themeId = hashState.themeId;
    if (hashState.archId) state.archId = hashState.archId;
  }

  portalSyncBridge = createSayrSyncBridge({
    appId: 'portal',
    onContextPatch: (patch) => {
      if (!patch || applyingRemoteSync) return;
      applyingRemoteSync = true;
      try {
        if (patch.lang && VALID_LANG_IDS.includes(patch.lang)) state.lang = patch.lang;
        if (patch.themeId && THEMES.some((t) => t.id === patch.themeId)) state.themeId = patch.themeId;
        if (patch.archId) state.archId = normalizeShapeId(patch.archId);
        if (Number.isFinite(patch.a4Hz)) state.a4Hz = patch.a4Hz;
        if (Number.isFinite(patch.rootQ) && PORTAL_ROOTS.some((r) => r.q === patch.rootQ)) state.rootQ = patch.rootQ;
        if (patch.entityId && PORTAL_MAQAMAT.some((m) => m.id === patch.entityId)) state.entityId = patch.entityId;
        if (patch.temperamentId && PORTAL_TEMPERAMENTS.some((tp) => tp.id === patch.temperamentId)) state.temperamentId = patch.temperamentId;
        const selM = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-maqam'));
        const selR = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-root'));
        const selA = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-a4'));
        const selT = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-temp'));
        if (selM) selM.value = state.entityId;
        if (selR) selR.value = String(state.rootQ);
        if (selA) selA.value = String(state.a4Hz);
        if (selT) selT.value = state.temperamentId;
        renderAll();
      } finally {
        applyingRemoteSync = false;
      }
    }
  });
  window.addEventListener('pagehide', () => portalSyncBridge?.close(), { once: true });

  const btnApp = document.getElementById('btn-appearance-popover');
  const popApp = document.getElementById('appearance-popover');
  if (btnApp && popApp) {
    const closePop = () => {
      popApp.hidden = true;
      btnApp.setAttribute('aria-expanded', 'false');
    };
    btnApp.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willOpen = popApp.hidden;
      popApp.hidden = !willOpen;
      btnApp.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', (ev) => {
      if (!popApp.hidden && !popApp.contains(/** @type {Node} */ (ev.target)) && ev.target !== btnApp) {
        closePop();
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !popApp.hidden) closePop();
    });
  }

  hydrateSelectors();
  renderAll();

  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (typeof document !== 'undefined') {
  initPortal();
}
