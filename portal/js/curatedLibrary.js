// @ts-check
/**
 * curatedLibrary.js — Receitas Multi-Estúdio & Biblioteca Curada Offline (.scl / .sayrpack) · v2.2.0
 */

export const STUDY_RECIPES = Object.freeze([
  Object.freeze({
    id: 'rec_rast_takht',
    titlePt: 'Imersão Maqam Rast (Takht 24-TET)',
    titleEn: 'Maqam Rast Immersion (24-TET Takht)',
    descPt: 'Mapeie Rast em Dó no Oud, valide os quartos de tom no Melograph e pratique sobre Maqsum no Iqa Studio.',
    descEn: 'Map Rast on C in Oud, verify quarter-tones in Melograph, and groove over Maqsum in Iqa Studio.',
    context: Object.freeze({ entityId: 'rast', rootQ: 0, a4Hz: 440, temperamentId: 'arabic_24tet' }),
    studios: Object.freeze(['oud', 'melograph', 'iqa'])
  }),
  Object.freeze({
    id: 'rec_bayati_taqsim',
    titlePt: 'Taqsim & Afinação Bayati em Ré',
    titleEn: 'Bayati Taqsim & Intonation on D',
    descPt: 'Trabalhe a 2ª neutra (E½♭) do Bayati com drone modal e transição para Baladi/Wahda.',
    descEn: 'Refine Bayati neutral 2nd (E½♭) with modal drone and smooth entry into Baladi/Wahda.',
    context: Object.freeze({ entityId: 'bayati', rootQ: 4, a4Hz: 440, temperamentId: 'arabic_24tet' }),
    studios: Object.freeze(['oud', 'melograph', 'iqa'])
  }),
  Object.freeze({
    id: 'rec_hijaz_strings_432',
    titlePt: 'Hijaz em Cordas (432 Hz · FretLab)',
    titleEn: 'Hijaz on Strings (432 Hz · FretLab)',
    descPt: 'Explore a segunda aumentada do Hijaz no braço do FretLab, conferindo batimentos e pulso rítmico.',
    descEn: 'Explore Hijaz augmented second on FretLab fretboard with acoustic tracking and rhythm pulse.',
    context: Object.freeze({ entityId: 'hijaz', rootQ: 4, a4Hz: 432, temperamentId: 'arabic_24tet' }),
    studios: Object.freeze(['fretlab', 'melograph', 'iqa'])
  }),
  Object.freeze({
    id: 'rec_ottoman_53tet',
    titlePt: 'Laboratório Otomano 53-TET & Aksak',
    titleEn: 'Ottoman 53-TET & Aksak Lab',
    descPt: 'Compare komas Holdrian no teclado do MicroLab, meça desvios no Melograph e treine métricas ímpares.',
    descEn: 'Compare Holdrian commas on MicroLab keyboard, trace pitch in Melograph, and drill odd meters.',
    context: Object.freeze({ entityId: 'rast', rootQ: 4, a4Hz: 440, temperamentId: 'turkish_53tet' }),
    studios: Object.freeze(['microlab', 'melograph', 'iqa'])
  }),
  Object.freeze({
    id: 'rec_werckmeister_baroque',
    titlePt: 'Temperamento Barroco Werckmeister III (415 Hz)',
    titleEn: 'Baroque Werckmeister III (415 Hz)',
    descPt: 'Ouça o colorido das tonalidades históricas em A4=415 Hz integrando MicroLab, FretLab e Melograph.',
    descEn: 'Hear historical key colors at A4=415 Hz linking MicroLab, FretLab, and Melograph.',
    context: Object.freeze({ entityId: 'nahawand', rootQ: 0, a4Hz: 415, temperamentId: 'werckmeister_iii' }),
    studios: Object.freeze(['microlab', 'fretlab', 'melograph'])
  }),
  Object.freeze({
    id: 'rec_19edo_poly',
    titlePt: 'Microtonalidade 19-EDO & Polirritmia',
    titleEn: '19-EDO Microtonality & Polyrhythm',
    descPt: 'Combine terças puras de 19-EDO no MicroLab e FretLab com ciclos polirrítmicos na Roda 360°.',
    descEn: 'Pair pure 19-EDO thirds in MicroLab and FretLab with polyrhythmic cycles on the 360° Wheel.',
    context: Object.freeze({ entityId: 'kurd', rootQ: 0, a4Hz: 440, temperamentId: 'edo19' }),
    studios: Object.freeze(['microlab', 'fretlab', 'iqa'])
  }),
  Object.freeze({
    id: 'rec_basslab_fretless_rast',
    titlePt: 'Baixo Fretless 24-TET & Groove Modal (BassLab)',
    titleEn: '24-TET Fretless Bass & Modal Groove (BassLab)',
    descPt: 'Construa linhas modais com quartos de tom no BassLab, verifique a afinação no Melograph e grave sobre Maqsum no Iqa Studio.',
    descEn: 'Build quarter-tone modal basslines in BassLab, verify intonation in Melograph, and lock into Maqsum in Iqa Studio.',
    context: Object.freeze({ entityId: 'rast', rootQ: 0, a4Hz: 440, temperamentId: 'arabic_24tet' }),
    studios: Object.freeze(['basslab', 'melograph', 'iqa'])
  })
]);

