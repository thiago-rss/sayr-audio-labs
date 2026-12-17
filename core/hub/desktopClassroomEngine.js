// @ts-check
/**
 * desktopClassroomEngine.js — Motor da Sala de Aula Professor–Aluno & Relatórios Pedagógicos (Fase N4)
 * Fluxo completo de conservatório e ensino individual 100% local (zero nuvem, zero contas):
 * - Criação e validação de tarefas `teacher-assignment` (.sayrpack)
 * - Execução pelo aluno com checklist interativo, reflexões e vínculo com gravações da Fase N3
 * - Exportação de entrega `student-submission` (.sayrpack) e relatório pedagógico em Markdown (.md)
 * Zero-Build ESM · Strict CSP · Anti-XSS · Anti-Prototype Pollution
 */

export const CLASSROOM_STORAGE_KEY = 'sayr_desktop_classroom_v1';

const SAFE_TEXT = (v, max = 160, fallback = '') => {
  const s = String(v ?? '').replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  return s || fallback;
};

const SAFE_MULTILINE = (v, max = 1600) => {
  return String(v ?? '')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);
};

export function createDefaultClassroomState() {
  return {
    assignment: {
      title: 'Estudo de Entonação — Maqam Rast',
      teacher: '',
      student: '',
      targetToleranceCents: 15,
      targetDurationMin: 15,
      notes: 'Sustentar a tônica com o drone de referência e observar a estabilidade da terça neutra (Sikah) antes de acelerar o andamento.',
      checklist: [
        { id: 'chk_1', text: 'Estabilizar tônica e quinta justa com o drone mestre', done: false },
        { id: 'chk_2', text: 'Entoar o jins principal em andamento lento (<= 72 BPM)', done: false },
        { id: 'chk_3', text: 'Gravar um trecho curto com marcadores de fraseado', done: false }
      ]
    },
    reflections: '',
    updatedAt: ''
  };
}

/**
 * Normaliza lista de itens do checklist a partir de strings ou objetos.
 * @param {unknown} rawList
 */
export function normalizeChecklist(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .slice(0, 30)
    .map((item, idx) => {
      if (typeof item === 'string') {
        const text = SAFE_TEXT(item, 180);
        return text ? { id: `chk_${idx + 1}`, text, done: false } : null;
      }
      if (item && typeof item === 'object') {
        const obj = /** @type {Record<string, unknown>} */ (item);
        const text = SAFE_TEXT(obj.text ?? obj.label ?? obj.title, 180);
        if (!text) return null;
        return {
          id: SAFE_TEXT(obj.id, 32, `chk_${idx + 1}`),
          text,
          done: Boolean(obj.done)
        };
      }
      return null;
    })
    .filter(Boolean);
}

/**
 * Constrói um pacote `.sayrpack` canônico de tarefa do professor ou entrega do aluno.
 */
export function buildClassroomSayrpack({
  kind = 'teacher-assignment',
  session = {},
  assignment = {},
  reflections = '',
  recording = null,
  practiceSeconds = 0
}) {
  const safeKind = kind === 'student-submission' ? 'student-submission' : 'teacher-assignment';
  const checklist = normalizeChecklist(assignment.checklist);
  const tol = Math.max(5, Math.min(35, Math.round(Number(assignment.targetToleranceCents) || 15)));
  const targetMin = Math.max(1, Math.min(180, Math.round(Number(assignment.targetDurationMin) || 15)));

  const pack = {
    schema: 'sayrpack/v1',
    app: 'sayr-desktop-studio',
    kind: safeKind,
    createdAt: new Date().toISOString(),
    session: {
      entityId: SAFE_TEXT(session.entityId, 32, 'rast'),
      rootQ: Number.isFinite(Number(session.rootQ)) ? Number(session.rootQ) : 0,
      a4Hz: Number.isFinite(Number(session.a4Hz)) ? Number(session.a4Hz) : 440,
      bpm: Number.isFinite(Number(session.bpm)) ? Number(session.bpm) : 108,
      layout: SAFE_TEXT(session.layout, 16, 'trio'),
      panes: Array.isArray(session.panes) ? session.panes.slice(0, 3).map((p) => SAFE_TEXT(p, 24, 'oud')) : ['oud', 'melograph', 'iqa']
    },
    assignment: {
      title: SAFE_TEXT(assignment.title, 120, 'Estudo Orientado'),
      teacher: SAFE_TEXT(assignment.teacher, 80, ''),
      student: SAFE_TEXT(assignment.student, 80, ''),
      targetToleranceCents: tol,
      targetDurationMin: targetMin,
      notes: SAFE_MULTILINE(assignment.notes, 1200),
      checklist
    }
  };

  if (safeKind === 'student-submission') {
    const summary = computeClassroomSummary({
      checklist,
      practiceSeconds,
      midiNotes: recording?.midiNotes || [],
      targetToleranceCents: tol
    });
    pack.submission = {
      submittedAt: new Date().toISOString(),
      practiceSeconds: Math.max(0, Math.round(Number(practiceSeconds) || 0)),
      reflections: SAFE_MULTILINE(reflections, 1600),
      summary,
      recording: recording ? {
        wavFilename: SAFE_TEXT(recording.wavFilename, 120, 'sayr-session.wav'),
        durationSec: Math.max(0, Math.round((Number(recording.durationSec) || 0) * 100) / 100),
        markerCount: Array.isArray(recording.markers) ? recording.markers.length : 0,
        noteCount: Array.isArray(recording.midiNotes) ? recording.midiNotes.length : 0,
        markers: (Array.isArray(recording.markers) ? recording.markers : []).slice(0, 100).map((m) => ({
          timeSec: Math.max(0, Math.round((Number(m?.timeSec) || 0) * 100) / 100),
          label: SAFE_TEXT(m?.label, 80, 'Marca')
        }))
      } : null
    };
  }

  return pack;
}

