// @ts-check
/**
 * fieldReportEngine.js — Coletor & Exportador de Relatório de Campo 100% Local (sayr-core v2.4.0)
 * Privacidade total: nenhum dado sai do navegador; zero innerHTML, zero JSON.parse, zero emojis, CSP-safe.
 */

export const FIELD_REPORT_SCHEMA = 'sayr-field-report/v1';

const MAX_ERRORS = 20;
const GLOBAL_ERR_KEY = '__sayrFieldReportErrors';
const GLOBAL_TAP_KEY = '__sayrFieldReportTapInstalled';

function getErrorStore() {
  const g = /** @type {any} */ (typeof globalThis !== 'undefined' ? globalThis : {});
  if (!Array.isArray(g[GLOBAL_ERR_KEY])) g[GLOBAL_ERR_KEY] = [];
  return g[GLOBAL_ERR_KEY];
}

function pushFieldError(kind, message, source = '') {
  const store = getErrorStore();
  const cleanMsg = String(message || 'Unknown error').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 220);
  const cleanSrc = String(source || '').replace(/^https?:\/\/[^/]+/i, '').trim().slice(0, 140);
  store.push({
    at: new Date().toISOString(),
    kind,
    message: cleanMsg,
    ...(cleanSrc ? { source: cleanSrc } : {})
  });
  if (store.length > MAX_ERRORS) store.splice(0, store.length - MAX_ERRORS);
}

export function installFieldErrorTap(win = typeof window !== 'undefined' ? window : null) {
  if (!win || typeof win.addEventListener !== 'function') return false;
  if (win[GLOBAL_TAP_KEY]) return true;
  win[GLOBAL_TAP_KEY] = true;
  try {
    win.addEventListener('error', (ev) => {
      pushFieldError('error', ev?.message || ev?.error?.message || 'Runtime error', ev?.filename || '');
    });
    win.addEventListener('unhandledrejection', (ev) => {
      const reason = ev?.reason;
      const msg = reason instanceof Error ? reason.message : String(reason || 'Unhandled rejection');
      pushFieldError('unhandledrejection', msg);
    });
  } catch {}
  return true;
}

export function getCapturedFieldErrors() {
  return getErrorStore().slice();
}

function secToMs(sec) {
  return typeof sec === 'number' && Number.isFinite(sec) && sec >= 0
    ? Number((sec * 1000).toFixed(2))
    : null;
}

