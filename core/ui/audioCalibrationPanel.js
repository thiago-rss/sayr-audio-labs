// @ts-check
/**
 * audioCalibrationPanel.js — Painel Unificado de Calibração, Pré-Ganho, EQ & Presets
 * Sayr Audio Labs · DOM puro (zero innerHTML), zero JSON.parse, zero emojis, CSP-safe.
 */

import {
  CAPTURE_PRESETS,
  MASTER_FX_PRESETS,
  parseSignalChainState
} from "../audio/audioSignalChain.js";
import {
  collectFieldDiagnostics,
  downloadFieldReport
} from "../audio/fieldReportEngine.js";

const SYNC_CHANNEL_NAME = "sayr-audio-labs-sync";

/** @type {BroadcastChannel | null} */
let sharedSyncChannel = null;
/** @type {Set<(parsed: ReturnType<typeof parseSignalChainState>) => void>} */
const syncSubscribers = new Set();

function ensureSharedSyncChannel() {
  if (sharedSyncChannel || typeof BroadcastChannel !== "function") return;
  try {
    sharedSyncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    sharedSyncChannel.addEventListener("message", (ev) => {
      const msg = ev?.data;
      if (!msg || msg.type !== "SAYR_AUDIO_CHAIN_SYNC" || typeof msg.payload !== "string") return;
      const parsed = parseSignalChainState(msg.payload);
      for (const fn of Array.from(syncSubscribers)) {
        try {
          fn(parsed);
        } catch {}
      }
    });
  } catch {}
}

/**
 * @param {string} lang
 */