function buildEqualEdoScl(filename, desc, steps) {
  const lines = ['! ' + filename, '!', desc, ' ' + steps, '!'];
  for (let i = 1; i <= steps; i += 1) {
    lines.push(' ' + ((1200 * i) / steps).toFixed(4));
  }
  return lines.join('\n') + '\n';
}

export const CURATED_SCL_FILES = Object.freeze([
  Object.freeze({
    id: 'scl_arabic_24tet',
    filename: 'sayr-arabic-24tet.scl',
    title: 'Arabic 24-TET (Quarter-Tone)',
    meta: '24 steps · 50.0¢ grid',
    content: buildEqualEdoScl('sayr-arabic-24tet.scl', 'Sayr Audio Labs — Arabic 24-TET Quarter-Tone System', 24)
  }),
  Object.freeze({
    id: 'scl_ottoman_53tet',
    filename: 'sayr-ottoman-53tet.scl',
    title: 'Ottoman 53-TET (Holdrian Comma)',
    meta: '53 steps · 22.64¢ comma',
    content: buildEqualEdoScl('sayr-ottoman-53tet.scl', 'Sayr Audio Labs — Ottoman 53-TET Holdrian Comma', 53)
  }),
  Object.freeze({
    id: 'scl_just_5limit',
    filename: 'sayr-just-5limit.scl',
    title: 'Just Intonation 5-Limit (12-Tone)',
    meta: '12 pure ratios · 5/4 & 3/2',
    content: [
      '! sayr-just-5limit.scl', '!', 'Sayr Audio Labs — Symmetric 5-Limit Just Intonation', ' 12', '!',
      ' 16/15', ' 9/8', ' 6/5', ' 5/4', ' 4/3', ' 45/32',
      ' 3/2', ' 8/5', ' 5/3', ' 9/5', ' 15/8', ' 2/1'
    ].join('\n') + '\n'
  }),
  Object.freeze({
    id: 'scl_werckmeister_iii',
    filename: 'sayr-werckmeister-iii.scl',
    title: 'Werckmeister III (1691)',
    meta: '12 steps · Baroque Well-Temperament',
    content: [
      '! sayr-werckmeister-iii.scl', '!', 'Sayr Audio Labs — Andreas Werckmeister III (1691)', ' 12', '!',
      ' 90.2250', ' 192.1800', ' 294.1350', ' 390.2250', ' 498.0450', ' 588.2700',
      ' 696.0900', ' 792.1800', ' 888.2700', ' 996.0900', ' 1092.1800', ' 1200.0000'
    ].join('\n') + '\n'
  }),
  Object.freeze({
    id: 'scl_19edo',
    filename: 'sayr-19edo.scl',
    title: '19-EDO (Extended Meantone)',
    meta: '19 steps · 63.16¢',
    content: buildEqualEdoScl('sayr-19edo.scl', 'Sayr Audio Labs — 19-Tone Equal Division of the Octave', 19)
  }),
  Object.freeze({
    id: 'scl_31edo',
    filename: 'sayr-31edo.scl',
    title: '31-EDO (Quarter-Comma Meantone)',
    meta: '31 steps · 38.71¢',
    content: buildEqualEdoScl('sayr-31edo.scl', 'Sayr Audio Labs — 31-Tone Equal Division of the Octave', 31)
  })
]);

