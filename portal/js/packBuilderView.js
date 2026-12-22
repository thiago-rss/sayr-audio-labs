/**
 * packBuilderView.js — Criador Visual de Trilhas .sayrpack/v3 (Modo Professor)
 *
 * Permite compor, validar, aplicar no portal e exportar trilhas pedagógicas ou de estúdio
 * no formato oficial `sayrpack/v3` compatível com o Portal Web e com o Sayr Studio macOS.
 * 100% DOM seguro (zero innerHTML), CSP-strict e offline-first.
 */

const MAQAM_OPTIONS = [
  { id: 'rast', label: 'Rast' },
  { id: 'bayati', label: 'Bayati' },
  { id: 'hijaz', label: 'Hijaz' },
  { id: 'nahawand', label: 'Nahawand' },
  { id: 'kurd', label: 'Kurd' },
  { id: 'saba', label: 'Saba' },
  { id: 'sikah', label: 'Sikah' },
  { id: 'nawa_athar', label: 'Nawa Athar' },
  { id: 'ajam', label: 'Ajam' },
  { id: 'hijaz_kar', label: 'Hijaz Kar' }
];

const TEMPERAMENT_OPTIONS = [
  { id: 'cairo', label: 'Cairo (Ehb +10c)' },
  { id: 'tet24', label: '24-TET Padrão' },
  { id: 'istanbul53', label: 'Istambul 53-TET' },
  { id: 'just', label: 'Justo / Zalzal' }
];

const RHYTHM_OPTIONS = [
  { id: 'maqsum', label: 'Maqsum (4/4)' },
  { id: 'baladi', label: 'Baladi (4/4)' },
  { id: 'wahda', label: 'Wahda (4/4)' },
  { id: 'samai_thaqil', label: "Sama'i Thaqil (10/8)" },
  { id: 'aksak', label: 'Aksak (9/8)' },
  { id: 'dawr_hindi', label: 'Dawr Hindi (7/8)' },
  { id: 'masmudi_kabir', label: 'Masmudi Kabir (8/4)' }
];

const STUDIO_OPTIONS = [
  { id: 'oud', label: 'Oud Visualizer' },
  { id: 'melograph', label: 'Sayr Melograph' },
  { id: 'iqa', label: "Sayr Iqa' Studio" },
  { id: 'microlab', label: 'Sayr MicroLab' },
  { id: 'fretlab', label: 'Sayr FretLab' },
  { id: 'basslab', label: 'Sayr BassLab' }
];

const ROOT_OPTIONS = [
  { q: 0, label: 'C (Dó)' },
  { q: 2, label: 'C# / Db' },
  { q: 4, label: 'D (Ré)' },
  { q: 6, label: 'Eb' },
  { q: 7, label: 'Ehb (Mi meio-bemol)' },
  { q: 8, label: 'E (Mi)' },
  { q: 10, label: 'F (Fá)' },
  { q: 14, label: 'G (Sol)' },
  { q: 18, label: 'A (Lá)' },
  { q: 20, label: 'Bb' }
];

function mkEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function slugify(str) {
  const clean = String(str || 'sayr-trilha')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'sayr-trilha';
}

function makeSelect(options, selectedValue, onChange) {
  const sel = mkEl('select', 'portal-select');
  options.forEach((opt) => {
    const o = document.createElement('option');
    o.value = String(opt.id ?? opt.q);
    o.textContent = opt.label;
    if (String(o.value) === String(selectedValue)) o.selected = true;
    sel.append(o);
  });
  sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}

/**
 * Cria o controlador do Criador Visual de Trilhas .sayrpack/v3 (Modo Professor).
 * @param {{
 *   onApplyContext: (ctx: Record<string, any>) => void,
 *   onInspectRawPack: (rawText: string, filename: string) => void,
 *   onToast: (msg: string) => void
 * }} opts
 */
