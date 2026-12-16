// @ts-check
/**
 * portalWorkbench.js — Receitas Multi-Estúdio, Cofre .sayrpack, Biblioteca Offline & Evolução Local (v2.2.0)
 */
import { SAYR_STUDIOS, buildPortalStudioUrls } from '../../core/hub/studioRegistry.js';
import { getPortalCopy } from './portalI18n.js';
import { STUDY_RECIPES, QUICK_DEMOS, CURATED_SCL_FILES, CURATED_PACKS } from './curatedLibrary.js';
import { listBibliographyByDomain, getBibliographyHeading, getBibliographyDomainLabel, formatCitationText } from '../../core/theory/bibliographyRegistry.js';
import { createPortalAudioMidiHub } from './portalAudioMidiHub.js';
import { createPortalStudioHub } from './portalStudioHub.js';
import {
  loadVaultPacks,
  savePackToVault,
  renameVaultPack,
  deleteVaultPack,
  filterVaultPacks,
  computeLocalEvolutionStats
} from './packVaultStore.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function mkEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  return el;
}

function downloadTextFile(text, filename, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getStudioLabel(id) {
  return SAYR_STUDIOS.find((s) => s.id === id)?.name || id;
}

function createEvolutionSparklineSvg(series) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 360 96');
  svg.setAttribute('class', 'wb-sparkline-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Local Evolution Sparkline');

  const padX = 16;
  const padY = 12;
  const w = 360 - padX * 2;
  const h = 96 - padY * 2;

  for (const pct of [0, 50, 100]) {
    const y = padY + h - (pct / 100) * h;
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', String(padX));
    line.setAttribute('y1', y.toFixed(1));
    line.setAttribute('x2', String(360 - padX));
    line.setAttribute('y2', y.toFixed(1));
    line.setAttribute('class', 'wb-spark-grid');
    svg.append(line);
  }

  if (series.length === 0) return svg;

  const pts = series.map((pt, idx) => {
    const x = series.length === 1 ? padX + w / 2 : padX + (idx / (series.length - 1)) * w;
    const y = padY + h - (Math.max(0, Math.min(100, pt.scorePct)) / 100) * h;
    return { x, y, pt };
  });

  if (pts.length >= 2) {
    const poly = document.createElementNS(SVG_NS, 'polyline');
    poly.setAttribute('points', pts.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' '));
    poly.setAttribute('class', 'wb-spark-line');
    svg.append(poly);
  }

  for (const p of pts) {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', p.x.toFixed(1));
    c.setAttribute('cy', p.y.toFixed(1));
    c.setAttribute('r', '4');
    c.setAttribute('class', 'wb-spark-dot');
    const t = document.createElementNS(SVG_NS, 'title');
    t.textContent = p.pt.title + ': ' + p.pt.scorePct + '%';
    c.append(t);
    svg.append(c);
  }
  return svg;
}

