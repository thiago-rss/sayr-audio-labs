// @ts-check
/**
 * sayrSyncBridge.js — Ponte BroadcastChannel Live Anti-Eco + Sessao Conectada Multi-Estudio (sayr-core v2.8.0)
 * Sincroniza contexto (tema, arquitetura, idioma, A4, tonica, modo/entidade, temperamento, BPM),
 * notas tocadas ao vivo, transporte Master Clock (BPM, start/stop, compasso/pulso) e presenca ativa
 * (descoberta de pares e handshake de snapshot) entre o Portal e os 5 estudios.
 */

export const SAYR_SYNC_CHANNEL = 'sayr-audio-labs-sync-v1';
export const SAYR_LEGACY_SYNC_CHANNEL = 'sayr-audio-labs-sync';

const VALID_ARCHS = new Set(['fluid', 'faceted', 'editorial', 'monolith']);
const VALID_LANGS = new Set(['pt', 'en', 'es', 'fr', 'ar', 'tr']);
const VALID_MODES = new Set(['MAQAM', 'JINS', 'SCALE', 'CHORD', 'CADENCE']);
const VALID_TRANSPORT_ACTIONS = new Set(['start', 'stop', 'bpm', 'beat', 'bar', 'resync']);
const PEER_TTL_MS = 18000;

export function sanitizeIncomingContext(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  /** @type {Record<string, any>} */
  const patch = {};
  if (typeof raw.themeId === 'string' && /^[a-z0-9_]{2,32}$/.test(raw.themeId)) patch.themeId = raw.themeId;
  if (typeof raw.archId === 'string' && VALID_ARCHS.has(raw.archId)) patch.archId = raw.archId;
  if (typeof raw.lang === 'string' && VALID_LANGS.has(raw.lang)) patch.lang = raw.lang;
  if (Number.isFinite(Number(raw.a4Hz))) patch.a4Hz = Math.max(415, Math.min(446, Math.round(Number(raw.a4Hz) * 10) / 10));
  if (Number.isFinite(Number(raw.bpm))) patch.bpm = Math.max(30, Math.min(260, Math.round(Number(raw.bpm))));
  if (Number.isFinite(Number(raw.rootQ))) {
    const rq = ((Math.trunc(Number(raw.rootQ)) % 24) + 24) % 24;
    patch.rootQ = rq;
    if (!Number.isFinite(Number(raw.rootPc))) patch.rootPc = Math.floor(rq / 2) % 12;
  }
  if (Number.isFinite(Number(raw.rootPc))) {
    const pc = ((Math.trunc(Number(raw.rootPc)) % 12) + 12) % 12;
    patch.rootPc = pc;
    if (patch.rootQ === undefined) patch.rootQ = pc * 2;
  }
  if (typeof raw.entityId === 'string' && /^[a-z0-9_-]{2,48}$/i.test(raw.entityId)) patch.entityId = raw.entityId;
  if (typeof raw.mode === 'string' && VALID_MODES.has(raw.mode)) patch.mode = raw.mode;
  if (typeof raw.temperamentId === 'string' && /^[a-z0-9_]{2,32}$/.test(raw.temperamentId)) patch.temperamentId = raw.temperamentId;
  return Object.keys(patch).length ? patch : null;
}