function getLabels(lang) {
  const code = String(lang || "pt").toLowerCase().slice(0, 2);
  const DICTS = {
    en: {
      summary: "Audio Calibration, Pre-Gain & EQ",
      captureTitle: "Capture Chain (Mic / DI)",
      capturePreset: "Input Preset",
      trimGain: "Pre-Gain",
      low: "Low",
      mid: "Mid",
      high: "High",
      compressor: "Soft Anti-Clip Compressor",
      calibrateBtn: "Auto-Calibrate Noise",
      calibrating: "Measuring room noise...",
      needMic: "Start microphone capture first to calibrate noise floor.",
      masterTitle: "Master Output EQ & Room",
      masterPreset: "Output Preset",
      room: "Room Ambience",
      resetBtn: "Reset Flat",
      fieldTitle: "Field Validation Report (100% Local)",
      fieldJsonBtn: "Export JSON",
      fieldMdBtn: "Export Markdown",
      fieldDone: "Field report exported",
      presetsCapture: {
        FLAT: "Flat (Transparent)",
        ACOUSTIC_MIC: "Acoustic Mic",
        PIEZO_DI: "Piezo / Acoustic DI",
        ELECTRIC_DI: "Electric Guitar / Bass DI",
        VOCAL_AIR: "Voice / Wind Air"
      },
      presetsMaster: {
        STUDIO_BALANCED: "Studio Balanced",
        WARM_WOOD: "Warm Wood",
        STAGE_CLARITY: "Stage Clarity",
        DRY_MONITOR: "Dry Monitor"
      },
      qualities: { SILENT: "Quiet", CLEAN: "Clean", NOISY: "Noisy", HOT_CLIP: "Hot Signal" }
    },
    pt: {
      summary: "Calibração de Áudio, Pré-Ganho & EQ",
      captureTitle: "Cadeia de Captura (Mic / DI)",
      capturePreset: "Preset de Entrada",
      trimGain: "Pré-Ganho",
      low: "Graves",
      mid: "Médios",
      high: "Agudos",
      compressor: "Compressor Suave Anti-Clip",
      calibrateBtn: "Auto-Calibrar Ruído",
      calibrating: "Medindo piso de ruído...",
      needMic: "Ative o microfone antes de auto-calibrar o ruído.",
      masterTitle: "Saída Master (EQ & Ambiência)",
      masterPreset: "Preset de Saída",
      room: "Ambiência / Room",
      resetBtn: "Zerar EQ",
      fieldTitle: "Relatório de Campo (100% Local)",
      fieldJsonBtn: "Exportar JSON",
      fieldMdBtn: "Exportar Markdown",
      fieldDone: "Relatório de campo exportado",
      presetsCapture: {
        FLAT: "Flat (Transparente)",
        ACOUSTIC_MIC: "Mic Acústico",
        PIEZO_DI: "Piezo / Linha Acústica",
        ELECTRIC_DI: "Guitarra / Baixo DI",
        VOCAL_AIR: "Voz / Sopro"
      },
      presetsMaster: {
        STUDIO_BALANCED: "Estúdio Equilibrado",
        WARM_WOOD: "Madeira Quente",
        STAGE_CLARITY: "Clareza de Palco",
        DRY_MONITOR: "Monitor Seco"
      },
      qualities: { SILENT: "Silencioso", CLEAN: "Limpo", NOISY: "Ruidoso", HOT_CLIP: "Sinal Alto" }
    },
    es: {
      summary: "Calibración de Audio, Pre-Ganancia y EQ",
      captureTitle: "Cadena de Captura (Mic / DI)",
      capturePreset: "Preset de Entrada",
      trimGain: "Pre-Ganancia",
      low: "Graves",
      mid: "Medios",
      high: "Agudos",
      compressor: "Compresor Suave Anti-Clip",
      calibrateBtn: "Auto-Calibrar Ruido",
      calibrating: "Midiendo piso de ruido...",
      needMic: "Activa el micrófono antes de calibrar el ruido ambiente.",
      masterTitle: "Salida Master (EQ y Ambiente)",
      masterPreset: "Preset de Salida",
      room: "Ambiente / Sala",
      resetBtn: "Reiniciar EQ",
      fieldTitle: "Informe de Campo (100% Local)",
      fieldJsonBtn: "Exportar JSON",
      fieldMdBtn: "Exportar Markdown",
      fieldDone: "Informe de campo exportado",
      presetsCapture: {
        FLAT: "Plano (Transparente)",
        ACOUSTIC_MIC: "Mic Acústico",
        PIEZO_DI: "Piezo / Línea Acústica",
        ELECTRIC_DI: "Guitarra / Bajo DI",
        VOCAL_AIR: "Voz / Viento"
      },
      presetsMaster: {
        STUDIO_BALANCED: "Estudio Equilibrado",
        WARM_WOOD: "Madera Cálida",
        STAGE_CLARITY: "Claridad de Escenario",
        DRY_MONITOR: "Monitor Seco"
      },
      qualities: { SILENT: "Silencioso", CLEAN: "Limpio", NOISY: "Ruidoso", HOT_CLIP: "Señal Alta" }
    },
    fr: {
      summary: "Calibrage Audio, Pré-Gain et EQ",
      captureTitle: "Chaîne de Capture (Micro / DI)",
      capturePreset: "Préréglage d'Entrée",
      trimGain: "Pré-Gain",
      low: "Graves",
      mid: "Médiums",
      high: "Aigus",
      compressor: "Compresseur Doux Anti-Clip",
      calibrateBtn: "Auto-Calibrer le Bruit",
      calibrating: "Mesure du bruit de fond...",
      needMic: "Activez d'abord le microphone pour calibrer le bruit ambiant.",
      masterTitle: "Sortie Master (EQ et Salle)",
      masterPreset: "Préréglage de Sortie",
      room: "Ambiance / Salle",
      resetBtn: "Réinitialiser EQ",
      fieldTitle: "Rapport de Terrain (100% Local)",
      fieldJsonBtn: "Exporter JSON",
      fieldMdBtn: "Exporter Markdown",
      fieldDone: "Rapport de terrain exporté",
      presetsCapture: {
        FLAT: "Plat (Transparent)",
        ACOUSTIC_MIC: "Micro Acoustique",
        PIEZO_DI: "Piézo / Ligne Acoustique",
        ELECTRIC_DI: "Guitare / Basse DI",
        VOCAL_AIR: "Voix / Vent"
      },
      presetsMaster: {
        STUDIO_BALANCED: "Studio Équilibré",
        WARM_WOOD: "Bois Chaleureux",
        STAGE_CLARITY: "Clarté de Scène",
        DRY_MONITOR: "Retour Sec"
      },
      qualities: { SILENT: "Silencieux", CLEAN: "Propre", NOISY: "Bruyant", HOT_CLIP: "Signal Fort" }
    },
    ar: {
      summary: "معايرة الصوت، الكسب المسبق والمعادل",
      captureTitle: "سلسلة الالتقاط (ميكروفون / DI)",
      capturePreset: "إعداد الإدخال",
      trimGain: "الكسب المسبق",
      low: "الجهير",
      mid: "الوسطى",
      high: "الحادة",
      compressor: "ضاغط ناعم لمنع التشويه",
      calibrateBtn: "معايرة الضوضاء تلقائياً",
      calibrating: "جاري قياس ضوضاء الغرفة...",
      needMic: "فعّل الميكروفون أولاً لمعايرة مستوى الضوضاء.",
      masterTitle: "المخرج الرئيسي (المعادل والصدى)",
      masterPreset: "إعداد الإخراج",
      room: "صدى الغرفة",
      resetBtn: "إعادة ضبط المعادل",
      fieldTitle: "تقرير الاختبار الميداني (محلي 100%)",
      fieldJsonBtn: "تصدير JSON",
      fieldMdBtn: "تصدير Markdown",
      fieldDone: "تم تصدير التقرير الميداني",
      presetsCapture: {
        FLAT: "مسطح (شفاف)",
        ACOUSTIC_MIC: "ميكروفون صوتي",
        PIEZO_DI: "بيزو / خط صوتي",
        ELECTRIC_DI: "غيتار / باس DI",
        VOCAL_AIR: "صوت / آلات نفخ"
      },
      presetsMaster: {
        STUDIO_BALANCED: "استوديو متوازن",
        WARM_WOOD: "خشب دافئ",
        STAGE_CLARITY: "وضوح المسرح",
        DRY_MONITOR: "مراقبة جافة"
      },
      qualities: { SILENT: "هادئ", CLEAN: "نقي", NOISY: "صاخب", HOT_CLIP: "إشارة عالية" }
    },
    tr: {
      summary: "Ses Kalibrasyonu, Ön Kazanç ve EQ",
      captureTitle: "Yakalama Zinciri (Mikrofon / DI)",
      capturePreset: "Giriş Ön Ayarı",
      trimGain: "Ön Kazanç",
      low: "Bas",
      mid: "Orta",
      high: "Tiz",
      compressor: "Yumuşak Anti-Clip Kompresör",
      calibrateBtn: "Gürültüyü Oto-Kalibre Et",
      calibrating: "Ortam gürültüsü ölçülüyor...",
      needMic: "Gürültü tabanını kalibre etmek için önce mikrofonu açın.",
      masterTitle: "Ana Çıkış (EQ ve Oda)",
      masterPreset: "Çıkış Ön Ayarı",
      room: "Oda Akustiği",
      resetBtn: "EQ Sıfırla",
      fieldTitle: "Saha Test Raporu (%100 Yerel)",
      fieldJsonBtn: "JSON Dışa Aktar",
      fieldMdBtn: "Markdown Dışa Aktar",
      fieldDone: "Saha raporu dışa aktarıldı",
      presetsCapture: {
        FLAT: "Düz (Şeffaf)",
        ACOUSTIC_MIC: "Akustik Mikrofon",
        PIEZO_DI: "Piezo / Akustik DI",
        ELECTRIC_DI: "Elektro Gitar / Bas DI",
        VOCAL_AIR: "Vokal / Üflemeli"
      },
      presetsMaster: {
        STUDIO_BALANCED: "Dengeli Stüdyo",
        WARM_WOOD: "Sıcak Ahşap",
        STAGE_CLARITY: "Sahne Netliği",
        DRY_MONITOR: "Kuru Monitör"
      },
      qualities: { SILENT: "Sessiz", CLEAN: "Temiz", NOISY: "Gürültülü", HOT_CLIP: "Yüksek Sinyal" }
    }
  };
  return DICTS[code] || DICTS.pt;
}

