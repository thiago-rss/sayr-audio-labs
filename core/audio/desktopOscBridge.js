// @ts-check
/**
 * desktopOscBridge.js — Ponte OSC 1.0 Bidirecional (Fase N2) para o Sayr Desktop Studio
 * Conecta eventos Tauri `sayr://osc-in` (UDP local) + emissor de contexto/transporte
 * Zero-Build ESM · Strict CSP · Seguro no Web Desktop (fallback limpo sem erro)
 */

const VALID_MAQAMS = new Set(['rast', 'bayati', 'hijaz', 'nahawand', 'kurd', 'saba', 'sikah', 'ajam']);

export function normalizeIncomingOscPayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const address = String(raw.address || '').trim();
  if (!address.startsWith('/sayr/')) return null;

  /** @type {{ address: string, action?: 'start' | 'stop' | 'bpm', entityId?: string, rootQ?: number, bpm?: number, a4Hz?: number }} */
  const out = { address };

  if (typeof raw.action === 'string') {
    const act = raw.action.trim().toLowerCase();
    if (act === 'start' || act === 'stop' || act === 'bpm') out.action = act;
  }

  const rawEntity = raw.entity_id ?? raw.entityId;
  if (typeof rawEntity === 'string') {
    const clean = rawEntity.trim().toLowerCase().replace(/^maqam_/, '');
    if (VALID_MAQAMS.has(clean)) out.entityId = clean;
  }

  const rawRoot = raw.root_q ?? raw.rootQ;
  if (rawRoot !== undefined && rawRoot !== null && Number.isFinite(Number(rawRoot))) {
    const q = Math.round(Number(rawRoot));
    if (q >= 0 && q <= 22) out.rootQ = q - (q % 2);
  }

  if (raw.bpm !== undefined && raw.bpm !== null && Number.isFinite(Number(raw.bpm))) {
    out.bpm = Math.max(40, Math.min(220, Math.round(Number(raw.bpm))));
  }

  const rawA4 = raw.a4_hz ?? raw.a4Hz;
  if (rawA4 !== undefined && rawA4 !== null && Number.isFinite(Number(rawA4))) {
    out.a4Hz = Math.max(415, Math.min(446, Math.round(Number(rawA4) * 10) / 10));
  }

  return out;
}

export function formatOscPreview(msg) {
  if (!msg || !msg.address) return 'OSC: —';
  const parts = [msg.address];
  if (msg.action) parts.push(msg.action);
  if (msg.entityId) parts.push(msg.entityId);
  if (Number.isFinite(msg.rootQ)) parts.push(`q${msg.rootQ}`);
  if (Number.isFinite(msg.bpm)) parts.push(`${msg.bpm} BPM`);
  if (Number.isFinite(msg.a4Hz)) parts.push(`A4=${msg.a4Hz}`);
  return `OSC IN: ${parts.join(' · ')}`;
}

/**
 * @param {{
 *   onOscMessage?: (msg: ReturnType<typeof normalizeIncomingOscPayload>) => void,
 *   onStatusChange?: (status: { listening: boolean, port: number, messagesReceived: number, detail: string }) => void
 * }} [opts]
 */
export function createDesktopOscBridge(opts = {}) {
  let listening = false;
  let listenPort = 9001;
  let messagesReceived = 0;
  let unlistenFn = null;

  function getTauri() {
    return /** @type {any} */ (globalThis)?.__TAURI__ || null;
  }

  function invoke(cmd, args = {}) {
    const fn = getTauri()?.core?.invoke;
    if (typeof fn !== 'function') return Promise.resolve(null);
    return fn(cmd, args).catch(() => null);
  }

  function emitStatus(detail) {
    if (typeof opts.onStatusChange === 'function') {
      try {
        opts.onStatusChange({ listening, port: listenPort, messagesReceived, detail });
      } catch {}
    }
  }

  function dispatchNormalized(raw) {
    const clean = normalizeIncomingOscPayload(raw);
    if (!clean) return false;
    messagesReceived += 1;
    if (typeof opts.onOscMessage === 'function') {
      try { opts.onOscMessage(clean); } catch {}
    }
    return true;
  }

  async function ensureEventHook() {
    if (unlistenFn) return;
    const listen = getTauri()?.event?.listen;
    if (typeof listen !== 'function') return;
    try {
      unlistenFn = await listen('sayr://osc-in', (ev) => {
        dispatchNormalized(ev?.payload);
      });
    } catch {}
  }

  async function startListener(port = 9001) {
    listenPort = Math.max(1024, Math.min(65535, Math.round(Number(port) || 9001)));
    await ensureEventHook();
    const res = await invoke('sayr_start_osc_listener', { port: listenPort });
    if (res && typeof res === 'object') {
      listening = Boolean(res.listening);
      listenPort = Number(res.port) || listenPort;
      messagesReceived = Number(res.messages_received) || messagesReceived;
      emitStatus(String(res.detail || ''));
      return { listening, port: listenPort, messagesReceived, detail: String(res.detail || '') };
    }
    listening = false;
    const detail = 'OSC UDP requer runtime Tauri Desktop';
    emitStatus(detail);
    return { listening, port: listenPort, messagesReceived, detail };
  }

  async function stopListener() {
    const res = await invoke('sayr_stop_osc_listener', {});
    listening = false;
    const detail = res?.detail ? String(res.detail) : 'OSC UDP inativo';
    emitStatus(detail);
    return { listening, port: listenPort, messagesReceived, detail };
  }

  function sendTransport(action, bpm, port = 9000) {
    return invoke('sayr_send_osc_transport', { action, bpm, port });
  }

  function sendContext({ entityId, rootQ, a4Hz }, port = 9000) {
    return invoke('sayr_send_osc_context', {
      entityId: String(entityId || 'rast'),
      rootQ: Number(rootQ) || 0,
      a4Hz: Number(a4Hz) || 440,
      port
    });
  }

  return {
    startListener,
    stopListener,
    sendTransport,
    sendContext,
    injectTestMessage: dispatchNormalized,
    isListening: () => listening,
    getListenPort: () => listenPort
  };
}