export function createPortalWorkbench(api) {
  const audioMidiHub = createPortalAudioMidiHub({ onToast: (msg) => api.showToast?.(msg) });
  const studioHub = createPortalStudioHub({
    onSaveVault: (raw, title) => {
      const res = savePackToVault(raw, title);
      if (res.ok) {
        wbState.vault = res.list;
        render();
      }
    },
    onToast: (msg) => api.showToast?.(msg)
  });
  const wbState = {
    activeTab: 'recipes',
    vaultFilter: 'all',
    vaultQuery: '',
    vault: loadVaultPacks()
  };

  function renderRecipesPane(pane, copy, st) {
    const isPt = st.lang === 'pt';
    const grid = mkEl('div', 'wb-cards-grid');

    for (const rec of STUDY_RECIPES) {
      const card = mkEl('article', 'wb-card');
      const head = mkEl('div', 'wb-card-head');
      head.append(
        mkEl('strong', 'wb-card-title', isPt ? rec.titlePt : rec.titleEn),
        mkEl('span', 'wb-badge', rec.context.a4Hz + ' Hz · ' + rec.context.temperamentId)
      );
      const desc = mkEl('p', 'portal-muted wb-card-desc', isPt ? rec.descPt : rec.descEn);

      const recUrls = buildPortalStudioUrls({
        entityId: rec.context.entityId,
        rootQ: rec.context.rootQ,
        a4Hz: rec.context.a4Hz,
        temperamentId: rec.context.temperamentId,
        themeId: st.themeId,
        archId: st.archId,
        lang: st.lang
      });

      const actions = mkEl('div', 'wb-actions-row');
      const applyBtn = mkEl('button', 'wb-btn is-primary', copy.wbApplyRecipe);
      applyBtn.type = 'button';
      applyBtn.dataset.recipeId = rec.id;
      applyBtn.addEventListener('click', () => {
        api.applyContext(rec.context);
        api.showToast?.((isPt ? rec.titlePt : rec.titleEn) + ' OK');
      });
      actions.append(applyBtn);

      for (const sid of rec.studios) {
        const href = recUrls[/** @type {keyof typeof recUrls} */ (sid)];
        if (!href) continue;
        const a = mkEl('a', 'wb-btn', getStudioLabel(sid));
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        actions.append(a);
      }

      card.append(head, desc, actions);
      grid.append(card);
    }

    const frag = document.createDocumentFragment();
    frag.append(grid);

    const demoWrap = mkEl('div', 'wb-demos-section');
    demoWrap.append(
      mkEl('h3', 'wb-sub-heading', copy.wbDemosHeading + ' (' + QUICK_DEMOS.length + ')'),
      mkEl('p', 'portal-muted wb-demos-sub', copy.wbDemosSubtitle)
    );
    const demoGrid = mkEl('div', 'wb-demos-grid');
    for (const dm of QUICK_DEMOS) {
      const card = mkEl('article', 'wb-demo-card');
      card.dataset.demoId = dm.id;
      const head = mkEl('div', 'wb-card-head');
      head.append(
        mkEl('strong', 'wb-card-title', isPt ? dm.titlePt : dm.titleEn),
        mkEl('span', 'wb-badge', getStudioLabel(dm.studio) + ' · ' + dm.tag)
      );
      const desc = mkEl('p', 'portal-muted wb-card-desc', isPt ? dm.descPt : dm.descEn);
      const urls = buildPortalStudioUrls({
        entityId: dm.context.entityId,
        rootQ: dm.context.rootQ,
        a4Hz: dm.context.a4Hz,
        temperamentId: dm.context.temperamentId,
        themeId: st.themeId,
        archId: st.archId,
        lang: st.lang
      });
      const href = urls[/** @type {keyof typeof urls} */ (dm.studio)] || '';
      const row = mkEl('div', 'wb-actions-row');
      const openLink = mkEl('a', 'wb-btn is-primary', copy.wbDemoOpen);
      openLink.href = href;
      openLink.target = '_blank';
      openLink.rel = 'noopener noreferrer';
      const copyBtn = mkEl('button', 'wb-btn', copy.wbDemoCopy);
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', async () => {
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(href);
        } catch {}
        api.showToast?.(copy.wbDemoCopied);
      });
      row.append(openLink, copyBtn);
      card.append(head, desc, row);
      demoGrid.append(card);
    }
    demoWrap.append(demoGrid);
    frag.append(demoWrap);
    pane.replaceChildren(frag);
  }

  function renderVaultPane(pane, copy, st) {
    const bar = mkEl('div', 'wb-toolbar');

    const search = document.createElement('input');
    search.type = 'search';
    search.id = 'wb-vault-search';
    search.className = 'wb-input';
    search.placeholder = copy.wbSearchPlaceholder;
    search.value = wbState.vaultQuery;
    search.addEventListener('input', () => {
      wbState.vaultQuery = search.value;
      render();
    });

    const filterSel = document.createElement('select');
    filterSel.id = 'wb-vault-filter';
    filterSel.className = 'wb-select';
    for (const [val, lbl] of [
      ['all', copy.wbFilterAll],
      ['session', copy.wbFilterSession],
      ['teacher-assignment', copy.wbFilterAssignment],
      ['student-report', copy.wbFilterReport]
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = lbl;
      filterSel.append(opt);
    }
    filterSel.value = wbState.vaultFilter;
    filterSel.addEventListener('change', () => {
      wbState.vaultFilter = filterSel.value;
      render();
    });

    const saveCurBtn = mkEl('button', 'wb-btn is-primary', copy.wbSaveCurrentPack);
    saveCurBtn.type = 'button';
    saveCurBtn.id = 'wb-btn-save-inspected';
    const rawCur = api.getLastInspectedRaw?.() || '';
    saveCurBtn.disabled = !rawCur;
    saveCurBtn.addEventListener('click', () => {
      const txt = api.getLastInspectedRaw?.() || '';
      if (!txt) return;
      const res = savePackToVault(txt);
      if (res.ok) {
        wbState.vault = res.list;
        api.showToast?.(res.entry.title);
        render();
      }
    });

    bar.append(search, filterSel, saveCurBtn);

    const filtered = filterVaultPacks(wbState.vault, { kind: wbState.vaultFilter, query: wbState.vaultQuery });
    const listWrap = mkEl('div', 'wb-cards-grid');

    if (filtered.length === 0) {
      listWrap.append(mkEl('p', 'portal-muted', copy.wbVaultEmpty));
    } else {
      for (const item of filtered) {
        const card = mkEl('article', 'wb-card');
        const head = mkEl('div', 'wb-card-head');
        head.append(
          mkEl('strong', 'wb-card-title', item.title),
          mkEl('span', 'wb-badge', item.kind + ' · ' + getStudioLabel(item.recommendedStudio))
        );

        const metaText = [
          item.author ? item.author : '',
          item.scorePct !== null ? (item.scorePct + '%') : '',
          item.stepsSummary || '',
          item.context?.entityId ? item.context.entityId.toUpperCase() : ''
        ].filter(Boolean).join(' · ');

        const meta = mkEl('p', 'portal-muted wb-card-desc', metaText || item.notes || 'sayrpack/v1');

        const urls = buildPortalStudioUrls({
          entityId: item.context?.entityId || st.entityId,
          rootQ: item.context?.rootQ ?? st.rootQ,
          a4Hz: item.context?.a4Hz ?? st.a4Hz,
          temperamentId: item.context?.temperamentId || st.temperamentId,
          themeId: st.themeId,
          archId: st.archId,
          lang: st.lang
        });
        const targetHref = urls[/** @type {keyof typeof urls} */ (item.recommendedStudio)] || urls.oud;

        const actions = mkEl('div', 'wb-actions-row');

        const openLink = mkEl('a', 'wb-btn is-primary', copy.wbOpenStudio);
        openLink.href = targetHref;
        openLink.target = '_blank';
        openLink.rel = 'noopener noreferrer';

        const renBtn = mkEl('button', 'wb-btn', copy.wbRename);
        renBtn.type = 'button';
        renBtn.addEventListener('click', () => {
          const next = window.prompt(copy.wbRename, item.title);
          if (next && next.trim()) {
            wbState.vault = renameVaultPack(item.id, next.trim());
            render();
          }
        });

        const dlBtn = mkEl('button', 'wb-btn', copy.wbDownload);
        dlBtn.type = 'button';
        dlBtn.addEventListener('click', () => {
          const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sayr-pack';
          downloadTextFile(item.rawJson, slug + '.sayrpack', 'application/json;charset=utf-8');
        });

        const delBtn = mkEl('button', 'wb-btn', copy.wbDelete);
        delBtn.type = 'button';
        delBtn.addEventListener('click', () => {
          wbState.vault = deleteVaultPack(item.id);
          render();
        });

        actions.append(openLink, renBtn, dlBtn, delBtn);
        card.append(head, meta, actions);
        listWrap.append(card);
      }
    }

    pane.replaceChildren(bar, listWrap);
  }

  function renderLibraryPane(pane, copy, lang = 'pt') {
    const frag = document.createDocumentFragment();

    frag.append(mkEl('h3', 'wb-sub-heading', copy.wbSclHeading));
    const sclGrid = mkEl('div', 'wb-cards-grid');
    for (const scl of CURATED_SCL_FILES) {
      const card = mkEl('article', 'wb-card');
      card.append(
        mkEl('strong', 'wb-card-title', scl.title),
        mkEl('p', 'portal-muted wb-card-desc', scl.meta)
      );
      const actions = mkEl('div', 'wb-actions-row');
      const dl = mkEl('button', 'wb-btn is-primary', copy.wbDownload + ' .scl');
      dl.type = 'button';
      dl.addEventListener('click', () => {
        downloadTextFile(scl.content, scl.filename, 'text/plain;charset=utf-8');
        api.showToast?.(scl.filename);
      });
      actions.append(dl);
      card.append(actions);
      sclGrid.append(card);
    }
    frag.append(sclGrid);

    frag.append(mkEl('h3', 'wb-sub-heading', copy.wbPacksHeading));
    const packGrid = mkEl('div', 'wb-cards-grid');
    for (const ref of CURATED_PACKS) {
      const rawText = JSON.stringify(ref.payload, null, 2);
      const card = mkEl('article', 'wb-card');
      const head = mkEl('div', 'wb-card-head');
      head.append(
        mkEl('strong', 'wb-card-title', ref.title),
        mkEl('span', 'wb-badge', ref.kind + ' · ' + getStudioLabel(ref.studio))
      );
      const actions = mkEl('div', 'wb-actions-row');

      const inspBtn = mkEl('button', 'wb-btn', copy.wbInspect);
      inspBtn.type = 'button';
      inspBtn.dataset.curatedInspect = ref.id;
      inspBtn.addEventListener('click', () => {
        api.inspectRawPack?.(rawText);
      });

      const vaultBtn = mkEl('button', 'wb-btn is-primary', copy.wbSaveVault);
      vaultBtn.type = 'button';
      vaultBtn.dataset.curatedVault = ref.id;
      vaultBtn.addEventListener('click', () => {
        const res = savePackToVault(rawText, ref.title);
        if (res.ok) {
          wbState.vault = res.list;
          api.showToast?.(ref.title);
          render();
        }
      });

      const dlBtn = mkEl('button', 'wb-btn', copy.wbDownload);
      dlBtn.type = 'button';
      dlBtn.addEventListener('click', () => {
        downloadTextFile(rawText, ref.filename, 'application/json;charset=utf-8');
      });

      actions.append(inspBtn, vaultBtn, dlBtn);
      card.append(head, actions);
      packGrid.append(card);
    }
    frag.append(packGrid);

    const bibHeading = mkEl('h3', 'wb-sub-heading wb-biblio-heading', getBibliographyHeading(lang) + ' (38)');
    frag.append(bibHeading);
    const bibGroups = mkEl('div', 'wb-biblio-groups');
    const isPt = String(lang || 'pt').toLowerCase().startsWith('pt');
    for (const dom of listBibliographyByDomain()) {
      const det = document.createElement('details');
      det.className = 'wb-biblio-domain';
      const sum = mkEl('summary', 'wb-biblio-summary', getBibliographyDomainLabel(dom.id, lang) + ' (' + dom.entries.length + ')');
      const ul = mkEl('ul', 'wb-biblio-list');
      for (const ref of dom.entries) {
        const li = mkEl('li', 'wb-biblio-item');
        li.append(
          mkEl('strong', 'wb-biblio-cite', formatCitationText(ref)),
          mkEl('span', 'portal-muted wb-biblio-note', isPt ? ref.notePt : ref.noteEn)
        );
        ul.append(li);
      }
      det.append(sum, ul);
      bibGroups.append(det);
    }
    frag.append(bibGroups);

    pane.replaceChildren(frag);
  }

  function renderEvolutionPane(pane, copy) {
    const stats = computeLocalEvolutionStats(wbState.vault);
    const frag = document.createDocumentFragment();

    const kpiGrid = mkEl('div', 'wb-kpi-grid');
    const kpis = [
      [copy.wbEvoReports, String(stats.reportCount)],
      [copy.wbEvoAvg, stats.reportCount ? (stats.avgScorePct + '%') : '--'],
      [copy.wbEvoBest, stats.reportCount ? (stats.bestScorePct + '%') : '--'],
      [copy.wbEvoSteps, stats.totalSteps ? (stats.completedSteps + '/' + stats.totalSteps) : '--']
    ];
    for (const [lbl, val] of kpis) {
      const box = mkEl('div', 'wb-kpi-card');
      box.append(mkEl('span', 'wb-kpi-label', lbl), mkEl('strong', 'wb-kpi-value', val));
      kpiGrid.append(box);
    }
    frag.append(kpiGrid);

    if (stats.reportCount === 0) {
      frag.append(mkEl('p', 'portal-muted', copy.wbEvoEmpty));
    } else {
      const chartBox = mkEl('div', 'wb-chart-box');
      chartBox.append(createEvolutionSparklineSvg(stats.series));
      frag.append(chartBox);

      const studioRow = mkEl('div', 'wb-actions-row');
      for (const s of SAYR_STUDIOS) {
        const cnt = stats.byStudio[s.id] || 0;
        studioRow.append(mkEl('span', 'wb-badge', s.name + ': ' + cnt));
      }
      frag.append(studioRow);
    }

    frag.append(mkEl('p', 'portal-muted wb-privacy-note', copy.wbEvoPrivacy));
    pane.replaceChildren(frag);
  }

  function render() {
    const host = document.getElementById('portal-workbench-body');
    const tabsHost = document.getElementById('portal-workbench-tabs');
    if (!host || !tabsHost) return;
    const st = api.getState();
    const copy = getPortalCopy(st.lang);

    const h2 = document.getElementById('workbench-heading');
    if (h2) h2.textContent = copy.wbTitle;
    const sub = document.getElementById('workbench-subtitle');
    if (sub) sub.textContent = copy.wbSubtitle;

    const tabs = [
      ['recipes', copy.wbTabRecipes + ' (' + STUDY_RECIPES.length + ')'],
      ['vault', copy.wbTabVault + ' (' + wbState.vault.length + ')'],
      ['library', copy.wbTabLibrary],
      ['evolution', copy.wbTabEvolution],
      ['audio', copy.wbTabAudio],
      ['hub', copy.wbTabStudioHub]
    ];

    const tFrag = document.createDocumentFragment();
    for (const [id, label] of tabs) {
      const b = mkEl('button', 'wb-tab' + (wbState.activeTab === id ? ' is-active' : ''), label);
      b.type = 'button';
      b.dataset.wbTab = id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(wbState.activeTab === id));
      b.addEventListener('click', () => {
        wbState.activeTab = id;
        render();
      });
      tFrag.append(b);
    }
    tabsHost.replaceChildren(tFrag);

    if (wbState.activeTab === 'recipes') renderRecipesPane(host, copy, st);
    else if (wbState.activeTab === 'vault') renderVaultPane(host, copy, st);
    else if (wbState.activeTab === 'library') renderLibraryPane(host, copy, st.lang);
    else if (wbState.activeTab === 'evolution') renderEvolutionPane(host, copy);
    else if (wbState.activeTab === 'hub') studioHub.renderInto(host, st);
    else audioMidiHub.renderInto(host, copy, st.lang);
  }

  return {
    render,
    refreshVault() {
      wbState.vault = loadVaultPacks();
      render();
    },
    stopAudio() {
      audioMidiHub.stop();
      studioHub.stop();
    }
  };
}