/**
 * Faz o parse seguro de um `.sayrpack` de sala de aula (`teacher-assignment` ou `student-submission`).
 */
export function parseClassroomSayrpack(rawInput) {
  let obj = rawInput;
  if (typeof rawInput === 'string') {
    try {
      obj = JSON.parse(rawInput, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v));
    } catch {
      return { ok: false, error: 'JSON inválido' };
    }
  }
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'Objeto inválido' };
  const schema = String(obj.schema || '');
  if (schema !== 'sayrpack/v1' && schema !== 'oudpack/v1') return { ok: false, error: 'Schema não suportado' };
  const kind = String(obj.kind || '');
  if (kind !== 'teacher-assignment' && kind !== 'student-submission') {
    return { ok: false, error: 'Pacote não é de sala de aula' };
  }

  const rawAssign = obj.assignment && typeof obj.assignment === 'object' ? obj.assignment : {};
  const checklist = normalizeChecklist(rawAssign.checklist);
  const tol = Math.max(5, Math.min(35, Math.round(Number(rawAssign.targetToleranceCents) || 15)));
  const targetMin = Math.max(1, Math.min(180, Math.round(Number(rawAssign.targetDurationMin) || 15)));

  const assignment = {
    title: SAFE_TEXT(rawAssign.title, 120, 'Estudo Orientado'),
    teacher: SAFE_TEXT(rawAssign.teacher, 80, ''),
    student: SAFE_TEXT(rawAssign.student, 80, ''),
    targetToleranceCents: tol,
    targetDurationMin: targetMin,
    notes: SAFE_MULTILINE(rawAssign.notes, 1200),
    checklist: checklist.length ? checklist : createDefaultClassroomState().assignment.checklist
  };

  const session = obj.session && typeof obj.session === 'object' ? {
    entityId: SAFE_TEXT(obj.session.entityId, 32, '').replace(/^maqam_/, ''),
    rootQ: Number.isFinite(Number(obj.session.rootQ)) ? Number(obj.session.rootQ) : undefined,
    a4Hz: Number.isFinite(Number(obj.session.a4Hz)) ? Number(obj.session.a4Hz) : undefined,
    bpm: Number.isFinite(Number(obj.session.bpm)) ? Number(obj.session.bpm) : undefined,
    layout: SAFE_TEXT(obj.session.layout, 16, ''),
    panes: Array.isArray(obj.session.panes) ? obj.session.panes.slice(0, 3).map((p) => SAFE_TEXT(p, 24, '')) : undefined
  } : {};

  const reflections = obj.submission && typeof obj.submission === 'object'
    ? SAFE_MULTILINE(obj.submission.reflections, 1600)
    : '';

  return { ok: true, kind, assignment, session, reflections };
}

/**
 * Calcula estatísticas objetivas de progresso da sessão de sala de aula.
 */
export function computeClassroomSummary({
  checklist = [],
  practiceSeconds = 0,
  midiNotes = [],
  targetToleranceCents = 15
}) {
  const items = Array.isArray(checklist) ? checklist : [];
  const totalCount = items.length;
  const completedCount = items.filter((i) => Boolean(i?.done)).length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const notes = Array.isArray(midiNotes) ? midiNotes : [];
  let avgAbsCents = null;
  let withinTolerancePct = null;
  if (notes.length > 0) {
    let sumAbs = 0;
    let inTol = 0;
    const tol = Math.max(5, Math.min(35, Number(targetToleranceCents) || 15));
    for (const n of notes) {
      const absC = Math.abs(Number(n?.centsFrom12Tet) || 0);
      sumAbs += absC;
      if (absC <= tol) inTol += 1;
    }
    avgAbsCents = Math.round((sumAbs / notes.length) * 10) / 10;
    withinTolerancePct = Math.round((inTol / notes.length) * 100);
  }

  return {
    completedCount,
    totalCount,
    completionPct,
    practiceSeconds: Math.max(0, Math.round(Number(practiceSeconds) || 0)),
    noteCount: notes.length,
    avgAbsCents,
    withinTolerancePct
  };
}

/**
 * Gera um relatório pedagógico estruturado em Markdown (.md) pronto para arquivo, revisão ou impressão.
 */
