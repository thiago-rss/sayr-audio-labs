// @ts-check
/**
 * desktopWorkspaceStore.js — Presets de Bancada Desktop, Splitters & Persistencia .sayrpack
 * sayr-core v2.18.0 · Zero-Build ESM · Strict CSP · Anti-Prototype Pollution
 */

export const DESKTOP_WORKBENCH_STORAGE_KEY = 'sayr_desktop_workbench_v2';

export const DESKTOP_PRESETS = Object.freeze([
  {
    id: 'oud_atelier',
    label: 'Estúdio de Oud (Trio)',
    layout: 'trio',
    panes: ['oud', 'melograph', 'iqa'],
    colRatio: 0.56,
    rowRatio: 0.54
  },
  {
    id: 'fret_luthier',
    label: 'Luteria & Cordas (Trio)',
    layout: 'trio',
    panes: ['fretlab', 'melograph', 'iqa'],
    colRatio: 0.58,
    rowRatio: 0.52
  },
  {
    id: 'micro_lab',
    label: 'Laboratório Microtonal (Trio)',
    layout: 'trio',
    panes: ['microlab', 'melograph', 'iqa'],
    colRatio: 0.55,
    rowRatio: 0.55
  },
  {
    id: 'intonation_focus',
    label: 'Foco Entonação (Dual 50/50)',
    layout: 'dual',
    panes: ['oud', 'melograph', 'iqa'],
    colRatio: 0.50,
    rowRatio: 0.50
  }
]);

const VALID_STUDIOS = new Set(['oud', 'fretlab', 'microlab', 'melograph', 'iqa']);
const VALID_LAYOUTS = new Set(['focus', 'dual', 'trio']);
const VALID_LANGS = new Set(['pt', 'en', 'es', 'fr', 'ar', 'tr']);

export function clampRatio(val, min = 0.25, max = 0.78, fallback = 0.55) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(min, Math.min(max, n)) * 1000) / 1000;
}

export function sanitizeWorkbenchState(raw, defaults = {}) {
  const base = {
    presetId: 'oud_atelier',
    layout: 'trio',
    panes: ['oud', 'melograph', 'iqa'],
    colRatio: 0.56,
    rowRatio: 0.54,
    entityId: 'rast',
    rootQ: 0,
    bpm: 108,
    a4Hz: 440,
    themeId: 'baghdad_night',
    archId: 'fluid',
    lang: 'pt',
    ...defaults
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const out = { ...base };
  if (typeof raw.presetId === 'string' && DESKTOP_PRESETS.some((p) => p.id === raw.presetId)) {
    out.presetId = raw.presetId;
  }
  if (typeof raw.layout === 'string' && VALID_LAYOUTS.has(raw.layout)) {
    out.layout = raw.layout;
  }
  if (Array.isArray(raw.panes) && raw.panes.length >= 3) {
    out.panes = raw.panes.slice(0, 3).map((p, idx) => (
      typeof p === 'string' && VALID_STUDIOS.has(p) ? p : base.panes[idx]
    ));
  }
  out.colRatio = clampRatio(raw.colRatio, 0.28, 0.78, base.colRatio);
  out.rowRatio = clampRatio(raw.rowRatio, 0.24, 0.76, base.rowRatio);

  if (typeof raw.entityId === 'string' && /^[a-z0-9_-]{2,48}$/i.test(raw.entityId)) {
    out.entityId = raw.entityId;
  }
  if (Number.isFinite(Number(raw.rootQ))) {
    out.rootQ = ((Math.trunc(Number(raw.rootQ)) % 24) + 24) % 24;
  }
  if (Number.isFinite(Number(raw.bpm))) {
    out.bpm = Math.max(40, Math.min(220, Math.round(Number(raw.bpm))));
  }
  if (Number.isFinite(Number(raw.a4Hz))) {
    out.a4Hz = Math.max(415, Math.min(446, Math.round(Number(raw.a4Hz) * 10) / 10));
  }
  if (typeof raw.themeId === 'string' && /^[a-z0-9_]{2,32}$/.test(raw.themeId)) {
    out.themeId = raw.themeId;
  }
  if (typeof raw.lang === 'string' && VALID_LANGS.has(raw.lang)) {
    out.lang = raw.lang;
  }
  return out;
}

export function loadWorkbenchState(defaults = {}) {
  try {
    const raw = typeof window !== 'undefined'
      ? window.localStorage?.getItem(DESKTOP_WORKBENCH_STORAGE_KEY)
      : null;
    if (!raw) return sanitizeWorkbenchState(null, defaults);
    return sanitizeWorkbenchState(JSON.parse(raw), defaults);
  } catch {
    return sanitizeWorkbenchState(null, defaults);
  }
}

export function saveWorkbenchState(state) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem(DESKTOP_WORKBENCH_STORAGE_KEY, JSON.stringify(sanitizeWorkbenchState(state)));
    }
  } catch {}
}

export function serializeWorkbenchSayrpack(state) {
  const clean = sanitizeWorkbenchState(state);
  return JSON.stringify({
    schema: 'sayrpack/v1',
    kind: 'desktop-workbench',
    exportedAt: new Date().toISOString(),
    sourceApp: 'sayr-desktop-studio',
    context: {
      entityId: clean.entityId,
      rootQ: clean.rootQ,
      bpm: clean.bpm,
      a4Hz: clean.a4Hz,
      themeId: clean.themeId,
      archId: clean.archId,
      lang: clean.lang
    },
    workbench: {
      presetId: clean.presetId,
      layout: clean.layout,
      panes: clean.panes,
      colRatio: clean.colRatio,
      rowRatio: clean.rowRatio
    }
  }, null, 2);
}

export function parseWorkbenchSayrpack(rawText, defaults = {}) {
  if (typeof rawText !== 'string' || rawText.length > 512 * 1024) {
    return { ok: false, error: 'Invalid or oversized file' };
  }
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Malformed JSON' };
    }
    const merged = {
      ...(parsed.context && typeof parsed.context === 'object' ? parsed.context : {}),
      ...(parsed.workbench && typeof parsed.workbench === 'object' ? parsed.workbench : {})
    };
    return { ok: true, state: sanitizeWorkbenchState(merged, defaults) };
  } catch {
    return { ok: false, error: 'JSON parse error' };
  }
}