export function createPackBuilderView(opts) {
  const { onApplyContext, onInspectRawPack, onToast } = opts;

  const draft = {
    title: 'Estudo Modal Personalizado',
    author: 'Professor Sayr',
    description: 'Trilha multi-estúdio construída no Modo Professor do Portal Sayr Audio Labs.',
    maqamId: 'rast',
    rootQ: 0,
    a4Hz: 440,
    temperamentId: 'cairo',
    rhythmId: 'maqsum',
    bpm: 96,
    steps: [
      {
        studio: 'oud',
        title: 'Mapeamento do Jins Base no Braço',
        goal: 'Explorar a escala base em andamento lento com estabilidade modal.'
      },
      {
        studio: 'melograph',
        title: 'Verificação Óptica de Afinação (YIN)',
        goal: 'Manter desvio médio abaixo de 15 cents nos graus neutros.'
      },
      {
        studio: 'iqa',
        title: 'Fraseado sobre o Ciclo Rítmico',
        goal: 'Articular cadências apoiadas nos acentos Dum e Tak do ciclo ativo.'
      }
    ]
  };

  function buildSayrPackObject() {
    const safeBpm = Math.max(40, Math.min(240, Number(draft.bpm) || 96));
    const safeRootQ = Number(draft.rootQ) || 0;
    const safeSteps = draft.steps.map((s) => ({
      studio: s.studio || 'oud',
      title: String(s.title || 'Etapa de Estudo').trim(),
      entityId: draft.maqamId,
      rootQ: safeRootQ,
      temperamentId: draft.temperamentId,
      rhythmId: draft.rhythmId,
      bpm: safeBpm,
      goal: String(s.goal || '').trim()
    }));

    return {
      schema: 'sayrpack/v3',
      originPlatform: 'sayr-audio-labs',
      app: 'sayr-audio-labs',
      kind: 'multi-studio-trail',
      exportedAt: new Date().toISOString(),
      meta: {
        title: String(draft.title || 'Trilha Sayr').trim(),
        author: String(draft.author || 'Sayr Audio Labs').trim(),
        description: String(draft.description || '').trim()
      },
      session: {
        entityId: draft.maqamId,
        rootQ: safeRootQ,
        a4Hz: Number(draft.a4Hz) || 440,
        temperamentId: draft.temperamentId,
        rhythmId: draft.rhythmId,
        bpm: safeBpm
      },
      project: {
        title: String(draft.title || 'Trilha Sayr').trim(),
        maqamId: draft.maqamId,
        rootQuarterTone: safeRootQ,
        a4Hz: Number(draft.a4Hz) || 440,
        temperament: draft.temperamentId,
        iqaId: draft.rhythmId,
        bpm: safeBpm
      },
      trail: {
        title: String(draft.title || 'Trilha Sayr').trim(),
        teacher: String(draft.author || 'Sayr Audio Labs').trim(),
        description: String(draft.description || '').trim(),
        steps: safeSteps
      }
    };
  }

  function downloadPack() {
    const obj = buildSayrPackObject();
    const raw = JSON.stringify(obj, null, 2);
    const filename = `${slugify(draft.title)}.sayrpack.json`;
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast(`Trilha exportada: ${filename}`);
  }

  function render() {
    const host = document.getElementById('pack-builder-body');
    if (!host) return;
    host.replaceChildren();

    const formGrid = mkEl('div', 'portal-builder-grid');

    const addField = (labelText, controlEl, fullWidth = false) => {
      const wrap = mkEl('label', fullWidth ? 'portal-builder-field is-wide' : 'portal-builder-field');
      wrap.append(mkEl('span', 'portal-builder-label', labelText), controlEl);
      formGrid.append(wrap);
    };

    const inpTitle = mkEl('input', 'portal-input');
    inpTitle.type = 'text';
    inpTitle.value = draft.title;
    inpTitle.addEventListener('input', () => { draft.title = inpTitle.value; });
    addField('Título da Trilha', inpTitle);

    const inpAuthor = mkEl('input', 'portal-input');
    inpAuthor.type = 'text';
    inpAuthor.value = draft.author;
    inpAuthor.addEventListener('input', () => { draft.author = inpAuthor.value; });
    addField('Professor / Autor', inpAuthor);

    addField('Maqam', makeSelect(MAQAM_OPTIONS, draft.maqamId, (v) => { draft.maqamId = v; }));
    addField('Tônica (Qarar)', makeSelect(ROOT_OPTIONS, draft.rootQ, (v) => { draft.rootQ = Number(v); }));
    addField('Temperamento', makeSelect(TEMPERAMENT_OPTIONS, draft.temperamentId, (v) => { draft.temperamentId = v; }));
    addField("Ritmo (Iqa')", makeSelect(RHYTHM_OPTIONS, draft.rhythmId, (v) => { draft.rhythmId = v; }));

    const inpBpm = mkEl('input', 'portal-input');
    inpBpm.type = 'number';
    inpBpm.min = '40';
    inpBpm.max = '240';
    inpBpm.value = String(draft.bpm);
    inpBpm.addEventListener('input', () => { draft.bpm = Number(inpBpm.value) || 96; });
    addField('Andamento (BPM)', inpBpm);

    const inpDesc = mkEl('input', 'portal-input');
    inpDesc.type = 'text';
    inpDesc.value = draft.description;
    inpDesc.addEventListener('input', () => { draft.description = inpDesc.value; });
    addField('Descrição Pedagógica', inpDesc, true);

    host.append(formGrid);

    // Steps list
    const stepsHeader = mkEl('div', 'portal-builder-steps-head');
    stepsHeader.append(mkEl('h3', 'portal-builder-subheading', `Passos da Trilha (${draft.steps.length})`));
    const btnAddStep = mkEl('button', 'portal-btn', '+ Adicionar Passo');
    btnAddStep.type = 'button';
    btnAddStep.addEventListener('click', () => {
      draft.steps.push({
        studio: 'oud',
        title: `Etapa ${draft.steps.length + 1}`,
        goal: 'Objetivo prático da etapa.'
      });
      render();
    });
    stepsHeader.append(btnAddStep);
    host.append(stepsHeader);

    const stepsList = mkEl('div', 'portal-builder-steps');
    draft.steps.forEach((step, idx) => {
      const row = mkEl('div', 'portal-builder-step-row');
      const top = mkEl('div', 'portal-builder-step-top');
      top.append(mkEl('span', 'portal-badge', `Passo ${idx + 1}`));
      top.append(makeSelect(STUDIO_OPTIONS, step.studio, (v) => { step.studio = v; }));

      const inpStepTitle = mkEl('input', 'portal-input');
      inpStepTitle.type = 'text';
      inpStepTitle.placeholder = 'Título do passo';
      inpStepTitle.value = step.title;
      inpStepTitle.addEventListener('input', () => { step.title = inpStepTitle.value; });
      top.append(inpStepTitle);

      if (draft.steps.length > 1) {
        const btnRemove = mkEl('button', 'portal-btn', 'Remover');
        btnRemove.type = 'button';
        btnRemove.addEventListener('click', () => {
          draft.steps.splice(idx, 1);
          render();
        });
        top.append(btnRemove);
      }

      const inpGoal = mkEl('input', 'portal-input');
      inpGoal.type = 'text';
      inpGoal.placeholder = 'Objetivo pedagógico ou de estúdio';
      inpGoal.value = step.goal;
      inpGoal.addEventListener('input', () => { step.goal = inpGoal.value; });

      row.append(top, inpGoal);
      stepsList.append(row);
    });
    host.append(stepsList);

    // Action bar
    const actions = mkEl('div', 'portal-builder-actions');

    const btnDownload = mkEl('button', 'portal-btn is-primary', 'Baixar .sayrpack.json');
    btnDownload.type = 'button';
    btnDownload.addEventListener('click', downloadPack);

    const btnInspect = mkEl('button', 'portal-btn', 'Inspecionar no Portal');
    btnInspect.type = 'button';
    btnInspect.addEventListener('click', () => {
      const obj = buildSayrPackObject();
      onInspectRawPack(JSON.stringify(obj, null, 2), `${slugify(draft.title)}.sayrpack.json`);
    });

    const btnApply = mkEl('button', 'portal-btn', 'Aplicar Contexto Agora');
    btnApply.type = 'button';
    btnApply.addEventListener('click', () => {
      onApplyContext({
        entityId: draft.maqamId,
        rootQ: draft.rootQ,
        a4Hz: draft.a4Hz,
        temperamentId: draft.temperamentId
      });
      onToast(`Contexto aplicado: ${draft.title}`);
    });

    actions.append(btnDownload, btnInspect, btnApply);
    host.append(actions);
  }

  return { render, buildSayrPackObject };
}