export function formatClassroomReportMarkdown({
  assignment = createDefaultClassroomState().assignment,
  session = {},
  recording = null,
  practiceSeconds = 0,
  reflections = ''
}) {
  const summary = computeClassroomSummary({
    checklist: assignment.checklist,
    practiceSeconds,
    midiNotes: recording?.midiNotes || [],
    targetToleranceCents: assignment.targetToleranceCents
  });

  const mins = Math.floor(summary.practiceSeconds / 60);
  const secs = summary.practiceSeconds % 60;
  const durStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const dateIso = new Date().toISOString().slice(0, 10);

  const lines = [
    `# Sayr Desktop Studio — ${SAFE_TEXT(assignment.title, 120, 'Relatório de Estudo')}`,
    '',
    `- **Data:** ${dateIso}`,
    ...(assignment.teacher ? [`- **Professor(a):** ${SAFE_TEXT(assignment.teacher, 80)}`] : []),
    ...(assignment.student ? [`- **Aluno(a):** ${SAFE_TEXT(assignment.student, 80)}`] : []),
    `- **Contexto Modal:** Maqam ${SAFE_TEXT(session.entityId, 32, 'rast')} · Tônica q${Number(session.rootQ) || 0} · A4 = ${Number(session.a4Hz) || 440} Hz · ${Number(session.bpm) || 108} BPM`,
    `- **Meta de Prática:** ${assignment.targetDurationMin || 15} min · Tolerância ±${assignment.targetToleranceCents || 15} cents`,
    `- **Tempo Registrado:** ${durStr}`,
    `- **Checklist:** ${summary.completedCount}/${summary.totalCount} (${summary.completionPct}%)`,
    ''
  ];

  if (assignment.notes) {
    lines.push('## Orientações Pedagógicas', '', SAFE_MULTILINE(assignment.notes, 1200), '');
  }

  lines.push('## Checklist de Objetivos', '');
  for (const item of normalizeChecklist(assignment.checklist)) {
    lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
  }
  lines.push('');

  if (recording) {
    lines.push('## Gravação & Marcadores', '');
    lines.push(`- **Duração do Take:** ${(Number(recording.durationSec) || 0).toFixed(2)} s (${Number(recording.sampleRate) || 48000} Hz)`);
    if (summary.noteCount > 0) {
      lines.push(`- **Eventos MIDI/MPE:** ${summary.noteCount} nota(s) · Desvio médio ${summary.avgAbsCents}¢ (${summary.withinTolerancePct}% dentro de ±${assignment.targetToleranceCents || 15}¢)`);
    }
    if (Array.isArray(recording.markers) && recording.markers.length > 0) {
      lines.push('');
      for (const m of recording.markers) {
        lines.push(`- \`${(Number(m.timeSec) || 0).toFixed(2)}s\` — ${SAFE_TEXT(m.label, 80, 'Marca')}`);
      }
    }
    lines.push('');
  }

  if (reflections && reflections.trim()) {
    lines.push('## Reflexões de Estudo', '', SAFE_MULTILINE(reflections, 1600), '');
  }

  return lines.join('\n');
}

export function loadClassroomState(storage = globalThis?.localStorage) {
  const def = createDefaultClassroomState();
  try {
    const raw = storage?.getItem?.(CLASSROOM_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return def;
    const a = parsed.assignment && typeof parsed.assignment === 'object' ? parsed.assignment : {};
    const checklist = normalizeChecklist(a.checklist);
    return {
      assignment: {
        title: SAFE_TEXT(a.title, 120, def.assignment.title),
        teacher: SAFE_TEXT(a.teacher, 80, ''),
        student: SAFE_TEXT(a.student, 80, ''),
        targetToleranceCents: Math.max(5, Math.min(35, Math.round(Number(a.targetToleranceCents) || 15))),
        targetDurationMin: Math.max(1, Math.min(180, Math.round(Number(a.targetDurationMin) || 15))),
        notes: SAFE_MULTILINE(a.notes, 1200),
        checklist: checklist.length ? checklist : def.assignment.checklist
      },
      reflections: SAFE_MULTILINE(parsed.reflections, 1600),
      updatedAt: SAFE_TEXT(parsed.updatedAt, 40, '')
    };
  } catch {
    return def;
  }
}

export function saveClassroomState(nextState, storage = globalThis?.localStorage) {
  const clean = {
    assignment: {
      title: SAFE_TEXT(nextState?.assignment?.title, 120, 'Estudo Orientado'),
      teacher: SAFE_TEXT(nextState?.assignment?.teacher, 80, ''),
      student: SAFE_TEXT(nextState?.assignment?.student, 80, ''),
      targetToleranceCents: Math.max(5, Math.min(35, Math.round(Number(nextState?.assignment?.targetToleranceCents) || 15))),
      targetDurationMin: Math.max(1, Math.min(180, Math.round(Number(nextState?.assignment?.targetDurationMin) || 15))),
      notes: SAFE_MULTILINE(nextState?.assignment?.notes, 1200),
      checklist: normalizeChecklist(nextState?.assignment?.checklist)
    },
    reflections: SAFE_MULTILINE(nextState?.reflections, 1600),
    updatedAt: new Date().toISOString()
  };
  try {
    storage?.setItem?.(CLASSROOM_STORAGE_KEY, JSON.stringify(clean));
  } catch {}
  return clean;
}
