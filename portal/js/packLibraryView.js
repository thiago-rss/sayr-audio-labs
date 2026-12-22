// @ts-check
/**
 * packLibraryView.js — Seletor Visual da Biblioteca Comunitária .sayrpack/v3 (packs/index.json)
 * 100% DOM API, zero innerHTML, zero eval, zero emojis, compatível com CSP estrita e RTL.
 */

const STUDIO_LABELS = Object.freeze({
  oud: 'Oud Visualizer',
  melograph: 'Sayr Melograph',
  fretlab: 'Sayr FretLab',
  microlab: 'Sayr MicroLab',
  iqa: "Sayr Iqa' Studio",
  basslab: 'Sayr BassLab'
});

const MAQAM_LABELS = Object.freeze({
  rast: 'Maqam Rast',
  bayati: 'Maqam Bayati',
  hijaz: 'Maqam Hijaz',
  nawa_athar: 'Maqam Nawa Athar',
  nahawand: 'Maqam Nahawand',
  kurd: 'Maqam Kurd',
  sikah: 'Maqam Sikah',
  saba: 'Maqam Saba',
  ajam: 'Maqam Ajam'
});

const RHYTHM_LABELS = Object.freeze({
  maqsum: 'Maqsum 4/4',
  baladi: 'Baladi 4/4',
  wahda: 'Wahda 4/4',
  samai_thaqil: "Sama'i Thaqil 10/8"
});

function mkEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function formatStudioName(id) {
  return STUDIO_LABELS[id] || String(id || '');
}

function formatMaqamName(id) {
  return MAQAM_LABELS[id] || String(id || '').replace(/_/g, ' ');
}

function formatRhythmName(id) {
  return RHYTHM_LABELS[id] || String(id || '').replace(/_/g, ' ');
}

/**
 * Cria o controlador do seletor visual de trilhas .sayrpack/v3.
 * @param {{
 *   getCopy: () => Record<string, string>,
 *   getStudioUrl: (studioId: string, contextOverride?: Record<string, any>) => string,
 *   onInspectRawPack: (rawText: string) => void,
 *   onApplyContext?: (ctx: Record<string, any>) => void,
 *   onToast?: (msg: string) => void,
 *   catalogUrl?: string
 * }} opts
 */