export async function collectFieldDiagnostics(opts = {}) {
  const win = opts.win !== undefined ? opts.win : (typeof window !== 'undefined' ? window : null);
  const nav = opts.nav !== undefined ? opts.nav : (typeof navigator !== 'undefined' ? navigator : null);
  const doc = typeof document !== 'undefined' ? document : null;

  const AudioCtxCtor = win ? (win.AudioContext || win.webkitAudioContext || null) : null;
  const capabilities = {
    webAudio: Boolean(typeof AudioCtxCtor === 'function'),
    audioWorklet: Boolean(win && typeof win.AudioWorkletNode === 'function'),
    mediaDevices: Boolean(nav && nav.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function'),
    webMidi: Boolean(nav && typeof nav.requestMIDIAccess === 'function'),
    bleMidi: Boolean(nav && nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function'),
    serviceWorker: Boolean(nav && 'serviceWorker' in nav),
    broadcastChannel: Boolean(typeof BroadcastChannel === 'function'),
    clipboard: Boolean(nav && nav.clipboard && typeof nav.clipboard.writeText === 'function')
  };

  let sampleRate = null;
  let audioState = 'unavailable';
  let baseLatencyMs = null;
  let outputLatencyMs = null;

  let ctx = opts.audioContext || null;
  let tempCtx = null;
  if (!ctx && opts.probeAudioContext && typeof AudioCtxCtor === 'function') {
    try {
      tempCtx = new AudioCtxCtor();
      ctx = tempCtx;
    } catch {}
  }
  if (ctx) {
    sampleRate = typeof ctx.sampleRate === 'number' ? ctx.sampleRate : null;
    audioState = typeof ctx.state === 'string' ? ctx.state : 'unknown';
    baseLatencyMs = secToMs(ctx.baseLatency);
    outputLatencyMs = secToMs(ctx.outputLatency);
  }
  if (tempCtx) {
    try { await tempCtx.close(); } catch {}
  }

  let midi = {
    checked: false,
    inputCount: 0,
    outputCount: 0,
    inputs: /** @type {string[]} */ ([]),
    outputs: /** @type {string[]} */ ([]),
    error: ''
  };
  if (opts.midiScan && typeof opts.midiScan === 'object') {
    const ins = Array.isArray(opts.midiScan.inputs) ? opts.midiScan.inputs.map((x) => String(x).slice(0, 80)) : [];
    const outs = Array.isArray(opts.midiScan.outputs) ? opts.midiScan.outputs.map((x) => String(x).slice(0, 80)) : [];
    midi = {
      checked: Boolean(opts.midiScan.checked),
      inputCount: ins.length,
      outputCount: outs.length,
      inputs: ins,
      outputs: outs,
      error: String(opts.midiScan.error || '').slice(0, 120)
    };
  } else if (opts.probeMidi && capabilities.webMidi) {
    try {
      const access = await nav.requestMIDIAccess({ sysex: false });
      const ins = [...access.inputs.values()].map((p) => String(p.name || p.id || 'MIDI In').slice(0, 80));
      const outs = [...access.outputs.values()].map((p) => String(p.name || p.id || 'MIDI Out').slice(0, 80));
      midi = { checked: true, inputCount: ins.length, outputCount: outs.length, inputs: ins, outputs: outs, error: '' };
    } catch (err) {
      midi = { checked: true, inputCount: 0, outputCount: 0, inputs: [], outputs: [], error: String(err?.message || 'denied').slice(0, 120) };
    }
  }

  let swInfo = { controlled: false, scriptUrl: '' };
  if (capabilities.serviceWorker && nav?.serviceWorker?.controller) {
    const rawUrl = String(nav.serviceWorker.controller.scriptURL || '');
    swInfo = {
      controlled: true,
      scriptUrl: rawUrl.replace(/^https?:\/\/[^/]+/i, '').slice(0, 120)
    };
  }

  const cap = opts.captureConfig && typeof opts.captureConfig === 'object' ? opts.captureConfig : null;
  const mst = opts.masterConfig && typeof opts.masterConfig === 'object' ? opts.masterConfig : null;

  const inferredId = String(opts.appId || (win?.location?.pathname || 'sayr').replace(/^\/+|\/+$/g, '').split('/')[0] || 'sayr')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32) || 'sayr';

  return {
    schema: FIELD_REPORT_SCHEMA,
    generatedAt: new Date().toISOString(),
    privacy: '100% local anonymized diagnostic snapshot (no remote telemetry)',
    app: {
      id: inferredId,
      name: String(opts.appName || doc?.title || 'Sayr Audio Labs').slice(0, 90),
      version: String(opts.appVersion || '').slice(0, 24),
      lang: String(opts.lang || doc?.documentElement?.lang || 'pt').slice(0, 12),
      dir: String(doc?.documentElement?.dir || 'ltr'),
      themeId: String(doc?.documentElement?.dataset?.theme || doc?.documentElement?.dataset?.portalMode || '').slice(0, 32),
      archId: String(doc?.documentElement?.dataset?.shape || '').slice(0, 24),
      protocol: String(win?.location?.protocol || ''),
      path: String(win?.location?.pathname || '').slice(0, 120),
      isSecureContext: Boolean(win?.isSecureContext)
    },
    environment: {
      userAgent: String(nav?.userAgent || 'non-browser').slice(0, 220),
      platform: String(nav?.userAgentData?.platform || nav?.platform || '').slice(0, 60),
      language: String(nav?.language || '').slice(0, 24),
      hardwareConcurrency: typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
      deviceMemoryGb: typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null,
      maxTouchPoints: typeof nav?.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0,
      viewport: win ? { width: Number(win.innerWidth) || 0, height: Number(win.innerHeight) || 0 } : null,
      dpr: typeof win?.devicePixelRatio === 'number' ? Number(win.devicePixelRatio.toFixed(2)) : null
    },
    capabilities,
    audio: {
      sampleRate,
      state: audioState,
      baseLatencyMs,
      outputLatencyMs,
      instrumentProfileId: String(opts.instrumentProfileId || '').slice(0, 40),
      capture: cap ? {
        presetId: String(cap.presetId || 'FLAT'),
        trimGain: Number(cap.trimGain ?? 1),
        eqLowDb: Number(cap.eqLowDb ?? 0),
        eqMidDb: Number(cap.eqMidDb ?? 0),
        eqHighDb: Number(cap.eqHighDb ?? 0),
        compressorEnabled: Boolean(cap.compressorEnabled)
      } : null,
      master: mst ? {
        presetId: String(mst.presetId || 'STUDIO_BALANCED'),
        eqLowDb: Number(mst.eqLowDb ?? 0),
        eqMidDb: Number(mst.eqMidDb ?? 0),
        eqHighDb: Number(mst.eqHighDb ?? 0),
        roomMix: mst.roomMix !== undefined ? Number(mst.roomMix) : null
      } : null,
      noiseCalibration: opts.noiseCalibration || null
    },
    midi,
    serviceWorker: swInfo,
    extra: opts.extra && typeof opts.extra === 'object' ? opts.extra : null,
    notes: String(opts.notes || '').trim().slice(0, 600),
    runtimeErrors: getCapturedFieldErrors()
  };
}

export function formatFieldReportMarkdown(report) {
  const r = report || {};
  const caps = r.capabilities || {};
  const aud = r.audio || {};
  const env = r.environment || {};
  const midi = r.midi || {};
  const lines = [
    '# Sayr Audio Labs — Field Validation Report',
    '',
    '- **Schema:** ' + (r.schema || FIELD_REPORT_SCHEMA),
    '- **Generated At (UTC):** ' + (r.generatedAt || ''),
    '- **Studio / App:** ' + (r.app?.name || '') + (r.app?.version ? ' (v' + r.app.version + ')' : '') + ' [' + (r.app?.id || '') + ']',
    '- **Locale / Dir:** ' + (r.app?.lang || '') + ' / ' + (r.app?.dir || 'ltr') + (r.app?.themeId ? ' · Theme: ' + r.app.themeId : '') + (r.app?.archId ? ' · Arch: ' + r.app.archId : ''),
    '- **Origin Context:** protocol=' + (r.app?.protocol || '-') + ' · secureContext=' + String(Boolean(r.app?.isSecureContext)) + ' · SW=' + (r.serviceWorker?.controlled ? r.serviceWorker.scriptUrl : 'uncontrolled'),
    '',
    '## Environment & Hardware',
    '- **Platform:** ' + (env.platform || '-') + ' · CPU cores: ' + (env.hardwareConcurrency ?? '-') + ' · Touch points: ' + (env.maxTouchPoints ?? 0),
    '- **Viewport:** ' + (env.viewport ? env.viewport.width + 'x' + env.viewport.height : '-') + ' @ ' + (env.dpr ?? '-') + 'x DPR',
    '- **User-Agent:** ' + (env.userAgent || '-'),
    '',
    '## Browser Capabilities',
    '- Web Audio: ' + (caps.webAudio ? 'YES' : 'NO') + ' · AudioWorklet: ' + (caps.audioWorklet ? 'YES' : 'NO') + ' · Mic API: ' + (caps.mediaDevices ? 'YES' : 'NO'),
    '- Web MIDI (USB): ' + (caps.webMidi ? 'YES' : 'NO') + ' · BLE MIDI: ' + (caps.bleMidi ? 'YES' : 'NO') + ' · BroadcastChannel: ' + (caps.broadcastChannel ? 'YES' : 'NO'),
    '',
    '## Audio Engine & Calibration',
    '- **Sample Rate:** ' + (aud.sampleRate ? aud.sampleRate + ' Hz' : 'n/a') + ' · **State:** ' + (aud.state || 'n/a'),
    '- **Latency (base / output):** ' + (aud.baseLatencyMs ?? 'n/a') + ' ms / ' + (aud.outputLatencyMs ?? 'n/a') + ' ms',
    '- **Capture Preset:** ' + (aud.capture ? aud.capture.presetId + ' (trim ' + aud.capture.trimGain + 'x, comp=' + aud.capture.compressorEnabled + ')' : 'n/a'),
    '- **Master Preset:** ' + (aud.master ? aud.master.presetId : 'n/a'),
    '- **Noise Calibration:** ' + (aud.noiseCalibration ? (typeof aud.noiseCalibration === 'string' ? aud.noiseCalibration : JSON.stringify(aud.noiseCalibration)) : 'not measured'),
    '',
    '## MIDI Devices',
    '- **Checked:** ' + (midi.checked ? 'YES' : 'NO') + (midi.error ? ' · Error: ' + midi.error : ''),
    '- **Inputs (' + (midi.inputCount || 0) + '):** ' + (midi.inputs?.length ? midi.inputs.join(', ') : 'none'),
    '- **Outputs (' + (midi.outputCount || 0) + '):** ' + (midi.outputs?.length ? midi.outputs.join(', ') : 'none'),
    '',
    '## Captured Runtime Errors (' + (Array.isArray(r.runtimeErrors) ? r.runtimeErrors.length : 0) + ')'
  ];

  if (Array.isArray(r.runtimeErrors) && r.runtimeErrors.length > 0) {
    for (const err of r.runtimeErrors) {
      lines.push('- [' + err.at + '] (' + err.kind + ') ' + err.message + (err.source ? ' @ ' + err.source : ''));
    }
  } else {
    lines.push('- None');
  }

  if (r.notes) {
    lines.push('', '## Field Notes', r.notes);
  }
  lines.push('');
  return lines.join('\n');
}

export function downloadFieldReport(report, format = 'json') {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return '';
  const isMd = format === 'md';
  const appSlug = String(report?.app?.id || 'sayr').replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'sayr';
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const filename = 'sayr-field-report-' + appSlug + '-' + stamp + (isMd ? '.md' : '.json');
  const content = isMd ? formatFieldReportMarkdown(report) : JSON.stringify(report, null, 2) + '\n';
  const mime = isMd ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

installFieldErrorTap();
