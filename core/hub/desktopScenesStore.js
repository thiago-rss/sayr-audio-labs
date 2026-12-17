// @ts-check
/**
 * desktopScenesStore.js — Cenas de Estudo (Snapshots de Bancada Desktop)
 * sayr-core v2.19.0 · Zero-Build ESM · Strict CSP · Anti-Prototype Pollution
 */
import { sanitizeWorkbenchState } from './desktopWorkspaceStore.js';

export const DESKTOP_SCENES_STORAGE_KEY = 'sayr_desktop_scenes_v1';
export const MAX_DESKTOP_SCENES = 8;

export const DEFAULT_DESKTOP_SCENES = Object.freeze([
  {
    id: 'scene_taqsim_rast',
    name: 'Taqsim Rast · C · 96 BPM',
    presetId: 'oud_atelier',
    layout: 'trio',
    panes: ['oud', 'melograph', 'iqa'],
    colRatio: 0.56,
    rowRatio: 0.54,
    entityId: 'rast',
    rootQ: 0,
    bpm: 96,
    a4Hz: 440,
    themeId: 'baghdad_night',
    archId: 'fluid',
    lang: 'pt'
  },
  {
    id: 'scene_micro_24tet',
    name: 'Microtonalidade 24-TET · D · 108 BPM',
    presetId: 'micro_lab',
    layout: 'trio',
    panes: ['microlab', 'melograph', 'iqa'],
    colRatio: 0.55,
    rowRatio: 0.55,
    entityId: 'bayati',
    rootQ: 4,
    bpm: 108,
    a4Hz: 440,
    themeId: 'baghdad_night',
    archId: 'fluid',
    lang: 'pt'
  },
  {
    id: 'scene_fret_hijaz',
    name: 'Modulação em Cordas · Hijaz · 114 BPM',
    presetId: 'fret_luthier',
    layout: 'trio',
    panes: ['fretlab', 'melograph', 'iqa'],
    colRatio: 0.58,
    rowRatio: 0.52,
    entityId: 'hijaz',
    rootQ: 4,
    bpm: 114,
    a4Hz: 440,
    themeId: 'baghdad_night',
    archId: 'fluid',
    lang: 'pt'
  }
]);

function cleanSceneName(rawName) {
  const s = String(rawName || '')
    .replace(/[\u0000-\u001f\u007f<>"]/g, '')
    .trim()
    .slice(0, 64);
  return s || 'Cena de Estudo';
}

function cleanSceneId(rawId) {
  const s = String(rawId || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 48);
  return s || ('scene_' + Date.now().toString(36));
}

export function sanitizeDesktopScene(raw, defaults = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const wb = sanitizeWorkbenchState(raw, defaults);
  return {
    id: cleanSceneId(raw.id),
    name: cleanSceneName(raw.name),
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt.slice(0, 32) : '',
    ...wb
  };
}

export function loadDesktopScenes() {
  try {
    const raw = typeof window !== 'undefined'
      ? window.localStorage?.getItem(DESKTOP_SCENES_STORAGE_KEY)
      : null;
    if (!raw) return DEFAULT_DESKTOP_SCENES.map((s) => ({ ...s, panes: s.panes.slice() }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.length) {
      return DEFAULT_DESKTOP_SCENES.map((s) => ({ ...s, panes: s.panes.slice() }));
    }
    const clean = parsed
      .map((item) => sanitizeDesktopScene(item))
      .filter(Boolean)
      .slice(0, MAX_DESKTOP_SCENES);
    return clean.length ? clean : DEFAULT_DESKTOP_SCENES.map((s) => ({ ...s, panes: s.panes.slice() }));
  } catch {
    return DEFAULT_DESKTOP_SCENES.map((s) => ({ ...s, panes: s.panes.slice() }));
  }
}

export function saveDesktopScenes(scenes) {
  const clean = (Array.isArray(scenes) ? scenes : [])
    .map((item) => sanitizeDesktopScene(item))
    .filter(Boolean)
    .slice(0, MAX_DESKTOP_SCENES);
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem(DESKTOP_SCENES_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {}
  return clean;
}

export function upsertDesktopScene(scenes, name, workbenchState) {
  const list = Array.isArray(scenes) ? scenes.map((s) => sanitizeDesktopScene(s)).filter(Boolean) : [];
  const label = cleanSceneName(name);
  const existingIdx = list.findIndex((s) => s.name.toLowerCase() === label.toLowerCase());
  const nextItem = sanitizeDesktopScene({
    ...workbenchState,
    id: existingIdx >= 0 ? list[existingIdx].id : ('scene_' + Date.now().toString(36)),
    name: label,
    savedAt: new Date().toISOString()
  });
  if (!nextItem) return list;
  if (existingIdx >= 0) {
    list[existingIdx] = nextItem;
  } else {
    list.unshift(nextItem);
  }
  return saveDesktopScenes(list.slice(0, MAX_DESKTOP_SCENES));
}

export function deleteDesktopScene(scenes, sceneId) {
  const target = cleanSceneId(sceneId);
  const filtered = (Array.isArray(scenes) ? scenes : [])
    .map((s) => sanitizeDesktopScene(s))
    .filter((s) => s && s.id !== target);
  return saveDesktopScenes(filtered);
}