/**
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * @param {number} val
 */
function fmtDb(val) {
  const n = Number(val) || 0;
  if (Math.abs(n) < 0.05) return "0.0 dB";
  return (n > 0 ? "+" : "") + n.toFixed(1) + " dB";
}

/**
 * Monta o painel unificado de calibração, pré-ganho, EQ 3 bandas e presets dentro de mountEl.
 * @param {HTMLElement | null} mountEl
 * @param {{
 *   lang?: string,
 *   showRoomControl?: boolean,
 *   getCaptureConfig: () => any,
 *   setCaptureConfig: (patch: any) => any,
 *   applyCapturePreset: (presetId: any) => any,
 *   getMasterConfig: () => any,
 *   setMasterConfig: (patch: any) => any,
 *   applyMasterPreset: (presetId: any) => any,
 *   isListening?: () => boolean,
 *   calibrateNoiseFloor?: () => Promise<any>,
 *   onCalibrationResult?: (res: any) => void,
 *   onNotify?: (msg: string) => void
 * }} deps
 */
export function mountAudioCalibrationPanel(mountEl, deps) {
  if (!mountEl || !deps) return null;
  const L = getLabels(deps.lang || "pt");
  ensureSharedSyncChannel();

  const prevUnmount = /** @type {any} */ (mountEl).__sayrCalibUnmount;
  if (typeof prevUnmount === "function") {
    try { prevUnmount(); } catch {}
  }

  const details = /** @type {HTMLDetailsElement} */ (el("details", "sayr-calib-details"));
  details.dataset.sayrAudioCalib = "1";
  const summary = el("summary", "sayr-calib-summary", L.summary);
  details.appendChild(summary);

  const body = el("div", "sayr-calib-body");
  /** @type {any} */
  let lastNoiseResult = null;
  details.appendChild(body);

  /**
   * @param {string} labelText
   * @param {number} min
   * @param {number} max
   * @param {number} step
   * @param {(v: number) => string} formatter
   * @param {(v: number) => void} onInput
   */
  function createSliderRow(labelText, min, max, step, formatter, onInput) {
    const wrap = el("label", "sayr-calib-slider");
    const head = el("span", "sayr-calib-slider-head");
    const title = el("span", "", labelText);
    const readout = el("strong", "sayr-calib-val", "");
    readout.dir = "ltr";
    head.appendChild(title);
    head.appendChild(readout);

    const input = /** @type {HTMLInputElement} */ (el("input", "sayr-calib-range"));
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.addEventListener("input", () => {
      const val = Number(input.value);
      readout.textContent = formatter(val);
      onInput(val);
    });

    wrap.appendChild(head);
    wrap.appendChild(input);
    return {
      el: wrap,
      setValue(/** @type {number} */ v) {
        input.value = String(v);
        readout.textContent = formatter(v);
      }
    };
  }

  // --- Seção 1: Captura ---
  const capSection = el("div", "sayr-calib-section");
  capSection.appendChild(el("div", "sayr-calib-heading", L.captureTitle));

  const capPresetWrap = el("label", "sayr-calib-field");
  capPresetWrap.appendChild(el("span", "", L.capturePreset));
  const selCapPreset = /** @type {HTMLSelectElement} */ (el("select", "sayr-calib-select"));
  selCapPreset.dataset.sayrRole = "capture-preset";
  for (const key of Object.keys(CAPTURE_PRESETS)) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = /** @type {any} */ (L.presetsCapture)[key] || key;
    selCapPreset.appendChild(opt);
  }
  selCapPreset.addEventListener("change", () => {
    deps.applyCapturePreset(selCapPreset.value);
    syncFromEngines();
  });
  capPresetWrap.appendChild(selCapPreset);
  capSection.appendChild(capPresetWrap);

  const trimRow = createSliderRow(L.trimGain, 0.25, 4.0, 0.05, (v) => v.toFixed(2) + "x", (v) => {
    deps.setCaptureConfig({ trimGain: v });
  });
  capSection.appendChild(trimRow.el);

  const capEqGrid = el("div", "sayr-calib-eq-grid");
  const capLow = createSliderRow(L.low, -12, 12, 0.5, fmtDb, (v) => deps.setCaptureConfig({ eqLowDb: v }));
  const capMid = createSliderRow(L.mid, -12, 12, 0.5, fmtDb, (v) => deps.setCaptureConfig({ eqMidDb: v }));
  const capHigh = createSliderRow(L.high, -12, 12, 0.5, fmtDb, (v) => deps.setCaptureConfig({ eqHighDb: v }));
  capEqGrid.appendChild(capLow.el);
  capEqGrid.appendChild(capMid.el);
  capEqGrid.appendChild(capHigh.el);
  capSection.appendChild(capEqGrid);

  const capToolsRow = el("div", "sayr-calib-actions");
  const compLabel = el("label", "sayr-calib-check");
  const compInput = /** @type {HTMLInputElement} */ (document.createElement("input"));
  compInput.type = "checkbox";
  compInput.addEventListener("change", () => {
    deps.setCaptureConfig({ compressorEnabled: compInput.checked });
  });
  compLabel.appendChild(compInput);
  compLabel.appendChild(el("span", "", L.compressor));
  capToolsRow.appendChild(compLabel);

  const calBtn = /** @type {HTMLButtonElement} */ (el("button", "sayr-calib-btn", L.calibrateBtn));
  calBtn.type = "button";
  calBtn.dataset.sayrRole = "auto-calibrate";
  const calStatus = el("div", "sayr-calib-status", "");
  calStatus.dir = "ltr";

  calBtn.addEventListener("click", async () => {
    if (typeof deps.isListening === "function" && !deps.isListening()) {
      calStatus.textContent = L.needMic;
      deps.onNotify?.(L.needMic);
      return;
    }
    if (typeof deps.calibrateNoiseFloor !== "function") return;
    calBtn.disabled = true;
    calStatus.textContent = L.calibrating;
    try {
      const res = await deps.calibrateNoiseFloor();
      const qLabel = /** @type {any} */ (L.qualities)[res.quality] || res.quality;
      const summaryTxt = qLabel + " · Gate " + Number(res.suggestedGate).toFixed(3) + " · Trim " + Number(res.recommendedTrimGain).toFixed(2) + "x";
      calStatus.textContent = summaryTxt;
      lastNoiseResult = res;
      deps.onCalibrationResult?.(res);
      deps.onNotify?.(summaryTxt);
      syncFromEngines();
    } catch {
      calStatus.textContent = "";
    } finally {
      calBtn.disabled = false;
    }
  });
  capToolsRow.appendChild(calBtn);
  capSection.appendChild(capToolsRow);
  capSection.appendChild(calStatus);
  body.appendChild(capSection);

  // --- Seção 2: Master EQ & Ambiência ---
  const mstSection = el("div", "sayr-calib-section");
  mstSection.appendChild(el("div", "sayr-calib-heading", L.masterTitle));

  const mstPresetRow = el("div", "sayr-calib-preset-row");
  const mstPresetWrap = el("label", "sayr-calib-field");
  mstPresetWrap.appendChild(el("span", "", L.masterPreset));
  const selMstPreset = /** @type {HTMLSelectElement} */ (el("select", "sayr-calib-select"));
  selMstPreset.dataset.sayrRole = "master-preset";
  for (const key of Object.keys(MASTER_FX_PRESETS)) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = /** @type {any} */ (L.presetsMaster)[key] || key;
    selMstPreset.appendChild(opt);
  }
  selMstPreset.addEventListener("change", () => {
    deps.applyMasterPreset(selMstPreset.value);
    syncFromEngines();
  });
  mstPresetWrap.appendChild(selMstPreset);
  mstPresetRow.appendChild(mstPresetWrap);

  const resetBtn = /** @type {HTMLButtonElement} */ (el("button", "sayr-calib-btn sayr-calib-btn-ghost", L.resetBtn));
  resetBtn.type = "button";
  resetBtn.addEventListener("click", () => {
    deps.applyCapturePreset("FLAT");
    deps.applyMasterPreset("STUDIO_BALANCED");
    syncFromEngines();
  });
  mstPresetRow.appendChild(resetBtn);
  mstSection.appendChild(mstPresetRow);

  const mstEqGrid = el("div", "sayr-calib-eq-grid");
  const mstLow = createSliderRow(L.low, -12, 12, 0.5, fmtDb, (v) => deps.setMasterConfig({ eqLowDb: v }));
  const mstMid = createSliderRow(L.mid, -12, 12, 0.5, fmtDb, (v) => deps.setMasterConfig({ eqMidDb: v }));
  const mstHigh = createSliderRow(L.high, -12, 12, 0.5, fmtDb, (v) => deps.setMasterConfig({ eqHighDb: v }));
  mstEqGrid.appendChild(mstLow.el);
  mstEqGrid.appendChild(mstMid.el);
  mstEqGrid.appendChild(mstHigh.el);
  mstSection.appendChild(mstEqGrid);

  /** @type {ReturnType<typeof createSliderRow> | null} */
  let roomRow = null;
  if (deps.showRoomControl) {
    roomRow = createSliderRow(L.room, 0, 0.65, 0.02, (v) => Math.round(v * 100) + "%", (v) => {
      deps.setMasterConfig({ roomMix: v });
    });
    mstSection.appendChild(roomRow.el);
  }
  body.appendChild(mstSection);

  // --- Seção 3: Relatório de Campo (100% Local) ---
  const fieldSection = el("div", "sayr-calib-section");
  fieldSection.appendChild(el("div", "sayr-calib-heading", L.fieldTitle));
  const fieldRow = el("div", "sayr-calib-actions");
  const btnFieldJson = /** @type {HTMLButtonElement} */ (el("button", "sayr-calib-btn", L.fieldJsonBtn));
  btnFieldJson.type = "button";
  btnFieldJson.dataset.sayrRole = "field-report-json";
  const btnFieldMd = /** @type {HTMLButtonElement} */ (el("button", "sayr-calib-btn sayr-calib-btn-ghost", L.fieldMdBtn));
  btnFieldMd.type = "button";
  btnFieldMd.dataset.sayrRole = "field-report-md";
  const fieldStatus = el("div", "sayr-calib-status", "");
  fieldStatus.dir = "ltr";

  /** @param {'json' | 'md'} fmt */
  const handleFieldExport = async (fmt) => {
    btnFieldJson.disabled = true;
    btnFieldMd.disabled = true;
    try {
      const ctxExtra = typeof deps.getFieldContext === "function" ? (deps.getFieldContext() || {}) : {};
      const report = await collectFieldDiagnostics({
        appId: deps.appId || ctxExtra.appId,
        appName: deps.appName || ctxExtra.appName,
        appVersion: deps.appVersion || ctxExtra.appVersion,
        lang: deps.lang || "pt",
        audioContext: ctxExtra.audioContext || null,
        probeAudioContext: !ctxExtra.audioContext,
        probeMidi: !ctxExtra.midiScan,
        instrumentProfileId: ctxExtra.instrumentProfileId || "",
        midiScan: ctxExtra.midiScan || null,
        captureConfig: deps.getCaptureConfig?.() || null,
        masterConfig: deps.getMasterConfig?.() || null,
        noiseCalibration: ctxExtra.lastNoiseSummary || lastNoiseResult || null,
        extra: ctxExtra.extra || null
      });
      const file = downloadFieldReport(report, fmt);
      const msg = L.fieldDone + (file ? ": " + file : "");
      fieldStatus.textContent = msg;
      deps.onNotify?.(msg);
    } finally {
      btnFieldJson.disabled = false;
      btnFieldMd.disabled = false;
    }
  };
  btnFieldJson.addEventListener("click", () => { void handleFieldExport("json"); });
  btnFieldMd.addEventListener("click", () => { void handleFieldExport("md"); });
  fieldRow.appendChild(btnFieldJson);
  fieldRow.appendChild(btnFieldMd);
  fieldSection.appendChild(fieldRow);
  fieldSection.appendChild(fieldStatus);
  body.appendChild(fieldSection);

  function syncFromEngines() {
    const cap = deps.getCaptureConfig?.() || CAPTURE_PRESETS.FLAT;
    const mst = deps.getMasterConfig?.() || MASTER_FX_PRESETS.STUDIO_BALANCED;
    selCapPreset.value = cap.presetId || "FLAT";
    trimRow.setValue(Number(cap.trimGain ?? 1.0));
    capLow.setValue(Number(cap.eqLowDb ?? 0));
    capMid.setValue(Number(cap.eqMidDb ?? 0));
    capHigh.setValue(Number(cap.eqHighDb ?? 0));
    compInput.checked = Boolean(cap.compressorEnabled);

    selMstPreset.value = mst.presetId || "STUDIO_BALANCED";
    mstLow.setValue(Number(mst.eqLowDb ?? 0));
    mstMid.setValue(Number(mst.eqMidDb ?? 0));
    mstHigh.setValue(Number(mst.eqHighDb ?? 0));
    if (roomRow) roomRow.setValue(Number(mst.roomMix ?? 0.18));
  }

  /** @param {ReturnType<typeof parseSignalChainState>} parsed */
  const onExternalSync = (parsed) => {
    if (!details.isConnected) {
      syncSubscribers.delete(onExternalSync);
      return;
    }
    if (parsed?.capture) {
      selCapPreset.value = parsed.capture.presetId;
      trimRow.setValue(parsed.capture.trimGain);
      capLow.setValue(parsed.capture.eqLowDb);
      capMid.setValue(parsed.capture.eqMidDb);
      capHigh.setValue(parsed.capture.eqHighDb);
      compInput.checked = parsed.capture.compressorEnabled;
    }
    if (parsed?.master) {
      selMstPreset.value = parsed.master.presetId;
      mstLow.setValue(parsed.master.eqLowDb);
      mstMid.setValue(parsed.master.eqMidDb);
      mstHigh.setValue(parsed.master.eqHighDb);
      if (roomRow) roomRow.setValue(parsed.master.roomMix);
    }
  };
  syncSubscribers.add(onExternalSync);

  mountEl.replaceChildren(details);
  syncFromEngines();

  const unmount = () => {
    syncSubscribers.delete(onExternalSync);
  };
  /** @type {any} */ (mountEl).__sayrCalibUnmount = unmount;

  return { sync: syncFromEngines, unmount };
}
