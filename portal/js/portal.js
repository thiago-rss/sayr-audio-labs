import { applyRuntimeProfileToDom } from '../../core/ui/runtimeProfile.js';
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
import { createPortalHeroGraphicSvg } from './portalMotifs.js';
import { inspectSayrpackForPortal } from './packRouter.js';
import { createPackLibraryView } from './packLibraryView.js';
import { createPackBuilderView } from './packBuilderView.js';
import { createPortalWorkbench } from './portalWorkbench.js';
import { initSayrTermPopover } from '../../core/ui/termPopover.js';

const STORAGE_LANG = 'sayr_portal_lang_v1';
const STORAGE_ARCH = 'sayr_portal_arch_v1';
const SVG_NS = 'http://www.w3.org/2000/svg';

let applyingRemoteSync = false;
/** @type {ReturnType<typeof createSayrSyncBridge> | null} */
let portalSyncBridge = null;
/** @type {ReturnType<typeof createPortalWorkbench> | null} */
let workbench = null;
/** @type {ReturnType<typeof createPackLibraryView> | null} */
let packLibraryView = null;
/** @type {ReturnType<typeof createPackBuilderView> | null} */
let packBuilderView = null;

const state = {
  lang: 'pt',
  themeId: 'damascus_oud',
  archId: 'fluid',
  entityId: 'rast',
  rootQ: 0,
  a4Hz: 440,
  temperamentId: 'arabic_24tet',
  journeyId: 'all',
  /** @type {any} */
  inspectedPack: null,
  packError: false,
  lastPackRaw: ''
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
  outer.setAttribute('points', '16.5,5 31.5,5 43,16.5 43,31.5 31.5,43 16.5,43 5,31.5 5,16.5');
  outer.setAttribute('fill', 'none');
  outer.setAttribute('stroke', accent || 'var(--portal-accent, #d9a657)');
  outer.setAttribute('stroke-width', '3.2');
  outer.setAttribute('stroke-linejoin', 'round');

  const wave = document.createElementNS(SVG_NS, 'path');
  wave.setAttribute('d', 'M13.5 25 C16.8 14.5, 22.2 14.5, 24 24 C25.8 33.5, 31.2 33.5, 34.5 23');
  wave.setAttribute('fill', 'none');
  wave.setAttribute('stroke', 'var(--portal-text, currentColor)');
  wave.setAttribute('stroke-width', '3.4');
  wave.setAttribute('stroke-linecap', 'round');

  svg.append(outer, wave);
  return svg;
}



