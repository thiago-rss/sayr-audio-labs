// @ts-check
/**
 * termPopover.js — Glossario Pedagogico Interativo Unificado (sayr-core v2.16.0)
 * Popover acessivel (toque mobile, clique e teclado) para termos musicais tradicionais
 * intraduziveis (Maqam, Jins, Sayr, Iqa', Taqsim, Koma) nos 6 idiomas da suite,
 * com previa acustica sintetizada em Web Audio e zero uso de innerHTML/emojis.
 */

export const SAYR_TERMS = Object.freeze({
  maqam: {
    term: 'Maqam',
    pt: {
      title: 'Maqam',
      subtitle: 'Sistema modal melodico',
      body: 'Estrutura melodica tradicional definida por intervalos especificos (incluindo quartos de tom e komas), graus de apoio e um percurso melodico proprio.',
      listen: 'Ouvir exemplo'
    },
    en: {
      title: 'Maqam',
      subtitle: 'Melodic modal system',
      body: 'Traditional melodic framework defined by specific intervals (including quarter-tones and commas), structural pivot pitches, and a characteristic melodic path.',
      listen: 'Hear example'
    },
    es: {
      title: 'Maqam',
      subtitle: 'Sistema modal melodico',
      body: 'Estructura melodica tradicional definida por intervalos especificos (incluidos cuartos de tono y komas), grados de apoyo y un recorrido melodico propio.',
      listen: 'Escuchar ejemplo'
    },
    fr: {
      title: 'Maqam',
      subtitle: 'Systeme modal melodique',
      body: 'Cadre melodique traditionnel defini par des intervalles precis (dont des quarts de ton et komas), des degres d appui et un parcours melodique propre.',
      listen: 'Ecouter un exemple'
    },
    ar: {
      title: 'مقام (Maqam)',
      subtitle: 'نظام نغمي مقامي',
      body: 'بنية لحنية تقليدية تحددها ابعاد دقيقة (منها ارباع الصوت والكوما)، ودرجات ركوز وغمّاز، ومسار لحني مميز.',
      listen: 'استمع لمثال'
    },
    tr: {
      title: 'Makam (Maqam)',
      subtitle: 'Ezgi ve perde sistemi',
      body: 'Belirli araliklar (koma ve ceyrek sesler dahil), karar ve guclu perdeleri ile ozgun seyir yoluyla tanimlanan geleneksel ezgi yapisi.',
      listen: 'Ornegi dinle'
    }
  },
  jins: {
    term: 'Jins',
    pt: {
      title: 'Jins',
      subtitle: 'Celula modal (tricorde, tetracorde ou pentacorde)',
      body: 'Bloco construtivo de 3 a 5 notas que compoe um Maqam. A combinacao e modulacao entre diferentes Ajnas (plural) cria a riqueza melodica da peca.',
      listen: 'Ouvir celula'
    },
    en: {
      title: 'Jins',
      subtitle: 'Modal building block (3 to 5 notes)',
      body: 'Melodic cell of 3 to 5 pitches that forms the core of a Maqam. Combining and modulating across different Ajnas (plural) shapes the musical discourse.',
      listen: 'Hear cell'
    },
    es: {
      title: 'Jins',
      subtitle: 'Celula modal (3 a 5 notas)',
      body: 'Bloque constructivo de 3 a 5 notas que forma un Maqam. Combinar y modular entre distintos Ajnas (plural) articula el discurso melodico.',
      listen: 'Escuchar celula'
    },
    fr: {
      title: 'Jins',
      subtitle: 'Cellule modale (3 a 5 notes)',
      body: 'Cellule melodique de 3 a 5 notes constituant un Maqam. L enchainement et la modulation entre differents Ajnas (pluriel) faconnent la phrase.',
      listen: 'Ecouter la cellule'
    },
    ar: {
      title: 'جنس (Jins)',
      subtitle: 'وحدة لحنية من 3 الى 5 درجات',
      body: 'اللبنة الاساسية التي يتكون منها المقام. يتيح الانتقال بين الاجناس المختلفة تنوعاً وتلويناً لحنياً ثرياً.',
      listen: 'استمع للجنس'
    },
    tr: {
      title: 'Cins (Jins)',
      subtitle: 'Dortlu veya besli ezgi birimi',
      body: 'Makami olusturan 3 ila 5 perdelik temel yapi tasi. Farkli cinsler arasindaki gecisler ezgiye yon ve renk verir.',
      listen: 'Birimi dinle'
    }
  },
  sayr: {
    term: 'Sayr',
    pt: {
      title: 'Sayr',
      subtitle: 'Percurso melodico do modo',
      body: 'Caminho melodico caracteristico que revela a identidade de um Maqam: por qual regiao iniciar, onde gerar tensao, como modular e como resolver na tonica.',
      listen: 'Ouvir percurso'
    },
    en: {
      title: 'Sayr',
      subtitle: 'Characteristic melodic path',
      body: 'The traditional melodic trajectory that defines a Maqam identity: where phrases begin, where tension builds, which modulations occur, and how cadences resolve.',
      listen: 'Hear trajectory'
    },
    es: {
      title: 'Sayr',
      subtitle: 'Recorrido melodico del modo',
      body: 'Trayectoria melodica caracteristica que define la identidad de un Maqam: registro inicial, puntos de tension, modulaciones y resolucion en la tonica.',
      listen: 'Escuchar recorrido'
    },
    fr: {
      title: 'Sayr',
      subtitle: 'Parcours melodique du mode',
      body: 'Trajectoire melodique caracteristique qui revele l identite d un Maqam : registre de depart, tensions, modulations et resolution sur la tonique.',
      listen: 'Ecouter le parcours'
    },
    ar: {
      title: 'سير (Sayr)',
      subtitle: 'المسار اللحني للمقام',
      body: 'الطريق اللحني المميز الذي يبرز هوية المقام: نقطة البداية، ومواضع التوتر والتحويل، وكيفية الاستقرار على القرار.',
      listen: 'استمع للمسار'
    },
    tr: {
      title: 'Seyir (Sayr)',
      subtitle: 'Makamin ezgisel gelisim yolu',
      body: 'Bir makamin kimligini ortaya koyan ezgisel akis: baslangic bolgesi, gerilim noktalari, gecisler ve karar perdesine donus.',
      listen: 'Seyri dinle'
    }
  },
  iqa: {
    term: "Iqa'",
    pt: {
      title: "Iqa'",
      subtitle: 'Ciclo ritmico estruturado',
      body: 'Padrao ritmico ciclico organizado pela alternancia entre batidas graves (Dum), agudas (Tak) e pausas (Es), servindo de base metrica e expressiva.',
      listen: 'Ouvir ciclo'
    },
    en: {
      title: "Iqa'",
      subtitle: 'Structured rhythmic cycle',
      body: 'Cyclic rhythmic pattern organized around low resonant strokes (Dum), crisp high strokes (Tak), and rests (Es), forming the metric foundation.',
      listen: 'Hear cycle'
    },
    es: {
      title: "Iqa'",
      subtitle: 'Ciclo ritmico estructurado',
      body: 'Patron ritmico ciclico organizado mediante golpes graves (Dum), agudos (Tak) y silencios (Es), que sostiene el pulso y el fraseo.',
      listen: 'Escuchar ciclo'
    },
    fr: {
      title: "Iqa'",
      subtitle: 'Cycle rythmique structure',
      body: 'Motif rythmique cyclique organise autour de frappes graves (Dum), aigues (Tak) et silences (Es), formant l assise metrique.',
      listen: 'Ecouter le cycle'
    },
    ar: {
      title: 'إيقاع (Iqa)',
      subtitle: 'دورة إيقاعية منظمة',
      body: 'نموذج إيقاعي دوري يقوم على التوازن بين النبرات الجهيرة (دُم) والحادة (تَك) والسكتات (إس).',
      listen: 'استمع للإيقاع'
    },
    tr: {
      title: "Iqa' / Usul",
      subtitle: 'Yapilandirilmis ritim dongusu',
      body: 'Pes (Dum), tiz (Tak) vuruslar ve suslar uzerine kurulu dongusel ritim kalibi.',
      listen: 'Donguyu dinle'
    }
  },
  taqsim: {
    term: 'Taqsim',
    pt: {
      title: 'Taqsim',
      subtitle: 'Improvisacao modal livre',
      body: 'Forma de improvisacao solista sem pulso fixo dedicada a explorar o carater, os intervalos e as modulacoes de um Maqam de maneira organica.',
      listen: 'Ouvir frase'
    },
    en: {
      title: 'Taqsim',
      subtitle: 'Unmetered modal improvisation',
      body: 'Solo unmetered improvisation dedicated to unfolding the character, intonation nuances, and modulations of a Maqam organically.',
      listen: 'Hear phrase'
    },
    es: {
      title: 'Taqsim',
      subtitle: 'Improvisacion modal libre',
      body: 'Improvisacion solista de pulso libre dedicada a desplegar el caracter, la afinacion y las modulaciones de un Maqam.',
      listen: 'Escuchar frase'
    },
    fr: {
      title: 'Taqsim',
      subtitle: 'Improvisation modale libre',
      body: 'Improvisation soliste non mesuree consacree au deploiement du caractere, des nuances d intonation et des modulations d un Maqam.',
      listen: 'Ecouter la phrase'
    },
    ar: {
      title: 'تقسيم (Taqsim)',
      subtitle: 'ارتجال مقامي حر',
      body: 'ارتجال فردي غير موزون يبرز ملامح المقام ودقائق ابعاده وتحويلاته اللحنية بشكل متدرج.',
      listen: 'استمع لجملة'
    },
    tr: {
      title: 'Taksim (Taqsim)',
      subtitle: 'Olcusuz makamsal dogaclama',
      body: 'Bir makamin karakterini, perde inceliklerini ve gecislerini serbest ritimle sergileyen solo dogaclama formu.',
      listen: 'Cumleyi dinle'
    }
  },
  koma: {
    term: 'Koma',
    pt: {
      title: 'Koma (53-TET)',
      subtitle: 'Unidade microtonal (~22,64 cents)',
      body: 'Divisao fina da oitava em 53 partes iguais (1/9 de tom inteiro), usada na teoria turca e em comparacoes de entonacao justa e pitagorica.',
      listen: 'Ouvir 1 koma'
    },
    en: {
      title: 'Koma (53-TET)',
      subtitle: 'Microtonal unit (~22.64 cents)',
      body: 'Fine division of the octave into 53 equal steps (1/9 of a whole tone), central to Turkish modal theory and just/Pythagorean intonation analysis.',
      listen: 'Hear 1 koma'
    },
    es: {
      title: 'Koma (53-TET)',
      subtitle: 'Unidad microtonal (~22,64 cents)',
      body: 'Division fina de la octava en 53 pasos iguales (1/9 de tono entero), usada en la teoria turca y en comparaciones de entonacion justa.',
      listen: 'Escuchar 1 koma'
    },
    fr: {
      title: 'Koma (53-TET)',
      subtitle: 'Unite microtonale (~22,64 cents)',
      body: 'Subdivision fine de l octave en 53 degres egaux (1/9 de ton entier), utilisee en theorie turque et en comparaison d intonations justes.',
      listen: 'Ecouter 1 koma'
    },
    ar: {
      title: 'كوما (Koma)',
      subtitle: 'وحدة دقيقة (~22.64 سنت)',
      body: 'تقسيم دقيق للاوكتاف الى 53 جزءاً متساوياً (تسع البعد الكامل)، يُستخدم في النظرية التركية ومقارنة الدرجات الدقيقة.',
      listen: 'استمع لكوما واحدة'
    },
    tr: {
      title: 'Koma (53-TET)',
      subtitle: 'Mikrotonal olcu birimi (~22,64 cent)',
      body: 'Bir oktavin 53 esit parcaya bolunmesiyle elde edilen ve tam sesin dokuzda birine karsilik gelen ince perde birimi.',
      listen: '1 koma dinle'
    }
  }
});

