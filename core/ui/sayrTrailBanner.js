/**
 * sayrTrailBanner.js — Barra de Trilha Ativa .sayrpack/v3 para os 6 PWAs Web
 *
 * Paridade Web <-> macOS (equivalente à SayrActiveTrailBarView do Sayr Studio macOS).
 * Lê `?trail=<packId>&step=<idx>` na URL, exibe a meta pedagógica do passo atual e
 * permite navegar entre os passos/estúdios da trilha 100% offline e sem innerHTML.
 */

const STUDIO_SLUGS = {
  oud: 'app-oud-visualizer',
  melograph: 'App-Sayr-Melograph',
  fretlab: 'app-sayr-fretlab',
  basslab: 'app-sayr-basslab',
  microlab: 'app-sayr-microlab',
  iqa: 'app-sayr-iqa'
};

const STUDIO_LABELS = {
  oud: 'Oud Visualizer',
  melograph: 'Sayr Melograph',
  fretlab: 'Sayr FretLab',
  basslab: 'Sayr BassLab',
  microlab: 'Sayr MicroLab',
  iqa: "Sayr Iqa' Studio"
};

export const OFFLINE_TRAIL_CATALOG = {
  'rast-cairo-six-courses': {
    title: 'Rast no Cairo · 6 Ordens Fechadas & Afinação YIN',
    steps: [
      { studio: 'oud', title: 'Posições Fechadas de Rast nas 6 Ordens', goal: 'Tocar o Jins Rast (C-D-Ehb-F-G) sem depender de cordas soltas.' },
      { studio: 'melograph', title: 'Calibração Óptica do Mi Meio-Bemol (Cairo +10c)', goal: 'Sustentar Ehb4 e Bhb4 com desvio médio inferior a 15 cents no traçador YIN.' },
      { studio: 'iqa', title: 'Fraseado sobre Maqsum 4/4', goal: 'Articular cadências de Jins Rast apoiadas nos acentos Dum-Tak do Maqsum.' }
    ]
  },
  'bayati-dulab-risha': {
    title: 'Bayati Dulab & Dinâmica de Risha',
    steps: [
      { studio: 'oud', title: 'Estrutura de Dulab em Bayati (Ré)', goal: 'Executar o motivo de abertura em Jins Bayati (D-Ehb-F-G) e resolver na tônica.' },
      { studio: 'melograph', title: 'Verificação da 2ª Neutra (Ehb) e Ghammaz (G)', goal: 'Evitar baixar Ehb para Eb temperado nas frases descendentes.' },
      { studio: 'iqa', title: 'Sustentação Rítmica em Baladi 4/4', goal: 'Acompanhar o pulso duplo de Dum do Baladi mantendo a Risha relaxada.' }
    ]
  },
  'nawa-athar-taqsim-4acts': {
    title: 'Nawa Athar · Taqsim em 4 Atos & Sayr Modulador',
    steps: [
      { studio: 'oud', title: 'Taqsim em 4 Atos: Istihlal, Ghammaz, Intiqal e Qafla', goal: 'Construir frases respiradas destacando as segundas aumentadas Eb-F# e Ab-B.' },
      { studio: 'microlab', title: 'Análise Intervalar e Consonância de Nawa Athar', goal: 'Comparar a tensão melódica das duas segundas aumentadas no teclado 24-TET.' },
      { studio: 'melograph', title: 'Registro e Revisão de Contorno (Zahfa & Vibrato)', goal: 'Gravar um Taqsim de 60 segundos e revisar a precisão dos pontos de repouso.' }
    ]
  },
  'hijaz-samai-10-8': {
    title: "Hijaz & Sama'i Thaqil 10/8 · Ponte Web <-> DAW",
    steps: [
      { studio: 'oud', title: 'Transições em Compassos Ímpares (Hijaz 10/8)', goal: "Acentuar a subdivisão 3+2+2+3 do Sama'i Thaqil conduzindo ao Ghammaz (G)." },
      { studio: 'iqa', title: "Roda 360° de Sama'i Thaqil (10/8)", goal: 'Internalizar o espaço vazio do tempo 4 e a virada final 8-9-10.' },
      { studio: 'fretlab', title: 'Tradução do Maqam Hijaz no Braço Microtonal', goal: 'Exportar a escala Scala (.scl) e sincronizar MTS-ESP com os 8 AUv3s na DAW.' }
    ]
  },
  'kurd-basslab-fretless-groove': {
    title: 'Kurd Fretless Groove · BassLab & Baladi 4/4',
    steps: [
      { studio: 'basslab', title: 'Mapeamento de Jins Kurd no Braço Fretless (Ré)', goal: 'Articular D-Eb-F-G-A na 2ª e 3ª cordas com glissando controlado.' },
      { studio: 'iqa', title: 'Groove de Baixo sobre Baladi 4/4', goal: 'Ancorar os ataques nos dois Dums iniciais e preencher no tempo 4.' },
      { studio: 'melograph', title: 'Precisão de Afinação nos Graves (YIN)', goal: 'Sustentar D2, Eb2 e G2 com desvio inferior a 12 cents na leitura óptica.' }
    ]
  },
  'saba-fretlab-microtonal-guitar': {
    title: 'Saba em Cordas Trasteadas · FretLab & Tonnetz',
    steps: [
      { studio: 'fretlab', title: 'Posições de Maqam Saba (D-Ehb-F-Gb) no FretLab', goal: 'Localizar Ehb e a tensão característica entre F e Gb em duas oitavas.' },
      { studio: 'microlab', title: 'Análise do Jins Saba & Jins Hijaz Superior', goal: 'Comparar a 4ª diminuta (Gb) do Saba com Bayati e exportar Scala (.scl).' },
      { studio: 'melograph', title: 'Controle de Micro-Bend no Ehb', goal: 'Executar micro-bend de 50 cents a partir de Eb alcançando Ehb dentro de +-15 cents.' }
    ]
  },
  'sikah-microlab-53tet-ear': {
    title: 'Sikah 53-TET vs 24-TET · Treino Auditivo MicroLab',
    steps: [
      { studio: 'microlab', title: 'Comparativo 24-TET vs 53-TET (Istambul) em Sikah', goal: 'Alternar entre 24-TET e 53-TET no Tonnetz ouvindo o deslocamento de 1-2 kommas.' },
      { studio: 'melograph', title: 'Afinação Óptica da Tônica Mi Meio-Bemol', goal: 'Entoar ou tocar Ehb-F-G-Ab-Bhb mantendo a gravidade na tônica neutra.' },
      { studio: 'oud', title: 'Cadência de Jins Sikah no Oud', goal: 'Aplicar o Jins Sikah sobre o pulso lento com resolução clara na tônica.' }
    ]
  },
  'nahawand-dream-polyrhythm-lab': {
    title: 'Nahawand & Aksak 9/8 · Laboratório Dream Suite & DAW',
    steps: [
      { studio: 'iqa', title: 'Ciclo Assimétrico Aksak 9/8 (2+2+2+3)', goal: 'Internalizar a subdivisão longa final antes de gravar loops no Sayr Tape AUv3.' },
      { studio: 'oud', title: 'Motivo em Maqam Nahawand com Jins Hijaz Superior', goal: 'Construir fraseado C-D-Eb-F-G alternando menor com cor de Hijaz no 5º grau.' },
      { studio: 'microlab', title: 'Ponte MTS-ESP & Sayr Body / Optic na DAW', goal: 'Sincronizar a tabela 128 notas via MTS-ESP Master para alimentar os 8 AUv3s.' }
    ]
  }
};