export const CURATED_PACKS = Object.freeze([
  Object.freeze({
    id: 'ref_iqa_maqsum_assign',
    filename: 'sayr-ref-maqsum-assignment.sayrpack',
    title: 'Tarefa: Maqam Rast + Maqsum (96 BPM)',
    studio: 'iqa',
    kind: 'teacher-assignment',
    payload: Object.freeze({
      schema: 'sayrpack/v1',
      app: 'sayr-iqa-drumlab',
      kind: 'teacher-assignment',
      exportedAt: '2026-12-15T12:00:00.000Z',
      assignment: {
        title: 'Maqam Rast + Maqsum (96 BPM)',
        teacher: 'Sayr Atelier',
        instructions: 'Execute 4 ciclos de Maqsum dentro de ±30 ms com Drone em Dó (Rast) e ative 25% de variações.',
        entityId: 'rast',
        rhythmId: 'iqa_maqsum',
        bpm: 96,
        checklist: ['Aquecer no pulso base', 'Cravar 8 ataques ±30 ms', 'Testar transição Pausa para Solo']
      },
      session: {
        rhythmId: 'iqa_maqsum',
        steps: ['DUM', 'TAK', 'ES', 'TAK', 'DUM', 'ES', 'TAK', 'ES'],
        bpm: 96,
        polyId: 'off',
        zakhrafa: 0.25,
        entityId: 'rast'
      }
    })
  }),
  Object.freeze({
    id: 'ref_oud_bayati_session',
    filename: 'sayr-ref-bayati-oud-session.sayrpack',
    title: 'Sessão: Maqam Bayati em Ré (Oud)',
    studio: 'oud',
    kind: 'session',
    payload: Object.freeze({
      schema: 'sayrpack/v1',
      app: 'oud-visualizer',
      kind: 'session',
      exportedAt: '2026-12-15T12:00:00.000Z',
      meta: {
        title: 'Maqam Bayati em Ré (24-TET)',
        author: 'Sayr Atelier',
        description: 'Sessão de referência para estudo do Jins Bayati na 1ª posição.'
      },
      session: { entityId: 'bayati', rootQ: 4, a4Hz: 440, temperamentId: 'arabic_24tet' }
    })
  }),
  Object.freeze({
    id: 'ref_micro_hijaz_assign',
    filename: 'sayr-ref-hijaz-microlab.sayrpack',
    title: 'Tarefa: Hijaz & Batimentos (MicroLab)',
    studio: 'microlab',
    kind: 'teacher-assignment',
    payload: Object.freeze({
      schema: 'sayrpack/v1',
      app: 'sayr-microlab',
      kind: 'teacher-assignment',
      exportedAt: '2026-12-15T12:00:00.000Z',
      assignment: {
        title: 'Hijaz & Batimentos Acústicos',
        teacher: 'Sayr Atelier',
        instructions: 'Compare o intervalo de 2ª aumentada em 24-TET e 53-TET no teclado MicroLab.',
        entityId: 'hijaz',
        rootQ: 4,
        temperamentId: 'turkish_53tet',
        checklist: ['Ouvir Jins Hijaz em 24-TET', 'Comparar em 53-TET', 'Exportar escala .scl']
      },
      session: { entityId: 'hijaz', rootQ: 4, a4Hz: 440, temperamentId: 'turkish_53tet' }
    })
  }),
  Object.freeze({
    id: 'ref_melo_report_sample',
    filename: 'sayr-ref-student-report-rast.sayrpack',
    title: 'Relatório Modelo: Maqam Rast (92%)',
    studio: 'melograph',
    kind: 'student-report',
    payload: Object.freeze({
      schema: 'sayrpack/v1',
      app: 'sayr-melograph',
      kind: 'student-report',
      exportedAt: '2026-12-15T12:00:00.000Z',
      studentReport: {
        studentName: 'Estudo Modelo',
        assignmentTitle: 'Afinação Maqam Rast (E½♭ / B½♭)',
        scorePct: 92,
        completedSteps: 11,
        totalSteps: 12,
        notes: 'Entonação estável no E½♭ com desvio médio abaixo de 8 cents.'
      },
      session: { entityId: 'rast', rootQ: 0, a4Hz: 440, temperamentId: 'arabic_24tet' }
    })
  }),
  Object.freeze({
    id: 'ref_basslab_bayati_session',
    filename: 'sayr-ref-bayati-basslab.sayrpack',
    title: 'Sessão: Baixo Fretless Bayati em Ré (BassLab)',
    studio: 'basslab',
    kind: 'session',
    payload: Object.freeze({
      schema: 'sayrpack/v1',
      app: 'sayr-basslab',
      kind: 'session',
      exportedAt: '2026-12-19T12:00:00.000Z',
      meta: {
        title: 'Baixo Fretless 24-TET · Maqam Bayati em Ré',
        author: 'Sayr Atelier',
        description: 'Estudo de linhas modais graves e dedilhado Simandl sobre Bayati em Ré.'
      },
      session: { entityId: 'bayati', rootQ: 4, a4Hz: 440, temperamentId: 'arabic_24tet' }
    })
  })
]);