export function sanitizeIncomingNote(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const freqHz = Number(raw.freqHz);
  const midi = Number(raw.midi);
  return {
    kind: raw.kind === 'off' ? 'off' : 'on',
    midi: Number.isFinite(midi) ? Math.max(0, Math.min(127, Math.trunc(midi))) : 60,
    freqHz: Number.isFinite(freqHz) && freqHz >= 0 && freqHz <= 16000 ? freqHz : 0,
    noteName: String(raw.noteName || '').replace(/[\u0000-\u001f\u007f<>"]/g, '').slice(0, 16),
    centsFrom12Tet: Number.isFinite(Number(raw.centsFrom12Tet)) ? Math.max(-200, Math.min(200, Number(raw.centsFrom12Tet))) : 0,
    src: typeof raw.src === 'string' ? raw.src.slice(0, 24) : ''
  };
}

export function sanitizeIncomingTransport(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const action = typeof raw.action === 'string' && VALID_TRANSPORT_ACTIONS.has(raw.action) ? raw.action : '';
  if (!action) return null;
  const bpmNum = Number(raw.bpm);
  const subNum = Number(raw.subdivision);
  const stepNum = Number(raw.step);
  const barNum = Number(raw.bar);
  const bpbNum = Number(raw.beatsPerBar);
  return {
    action,
    bpm: Number.isFinite(bpmNum) ? Math.max(30, Math.min(260, Math.round(bpmNum))) : 110,
    subdivision: Number.isFinite(subNum) ? Math.max(1, Math.min(16, Math.round(subNum))) : 2,
    step: Number.isFinite(stepNum) ? Math.max(0, Math.trunc(stepNum)) : 0,
    bar: Number.isFinite(barNum) ? Math.max(0, Math.trunc(barNum)) : 0,
    beatsPerBar: Number.isFinite(bpbNum) ? Math.max(1, Math.min(32, Math.round(bpbNum))) : 4,
    epochMs: Number.isFinite(Number(raw.epochMs)) ? Number(raw.epochMs) : Date.now(),
    src: typeof raw.src === 'string' ? raw.src.slice(0, 24) : ''
  };
}

export function sanitizeIncomingPracticeSession(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  if (typeof raw.lessonId === 'string' && /^[a-z0-9_.:-]{1,64}$/i.test(raw.lessonId)) out.lessonId = raw.lessonId;
  if (typeof raw.lessonTitle === 'string') {
    out.lessonTitle = raw.lessonTitle.replace(/[\u0000-\u001f\u007f<>"]/g, '').trim().slice(0, 96);
  }
  if (typeof raw.iqaId === 'string' && /^[a-z0-9_-]{2,40}$/i.test(raw.iqaId)) out.iqaId = raw.iqaId;
  const ctx = sanitizeIncomingContext(raw);
  if (ctx) Object.assign(out, ctx);
  if (typeof raw.src === 'string') out.src = raw.src.replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
  return Object.keys(out).length ? out : null;
}

export function createSayrSyncBridge({
  appId = 'studio',
  onContextPatch,
  onLiveNote,
  onTransportEvent,
  onPracticeSession,
  onPeersChange,
  getSnapshot,
  enableLegacyChannel = true
} = {}) {
  const safeAppId = String(appId || 'studio').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'studio';
  const senderId = safeAppId + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 99999).toString(36);
  let enabled = true;
  /** @type {BroadcastChannel | null} */
  let channel = null;
  /** @type {BroadcastChannel | null} */
  let legacyChannel = null;
  /** @type {Map<string, { senderId: string, appId: string, lastSeen: number }>} */
  const peers = new Map();

  const prunePeers = () => {
    const now = Date.now();
    let changed = false;
    for (const [id, info] of peers.entries()) {
      if (now - info.lastSeen > PEER_TTL_MS) {
        peers.delete(id);
        changed = true;
      }
    }
    return changed;
  };

  const listPeers = () => {
    prunePeers();
    return Array.from(peers.values()).map((p) => ({ ...p }));
  };

  const notifyPeers = () => {
    if (typeof onPeersChange === 'function') {
      try { onPeersChange(listPeers()); } catch {}
    }
  };

  const touchPeer = (id, srcApp) => {
    if (!id || id === senderId) return;
    const cleanSrc = String(srcApp || 'studio').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'studio';
    const existed = peers.has(id);
    peers.set(id, { senderId: id, appId: cleanSrc, lastSeen: Date.now() });
    if (!existed || prunePeers()) notifyPeers();
  };

  const postPresence = (type, includeSnapshot = false) => {
    if (!enabled || !channel) return false;
    const payload = includeSnapshot && typeof getSnapshot === 'function'
      ? sanitizeIncomingContext(getSnapshot())
      : null;
    try {
      channel.postMessage({ type, senderId, src: safeAppId, ts: Date.now(), payload });
      return true;
    } catch { return false; }
  };

  const handleIncomingSyncMessage = (msg) => {
    if (!enabled || !msg || typeof msg !== 'object') return false;
    if (msg.senderId && msg.senderId === senderId) return false;
    const meta = {
      src: typeof msg.src === 'string' ? msg.src.slice(0, 24) : 'unknown',
      ts: Number.isFinite(Number(msg.ts)) ? Number(msg.ts) : Date.now()
    };

    if (msg.type === 'SAYR_PRESENCE_LEAVE') {
      if (msg.senderId && peers.delete(msg.senderId)) notifyPeers();
      return true;
    }

    if (msg.senderId) touchPeer(msg.senderId, meta.src);

    if (msg.type === 'SAYR_PRESENCE_PING') {
      postPresence('SAYR_PRESENCE_PONG', true);
      return true;
    }

    if (msg.type === 'SAYR_PRESENCE_PONG') {
      if (msg.payload && typeof onContextPatch === 'function') {
        const patch = sanitizeIncomingContext(msg.payload);
        if (patch) onContextPatch(patch, meta);
      }
      notifyPeers();
      return true;
    }

    if (msg.type === 'SAYR_SNAPSHOT_REQ') {
      const snap = typeof getSnapshot === 'function' ? sanitizeIncomingContext(getSnapshot()) : null;
      if (snap && channel) {
        try {
          channel.postMessage({ type: 'SAYR_CONTEXT_SYNC', senderId, src: safeAppId, ts: Date.now(), payload: snap });
        } catch {}
      }
      return true;
    }

    if (msg.type === 'SAYR_CONTEXT_SYNC') {
      const patch = sanitizeIncomingContext(msg.payload);
      if (patch && typeof onContextPatch === 'function') { onContextPatch(patch, meta); return true; }
      return false;
    }
    if (msg.type === 'SAYR_SYNC_STATE') {
      const patch = sanitizeIncomingContext(msg);
      if (patch && typeof onContextPatch === 'function') { onContextPatch(patch, meta); return true; }
      return false;
    }
    if (msg.type === 'SAYR_NOTE_LIVE' && typeof onLiveNote === 'function') {
      const note = sanitizeIncomingNote({ ...(msg.payload || {}), src: meta.src });
      if (note) { onLiveNote(note, meta); return true; }
    }
    if (msg.type === 'SAYR_TRANSPORT_SYNC' && typeof onTransportEvent === 'function') {
      const tr = sanitizeIncomingTransport({ ...(msg.payload || {}), src: meta.src });
      if (tr) { onTransportEvent(tr, meta); return true; }
    }
    if (msg.type === 'SAYR_PRACTICE_SESSION') {
      const sess = sanitizeIncomingPracticeSession({ ...(msg.payload || {}), src: meta.src });
      if (sess) {
        if (typeof onPracticeSession === 'function') onPracticeSession(sess, meta);
        else if (typeof onContextPatch === 'function') {
          const ctxPatch = sanitizeIncomingContext(sess);
          if (ctxPatch) onContextPatch(ctxPatch, meta);
        }
        return true;
      }
    }
    return false;
  };

  const handleUnload = () => { postPresence('SAYR_PRESENCE_LEAVE', false); };

  if (typeof BroadcastChannel === 'function') {
    try {
      channel = new BroadcastChannel(SAYR_SYNC_CHANNEL);
      channel.addEventListener('message', (ev) => handleIncomingSyncMessage(ev?.data));
      postPresence('SAYR_PRESENCE_PING', false);
    } catch { channel = null; }
    if (enableLegacyChannel) {
      try {
        legacyChannel = new BroadcastChannel(SAYR_LEGACY_SYNC_CHANNEL);
        legacyChannel.addEventListener('message', (ev) => handleIncomingSyncMessage(ev?.data));
      } catch { legacyChannel = null; }
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', handleUnload);
    }
  }

  return {
    senderId,
    appId: safeAppId,
    setEnabled(v) { enabled = Boolean(v); },
    isEnabled() { return enabled; },
    getConnectedPeers: listPeers,
    announcePresence() { return postPresence('SAYR_PRESENCE_PING', false); },
    requestSessionSync() { return postPresence('SAYR_SNAPSHOT_REQ', false); },
    handleIncomingSyncMessage,
    publishContext(state) {
      if (!enabled || !channel || !state) return false;
      const payload = sanitizeIncomingContext(state);
      if (!payload) return false;
      try {
        channel.postMessage({ type: 'SAYR_CONTEXT_SYNC', senderId, src: safeAppId, ts: Date.now(), payload });
        return true;
      } catch { return false; }
    },
    publishNoteEvent(kind, note) {
      if (!enabled || !channel || !note) return false;
      const clean = sanitizeIncomingNote({ ...(note || {}), kind, src: safeAppId });
      if (!clean) return false;
      try {
        channel.postMessage({ type: 'SAYR_NOTE_LIVE', senderId, src: safeAppId, ts: Date.now(), payload: clean });
        return true;
      } catch { return false; }
    },
    publishTransportEvent(ev) {
      if (!enabled || !channel || !ev) return false;
      const clean = sanitizeIncomingTransport({ ...(ev || {}), src: safeAppId });
      if (!clean) return false;
      try {
        channel.postMessage({ type: 'SAYR_TRANSPORT_SYNC', senderId, src: safeAppId, ts: Date.now(), payload: clean });
        return true;
      } catch { return false; }
    },
    publishPracticeSession(session) {
      if (!enabled || !channel || !session) return false;
      const clean = sanitizeIncomingPracticeSession({ ...(session || {}), src: safeAppId });
      if (!clean) return false;
      try {
        channel.postMessage({ type: 'SAYR_PRACTICE_SESSION', senderId, src: safeAppId, ts: Date.now(), payload: clean });
        return true;
      } catch { return false; }
    },
    close() {
      postPresence('SAYR_PRESENCE_LEAVE', false);
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('pagehide', handleUnload);
      }
      try { channel?.close(); } catch {}
      try { legacyChannel?.close(); } catch {}
      channel = null;
      legacyChannel = null;
      peers.clear();
    }
  };
}
