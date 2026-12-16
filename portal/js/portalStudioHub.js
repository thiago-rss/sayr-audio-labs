// @ts-check
/**
 * portalStudioHub.js — Orquestracao Multi-Estudio (Master Clock + Split-View) & Plataforma Docente .sayrpack v2 + Cadernos SVG (Fase 5)
 * 100% DOM API, zero innerHTML, zero emojis, CSP-safe, 6 idiomas (PT/EN/ES/FR/AR/TR).
 */
import { SAYR_STUDIOS, buildPortalStudioUrls } from '../../core/hub/studioRegistry.js';
import { createSayrSyncBridge } from '../../core/hub/sayrSyncBridge.js';
import { buildMultiStudioTrailPack } from '../../core/hub/sayrpackCodec.js';
import { buildWorkbookSvgPlate } from '../../core/ui/workbookExporter.js';
import { listBibliographyByDomain, formatCitationText } from '../../core/theory/bibliographyRegistry.js';

const HUB_COPY = Object.freeze({
  pt: {
    clockTitle: 'Master Clock Multi-Estudio (BroadcastChannel)',
    clockSub: 'Sincronize BPM, pulso e inicio/parada entre todas as abas abertas dos 5 estudios.',
    startClock: 'Iniciar Clock',
    stopClock: 'Parar Clock',
    splitTitle: 'Bancada Dupla (Split-View)',
    leftStudio: 'Estudio Esquerdo',
    rightStudio: 'Estudio Direito',
    openSplit: 'Abrir Split-View',
    closeSplit: 'Fechar Split-View',
    openDualTabs: 'Abrir em 2 Abas (#s=...)',
    teacherTitle: 'Plataforma Docente .sayrpack v2 & Caderno Vetorial',
    trailTitlePh: 'Titulo da Trilha (ex.: Maqam Rast Completo)',
    teacherPh: 'Nome do Professor / Escola',
    exportTrail: 'Baixar Trilha .sayrpack v2',
    saveTrailVault: 'Salvar Trilha no Cofre',
    exportWorkbook: 'Exportar Caderno Vetorial (.svg / PDF)',
    savedToast: 'Trilha .sayrpack v2 salva no Cofre.'
  },
  en: {
    clockTitle: 'Multi-Studio Master Clock (BroadcastChannel)',
    clockSub: 'Sync BPM, beat pulse, and transport start/stop across all open studio tabs.',
    startClock: 'Start Clock',
    stopClock: 'Stop Clock',
    splitTitle: 'Dual Workbench (Split-View)',
    leftStudio: 'Left Studio',
    rightStudio: 'Right Studio',
    openSplit: 'Open Split-View',
    closeSplit: 'Close Split-View',
    openDualTabs: 'Open in 2 Tabs (#s=...)',
    teacherTitle: 'Teacher Platform .sayrpack v2 & Vector Workbook',
    trailTitlePh: 'Trail Title (e.g., Complete Maqam Rast)',
    teacherPh: 'Teacher / School Name',
    exportTrail: 'Download .sayrpack v2 Trail',
    saveTrailVault: 'Save Trail to Vault',
    exportWorkbook: 'Export Vector Workbook (.svg / PDF)',
    savedToast: 'Trail .sayrpack v2 saved to Vault.'
  },
  es: {
    clockTitle: 'Master Clock Multi-Estudio (BroadcastChannel)',
    clockSub: 'Sincroniza BPM, pulso e inicio/parada entre todas las pestanas abiertas.',
    startClock: 'Iniciar Clock',
    stopClock: 'Detener Clock',
    splitTitle: 'Mesa Doble (Split-View)',
    leftStudio: 'Estudio Izquierdo',
    rightStudio: 'Estudio Derecho',
    openSplit: 'Abrir Split-View',
    closeSplit: 'Cerrar Split-View',
    openDualTabs: 'Abrir en 2 Pestanas (#s=...)',
    teacherTitle: 'Plataforma Docente .sayrpack v2 y Cuaderno Vectorial',
    trailTitlePh: 'Titulo de la Ruta (ej.: Maqam Rast)',
    teacherPh: 'Nombre del Profesor / Escuela',
    exportTrail: 'Descargar Ruta .sayrpack v2',
    saveTrailVault: 'Guardar Ruta en Cofre',
    exportWorkbook: 'Exportar Cuaderno Vectorial (.svg / PDF)',
    savedToast: 'Ruta .sayrpack v2 guardada en el Cofre.'
  },
  fr: {
    clockTitle: 'Master Clock Multi-Studios (BroadcastChannel)',
    clockSub: 'Synchronisez le BPM, la pulsation et le transport entre tous les onglets ouverts.',
    startClock: 'Demarrer Clock',
    stopClock: 'Arreter Clock',
    splitTitle: 'Double Banc (Split-View)',
    leftStudio: 'Studio Gauche',
    rightStudio: 'Studio Droit',
    openSplit: 'Ouvrir Split-View',
    closeSplit: 'Fermer Split-View',
    openDualTabs: 'Ouvrir en 2 Onglets (#s=...)',
    teacherTitle: 'Plateforme Enseignant .sayrpack v2 & Cahier Vectoriel',
    trailTitlePh: 'Titre du Parcours (ex.: Maqam Rast)',
    teacherPh: 'Nom de l’Enseignant / Ecole',
    exportTrail: 'Telecharger Parcours .sayrpack v2',
    saveTrailVault: 'Enregistrer au Coffre',
    exportWorkbook: 'Exporter Cahier Vectoriel (.svg / PDF)',
    savedToast: 'Parcours .sayrpack v2 enregistre au Coffre.'
  },
  ar: {
    clockTitle: 'الساعة الرئيسية متعددة الاستوديوهات (BroadcastChannel)',
    clockSub: 'مزامنة سرعة الإيقاع والنبض والتشغيل والإيقاف عبر جميع علامات الاستوديوهات المفتوحة.',
    startClock: 'تشغيل الساعة',
    stopClock: 'إيقاف الساعة',
    splitTitle: 'المنصة المزدوجة (Split-View)',
    leftStudio: 'الاستوديو الأيسر',
    rightStudio: 'الاستوديو الأيمن',
    openSplit: 'فتح العرض المزدوج',
    closeSplit: 'إغلاق العرض المزدوج',
    openDualTabs: 'فتح في نافذتين (#s=...)',
    teacherTitle: 'منصة المعلم .sayrpack v2 والدفتر المتجهي',
    trailTitlePh: 'عنوان المسار (مثال: مقام راست)',
    teacherPh: 'اسم المعلم / المدرسة',
    exportTrail: 'تنزيل مسار .sayrpack v2',
    saveTrailVault: 'حفظ المسار في الخزنة',
    exportWorkbook: 'تصدير الدفتر المتجهي (.svg / PDF)',
    savedToast: 'تم حفظ مسار .sayrpack v2 في الخزنة.'
  },
  tr: {
    clockTitle: 'Coklu Studiyo Master Clock (BroadcastChannel)',
    clockSub: 'Tum acik studiyo sekmeleri arasinda BPM, vurus ve baslat/durdur senkronizasyonu.',
    startClock: 'Saati Baslat',
    stopClock: 'Saati Durdur',
    splitTitle: 'Ikili Tezgah (Split-View)',
    leftStudio: 'Sol Studiyo',
    rightStudio: 'Sag Studiyo',
    openSplit: 'Split-View Ac',
    closeSplit: 'Split-View Kapat',
    openDualTabs: '2 Sekmede Ac (#s=...)',
    teacherTitle: 'Ogretmen Platformu .sayrpack v2 & Vektorel Defter',
    trailTitlePh: 'Rota Basligi (orn.: Makam Rast)',
    teacherPh: 'Ogretmen / Okul Adi',
    exportTrail: '.sayrpack v2 Rotasi Indir',
    saveTrailVault: 'Kasaya Kaydet',
    exportWorkbook: 'Vektorel Defter Disa Aktar (.svg / PDF)',
    savedToast: '.sayrpack v2 rotasi Kasaya kaydedildi.'
  }
});

function mkEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  return el;
}

function downloadBlob(text, filename, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function createPortalStudioHub({ onSaveVault, onToast } = {}) {
  const syncBridge = createSayrSyncBridge({ appId: 'portal-master' });
  const hubState = {
    bpm: 100,
    clockRunning: false,
    beatStep: 0,
    timerId: null,
    leftStudio: 'iqa',
    rightStudio: 'oud',
    splitOpen: false,
    trailTitle: 'Maqam Rast · Trilha Integrada',
    teacherName: ''
  };

  function stopClock() {
    if (hubState.timerId !== null) {
      clearInterval(hubState.timerId);
      hubState.timerId = null;
    }
    if (hubState.clockRunning) {
      hubState.clockRunning = false;
      syncBridge.publishTransportEvent({ action: 'stop', bpm: hubState.bpm, step: 0, bar: 0 });
    }
  }

  function startClock(onPulse) {
    stopClock();
    hubState.clockRunning = true;
    hubState.beatStep = 0;
    syncBridge.publishTransportEvent({ action: 'start', bpm: hubState.bpm, step: 0, bar: 0 });
    const intervalMs = Math.max(150, Math.round(60000 / hubState.bpm));
    hubState.timerId = setInterval(() => {
      if (!hubState.clockRunning) return;
      hubState.beatStep += 1;
      syncBridge.publishTransportEvent({
        action: 'beat',
        bpm: hubState.bpm,
        step: hubState.beatStep % 4,
        bar: Math.floor(hubState.beatStep / 4)
      });
      onPulse?.(hubState.beatStep);
    }, intervalMs);
  }

  function buildCurrentTrail(st) {
    return buildMultiStudioTrailPack({
      title: hubState.trailTitle || 'Trilha Multi-Estudio Sayr',
      teacher: hubState.teacherName || 'Sayr Audio Labs',
      description: `Trilha sincronizada em ${st.entityId} (A4=${st.a4Hz}Hz)`,
      session: {
        entityId: st.entityId,
        rootQ: st.rootQ,
        a4Hz: st.a4Hz,
        temperamentId: st.temperamentId,
        bpm: hubState.bpm
      },
      steps: [
        { studio: hubState.leftStudio, title: `Base & Pulso (${hubState.leftStudio})`, instructions: `Manter ${hubState.bpm} BPM em ${st.entityId}`, targetPct: 85 },
        { studio: hubState.rightStudio, title: `Pratica Principal (${hubState.rightStudio})`, instructions: `Executar frases em ${st.entityId} (A4=${st.a4Hz}Hz)`, targetPct: 80 },
        { studio: 'melograph', title: 'Validacao Optica de Entonacao', instructions: 'Registrar take e verificar desvio em cents', targetPct: 85 }
      ]
    });
  }

  function renderInto(host, st) {
    const c = HUB_COPY[st.lang] || HUB_COPY.pt;
    const frag = document.createDocumentFragment();

    // 1. Master Clock Card
    const clockCard = mkEl('article', 'wb-card');
    const clockHead = mkEl('div', 'wb-card-head');
    const pulseBadge = mkEl('span', 'wb-badge', hubState.clockRunning ? `LIVE · ${hubState.bpm} BPM` : `${hubState.bpm} BPM`);
    clockHead.append(mkEl('strong', 'wb-card-title', c.clockTitle), pulseBadge);
    clockCard.append(clockHead, mkEl('p', 'portal-muted wb-card-desc', c.clockSub));

    const clockBar = mkEl('div', 'wb-actions-row');
    const bpmInput = document.createElement('input');
    bpmInput.type = 'number';
    bpmInput.min = '40';
    bpmInput.max = '220';
    bpmInput.value = String(hubState.bpm);
    bpmInput.className = 'wb-input';
    bpmInput.setAttribute('aria-label', 'Master Clock BPM');
    bpmInput.addEventListener('change', () => {
      hubState.bpm = Math.max(40, Math.min(220, Math.round(Number(bpmInput.value) || 100)));
      bpmInput.value = String(hubState.bpm);
      syncBridge.publishTransportEvent({ action: 'bpm', bpm: hubState.bpm });
      if (hubState.clockRunning) startClock((s) => { pulseBadge.textContent = `LIVE · ${hubState.bpm} BPM · #${(s % 4) + 1}`; });
      else pulseBadge.textContent = `${hubState.bpm} BPM`;
    });

    const toggleClockBtn = mkEl('button', 'wb-btn is-primary', hubState.clockRunning ? c.stopClock : c.startClock);
    toggleClockBtn.type = 'button';
    toggleClockBtn.addEventListener('click', () => {
      if (hubState.clockRunning) {
        stopClock();
        toggleClockBtn.textContent = c.startClock;
        pulseBadge.textContent = `${hubState.bpm} BPM`;
      } else {
        startClock((s) => { pulseBadge.textContent = `LIVE · ${hubState.bpm} BPM · #${(s % 4) + 1}`; });
        toggleClockBtn.textContent = c.stopClock;
      }
    });
    clockBar.append(bpmInput, toggleClockBtn);
    clockCard.append(clockBar);
    frag.append(clockCard);

    // 2. Dual Workbench (Split-View) Card
    const splitCard = mkEl('article', 'wb-card');
    splitCard.append(mkEl('strong', 'wb-card-title', c.splitTitle));
    const selRow = mkEl('div', 'wb-actions-row');

    const makeStudioSelect = (label, currentVal, onChange) => {
      const sel = document.createElement('select');
      sel.className = 'wb-select';
      sel.setAttribute('aria-label', label);
      for (const s of SAYR_STUDIOS) {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = s.name;
        sel.append(opt);
      }
      sel.value = currentVal;
      sel.addEventListener('change', () => onChange(sel.value));
      return sel;
    };

    const leftSel = makeStudioSelect(c.leftStudio, hubState.leftStudio, (v) => { hubState.leftStudio = v; renderInto(host, st); });
    const rightSel = makeStudioSelect(c.rightStudio, hubState.rightStudio, (v) => { hubState.rightStudio = v; renderInto(host, st); });
    const urls = buildPortalStudioUrls({
      entityId: st.entityId,
      rootQ: st.rootQ,
      a4Hz: st.a4Hz,
      temperamentId: st.temperamentId,
      themeId: st.themeId,
      archId: st.archId,
      lang: st.lang
    });

    const splitBtn = mkEl('button', 'wb-btn is-primary', hubState.splitOpen ? c.closeSplit : c.openSplit);
    splitBtn.type = 'button';
    splitBtn.addEventListener('click', () => {
      hubState.splitOpen = !hubState.splitOpen;
      renderInto(host, st);
    });

    const dualTabsBtn = mkEl('button', 'wb-btn', c.openDualTabs);
    dualTabsBtn.type = 'button';
    dualTabsBtn.addEventListener('click', () => {
      const u1 = urls[hubState.leftStudio];
      const u2 = urls[hubState.rightStudio];
      if (u1) window.open(u1, '_blank', 'noopener,noreferrer');
      if (u2) window.open(u2, '_blank', 'noopener,noreferrer');
    });

    selRow.append(leftSel, rightSel, splitBtn, dualTabsBtn);
    splitCard.append(selRow);

    if (hubState.splitOpen) {
      const splitGrid = mkEl('div', 'wb-split-grid');
      for (const sid of [hubState.leftStudio, hubState.rightStudio]) {
        const frame = document.createElement('iframe');
        frame.className = 'wb-split-frame';
        frame.title = sid;
        frame.src = urls[sid] || '';
        frame.setAttribute('loading', 'lazy');
        splitGrid.append(frame);
      }
      splitCard.append(splitGrid);
    }
    frag.append(splitCard);

    // 3. Teacher Platform .sayrpack v2 + Vector Workbook Exporter
    const teacherCard = mkEl('article', 'wb-card');
    teacherCard.append(mkEl('strong', 'wb-card-title', c.teacherTitle));

    const inpRow = mkEl('div', 'wb-actions-row');
    const titleInp = document.createElement('input');
    titleInp.type = 'text';
    titleInp.className = 'wb-input';
    titleInp.placeholder = c.trailTitlePh;
    titleInp.value = hubState.trailTitle;
    titleInp.addEventListener('input', () => { hubState.trailTitle = titleInp.value; });

    const teacherInp = document.createElement('input');
    teacherInp.type = 'text';
    teacherInp.className = 'wb-input';
    teacherInp.placeholder = c.teacherPh;
    teacherInp.value = hubState.teacherName;
    teacherInp.addEventListener('input', () => { hubState.teacherName = teacherInp.value; });
    inpRow.append(titleInp, teacherInp);

    const btnRow = mkEl('div', 'wb-actions-row');
    const dlTrailBtn = mkEl('button', 'wb-btn is-primary', c.exportTrail);
    dlTrailBtn.type = 'button';
    dlTrailBtn.addEventListener('click', () => {
      const pack = buildCurrentTrail(st);
      downloadBlob(JSON.stringify(pack, null, 2), `sayr-trail-${st.entityId}.sayrpack`, 'application/json;charset=utf-8');
    });

    const saveVaultBtn = mkEl('button', 'wb-btn', c.saveTrailVault);
    saveVaultBtn.type = 'button';
    saveVaultBtn.addEventListener('click', () => {
      const pack = buildCurrentTrail(st);
      onSaveVault?.(JSON.stringify(pack, null, 2), pack.meta?.title || hubState.trailTitle);
      onToast?.(c.savedToast);
    });

    const wbBtn = mkEl('button', 'wb-btn', c.exportWorkbook);
    wbBtn.type = 'button';
    wbBtn.addEventListener('click', () => {
      const pack = buildCurrentTrail(st);
      const refs = listBibliographyByDomain().flatMap((d) => d.entries).slice(0, 3).map(formatCitationText);
      const svg = buildWorkbookSvgPlate({
        title: pack.meta?.title || hubState.trailTitle,
        author: pack.meta?.author || 'Sayr Audio Labs',
        lang: st.lang,
        entityId: st.entityId,
        a4Hz: st.a4Hz,
        temperamentId: st.temperamentId,
        trailSteps: pack.trail?.steps || [],
        references: refs
      });
      downloadBlob(svg, `sayr-workbook-${st.entityId}.svg`, 'image/svg+xml;charset=utf-8');
    });

    btnRow.append(dlTrailBtn, saveVaultBtn, wbBtn);
    teacherCard.append(inpRow, btnRow);
    frag.append(teacherCard);

    host.replaceChildren(frag);
  }

  return {
    renderInto,
    stop() {
      stopClock();
    },
    dispose() {
      stopClock();
      syncBridge.close();
    }
  };
}