export function resolveSayrTermKey(rawInput) {
  const s = String(rawInput || '').toLowerCase();
  if (s.includes('iqa') || s.includes('usul') || s.includes('إيقاع')) return 'iqa';
  if (s.includes('taqsim') || s.includes('taksim') || s.includes('تقسيم')) return 'taqsim';
  if (s.includes('koma') || s.includes('comma') || s.includes('كوما')) return 'koma';
  if (s.includes('maqam') || s.includes('makam') || s.includes('مقام')) return 'maqam';
  if (s.includes('jins') || s.includes('ajnas') || s.includes('cins') || s.includes('جنس')) return 'jins';
  if (s.includes('sayr') || s.includes('seyir') || s.includes('سير')) return 'sayr';
  return null;
}

export function getSayrTermEntry(termKey, lang = 'pt') {
  const entry = SAYR_TERMS[termKey];
  if (!entry) return null;
  const safeLang = entry[lang] ? lang : 'pt';
  return { key: termKey, ...entry[safeLang] };
}

/** @type {AudioContext | null} */
let sharedPreviewCtx = null;

function playTermAudioPreview(termKey) {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    if (!sharedPreviewCtx || sharedPreviewCtx.state === 'closed') {
      sharedPreviewCtx = new AudioCtx();
    }
    if (sharedPreviewCtx.state === 'suspended') {
      sharedPreviewCtx.resume().catch(() => {});
    }
    const ctx = sharedPreviewCtx;
    const now = ctx.currentTime + 0.02;

    const scheduleTone = (freqHz, startOffset, dur, gainPeak = 0.14, type = 'triangle') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = /** @type {OscillatorType} */ (type);
      osc.frequency.setValueAtTime(freqHz, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.02);
    };

    const baseHz = 261.63; // C4
    const centsHz = (c) => baseHz * Math.pow(2, c / 1200);

    if (termKey === 'iqa') {
      // Maqsum-style Dum-Tak-Tak-Dum-Tak pulse
      scheduleTone(98, 0.0, 0.24, 0.22, 'sine');
      scheduleTone(420, 0.28, 0.09, 0.11, 'triangle');
      scheduleTone(420, 0.56, 0.09, 0.11, 'triangle');
      scheduleTone(98, 0.84, 0.24, 0.22, 'sine');
      scheduleTone(420, 1.12, 0.11, 0.12, 'triangle');
    } else if (termKey === 'koma') {
      // Reference pitch then +1 koma (+22.64 cents)
      scheduleTone(centsHz(350), 0.0, 0.72, 0.14, 'sine');
      scheduleTone(centsHz(350 + 22.64), 0.78, 0.78, 0.14, 'sine');
    } else if (termKey === 'jins') {
      // Jins Rast: 0, 200, 350 (neutral 3rd), 500
      [0, 200, 350, 500].forEach((c, idx) => scheduleTone(centsHz(c), idx * 0.28, 0.34, 0.14));
    } else if (termKey === 'sayr' || termKey === 'taqsim') {
      // Brief modal arc: C -> D -> E-half-flat -> G -> F -> E-half-flat -> D -> C
      [0, 200, 350, 700, 500, 350, 200, 0].forEach((c, idx) => {
        scheduleTone(centsHz(c), idx * 0.21, 0.28, 0.13);
      });
    } else {
      // Maqam Rast ascending tetrachord + dominant
      [0, 200, 350, 500, 700].forEach((c, idx) => scheduleTone(centsHz(c), idx * 0.24, 0.34, 0.14));
    }
  } catch {}
}