function createArchGlyphSvg(archId) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', 'portal-arch-glyph');
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    svg.append(el);
  };
  if (archId === 'fluid') {
    add('rect', { x: 2, y: 3, width: 12, height: 10, rx: 5 });
  } else if (archId === 'faceted') {
    add('polygon', { points: '5,2 11,2 14,5 14,11 11,14 5,14 2,11 2,5' });
  } else if (archId === 'editorial') {
    add('rect', { x: 2, y: 2.5, width: 12, height: 11, rx: 2 });
    add('rect', { x: 4.2, y: 4.7, width: 7.6, height: 6.6, rx: 1, 'stroke-opacity': '0.65' });
  } else {
    add('rect', { x: 2.5, y: 2.5, width: 11, height: 11, rx: 1 });
    add('line', { x1: 5, y1: 2.5, x2: 5, y2: 13.5, 'stroke-width': '2.2' });
  }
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
  } else if (studioId === 'iqa') {
    add('circle', { cx: 12, cy: 12, r: 8.5 });
    add('circle', { cx: 12, cy: 3.5, r: 1.7, fill: 'currentColor', stroke: 'none' });
    add('circle', { cx: 20.5, cy: 12, r: 1.5, fill: 'currentColor', stroke: 'none' });
    add('circle', { cx: 12, cy: 20.5, r: 1.7, fill: 'currentColor', stroke: 'none' });
    add('circle', { cx: 3.5, cy: 12, r: 1.3, fill: 'currentColor', stroke: 'none' });
    add('line', { x1: 12, y1: 12, x2: 12, y2: 5.5 });
  } else if (studioId === 'basslab') {
    add('circle', { cx: 8, cy: 8.5, r: 2.2, fill: 'currentColor', stroke: 'none' });
    add('path', { d: 'M8 6.5 C15 4, 18.5 9.5, 14.5 16 C12.5 19, 9.5 20.5, 6 21.5' });
    add('circle', { cx: 19, cy: 7.5, r: 1.3, fill: 'currentColor', stroke: 'none' });
    add('circle', { cx: 19, cy: 12.5, r: 1.3, fill: 'currentColor', stroke: 'none' });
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
  const isLight = themeObj?.mode === 'light' || themeObj?.isLight === true;
  const sw = Array.isArray(themeObj?.swatch) ? themeObj.swatch : [];
  const bg = themeObj?.bgPrimary || sw[0] || (isLight ? '#f6f1e7' : '#110e0b');
  const panel = themeObj?.bgPanel || (isLight ? '#fdfaf3' : '#191511');
  const text = themeObj?.textPrimary || (isLight ? '#1f1a14' : '#f2eadf');
  const muted = themeObj?.textMuted || (isLight ? '#5a4f42' : '#bfb3a3');
  const accent = themeObj?.accentGold || sw[1] || (isLight ? '#9c6b1c' : '#dfb86c');
  const accent2 = themeObj?.accentMicro || sw[2] || (isLight ? '#78489c' : '#c8a3de');
  const accent3 = themeObj?.accentCompare || (isLight ? '#1e6b99' : '#7bb8de');
  const border = isLight ? 'rgba(31, 26, 20, 0.16)' : 'rgba(242, 234, 223, 0.15)';

  root.style.setProperty('--portal-bg', bg);
  root.style.setProperty('--portal-surface', 'color-mix(in srgb, ' + panel + ' 82%, transparent)');
  root.style.setProperty('--portal-surface-solid', panel);
  root.style.setProperty('--portal-text', text);
  root.style.setProperty('--portal-muted', muted);
  root.style.setProperty('--portal-accent', accent);
  root.style.setProperty('--portal-accent-2', accent2);
  root.style.setProperty('--portal-accent-3', accent3);
  root.style.setProperty('--portal-border', border);
  root.dataset.portalMode = isLight ? 'light' : 'dark';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', bg);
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

function updateSessionSummaryPill() {
  const pill = document.getElementById('session-pill-summary');
  if (!pill) return;
  const m = PORTAL_MAQAMAT.find((x) => x.id === state.entityId);
  const r = PORTAL_ROOTS.find((x) => x.q === state.rootQ);
  const mName = m ? m.label.replace(/^Maqam\s+/, '') : state.entityId;
  const rName = r ? r.label.split(' ')[0] : 'C';
  pill.textContent = mName + ' · ' + rName + ' · ' + state.a4Hz + ' Hz';
  const heroRes = document.getElementById('hero-resonance-text');
  if (heroRes) {
    const tp = PORTAL_TEMPERAMENTS.find((x) => x.id === state.temperamentId);
    const tpShort = tp ? tp.label.split(' ')[0] : '24-TET';
    heroRes.textContent = mName + ' · ' + rName + ' · ' + state.a4Hz + ' Hz · ' + tpShort;
  }
}

function showPortalToast(msg) {
  const el = document.getElementById('portal-toast');
  if (!el || !msg) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(/** @type {any} */ (el)._t);
  /** @type {any} */ (el)._t = setTimeout(() => { el.hidden = true; }, 2200);
}

function renderHelpModalTab(tabId) {
  const body = document.getElementById('portal-help-body');
  if (!body) return;
  document.querySelectorAll('[data-help-tab]').forEach((b) => {
    const on = b.getAttribute('data-help-tab') === tabId;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  const frag = document.createDocumentFragment();
  const addItem = (title, desc) => {
    const box = mkEl('div', 'portal-help-item');
    box.append(mkEl('strong', '', title), mkEl('p', '', desc));
    frag.append(box);
  };
  if (tabId === 'manual') {
    addItem('1. Escolha um Estúdio da Suíte', 'Oud Visualizer (braço 24-TET/53-TET), Sayr Melograph (afinação óptica + Física Sonora), Sayr FretLab (cordas trasteadas 4–8c) e Sayr MicroLab (teclados microtonais, 32-TET e Tonnetz).');
    addItem('2. Sessão Sincronizada (#s=...)', 'Abra o botão Sessão na barra superior para escolher Maqam, Tônica, A4 e Temperamento. Todos os links dos estúdios herdam esse contexto automaticamente.');
    addItem('3. Sincronia ao Vivo entre Abas', 'Com dois ou mais estúdios abertos no mesmo navegador, tema, idioma, A4, tônica e notas tocam em sincronia via BroadcastChannel anti-eco.');
    addItem('4. Modo Professor (.sayrpack)', 'Use o Inspetor .sayrpack para validar tarefas de professor ou relatórios de aluno e abrir diretamente no estúdio recomendado.');
  } else if (tabId === 'legends') {
    addItem('Ativo · PWA Offline', 'O estúdio funciona 100% localmente no navegador após o primeiro carregamento, sem telemetria e com CSP estrita.');
    addItem('Sessão #s=...', 'Payload Base64URL sanitizado que transporta Maqam, Tônica, A4, Temperamento, Tema, Arquitetura e Idioma entre estúdios.');
    addItem('16 Temas WCAG × 4 Arquiteturas', '8 paletas escuras e 8 claras com contraste AA/AAA combináveis com geometria Fluido, Facetado, Editorial ou Monolito.');
    addItem('Modo Daltonismo', 'Ativa contornos de foco explícitos e sublinhado nos estados ativos para independência de cor.');
  } else {
    addItem('Atalho S', 'Abre ou recolhe a gaveta de Sessão Sincronizada (#s=...).');
    addItem('Atalho T', 'Abre o seletor flutuante de 16 Temas WCAG e 4 Arquiteturas.');
    addItem('Atalho ?', 'Abre este modal de Manual, Legendas e Atalhos.');
    addItem('Tecla Esc', 'Fecha qualquer popover ou modal aberto instantaneamente.');
  }
  body.replaceChildren(frag);
}

function openHelpModal(tabId = 'manual') {
  const modal = document.getElementById('portal-help-modal');
  if (!modal) return;
  renderHelpModalTab(tabId);
  modal.hidden = false;
  document.getElementById('btn-close-help-modal')?.focus();
}

function updateStudioLinks() {
  updateSessionSummaryPill();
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
  const heroGraphicSlot = document.getElementById('hero-graphic-slot');
  if (heroGraphicSlot) {
    heroGraphicSlot.replaceChildren(createPortalHeroGraphicSvg(state.themeId, state.archId));
  }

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
      const btn = mkEl('button', 'portal-chip portal-arch-chip' + (a.id === state.archId ? ' is-active' : ''));
      btn.type = 'button';
      btn.dataset.arch = a.id;
      btn.setAttribute('aria-pressed', String(a.id === state.archId));
      btn.append(createArchGlyphSvg(a.id), mkEl('span', '', lbl));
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
      const trio = mkEl('span', 'portal-swatch-trio');
      const sw = Array.isArray(t.swatches) && t.swatches.length ? t.swatches : (Array.isArray(t.swatch) ? t.swatch : []);
      const colors = [t.bgPrimary || sw[0] || '#110e0b', t.accentGold || sw[2] || '#dfb86c', t.accentMicro || sw[4] || '#c8a3de'];
      for (const hex of colors) {
        const d = mkEl('span', 'portal-swatch-dot');
        d.style.background = hex;
        d.style.borderColor = 'transparent';
        trio.append(d);
      }
      const lbl = mkEl('span', 'portal-swatch-name', t.labelPt || t.name || t.id);
      btn.append(trio, lbl);
      btn.addEventListener('click', () => {
        state.themeId = t.id;
        renderAll();
      });
      frag.append(btn);
    });
    themeGrid.replaceChildren(frag);
  }


  // Seletor de Jornada do Portal (ilumina estúdios relevantes sem quebrar a simetria 3+2)
  const journeyBar = document.getElementById('portal-journey-bar');
  const JOURNEYS = [
    { id: 'all', pt: 'Todos (6)', en: 'All (6)', studios: ['oud', 'melograph', 'fretlab', 'microlab', 'iqa', 'basslab'] },
    { id: 'strings', pt: 'Cordas & Maqam', en: 'Strings & Maqam', studios: ['oud', 'fretlab', 'basslab', 'melograph'] },
    { id: 'voice', pt: 'Voz & Afinação', en: 'Voice & Pitch', studios: ['melograph', 'oud', 'iqa'] },
    { id: 'keys', pt: 'Teclado & Ritmo', en: 'Keys & Rhythm', studios: ['microlab', 'iqa', 'basslab'] }
  ];
  const activeJourney = JOURNEYS.find((j) => j.id === state.journeyId) || JOURNEYS[0];
  if (journeyBar) {
    const jFrag = document.createDocumentFragment();
    for (const j of JOURNEYS) {
      const lbl = state.lang === 'pt' ? j.pt : j.en;
      const b = mkEl('button', 'portal-chip portal-journey-chip' + (j.id === activeJourney.id ? ' is-active' : ''), lbl);
      b.type = 'button';
      b.dataset.journey = j.id;
      b.setAttribute('aria-pressed', String(j.id === activeJourney.id));
      b.addEventListener('click', () => {
        state.journeyId = j.id;
        renderAll();
      });
      jFrag.append(b);
    }
    journeyBar.replaceChildren(jFrag);
  }

  // Os Seis Portais dos Estúdios (grade simétrica 3 × 2)
  const studioGrid = document.getElementById('portal-studios-grid');
  if (studioGrid) {
    const descMap = {
      oud: c.oudDesc,
      melograph: c.meloDesc,
      fretlab: c.fretDesc,
      microlab: c.microDesc,
      iqa: c.iqaDesc,
      basslab: c.bassDesc
    };
    const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI'];
    const frag = document.createDocumentFragment();
    SAYR_STUDIOS.forEach((st, idx) => {
      const card = mkEl('article', 'portal-studio-card portal-arch-card' + (st.status === 'roadmap' ? ' is-roadmap' : ''));
      card.dataset.studio = st.id;
      if (activeJourney.id !== 'all') {
        const matched = activeJourney.studios.includes(st.id);
        card.classList.toggle('is-journey-match', matched);
        card.classList.toggle('is-journey-dim', !matched);
      }
      const crown = mkEl('div', 'portal-arch-crown');
      crown.append(
        mkEl('span', 'portal-arch-numeral', romanNumerals[idx] || String(idx + 1)),
        createStudioEmblemSvg(st.id),
        mkEl('span', 'portal-arch-version', st.version ? 'v' + st.version : '')
      );
      const title = mkEl('h3', 'portal-arch-title', st.name);
      const desc = mkEl('p', 'portal-card-desc', descMap[st.id] || '');
      const caps = mkEl('div', 'portal-caps');
      st.capabilities.slice(0, 3).forEach((cap) => caps.append(mkEl('span', 'portal-cap-pill', cap)));

      const foot = mkEl('div', 'portal-card-foot');
      if (st.status === 'live') {
        const a = document.createElement('a');
        a.id = 'studio-link-' + st.id;
        a.className = 'portal-btn is-primary portal-arch-cta';
        a.href = urls[st.id];
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = c.openStudio;
        foot.append(a);
      } else {
        const span = mkEl('span', 'portal-muted', st.id === 'microlab' ? c.nextBadge : c.roadmapBadge);
        foot.append(span);
      }

      card.append(crown, title, desc, caps, foot);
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
  packLibraryView?.render();
  workbench?.render();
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
      const res = (state.lastPackRaw = String(text || ''), inspectSayrpackForPortal(text));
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
  window.addEventListener('pagehide', () => { workbench?.stopAudio?.(); portalSyncBridge?.close(); }, { once: true });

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

  const sessionDrawer = document.getElementById('session-drawer');
  const btnSession = document.getElementById('btn-session-toggle');
  const setSessionOpen = (open) => {
    if (!sessionDrawer || !btnSession) return;
    sessionDrawer.hidden = !open;
    btnSession.setAttribute('aria-expanded', String(open));
    btnSession.classList.toggle('is-active', open);
  };
  btnSession?.addEventListener('click', () => setSessionOpen(Boolean(sessionDrawer?.hidden)));
  document.getElementById('btn-hero-resonance')?.addEventListener('click', () => {
    setSessionOpen(true);
    sessionDrawer?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  document.getElementById('btn-close-session')?.addEventListener('click', () => setSessionOpen(false));
  document.getElementById('btn-hero-session')?.addEventListener('click', () => {
    setSessionOpen(true);
    sessionDrawer?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  const btnMenu = document.getElementById('btn-menu-popover');
  const popMenu = document.getElementById('menu-popover');
  const closeMenu = () => {
    if (popMenu) popMenu.hidden = true;
    btnMenu?.setAttribute('aria-expanded', 'false');
  };
  btnMenu?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (!popMenu) return;
    const willOpen = popMenu.hidden;
    popMenu.hidden = !willOpen;
    btnMenu.setAttribute('aria-expanded', String(willOpen));
  });
  document.addEventListener('click', (ev) => {
    if (popMenu && !popMenu.hidden && !popMenu.contains(/** @type {Node} */ (ev.target)) && ev.target !== btnMenu) {
      closeMenu();
    }
  });

  const CB_KEY = 'sayr_portal_colorblind_v1';
  let cbOn = safeReadStorage(CB_KEY, '0') === '1';
  const applyCb = () => {
    document.body.dataset.colorblind = cbOn ? '1' : '0';
    const b = document.getElementById('btn-menu-colorblind');
    if (b) {
      b.setAttribute('aria-pressed', String(cbOn));
      b.classList.toggle('is-active', cbOn);
    }
  };
  applyCb();
  document.getElementById('btn-menu-colorblind')?.addEventListener('click', () => {
    cbOn = !cbOn;
    safeWriteStorage(CB_KEY, cbOn ? '1' : '0');
    applyCb();
    showPortalToast(cbOn ? 'Modo Daltonismo ativado' : 'Modo Daltonismo desativado');
  });

  const helpModal = document.getElementById('portal-help-modal');
  const closeHelp = () => { if (helpModal) helpModal.hidden = true; };
  document.getElementById('btn-close-help-modal')?.addEventListener('click', closeHelp);
  helpModal?.addEventListener('click', (ev) => { if (ev.target === helpModal) closeHelp(); });
  document.querySelectorAll('[data-help-tab]').forEach((b) => {
    b.addEventListener('click', () => renderHelpModalTab(b.getAttribute('data-help-tab') || 'manual'));
  });
  document.getElementById('btn-menu-manual')?.addEventListener('click', () => { closeMenu(); openHelpModal('manual'); });
  document.getElementById('btn-menu-legends')?.addEventListener('click', () => { closeMenu(); openHelpModal('legends'); });
  document.getElementById('btn-menu-shortcuts')?.addEventListener('click', () => { closeMenu(); openHelpModal('shortcuts'); });
  document.getElementById('btn-hero-manual')?.addEventListener('click', () => openHelpModal('manual'));
  document.getElementById('btn-hero-legends')?.addEventListener('click', () => openHelpModal('legends'));
  const wbSection = document.getElementById('workbench-section');
  const packSection = document.getElementById('pack-section');
  const builderSection = document.getElementById('pack-builder-section');
  const btnToggleWb = document.getElementById('btn-toggle-workbench');
  const btnTogglePack = document.getElementById('btn-toggle-pack');
  const btnToggleBuilder = document.getElementById('btn-toggle-builder');

  const setChamberOpen = (section, btn, open) => {
    if (!section || !btn) return;
    section.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.classList.toggle('is-active', open);
    if (open) section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  btnToggleWb?.addEventListener('click', () => {
    setChamberOpen(wbSection, btnToggleWb, Boolean(wbSection?.hidden));
  });
  btnTogglePack?.addEventListener('click', () => {
    setChamberOpen(packSection, btnTogglePack, Boolean(packSection?.hidden));
  });
  btnToggleBuilder?.addEventListener('click', () => {
    const open = Boolean(builderSection?.hidden);
    if (open) packBuilderView?.render();
    setChamberOpen(builderSection, btnToggleBuilder, open);
  });

  document.getElementById('btn-menu-pack')?.addEventListener('click', () => {
    closeMenu();
    setChamberOpen(packSection, btnTogglePack, true);
  });

  document.addEventListener('keydown', (ev) => {
    const tag = (/** @type {HTMLElement | null} */ (ev.target))?.tagName || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (ev.key === 'Escape') {
      closeMenu();
      closeHelp();
      setSessionOpen(false);
    } else if (ev.key === '?') {
      ev.preventDefault();
      openHelpModal('shortcuts');
    } else if (ev.key === 's' || ev.key === 'S') {
      setSessionOpen(Boolean(sessionDrawer?.hidden));
    } else if (ev.key === 't' || ev.key === 'T') {
      document.getElementById('btn-appearance-popover')?.click();
    }
  });

  hydrateSelectors();
  renderAll();
  updateSessionSummaryPill();

  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (typeof document !== 'undefined') {
  initPortal();
}

function applyContextFromExternal(ctx) {
  if (!ctx) return;
  if (ctx.entityId && PORTAL_MAQAMAT.some((m) => m.id === ctx.entityId)) state.entityId = ctx.entityId;
  if (Number.isFinite(Number(ctx.rootQ)) && PORTAL_ROOTS.some((r) => r.q === Number(ctx.rootQ))) state.rootQ = Number(ctx.rootQ);
  if (Number.isFinite(Number(ctx.a4Hz))) state.a4Hz = Number(ctx.a4Hz);
  if (ctx.temperamentId && PORTAL_TEMPERAMENTS.some((tp) => tp.id === ctx.temperamentId)) state.temperamentId = ctx.temperamentId;
  const selM = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-maqam'));
  const selR = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-root'));
  const selA = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-a4'));
  const selT = /** @type {HTMLSelectElement | null} */ (document.getElementById('sel-temp'));
  if (selM) selM.value = state.entityId;
  if (selR) selR.value = String(state.rootQ);
  if (selA) selA.value = String(state.a4Hz);
  if (selT) selT.value = state.temperamentId;
  portalSyncBridge?.publishContext({ entityId: state.entityId, rootQ: state.rootQ, a4Hz: state.a4Hz, temperamentId: state.temperamentId, themeId: state.themeId, archId: state.archId, lang: state.lang });
  portalSyncBridge?.publishPracticeSession({ lessonId: ctx.id || 'portal_recipe', lessonTitle: ctx.title || state.entityId, entityId: state.entityId, rootQ: state.rootQ, a4Hz: state.a4Hz, temperamentId: state.temperamentId, bpm: ctx.bpm, iqaId: ctx.iqaId });
  renderAll();
}

function inspectRawPackInPortal(rawText) {
  const res = inspectSayrpackForPortal(rawText);
  state.lastPackRaw = String(rawText || '');
  state.inspectedPack = res.ok ? res : null;
  state.packError = !res.ok;
  if (res.ok && res.context) {
    if (res.context.entityId && PORTAL_MAQAMAT.some((m) => m.id === res.context.entityId)) state.entityId = res.context.entityId;
    if (Number.isFinite(Number(res.context.rootQ)) && PORTAL_ROOTS.some((r) => r.q === Number(res.context.rootQ))) state.rootQ = Number(res.context.rootQ);
    if (Number.isFinite(Number(res.context.a4Hz))) state.a4Hz = Number(res.context.a4Hz);
    if (res.context.temperamentId && PORTAL_TEMPERAMENTS.some((tp) => tp.id === res.context.temperamentId)) state.temperamentId = res.context.temperamentId;
  }
  const packEl = document.getElementById('pack-section');
  const packBtn = document.getElementById('btn-toggle-pack');
  if (packEl) packEl.hidden = false;
  if (packBtn) {
    packBtn.setAttribute('aria-expanded', 'true');
    packBtn.classList.add('is-active');
  }
  renderPackResult();
  renderAll();
  packEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

packLibraryView = createPackLibraryView({
  getCopy: () => getPortalCopy(state.lang),
  getStudioUrl: (studioId, ctxOverride) => {
    const urls = buildPortalStudioUrls({
      entityId: ctxOverride?.entityId || state.entityId,
      rootQ: Number.isFinite(Number(ctxOverride?.rootQ)) ? Number(ctxOverride.rootQ) : state.rootQ,
      a4Hz: Number.isFinite(Number(ctxOverride?.a4Hz)) ? Number(ctxOverride.a4Hz) : state.a4Hz,
      lang: state.lang,
      themeId: state.themeId,
      archId: state.archId,
      temperamentId: ctxOverride?.temperamentId || state.temperamentId
    });
    return urls[studioId] || urls.oud;
  },
  onApplyContext: applyContextFromExternal,
  onInspectRawPack: inspectRawPackInPortal,
  onToast: showPortalToast
});
packLibraryView.loadCatalog();

packBuilderView = createPackBuilderView({
  onApplyContext: applyContextFromExternal,
  onInspectRawPack: inspectRawPackInPortal,
  onToast: showPortalToast
});
packBuilderView.render();

workbench = createPortalWorkbench({
  getState: () => state,
  getLastInspectedRaw: () => state.lastPackRaw || '',
  showToast: showPortalToast,
  applyContext: applyContextFromExternal,
  inspectRawPack: inspectRawPackInPortal
});
workbench.render();
initSayrTermPopover({ getLang: () => state.lang });

applyRuntimeProfileToDom();
