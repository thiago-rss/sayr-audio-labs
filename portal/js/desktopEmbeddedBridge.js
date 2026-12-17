// @ts-check
/**
 * desktopEmbeddedBridge.js — Ponte leve injetada apenas no bundle desktop-tauri/dist
 * Garante que atalhos globais (⌘K, ⌘1–5, ⌘0, ⌘\, ⌘Shift+D) funcionem mesmo com foco
 * dentro de qualquer estúdio, além de sincronizar tema/arquitetura instantaneamente.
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

  // 2. Receber sincronização direta de tema/arquitetura do Host Desktop
  window.addEventListener('message', (ev) => {
    const data = ev?.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'SAYR_DESKTOP_STYLE') {
      if (data.archId) document.documentElement.dataset.shape = String(data.archId);
      if (data.themeId) document.documentElement.dataset.theme = String(data.themeId);
    }
  });

  // 3. Notificar o Host que o estúdio embutido está pronto
  postToHost({ type: 'SAYR_DESKTOP_CHILD_READY' });
})();