function buildStepHref(packId, stepIndex, studioId) {
  const slug = STUDIO_SLUGS[studioId] || STUDIO_SLUGS.oud;
  const hash = typeof window !== 'undefined' && window.location.hash ? window.location.hash : '';
  return `../${slug}/?trail=${encodeURIComponent(packId)}&step=${stepIndex}${hash}`;
}

/**
 * Inicializa a barra flutuante de trilha ativa se `?trail=<id>` estiver presente na URL.
 * @param {{ studioId?: string }} [opts]
 */
export function initSayrTrailBanner(opts = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const params = new URLSearchParams(window.location.search || '');
  const trailId = params.get('trail');
  if (!trailId || !Object.prototype.hasOwnProperty.call(OFFLINE_TRAIL_CATALOG, trailId)) return null;

  const pack = OFFLINE_TRAIL_CATALOG[trailId];
  const rawIdx = Number.parseInt(params.get('step') || '0', 10);
  const stepIdx = Number.isFinite(rawIdx) ? Math.max(0, Math.min(pack.steps.length - 1, rawIdx)) : 0;
  const step = pack.steps[stepIdx];

  const existing = document.getElementById('sayr-active-trail-banner');
  if (existing) existing.remove();

  const bar = document.createElement('aside');
  bar.id = 'sayr-active-trail-banner';
  bar.setAttribute('aria-label', 'Trilha ativa .sayrpack/v3');
  Object.assign(bar.style, {
    position: 'fixed',
    left: '16px',
    right: '16px',
    bottom: '16px',
    zIndex: '9500',
    maxWidth: '920px',
    margin: '0 auto',
    padding: '10px 14px',
    borderRadius: '12px',
    border: '1px solid rgba(217, 166, 87, 0.45)',
    background: 'rgba(20, 17, 14, 0.94)',
    color: '#f2eadf',
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: '13px',
    backdropFilter: 'blur(10px)'
  });

  const info = document.createElement('div');
  info.style.flex = '1 1 320px';
  info.style.minWidth = '0';

  const topLine = document.createElement('div');
  topLine.style.display = 'flex';
  topLine.style.flexWrap = 'wrap';
  topLine.style.alignItems = 'center';
  topLine.style.gap = '8px';

  const badge = document.createElement('span');
  badge.textContent = `Trilha ${stepIdx + 1}/${pack.steps.length} · ${STUDIO_LABELS[step.studio] || step.studio}`;
  Object.assign(badge.style, {
    padding: '2px 8px',
    borderRadius: '999px',
    background: 'rgba(217, 166, 87, 0.18)',
    border: '1px solid rgba(217, 166, 87, 0.45)',
    color: '#dfb86c',
    fontWeight: '600',
    fontSize: '11px'
  });

  const titleEl = document.createElement('strong');
  titleEl.textContent = `${pack.title} — ${step.title}`;
  titleEl.style.fontSize = '13px';
  topLine.append(badge, titleEl);

  const goalEl = document.createElement('div');
  goalEl.textContent = step.goal;
  goalEl.style.color = '#bfb3a3';
  goalEl.style.fontSize = '12px';
  goalEl.style.marginTop = '3px';

  info.append(topLine, goalEl);

  const controls = document.createElement('div');
  controls.style.display = 'flex';
  controls.style.alignItems = 'center';
  controls.style.gap = '6px';

  const styleBtn = (el, primary = false) => {
    Object.assign(el.style, {
      padding: '6px 10px',
      borderRadius: '8px',
      border: primary ? '1px solid #dfb86c' : '1px solid rgba(242, 234, 223, 0.22)',
      background: primary ? 'rgba(217, 166, 87, 0.2)' : 'rgba(255, 255, 255, 0.06)',
      color: primary ? '#f7dfb0' : '#f2eadf',
      textDecoration: 'none',
      cursor: 'pointer',
      fontSize: '12px',
      fontWeight: '600'
    });
  };

  if (stepIdx > 0) {
    const prevStep = pack.steps[stepIdx - 1];
    const prevLink = document.createElement('a');
    prevLink.textContent = `Anterior (${STUDIO_LABELS[prevStep.studio] || prevStep.studio})`;
    prevLink.href = buildStepHref(trailId, stepIdx - 1, prevStep.studio);
    styleBtn(prevLink, false);
    controls.append(prevLink);
  }

  if (stepIdx + 1 < pack.steps.length) {
    const nextStep = pack.steps[stepIdx + 1];
    const nextLink = document.createElement('a');
    nextLink.textContent = `Próximo (${STUDIO_LABELS[nextStep.studio] || nextStep.studio})`;
    nextLink.href = buildStepHref(trailId, stepIdx + 1, nextStep.studio);
    styleBtn(nextLink, true);
    controls.append(nextLink);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = 'Fechar';
  styleBtn(closeBtn, false);
  closeBtn.addEventListener('click', () => bar.remove());
  controls.append(closeBtn);

  bar.append(info, controls);
  document.body.append(bar);
  return { trailId, stepIdx, studioId: opts.studioId || step.studio, element: bar };
}