let initialized = false;

export function initSayrTermPopover({ getLang } = {}) {
  if (typeof document === 'undefined' || initialized) return null;
  initialized = true;

  const pop = document.createElement('div');
  pop.id = 'sayr-term-popover';
  pop.className = 'sayr-term-popover';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-modal', 'false');
  pop.hidden = true;

  const head = document.createElement('div');
  head.className = 'sayr-term-pop-head';

  const titleWrap = document.createElement('div');
  const titleEl = document.createElement('strong');
  titleEl.className = 'sayr-term-pop-title';
  const subEl = document.createElement('span');
  subEl.className = 'sayr-term-pop-sub';
  titleWrap.append(titleEl, subEl);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'sayr-term-pop-close';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.textContent = '×';

  head.append(titleWrap, closeBtn);

  const bodyEl = document.createElement('p');
  bodyEl.className = 'sayr-term-pop-body';

  const foot = document.createElement('div');
  foot.className = 'sayr-term-pop-foot';
  const listenBtn = document.createElement('button');
  listenBtn.type = 'button';
  listenBtn.className = 'sayr-term-pop-listen';
  foot.append(listenBtn);

  pop.append(head, bodyEl, foot);
  document.body.appendChild(pop);

  /** @type {string | null} */
  let activeKey = null;
  /** @type {HTMLElement | null} */
  let activeAnchor = null;

  const detectLang = () => {
    if (typeof getLang === 'function') {
      try {
        const l = String(getLang() || '').slice(0, 2).toLowerCase();
        if (l) return l;
      } catch {}
    }
    const docLang = String(document.documentElement.lang || 'pt').slice(0, 2).toLowerCase();
    return docLang || 'pt';
  };

  const close = () => {
    pop.hidden = true;
    activeKey = null;
    if (activeAnchor) {
      activeAnchor.setAttribute('aria-expanded', 'false');
      activeAnchor = null;
    }
  };

  const openForElement = (anchor) => {
    const rawKey = anchor.dataset.sayrTerm || anchor.textContent || anchor.getAttribute('title') || '';
    const termKey = resolveSayrTermKey(rawKey);
    if (!termKey) return false;
    if (!pop.hidden && activeAnchor === anchor && activeKey === termKey) {
      close();
      return true;
    }

    const lang = detectLang();
    const entry = getSayrTermEntry(termKey, lang);
    if (!entry) return false;

    activeKey = termKey;
    activeAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');

    titleEl.textContent = entry.title;
    subEl.textContent = entry.subtitle;
    bodyEl.textContent = entry.body;
    listenBtn.textContent = entry.listen;
    pop.dir = lang === 'ar' ? 'rtl' : 'ltr';
    pop.hidden = false;

    const rect = anchor.getBoundingClientRect();
    const vw = window.innerWidth || 390;
    const vh = window.innerHeight || 800;
    const popRect = pop.getBoundingClientRect();
    const margin = 12;

    let left = rect.left + (rect.width / 2) - (popRect.width / 2);
    left = Math.max(margin, Math.min(vw - popRect.width - margin, left));

    let top = rect.bottom + 8;
    if (top + popRect.height > vh - margin) {
      top = Math.max(margin, rect.top - popRect.height - 8);
    }

    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    return true;
  };

  closeBtn.addEventListener('click', close);
  listenBtn.addEventListener('click', () => {
    if (activeKey) playTermAudioPreview(activeKey);
  });

  document.addEventListener('click', (ev) => {
    const target = /** @type {HTMLElement | null} */ (ev.target instanceof Element ? ev.target : null);
    if (!target) return;
    if (pop.contains(target)) return;
    const termEl = /** @type {HTMLElement | null} */ (target.closest('.sayr-term'));
    if (termEl) {
      ev.preventDefault();
      ev.stopPropagation();
      openForElement(termEl);
      return;
    }
    if (!pop.hidden) close();
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !pop.hidden) {
      close();
      return;
    }
    if ((ev.key === 'Enter' || ev.key === ' ') && document.activeElement instanceof HTMLElement) {
      if (document.activeElement.classList.contains('sayr-term')) {
        ev.preventDefault();
        openForElement(document.activeElement);
      }
    }
  });

  window.addEventListener('resize', () => { if (!pop.hidden) close(); }, { passive: true });
  window.addEventListener('scroll', () => { if (!pop.hidden) close(); }, { passive: true });

  return { openForElement, close };
}