export const QUICK_DEMOS = Object.freeze([
  Object.freeze({
    id: 'demo_micro_wolf',
    studio: 'microlab',
    tag: 'Meantone · 1/4-Coma',
    titlePt: 'Ouvir a Quinta do Lobo (Meantone)',
    titleEn: 'Hear the Wolf Fifth (Meantone)',
    descPt: 'Compare terças puras 5/4 e a quinta do lobo histórica direto no teclado escultórico.',
    descEn: 'Compare pure 5/4 thirds and the historical wolf fifth on the sculptural keyboard.',
    context: Object.freeze({ entityId: 'nahawand', rootQ: 0, a4Hz: 440, temperamentId: 'meantone_quarter' })
  }),
  Object.freeze({
    id: 'demo_melo_sikah_53',
    studio: 'melograph',
    tag: '24-TET vs 53-TET',
    titlePt: 'Comparar Sikah 24-TET vs Segah 53-TET',
    titleEn: 'Compare Sikah 24-TET vs Segah 53-TET',
    descPt: 'Visualize komas Holdrian no Astrolábio 360° e meça batimentos em tempo real.',
    descEn: 'Inspect Holdrian commas on the 360° Astrolabe and track real-time beating.',
    context: Object.freeze({ entityId: 'sikah', rootQ: 7, a4Hz: 440, temperamentId: 'turkish_53tet' })
  }),
  Object.freeze({
    id: 'demo_oud_rast_takht',
    studio: 'oud',
    tag: 'Maqam Rast · 24-TET',
    titlePt: 'Explorar Maqam Rast no Braço do Oud',
    titleEn: 'Explore Maqam Rast on the Oud Neck',
    descPt: 'Abra Rast em Dó (C) com quartos de tom E½♭ e B½♭ prontos para audição Karplus-Strong.',
    descEn: 'Open Rast on C with E½♭ and B½♭ quarter-tones ready for Karplus-Strong playback.',
    context: Object.freeze({ entityId: 'rast', rootQ: 0, a4Hz: 440, temperamentId: 'arabic_24tet' })
  }),
  Object.freeze({
    id: 'demo_iqa_samai_drone',
    studio: 'iqa',
    tag: 'Roda 360° · Drone',
    titlePt: 'Treinar Ciclo Modal + Drone no Iqa Studio',
    titleEn: 'Practice Modal Cycle + Drone in Iqa Studio',
    descPt: 'Roda rítmica 360° com ornamentos Zakhrafa e detecção de precisão via AudioWorklet.',
    descEn: '360° rhythm wheel with Zakhrafa fills and AudioWorklet onset precision.',
    context: Object.freeze({ entityId: 'bayati', rootQ: 4, a4Hz: 440, temperamentId: 'arabic_24tet' })
  }),
  Object.freeze({
    id: 'demo_fret_hijaz_432',
    studio: 'fretlab',
    tag: 'Cordas · A4=432 Hz',
    titlePt: 'Maqam Hijaz em A4=432 Hz no FretLab',
    titleEn: 'Maqam Hijaz at A4=432 Hz in FretLab',
    descPt: 'Mapeie a 2ª aumentada do Hijaz no braço trasteado com microtonalidade e CAGED.',
    descEn: 'Map the Hijaz augmented second on the fretted neck with microtonality and CAGED.',
    context: Object.freeze({ entityId: 'hijaz', rootQ: 4, a4Hz: 432, temperamentId: 'arabic_24tet' })
  }),
  Object.freeze({
    id: 'demo_micro_baroque_415',
    studio: 'microlab',
    tag: 'Barroco · 415 Hz',
    titlePt: 'Werckmeister III em Diapasão Barroco (415 Hz)',
    titleEn: 'Werckmeister III at Baroque Pitch (415 Hz)',
    descPt: 'Sinta a cor de cada tonalidade no bom-temperamento de 1691 com Série Harmônica.',
    descEn: 'Hear historical key colors in 1691 well-temperament with Harmonic Series.',
    context: Object.freeze({ entityId: 'nahawand', rootQ: 0, a4Hz: 415, temperamentId: 'werckmeister_iii' })
  }),
  Object.freeze({
    id: 'demo_oud_saba_d',
    studio: 'oud',
    tag: 'Maqam Saba · Expressivo',
    titlePt: 'Maqam Saba em Ré (D) no Oud Visualizer',
    titleEn: 'Maqam Saba on D in Oud Visualizer',
    descPt: 'Estude o Jins Saba e sua quarta diminuta característica com Zahfa/Hazza.',
    descEn: 'Study Jins Saba and its signature diminished fourth with Zahfa/Hazza.',
    context: Object.freeze({ entityId: 'saba', rootQ: 4, a4Hz: 440, temperamentId: 'arabic_24tet' })
  }),
  Object.freeze({
    id: 'demo_melo_just_zalzal',
    studio: 'melograph',
    tag: 'Justo · Zalzal',
    titlePt: 'Terça Neutra de Zalzal (27/22) no Melograph',
    titleEn: 'Zalzal Neutral Third (27/22) in Melograph',
    descPt: 'Afine quartos de tom puros de Zalzal comparando razões justas no espectrômetro.',
    descEn: 'Tune pure Zalzal quarter-tones comparing just ratios in the pitch trace.',
    context: Object.freeze({ entityId: 'bayati', rootQ: 4, a4Hz: 440, temperamentId: 'just_zalzal' })
  }),
  Object.freeze({
    id: 'demo_fret_kurd_32tet',
    studio: 'fretlab',
    tag: '32-TET · Microtonal',
    titlePt: 'Escala Kurd em 32-TET no Sayr FretLab',
    titleEn: 'Kurd Scale in 32-TET in Sayr FretLab',
    descPt: 'Experimente intervalos estendidos e tensão de cordas no estúdio de trastes.',
    descEn: 'Explore extended intervals and string tension physics in the fretboard studio.',
    context: Object.freeze({ entityId: 'kurd', rootQ: 4, a4Hz: 440, temperamentId: 'equal_32tet' })
  }),
  Object.freeze({
    id: 'demo_iqa_ajam_bb',
    studio: 'iqa',
    tag: 'Maqam Ajam · Bateria',
    titlePt: 'Groove Modal em Ajam (Si♭) no Iqa Studio',
    titleEn: 'Modal Groove in Ajam (B♭) in Iqa Studio',
    descPt: 'Combine Drone em Si♭ com matriz percussiva de 8 pistas e treino de tempo.',
    descEn: 'Combine a B♭ Drone with the 8-track drum matrix and timing trainer.',
    context: Object.freeze({ entityId: 'ajam', rootQ: 20, a4Hz: 440, temperamentId: 'arabic_24tet' })
  }),
  Object.freeze({
    id: 'demo_basslab_fretless_rast',
    studio: 'basslab',
    tag: 'Fretless · 24-TET',
    titlePt: 'Baixo Fretless em Maqam Rast no BassLab',
    titleEn: 'Fretless Bass in Maqam Rast in BassLab',
    descPt: 'Explore quartos de tom E½♭ e B½♭ com timbre mwah e síntese grave dedicada.',
    descEn: 'Explore E½♭ and B½♭ quarter-tones with mwah fretless tone and dedicated bass synthesis.',
    context: Object.freeze({ entityId: 'rast', rootQ: 0, a4Hz: 440, temperamentId: 'arabic_24tet' })
  }),
  Object.freeze({
    id: 'demo_basslab_upright_simandl',
    studio: 'basslab',
    tag: 'Contrabaixo 3/4 · Simandl',
    titlePt: 'Contrabaixo Acústico & Dedilhado Simandl em Bayati',
    titleEn: 'Upright Bass & Simandl Fingering in Bayati',
    descPt: 'Pratique pizzicato e arco com posições Simandl 1–2–4 sobre Maqam Bayati em Ré.',
    descEn: 'Practice pizzicato and arco with Simandl 1–2–4 positions over Maqam Bayati on D.',
    context: Object.freeze({ entityId: 'bayati', rootQ: 4, a4Hz: 440, temperamentId: 'arabic_24tet' })
  })
]);