export function createPackLibraryView(opts) {
  const catalogUrl = opts.catalogUrl || './packs/index.json';
  /** @type {Array<any>} */
  let catalogPacks = [];
  let loaded = false;
  let loadError = false;
  let activeFilter = 'all';
  /** @type {Map<string, { raw: string, data: any }>} */
  const packCache = new Map();
  /** @type {Set<string>} */
  const expandedIds = new Set();

  async function fetchPackPayload(entry) {
    if (!entry || typeof entry.file !== 'string') return null;
    if (packCache.has(entry.id)) return packCache.get(entry.id);
    const safeRel = entry.file.replace(/^\/+/, '');
    if (!safeRel.startsWith('packs/') || safeRel.includes('..')) return null;
    const res = await fetch('./' + safeRel, { cache: 'no-cache' });
    if (!res.ok) return null;
    const raw = await res.text();
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
    const cached = { raw, data };
    packCache.set(entry.id, cached);
    return cached;
  }

  function buildAvailableStudioFilters() {
    const order = ['oud', 'melograph', 'iqa', 'microlab', 'fretlab', 'basslab'];
    const present = new Set();
    for (const p of catalogPacks) {
      if (Array.isArray(p.studios)) {
        for (const s of p.studios) present.add(s);
      }
    }
    return order.filter((s) => present.has(s));
  }

  function renderFilterBar() {
    const bar = document.getElementById('pack-library-filters');
    if (!bar) return;
    const c = opts.getCopy();
    const frag = document.createDocumentFragment();

    const allBtn = mkEl(
      'button',
      'portal-chip portal-pack-filter' + (activeFilter === 'all' ? ' is-active' : ''),
      (c.packLibFilterAll || 'Todas') + ' (' + catalogPacks.length + ')'
    );
    allBtn.type = 'button';
    allBtn.dataset.packFilter = 'all';
    allBtn.setAttribute('aria-pressed', String(activeFilter === 'all'));
    allBtn.addEventListener('click', () => {
      activeFilter = 'all';
      render();
    });
    frag.append(allBtn);

    for (const studioId of buildAvailableStudioFilters()) {
      const btn = mkEl(
        'button',
        'portal-chip portal-pack-filter' + (activeFilter === studioId ? ' is-active' : ''),
        formatStudioName(studioId)
      );
      btn.type = 'button';
      btn.dataset.packFilter = studioId;
      btn.setAttribute('aria-pressed', String(activeFilter === studioId));
      btn.addEventListener('click', () => {
        activeFilter = studioId;
        render();
      });
      frag.append(btn);
    }

    bar.replaceChildren(frag);
  }

  function buildStepPreviewNode(packData) {
    const wrap = mkEl('div', 'portal-pack-steps');
    const desc = packData?.trail?.description || packData?.meta?.description || '';
    if (desc) {
      wrap.append(mkEl('p', 'portal-pack-steps-desc', desc));
    }
    const steps = Array.isArray(packData?.trail?.steps) ? packData.trail.steps : [];
    if (steps.length) {
      const ol = mkEl('ol', 'portal-pack-steps-list');
      steps.forEach((step) => {
        const li = mkEl('li', 'portal-pack-step-item');
        const head = mkEl('div', 'portal-pack-step-head');
        head.append(
          mkEl('span', 'portal-cap-pill', formatStudioName(step.studio)),
          mkEl('strong', '', step.title || '')
        );
        li.append(head);
        if (step.goal) {
          li.append(mkEl('p', 'portal-pack-step-goal', step.goal));
        }
        ol.append(li);
      });
      wrap.append(ol);
    }
    return wrap;
  }

  function render() {
    const c = opts.getCopy();
    const heading = document.getElementById('pack-library-heading');
    const subtitle = document.getElementById('pack-library-subtitle');
    const grid = document.getElementById('pack-library-grid');
    if (heading) heading.textContent = c.packLibHeading || 'Trilhas & Pacotes .sayrpack/v3';
    if (subtitle) subtitle.textContent = c.packLibSubtitle || '';
    if (!grid) return;

    renderFilterBar();

    if (loadError) {
      grid.replaceChildren(mkEl('p', 'portal-muted portal-pack-lib-empty', c.packLibError || 'Catálogo .sayrpack indisponível.'));
      return;
    }

    if (!loaded) {
      grid.replaceChildren(mkEl('p', 'portal-muted portal-pack-lib-empty', c.packLibLoading || 'Carregando trilhas...'));
      return;
    }

    const filtered = activeFilter === 'all'
      ? catalogPacks
      : catalogPacks.filter((p) => Array.isArray(p.studios) && p.studios.includes(activeFilter));

    if (!filtered.length) {
      grid.replaceChildren(mkEl('p', 'portal-muted portal-pack-lib-empty', c.packLibEmpty || 'Nenhuma trilha para este filtro.'));
      return;
    }

    const frag = document.createDocumentFragment();
    for (const entry of filtered) {
      const card = mkEl('article', 'portal-pack-card');
      card.dataset.packId = entry.id;

      const metaRow = mkEl('div', 'portal-pack-card-meta');
      if (entry.maqamId) metaRow.append(mkEl('span', 'portal-badge is-live', formatMaqamName(entry.maqamId)));
      if (entry.rhythmId) metaRow.append(mkEl('span', 'portal-badge', formatRhythmName(entry.rhythmId)));
      if (entry.level) metaRow.append(mkEl('span', 'portal-pack-level', entry.level));

      const title = mkEl('h3', 'portal-pack-card-title', entry.title || entry.id);

      const studiosRow = mkEl('div', 'portal-caps portal-pack-studios');
      const studios = Array.isArray(entry.studios) ? entry.studios : [];
      studios.forEach((stId) => {
        studiosRow.append(mkEl('span', 'portal-cap-pill', formatStudioName(stId)));
      });

      const detailsSlot = mkEl('div', 'portal-pack-details-slot');
      const isExpanded = expandedIds.has(entry.id);
      if (isExpanded && packCache.has(entry.id)) {
        detailsSlot.append(buildStepPreviewNode(packCache.get(entry.id)?.data));
      }

      const actions = mkEl('div', 'portal-pack-card-actions');

      // 1. Abrir Trilha (aplica contexto + abre 1º estúdio da trilha)
      const primaryStudio = studios[0] || 'oud';
      const btnLaunch = mkEl('button', 'portal-btn is-primary', c.packLibLaunch || 'Abrir Trilha');
      btnLaunch.type = 'button';
      btnLaunch.dataset.packAction = 'launch';
      btnLaunch.addEventListener('click', async () => {
        const cached = await fetchPackPayload(entry);
        const sess = cached?.data?.session || {};
        const ctx = {
          entityId: sess.entityId || entry.maqamId || 'rast',
          rootQ: Number.isFinite(Number(sess.rootQ)) ? Number(sess.rootQ) : 0,
          a4Hz: Number.isFinite(Number(sess.a4Hz)) ? Number(sess.a4Hz) : 440,
          temperamentId: sess.temperamentId || 'arabic_24tet',
          bpm: sess.bpm,
          iqaId: sess.rhythmId || entry.rhythmId,
          id: entry.id,
          title: entry.title
        };
        opts.onApplyContext?.(ctx);
        const rawUrl = opts.getStudioUrl(primaryStudio, ctx);
        const hashPos = rawUrl.indexOf('#');
        const basePart = hashPos >= 0 ? rawUrl.slice(0, hashPos) : rawUrl;
        const hashPart = hashPos >= 0 ? rawUrl.slice(hashPos) : '';
        const sep = basePart.includes('?') ? '&' : '?';
        const targetUrl = entry.id ? `${basePart}${sep}trail=${encodeURIComponent(entry.id)}&step=0${hashPart}` : rawUrl;
        if (targetUrl) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      });

      // 2. Ver Etapas (expande preview das etapas da trilha)
      const btnSteps = mkEl(
        'button',
        'portal-btn',
        isExpanded ? (c.packLibHideSteps || 'Ocultar Etapas') : (c.packLibShowSteps || 'Ver Etapas')
      );
      btnSteps.type = 'button';
      btnSteps.dataset.packAction = 'steps';
      btnSteps.setAttribute('aria-expanded', String(isExpanded));
      btnSteps.addEventListener('click', async () => {
        if (expandedIds.has(entry.id)) {
          expandedIds.delete(entry.id);
          render();
          return;
        }
        expandedIds.add(entry.id);
        await fetchPackPayload(entry);
        render();
      });

      // 3. Inspecionar (carrega no Inspetor .sayrpack do portal)
      const btnInspect = mkEl('button', 'portal-btn', c.wbInspect || 'Inspecionar');
      btnInspect.type = 'button';
      btnInspect.dataset.packAction = 'inspect';
      btnInspect.addEventListener('click', async () => {
        const cached = await fetchPackPayload(entry);
        if (cached?.raw) {
          opts.onInspectRawPack(cached.raw);
        } else {
          opts.onToast?.(c.packLibError || 'Erro ao carregar pacote.');
        }
      });

      // 4. Baixar .sayrpack.json (para importar no Sayr Studio macOS ou Web offline)
      const dlLink = document.createElement('a');
      dlLink.className = 'portal-btn';
      dlLink.href = './' + String(entry.file || '').replace(/^\/+/, '');
      dlLink.download = (entry.id || 'sayr-pack') + '.sayrpack.json';
      dlLink.textContent = c.wbDownload || 'Baixar';
      dlLink.dataset.packAction = 'download';

      actions.append(btnLaunch, btnSteps, btnInspect, dlLink);
      card.append(metaRow, title, studiosRow, detailsSlot, actions);
      frag.append(card);
    }

    grid.replaceChildren(frag);
  }

  async function loadCatalog() {
    try {
      const res = await fetch(catalogUrl, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      catalogPacks = Array.isArray(json?.packs) ? json.packs : [];
      loaded = true;
      loadError = false;
    } catch {
      loaded = true;
      loadError = true;
    }
    render();
  }

  return {
    loadCatalog,
    render
  };
}
