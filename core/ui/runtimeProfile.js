// @ts-check
/**
 * runtimeProfile.js — Perfil de Runtime Desacoplado (Desktop Studio vs Mobile Companion)
 * sayr-core v2.17.0 · Zero-Build ESM · Strict CSP · Offline PWA
 *
 * Permite que a versao Desktop (Web Chromium/Firefox ou Tauri v2) desbloqueie
 * recursos completos (multi-painel, Web MIDI/MPE, File System Access, DSP avancado)
 * sem ser limitada pelas restricoes do WebKit mobile, mantendo a versao Web 100% acessivel.
 */

export const RUNTIME_PROFILE_STORAGE_KEY = 'sayr_runtime_profile_v1';

/**
 * Detecta capacidades reais do ambiente atual sem depender de user-agent fragil.
 * @param {any} [env]
 */
export function detectRuntimeCapabilities(env = {}) {
  const win = env.win || (typeof window !== 'undefined' ? window : null);
  const nav = env.nav || (typeof navigator !== 'undefined' ? navigator : null);
  const ua = String(nav?.userAgent || '');
  const maxTouchPoints = Number(nav?.maxTouchPoints || 0);
  const width = Number(win?.innerWidth || 1366);
  const height = Number(win?.innerHeight || 840);
  const coarsePointer = Boolean(
    typeof win?.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches
  );

  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (ua.includes('Macintosh') && maxTouchPoints > 1);
  const isMobileWebKit = isIOS || (/AppleWebKit/i.test(ua) && /Mobile/i.test(ua) && !/Chrome|CriOS|Edg/i.test(ua));
  const isTauriDesktop = Boolean(win && ('__TAURI_INTERNALS__' in win || '__TAURI__' in win));
  const isSmallViewport = Math.min(width, height) < 768;

  return {
    isMobileWebKit,
    isTauriDesktop,
    isSmallViewport,
    coarsePointer,
    hasWebMidi: Boolean(nav && typeof nav.requestMIDIAccess === 'function'),
    hasWebBluetooth: Boolean(nav && Boolean(nav.bluetooth)),
    hasFileSystemAccess: Boolean(win && typeof win.showOpenFilePicker === 'function'),
    hasAudioWorklet: Boolean(win && typeof win.AudioWorkletNode === 'function'),
    hasSharedArrayBuffer: typeof SharedArrayBuffer === 'function',
    hasBroadcastChannel: typeof BroadcastChannel === 'function',
    viewport: { width, height }
  };
}

/**
 * Resolve o perfil ativo: 'desktop-studio' ou 'mobile-companion'.
 * Aceita override explicito (?profile=desktop|mobile) ou preferencia salva.
 * @param {any} [env]
 */
export function resolveRuntimeProfile(env = {}) {
  const caps = detectRuntimeCapabilities(env);
  const win = env.win || (typeof window !== 'undefined' ? window : null);

  let forced = '';
  try {
    const search = String(win?.location?.search || '');
    const params = new URLSearchParams(search);
    const qp = String(params.get('profile') || '').toLowerCase();
    if (qp === 'desktop' || qp === 'desktop-studio') forced = 'desktop-studio';
    else if (qp === 'mobile' || qp === 'mobile-companion') forced = 'mobile-companion';
  } catch {}

  if (!forced) {
    try {
      const saved = String(win?.localStorage?.getItem(RUNTIME_PROFILE_STORAGE_KEY) || '');
      if (saved === 'desktop-studio' || saved === 'mobile-companion') forced = saved;
    } catch {}
  }

  const profile = forced || (
    caps.isTauriDesktop
      ? 'desktop-studio'
      : ((caps.isMobileWebKit || (caps.isSmallViewport && caps.coarsePointer)) ? 'mobile-companion' : 'desktop-studio')
  );

  return {
    profile,
    isDesktopStudio: profile === 'desktop-studio',
    isMobileCompanion: profile === 'mobile-companion',
    capabilities: caps
  };
}

/**
 * Aplica os data-attributes no <html> para desacoplar estilos e comportamentos
 * entre Desktop Studio e Mobile Companion em qualquer app da suite.
 */
export function applyRuntimeProfileToDom(env = {}) {
  const info = resolveRuntimeProfile(env);
  const doc = env.doc || (typeof document !== 'undefined' ? document : null);
  if (doc?.documentElement) {
    doc.documentElement.dataset.sayrRuntime = info.profile;
    doc.documentElement.dataset.sayrWebkitMobile = info.capabilities.isMobileWebKit ? '1' : '0';
    doc.documentElement.dataset.sayrMidi = info.capabilities.hasWebMidi ? '1' : '0';
    doc.documentElement.dataset.sayrTauri = info.capabilities.isTauriDesktop ? '1' : '0';
  }
  return info;
}

export function setSavedRuntimeProfile(profile) {
  if (typeof window === 'undefined') return;
  try {
    if (profile === 'desktop-studio' || profile === 'mobile-companion') {
      window.localStorage?.setItem(RUNTIME_PROFILE_STORAGE_KEY, profile);
    } else {
      window.localStorage?.removeItem(RUNTIME_PROFILE_STORAGE_KEY);
    }
  } catch {}
}
