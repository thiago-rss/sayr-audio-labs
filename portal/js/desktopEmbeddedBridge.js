// @ts-check
/**
 * desktopEmbeddedBridge.js — Ponte leve injetada apenas no bundle desktop-tauri/dist
 * Garante que atalhos globais (⌘K, ⌘1–5, ⌘0, ⌘\, ⌘Shift+D, ⌘Shift+M) funcionem mesmo
 * com foco dentro de qualquer estúdio, sincroniza tema/arquitetura e repassa eventos
 * de redimensionamento fluido de janela para redesenho imediato de Canvas/SVG.
 */
(function initSayrDesktopEmbeddedBridge() {
  if (typeof window === 'undefined' || window.parent === window) return;

  const postToHost = (payload) => {
    try {
      window.parent.postMessage(payload, window.location.origin);
    } catch {
      try { window.parent.postMessage(payload, '*'); } catch { /* ignore */ }
    }
  };

  // 1. Repasse de atalhos Desktop globais mesmo quando o foco está dentro do estúdio
  window.addEventListener('keydown', (ev) => {
    const mod = ev.metaKey || ev.ctrlKey;
    if (!mod) return;
    const key = (ev.key || '').toLowerCase();

    if (key === 'k') {
      ev.preventDefault();
      ev.stopPropagation();
      postToHost({ type: 'SAYR_DESKTOP_HOTKEY', action: 'command-mirror' });
    } else if (key === '0') {
      ev.preventDefault();
      ev.stopPropagation();
      postToHost({ type: 'SAYR_DESKTOP_HOTKEY', action: 'sanctuary' });
    } else if (key >= '1' && key <= '5') {
      ev.preventDefault();
      ev.stopPropagation();
      postToHost({ type: 'SAYR_DESKTOP_HOTKEY', action: 'portal', index: Number(key) - 1 });
    } else if (key === '\\') {
      ev.preventDefault();
      ev.stopPropagation();
      postToHost({ type: 'SAYR_DESKTOP_HOTKEY', action: 'toggle-rail' });
    } else if (ev.shiftKey && key === 'd') {
      ev.preventDefault();
      ev.stopPropagation();
      postToHost({ type: 'SAYR_DESKTOP_HOTKEY', action: 'toggle-drone' });
    } else if (ev.shiftKey && key === 'm') {
      ev.preventDefault();
      ev.stopPropagation();
      postToHost({ type: 'SAYR_DESKTOP_HOTKEY', action: 'toggle-mirror' });
    }
  }, true);

  // 2. Receber sincronização direta de tema/arquitetura e viewport do Host Desktop
  /** @type {ReturnType<typeof setTimeout> | null} */
  let resizeTimer = null;
  window.addEventListener('message', (ev) => {
    const data = ev?.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'SAYR_DESKTOP_STYLE') {
      if (data.archId) document.documentElement.dataset.shape = String(data.archId);
      if (data.themeId) document.documentElement.dataset.theme = String(data.themeId);
    } else if (data.type === 'SAYR_DESKTOP_VIEWPORT') {
      if (data.tier) document.documentElement.dataset.desktopTier = String(data.tier);
      document.documentElement.dataset.desktopMirror = data.mirror ? 'true' : 'false';
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 60);
    }
  });

  // 3. Notificar o Host que o estúdio embutido está pronto
  document.documentElement.dataset.desktopEmbedded = 'true';
  postToHost({ type: 'SAYR_DESKTOP_CHILD_READY' });
})();
