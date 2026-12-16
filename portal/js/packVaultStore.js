// @ts-check
/**
 * packVaultStore.js — Cofre Local de .sayrpack & Painel Local de Evolução (Zero Backend) · v2.2.0
 */
import { safeParseUntrustedJson, sanitizeTextField, MAX_PACK_BYTES } from '../../core/security/securityGuard.js';
import { inspectSayrpackForPortal } from './packRouter.js';

export const VAULT_STORAGE_KEY = 'sayr_portal_pack_vault_v1';
export const MAX_VAULT_ITEMS = 40;

function normalizeVaultEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.startsWith('vp_')
    ? sanitizeTextField(raw.id, 40)
    : ('vp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  const rawJson = typeof raw.rawJson === 'string' ? raw.rawJson : '';
  if (!rawJson || rawJson.length > MAX_PACK_BYTES) return null;
  const info = inspectSayrpackForPortal(rawJson);
  if (!info.ok) return null;
  const customTitle = sanitizeTextField(raw.title || info.title || 'Pacote Sayr', 80);
  const savedAt = Number.isFinite(Number(raw.savedAt)) ? Number(raw.savedAt) : Date.now();
  return {
    id,
    title: customTitle,
    kind: info.kind,
    recommendedStudio: info.recommendedStudio,
    author: info.author,
    scorePct: info.scorePct,
    stepsSummary: info.stepsSummary,
    notes: info.notes,
    context: info.context,
    savedAt,
    rawJson
  };
}

export function loadVaultPacks(storageRef = (typeof window !== 'undefined' ? window.localStorage : null)) {
  try {
    if (!storageRef) return [];
    const raw = storageRef.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = safeParseUntrustedJson(raw, { maxBytes: 1024 * 1024, fallback: [] });
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeVaultEntry).filter(Boolean).slice(0, MAX_VAULT_ITEMS);
  } catch {
    return [];
  }
}

function persistVault(list, storageRef) {
  try {
    if (storageRef) storageRef.setItem(VAULT_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_VAULT_ITEMS)));
  } catch {}
}

export function savePackToVault(rawJson, customTitle = '', storageRef = (typeof window !== 'undefined' ? window.localStorage : null)) {
  const entry = normalizeVaultEntry({ rawJson, title: customTitle, savedAt: Date.now() });
  if (!entry) return { ok: false, error: 'INVALID_PACK', list: loadVaultPacks(storageRef) };
  const list = loadVaultPacks(storageRef);
  list.unshift(entry);
  const trimmed = list.slice(0, MAX_VAULT_ITEMS);
  persistVault(trimmed, storageRef);
  return { ok: true, entry, list: trimmed };
}

export function renameVaultPack(id, nextTitle, storageRef = (typeof window !== 'undefined' ? window.localStorage : null)) {
  const clean = sanitizeTextField(nextTitle || '', 80);
  const list = loadVaultPacks(storageRef);
  if (!clean) return list;
  const updated = list.map((item) => (item.id === id ? { ...item, title: clean } : item));
  persistVault(updated, storageRef);
  return updated;
}

export function deleteVaultPack(id, storageRef = (typeof window !== 'undefined' ? window.localStorage : null)) {
  const next = loadVaultPacks(storageRef).filter((item) => item.id !== id);
  persistVault(next, storageRef);
  return next;
}

export function filterVaultPacks(list, { kind = 'all', query = '' } = {}) {
  const safeList = Array.isArray(list) ? list : [];
  const q = sanitizeTextField(query || '', 60).toLowerCase();
  return safeList.filter((item) => {
    if (kind && kind !== 'all' && item.kind !== kind) return false;
    if (!q) return true;
    const hay = (item.title + ' ' + item.author + ' ' + item.recommendedStudio + ' ' + (item.context?.entityId || '')).toLowerCase();
    return hay.includes(q);
  });
}

export function computeLocalEvolutionStats(vaultList) {
  const list = Array.isArray(vaultList) ? vaultList : [];
  const reports = list
    .filter((item) => item && item.kind === 'student-report')
    .sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));

  /** @type {Record<string, number>} */
  const byStudio = { oud: 0, melograph: 0, fretlab: 0, microlab: 0, iqa: 0 };
  let scoreSum = 0;
  let scoreCount = 0;
  let bestScorePct = 0;
  let completedSteps = 0;
  let totalSteps = 0;
  /** @type {Array<{ title: string, scorePct: number, studio: string, savedAt: number }>} */
  const series = [];

  for (const r of reports) {
    if (Object.prototype.hasOwnProperty.call(byStudio, r.recommendedStudio)) {
      byStudio[r.recommendedStudio] += 1;
    }
    if (Number.isFinite(Number(r.scorePct))) {
      const sc = Math.max(0, Math.min(100, Math.round(Number(r.scorePct))));
      scoreSum += sc;
      scoreCount += 1;
      if (sc > bestScorePct) bestScorePct = sc;
      series.push({ title: r.title, scorePct: sc, studio: r.recommendedStudio, savedAt: r.savedAt || 0 });
    }
    const m = String(r.stepsSummary || '').match(/^(\d+)\/(\d+)$/);
    if (m) {
      completedSteps += Number(m[1]) || 0;
      totalSteps += Number(m[2]) || 0;
    }
  }

  return {
    totalVaultPacks: list.length,
    reportCount: reports.length,
    avgScorePct: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : 0,
    bestScorePct,
    completedSteps,
    totalSteps,
    byStudio,
    series
  };
}
