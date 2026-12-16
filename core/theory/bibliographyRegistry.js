// @ts-check
/**
 * bibliographyRegistry.js — Catálogo Bibliográfico Canônico SSOT da Suíte Sayr Audio Labs (sayr-core v2.3.0)
 * 38 obras musicológicas, acústicas e teóricas verificadas, organizadas em 7 domínios temáticos.
 * Zero dependências externas, zero JSON.parse, zero innerHTML, zero emojis, CSP-safe e 100% offline.
 */

export const BIBLIOGRAPHY_HEADINGS = Object.freeze({
  pt: "Referências Bibliográficas",
  en: "Bibliographic References",
  es: "Referencias Bibliográficas",
  fr: "Références Bibliographiques",
  ar: "المراجع الببليوغرافية",
  tr: "Kaynakça ve Referanslar"
});

export const BIBLIOGRAPHY_DOMAINS = Object.freeze([
  Object.freeze({
    id: "maqam_arabic",
    labels: Object.freeze({
      pt: "Maqam Árabe, Ajnas, Sayr & Repertório",
      en: "Arabic Maqam, Ajnas, Sayr & Repertoire",
      es: "Maqam Árabe, Ajnas, Sayr y Repertorio",
      fr: "Maqam Arabe, Ajnas, Sayr & Répertoire",
      ar: "المقام العربي والأجناس والسير والريبرتوار",
      tr: "Arap Makamı, Cinsler, Seyir ve Repertuvar"
    })
  }),
  Object.freeze({
    id: "makam_ottoman",
    labels: Object.freeze({
      pt: "Sistema Otomano-Turco (53-TET) & Prática",
      en: "Ottoman-Turkish System (53-TET) & Practice",
      es: "Sistema Otomano-Turco (53-TET) y Práctica",
      fr: "Système Ottoman-Turc (53-TET) & Pratique",
      ar: "النظام العثماني التركي (53 كوما) والممارسة",
      tr: "Osmanlı-Türk Müziği (53-TET) ve İcra"
    })
  }),
  Object.freeze({
    id: "temperaments_tuning",
    labels: Object.freeze({
      pt: "Temperamentos Históricos, Entonação Justa, EDOs & Scala",
      en: "Historical Temperaments, Just Intonation, EDOs & Scala",
      es: "Temperamentos Históricos, Entonación Justa, EDO y Scala",
      fr: "Tempéraments Historiques, Intonation Juste, EDO & Scala",
      ar: "أنظمة الضبط التاريخية والنسب الطبيعية و Scala",
      tr: "Tarihsel Temperamanlar, Saf Entonasyon, EDO ve Scala"
    })
  }),
  Object.freeze({
    id: "acoustics_psychoacoustics",
    labels: Object.freeze({
      pt: "Acústica, Psicoacústica, Física de Cordas & DSP",
      en: "Acoustics, Psychoacoustics, String Physics & DSP",
      es: "Acústica, Psicoacústica, Física de Cuerdas y DSP",
      fr: "Acoustique, Psychoacoustique, Physique des Cordes & DSP",
      ar: "الصوتيات والسمع النفسي وفيزياء الأوتار ومعالجة الإشارة",
      tr: "Akustik, Psikoakustik, Tel Fiziği ve DSP"
    })
  }),
  Object.freeze({
    id: "rhythm_iqaat",
    labels: Object.freeze({
      pt: "Iqa'at, Aksak, Polirritmia, Claves & Brasil",
      en: "Iqa'at, Aksak, Polyrhythm, Claves & Brazil",
      es: "Iqa'at, Aksak, Polirritmia, Claves y Brasil",
      fr: "Iqa'at, Aksak, Polyrythmie, Claves & Brésil",
      ar: "الإيقاعات العربية والأكساق وتعدد الإيقاع والأنماط العالمية",
      tr: "Usuller, Aksak, Poliritim, Clave ve Brezilya"
    })
  }),
  Object.freeze({
    id: "world_traditions",
    labels: Object.freeze({
      pt: "Rota da Seda (Pérsia, Índia, Gamelan) & Andaluzia",
      en: "Silk Road (Persia, India, Gamelan) & Andalusia",
      es: "Ruta de la Seda (Persia, India, Gamelan) y Andalucía",
      fr: "Route de la Soie (Perse, Inde, Gamelan) & Andalousie",
      ar: "طريق الحرير (فارس والهند والغاميلان) والأندلس",
      tr: "İpek Yolu (İran, Hindistan, Gamelan) ve Endülüs"
    })
  }),
  Object.freeze({
    id: "modal_jazz_posttonal",
    labels: Object.freeze({
      pt: "Modalismo Contemporâneo, Jazz, Blues & Pós-Tonal",
      en: "Contemporary Modalism, Jazz, Blues & Post-Tonal",
      es: "Modalismo Contemporáneo, Jazz, Blues y Post-Tonal",
      fr: "Modalisme Contemporain, Jazz, Blues & Post-Tonal",
      ar: "المودالية المعاصرة والجاز والبلوز وما بعد النغمية",
      tr: "Çağdaş Modalite, Caz, Blues ve Post-Tonal Teori"
    })
  })
]);

export const BIBLIOGRAPHY_ENTRIES = Object.freeze([
  Object.freeze({
    id: "abu_shumays_farraj_2019",
    domain: "maqam_arabic",
    authors: "Farraj, J. & Abu Shumays, S.",
    year: "2019",
    title: "Inside Arabic Music: Arabic Maqam Performance and Theory in the 20th Century",
    publisher: "Oxford University Press",
    notePt: "Referência central sobre Ajnas, Sayr, modulações no Ghammaz, Iqa'at e formas clássicas (Dulab, Sama'i, Bashraf, Taqsim).",
    noteEn: "Core reference on Ajnas, Sayr, Ghammaz modulations, Iqa'at, and classical forms (Dulab, Sama'i, Bashraf, Taqsim)."
  }),
  Object.freeze({
    id: "touma_1996",
    domain: "maqam_arabic",
    authors: "Touma, H. H.",
    year: "1996",
    title: "The Music of the Arabs",
    publisher: "Amadeus Press",
    notePt: "Panorama histórico e estrutural do Maqam, ciclos rítmicos árabes, Oud e formas vocais/instrumentais.",
    noteEn: "Historical and structural survey of Maqam, Arabic rhythmic cycles, the Oud, and vocal/instrumental forms."
  }),
  Object.freeze({
    id: "marcus_2007",
    domain: "maqam_arabic",
    authors: "Marcus, S. L.",
    year: "2007",
    title: "Music in Egypt: Experiencing Music, Expressing Culture",
    publisher: "Oxford University Press",
    notePt: "Estudo aprofundado da prática egípcia de Maqam, entonação regional do Cairo, Iqa'at e estética do Tarab.",
    noteEn: "In-depth study of Egyptian Maqam practice, Cairo intonation dialects, Iqa'at, and Tarab aesthetics."
  }),
  Object.freeze({
    id: "racy_2003",
    domain: "maqam_arabic",
    authors: "Racy, A. J.",
    year: "2003",
    title: "Making Music in the Arab World: The Culture and Artistry of Tarab",
    publisher: "Cambridge University Press",
    notePt: "Análise etnomusicológica da improvisação Taqsim, da cadência Qafla e da escuta afetiva (Tarab).",
    noteEn: "Ethnomusicological study of Taqsim improvisation, Qafla cadences, and affective listening (Tarab)."
  }),
  Object.freeze({
    id: "al_farabi_kitab",
    domain: "maqam_arabic",
    authors: "Al-Farabi, A. N.",
    year: "c. 950 (ed. R. d'Erlanger, 1930–1935)",
    title: "Kitab al-Musiqa al-Kabir (La Musique Arabe, Vols. I–II)",
    publisher: "Paul Geuthner",
    notePt: "Tratado fundacional sobre acústica do Oud, tetracordes e razões neutras de Zalzal (27/22 e 11/9).",
    noteEn: "Foundational treatise on Oud acoustics, tetrachords, and Zalzal neutral ratios (27/22 and 11/9)."
  }),
  Object.freeze({
    id: "al_urmawi_adwar",
    domain: "maqam_arabic",
    authors: "Al-Urmawi, S. al-D.",
    year: "c. 1252 (ed. R. d'Erlanger, 1938)",
    title: "Kitab al-Adwar (La Musique Arabe, Vol. III)",
    publisher: "Paul Geuthner",
    notePt: "Sistematização clássica dos ciclos modais (Adwar) e divisões pitagóricas de 17 passos no braço do Oud.",
    noteEn: "Classical systematization of modal cycles (Adwar) and 17-step Pythagorean Oud fingerboard divisions."
  }),
  Object.freeze({
    id: "shumays_2013",
    domain: "maqam_arabic",
    authors: "Abu Shumays, S.",
    year: "2013",
    title: "Maqam Analysis: A Primer",
    publisher: "Music Theory Spectrum, 35(2), pp. 235–255",
    notePt: "Metodologia analítica contemporânea de Ajnas, caminhos de modulação e entonação viva do Maqam.",
    noteEn: "Contemporary analytical framework for Ajnas, modulation pathways, and live Maqam intonation."
  }),
  Object.freeze({
    id: "signell_1977",
    domain: "makam_ottoman",
    authors: "Signell, K. L.",
    year: "1977 (rev. 2008)",
    title: "Makam: Modal Practice in Turkish Art Music",
    publisher: "Usul Editions / Asian Music Publications",
    notePt: "Estudo clássico sobre Seyir, modulação e a diferença entre a teoria AEU (53-TET) e a prática real em Istambul.",
    noteEn: "Classic study on Seyir, modulation, and the gap between AEU 53-TET theory and live Istanbul performance."
  }),
  Object.freeze({
    id: "arel_1968",
    domain: "makam_ottoman",
    authors: "Arel, H. S.",
    year: "1968",
    title: "Türk Mûsıkîsi Nazariyatı Dersleri",
    publisher: "İleri Türk Mûsikîsi Konservatuvarı",
    notePt: "Codificação do sistema Arel–Ezgi–Uzdilek de 53 komas Holdrianos (Segâh 17 komas, Hicaz 5+12+5 komas).",
    noteEn: "Codification of the Arel–Ezgi–Uzdilek 53-comma system (Segah 17 komas, Hicaz 5+12+5 komas)."
  }),
  Object.freeze({
    id: "aydemir_2010",
    domain: "makam_ottoman",
    authors: "Aydemir, M.",
    year: "2010",
    title: "Turkish Music Makam Guide",
    publisher: "Pan Yayıncılık",
    notePt: "Guia prático de Makamlar otomanos, percursos (Seyir), formas Peşrev/Saz Semaisi e repertório de tanbur/oud.",
    noteEn: "Practical guide to Ottoman Makams, Seyir progressions, Pesrev/Saz Semaisi forms, and repertoire."
  }),
  Object.freeze({
    id: "bozkurt_2009",
    domain: "makam_ottoman",
    authors: "Bozkurt, B., Yarman, O., Karaosmanoğlu, M. K. & Akkoç, C.",
    year: "2009",
    title: "Weighing Diverse Theoretical Models on Turkish Maqam Music Against Pitch Measurements",
    publisher: "Journal of New Music Research, 38(1), pp. 45–70",
    notePt: "Medições acústicas empíricas de Uşşak e Segâh comparando a notação 53-TET com gravações históricas.",
    noteEn: "Empirical pitch measurements of Ussak and Segah comparing 53-TET notation against master recordings."
  }),
  Object.freeze({
    id: "duffin_2007",
    domain: "temperaments_tuning",
    authors: "Duffin, R. W.",
    year: "2007",
    title: "How Equal Temperament Ruined Harmony (and Why You Should Care)",
    publisher: "W. W. Norton",
    notePt: "Análise acessível das terças maiores puras (5/4), Meantone 1/4-coma, bem-temperados e o impacto do 12-TET.",
    noteEn: "Accessible analysis of pure 5/4 thirds, quarter-comma meantone, well temperaments, and 12-TET tradeoffs."
  }),
  Object.freeze({
    id: "barbour_1951",
    domain: "temperaments_tuning",
    authors: "Barbour, J. M.",
    year: "1951 (repr. 2004)",
    title: "Tuning and Temperament: A Historical Survey",
    publisher: "Dover Publications",
    notePt: "Referência histórica padrão sobre Pitagórico, Meantone, Werckmeister III, Kirnberger, Vallotti e divisões múltiplas.",
    noteEn: "Standard historical survey of Pythagorean, Meantone, Werckmeister III, Kirnberger, Vallotti, and EDOs."
  }),
  Object.freeze({
    id: "jorgensen_1991",
    domain: "temperaments_tuning",
    authors: "Jorgensen, O. H.",
    year: "1991",
    title: "Tuning: Containing the Perfection of Eighteenth-Century Temperament",
    publisher: "Michigan State University Press",
    notePt: "Tabelas de batimentos em Hz, Quinta do Lobo e procedimentos práticos de temperamentos barrocos (Vallotti, Young).",
    noteEn: "Hz beat-rate tables, Wolf Fifth analysis, and practical Baroque temperament procedures (Vallotti, Young)."
  }),
  Object.freeze({
    id: "partch_1974",
    domain: "temperaments_tuning",
    authors: "Partch, H.",
    year: "1974",
    title: "Genesis of a Music (2nd ed.)",
    publisher: "Da Capo Press",
    notePt: "Obra seminal sobre Entonação Justa estendida (limites 5, 7 e 11), Tonality Diamond e razões harmônicas.",
    noteEn: "Seminal work on extended Just Intonation (5-, 7-, and 11-limit), the Tonality Diamond, and harmonic ratios."
  }),
  Object.freeze({
    id: "gann_2019",
    domain: "temperaments_tuning",
    authors: "Gann, K.",
    year: "2019",
    title: "The Arithmetic of Listening: Tuning Theory and History for the Impractical Musician",
    publisher: "University of Illinois Press",
    notePt: "Introdução clara a razões justas, 19-EDO, 31-EDO, 32-TET, Bohlen–Pierce e redes harmônicas (Tonnetz).",
    noteEn: "Clear introduction to just ratios, 19-EDO, 31-EDO, 32-TET, Bohlen–Pierce, and harmonic lattices (Tonnetz)."
  }),
  Object.freeze({
    id: "huygens_1691",
    domain: "temperaments_tuning",
    authors: "Huygens, C.",
    year: "1691",
    title: "Lettre touchant le cycle harmonique",
    publisher: "Histoire des Ouvrages des Savants",
    notePt: "Demonstração matemática do ciclo de 31-EDO aproximando Meantone 1/4-coma e a sétima harmônica 7/4.",
    noteEn: "Mathematical demonstration of the 31-EDO cycle approximating 1/4-comma meantone and the 7/4 harmonic seventh."
  }),
  Object.freeze({
    id: "op_de_coul_scala",
    domain: "temperaments_tuning",
    authors: "Op de Coul, M.",
    year: "1992–present",
    title: "Scala Scale File Format Specification (.scl / .kbm)",
    publisher: "Huygens–Fokker Foundation",
    notePt: "Especificação aberta canônica dos formatos .scl e .kbm e base de intercâmbio microtonal com sintetizadores e DAWs.",
    noteEn: "Canonical open specification for .scl and .kbm tuning files and microtonal exchange with synths and DAWs."
  }),
  Object.freeze({
    id: "helmholtz_1863",
    domain: "acoustics_psychoacoustics",
    authors: "Helmholtz, H. von",
    year: "1863 (trans. A. J. Ellis, 1954)",
    title: "On the Sensations of Tone as a Physiological Basis for the Theory of Music",
    publisher: "Dover Publications",
    notePt: "Base física da série harmônica, batimentos acústicos entre parciais, consonância e percepção de altura.",
    noteEn: "Physical foundation of the harmonic series, acoustic beating between partials, consonance, and pitch perception."
  }),
  Object.freeze({
    id: "plomp_levelt_1965",
    domain: "acoustics_psychoacoustics",
    authors: "Plomp, R. & Levelt, W. J. M.",
    year: "1965",
    title: "Tonal Consonance and Critical Bandwidth",
    publisher: "Journal of the Acoustical Society of America, 38(4), pp. 548–560",
    notePt: "Artigo original da curva de rugosidade sensorial baseada na banda crítica da cóclea humana.",
    noteEn: "Original paper establishing the sensory roughness curve based on the critical bandwidth of human hearing."
  }),
  Object.freeze({
    id: "sethares_2005",
    domain: "acoustics_psychoacoustics",
    authors: "Sethares, W. A.",
    year: "2005",
    title: "Tuning, Timbre, Spectrum, Scale (2nd ed.)",
    publisher: "Springer",
    notePt: "Modelagem computacional de curvas de dissonância Plomp–Levelt dependentes do espectro e escalas não-oitavadas (Gamelan, Bohlen–Pierce).",
    noteEn: "Computational modeling of spectrum-dependent Plomp–Levelt dissonance curves and non-octave scales (Gamelan, Bohlen–Pierce)."
  }),
  Object.freeze({
    id: "fletcher_rossing_1998",
    domain: "acoustics_psychoacoustics",
    authors: "Fletcher, N. H. & Rossing, T. D.",
    year: "1998",
    title: "The Physics of Musical Instruments (2nd ed.)",
    publisher: "Springer",
    notePt: "Física de cordas dedilhadas, tensão longitudinal, inarmonicidade (curva Railsback), ressonância simpática e tampo acústico.",
    noteEn: "Physics of plucked strings, string tension, inharmonicity (Railsback curve), sympathetic resonance, and soundboards."
  }),
  Object.freeze({
    id: "cheveigne_yin_2002",
    domain: "acoustics_psychoacoustics",
    authors: "de Cheveigné, A. & Kawahara, H.",
    year: "2002",
    title: "YIN, a fundamental frequency estimator for speech and music",
    publisher: "Journal of the Acoustical Society of America, 111(4), pp. 1917–1930",
    notePt: "Algoritmo YIN de função de diferença cumulativa média usado no rastreamento microtonal em tempo real da suíte.",
    noteEn: "YIN cumulative mean normalized difference algorithm powering the suite's real-time microtonal pitch tracking."
  }),
  Object.freeze({
    id: "brailoiu_1951",
    domain: "rhythm_iqaat",
    authors: "Brăiloiu, C.",
    year: "1951",
    title: "Le rythme aksak",
    publisher: "Revue de Musicologie, 33(99–100), pp. 71–108",
    notePt: "Estudo fundacional das métricas assimétricas Aksak (7/8, 9/8 2+2+2+3, 10/8 3+2+2+3) nos Bálcãs e na Turquia.",
    noteEn: "Foundational study of asymmetric Aksak meters (7/8, 9/8 2+2+2+3, 10/8 3+2+2+3) across Turkey and the Balkans."
  }),
  Object.freeze({
    id: "toussaint_2019",
    domain: "rhythm_iqaat",
    authors: "Toussaint, G. T.",
    year: "2019",
    title: "The Geometry of Musical Rhythm: What Makes a \"Good\" Rhythm Good? (2nd ed.)",
    publisher: "CRC Press",
    notePt: "Geometria circular (rodas rítmicas 360°), claves de Son/Rumba, linha de sino Bembé 12/8, Malfuf/Tresillo e polirritmia.",
    noteEn: "Circular rhythm geometry (360° wheels), Son/Rumba claves, 12/8 Bembe bell patterns, Tresillo/Malfuf, and polyrhythm."
  }),
  Object.freeze({
    id: "arom_1991",
    domain: "rhythm_iqaat",
    authors: "Arom, S.",
    year: "1991",
    title: "African Polyphony and Polyrhythm: Musical Structure and Methodology",
    publisher: "Cambridge University Press",
    notePt: "Teoria estrutural de ciclos cíclicos, pulsação isócrona, polimetria e linhas de sino afro-diaspóricas.",
    noteEn: "Structural theory of cyclic timelines, isochronous pulsation, polymeter, and Afro-diasporic bell patterns."
  }),
  Object.freeze({
    id: "sandroni_2001",
    domain: "rhythm_iqaat",
    authors: "Sandroni, C.",
    year: "2001",
    title: "Feitiço Decente: Transformações do Samba no Rio de Janeiro (1917–1933)",
    publisher: "Zahar / Editora UFRJ",
    notePt: "Análise rítmica do paradigma do Estácio, contrametricidade, claves brasileiras, Bossa Nova e matrizes afro-brasileiras.",
    noteEn: "Rhythmic analysis of Brazilian clave structures, contrametricity, Samba/Bossa Nova, and Afro-Brazilian matrices."
  }),
  Object.freeze({
    id: "andrade_1928",
    domain: "rhythm_iqaat",
    authors: "Andrade, M. de",
    year: "1928",
    title: "Ensaio sobre a Música Brasileira",
    publisher: "Chiarato / Itatiaia",
    notePt: "Mapeamento do modalismo nordestino (Lídio ♭7 / escala acústica da rabeca), Baião, Maracatu e raízes ibérico-mouriscas.",
    noteEn: "Mapping of Northeastern Brazilian modalism (Lydian b7 / rabeca acoustic scale), Baiao, Maracatu, and Iberian roots."
  }),
  Object.freeze({
    id: "farhat_1990",
    domain: "world_traditions",
    authors: "Farhat, H.",
    year: "1990",
    title: "The Dastgāh Concept in Persian Music",
    publisher: "Cambridge University Press",
    notePt: "Análise de Dastgah Shur, intervalos Koron e Sori, Radif persa e articulação ornamental Tahrir.",
    noteEn: "Analysis of Dastgah Shur, Koron and Sori intervals, the Persian Radif, and Tahrir ornamentation."
  }),
  Object.freeze({
    id: "bor_1999",
    domain: "world_traditions",
    authors: "Bor, J. (ed.)",
    year: "1999",
    title: "The Raga Guide: A Survey of 74 Hindustani Ragas",
    publisher: "Nimbus Records / Rotterdam Conservatory",
    notePt: "Referência padrão sobre Thaats, Raga Bhairav, Komal Re/Dha, Meend (glissando) e Andolan (oscilação microtonal).",
    noteEn: "Standard reference on Thaats, Raga Bhairav, Komal Re/Dha, Meend (glide), and Andolan (microtonal oscillation)."
  }),
  Object.freeze({
    id: "clayton_2000",
    domain: "world_traditions",
    authors: "Clayton, M.",
    year: "2000",
    title: "Time in Indian Music: Rhythm, Metre, and Form in North Indian Rāg Performance",
    publisher: "Oxford University Press",
    notePt: "Estrutura de Talas indianos (Tintal 16 tempos, Rupak Tala 7 tempos com início em Khali) e Theka.",
    noteEn: "Structure of Indian Talas (16-beat Tintal, 7-beat Rupak Tala opening on Khali) and Theka patterns."
  }),
  Object.freeze({
    id: "tenzer_2000",
    domain: "world_traditions",
    authors: "Tenzer, M.",
    year: "2000",
    title: "Gamelan Gong Kebyar: The Art of Twentieth-Century Balinese Music",
    publisher: "University of Chicago Press",
    notePt: "Afinações Pelog e Slendro, oitavas esticadas e batimentos acústicos intencionais (Ombak) no Gamelan indonésio.",
    noteEn: "Pelog and Slendro tunings, stretched octaves, and intentional acoustic beating (Ombak) in Indonesian Gamelan."
  }),
  Object.freeze({
    id: "manuel_1986",
    domain: "world_traditions",
    authors: "Manuel, P.",
    year: "1986",
    title: "Evolution and Structure in Flamenco Harmony",
    publisher: "Current Musicology, 42, pp. 46–57",
    notePt: "Modo Frígio Andaluz / Flamenco, Cadência Andaluza (Am–G–F–E) e conexões históricas com Al-Andalus e Jins Hijaz.",
    noteEn: "Andalusian Phrygian / Flamenco modality, Andalusian Cadence (Am–G–F–E), and historical links with Hijaz."
  }),
  Object.freeze({
    id: "russell_1953",
    domain: "modal_jazz_posttonal",
    authors: "Russell, G.",
    year: "1953 (4th ed. 2001)",
    title: "Lydian Chromatic Concept of Tonal Organization",
    publisher: "Concept Publishing",
    notePt: "Fundamento do pensamento modal moderno, gravidade Lídia e base conceitual do Jazz Modal.",
    noteEn: "Foundation of modern modal thinking, Lydian gravity, and the conceptual basis of Modal Jazz."
  }),
  Object.freeze({
    id: "levine_1995",
    domain: "modal_jazz_posttonal",
    authors: "Levine, M.",
    year: "1995",
    title: "The Jazz Theory Book",
    publisher: "Sher Music",
    notePt: "Harmonia quartal (voicing So What), cadências ii–V–I, Jazz Standards, Bossa Nova e voicings abertos.",
    noteEn: "Quartal harmony (So What voicing), ii–V–I cadences, Jazz Standards, Bossa Nova, and open voicings."
  }),
  Object.freeze({
    id: "messiaen_1944",
    domain: "modal_jazz_posttonal",
    authors: "Messiaen, O.",
    year: "1944",
    title: "Technique de mon langage musical",
    publisher: "Alphonse Leduc",
    notePt: "Os sete Modos de Transposição Limitada, simetrias oitavadas e ritmos não-retrogradáveis.",
    noteEn: "The seven Modes of Limited Transposition, octave symmetries, and non-retrogradable rhythms."
  }),
  Object.freeze({
    id: "slonimsky_1947",
    domain: "modal_jazz_posttonal",
    authors: "Slonimsky, N.",
    year: "1947",
    title: "Thesaurus of Scales and Melodic Patterns",
    publisher: "Coleman-Ross / Schirmer",
    notePt: "Divisões simétricas da oitava, interpolações intervalares e padrões melódicos pós-tonais.",
    noteEn: "Symmetrical octave divisions, interval interpolations, and post-tonal melodic patterns."
  }),
  Object.freeze({
    id: "forte_1973",
    domain: "modal_jazz_posttonal",
    authors: "Forte, A.",
    year: "1973",
    title: "The Structure of Atonal Music",
    publisher: "Yale University Press",
    notePt: "Teoria dos conjuntos de classes de altura (Pitch-Class Sets), Vetor Intervalar (ICV) e conjuntos all-interval.",
    noteEn: "Pitch-Class Set theory, Interval-Class Vectors (ICV), and all-interval pitch collections."
  }),
  Object.freeze({
    id: "tymoczko_2011",
    domain: "modal_jazz_posttonal",
    authors: "Tymoczko, D.",
    year: "2011",
    title: "A Geometry of Music: Harmony and Counterpoint in the Extended Common Practice",
    publisher: "Oxford University Press",
    notePt: "Geometria da condução de vozes, Tonnetz, mediantes cromáticas, acordes não-terciais e espaços escalares.",
    noteEn: "Geometry of voice leading, Tonnetz, chromatic mediants, non-tertian chords, and scale spaces."
  })
]);

const ENTRY_BY_ID = new Map(BIBLIOGRAPHY_ENTRIES.map((e) => [e.id, e]));

export function getBibliographyHeading(lang) {
  const code = String(lang || "pt").toLowerCase().slice(0, 2);
  return BIBLIOGRAPHY_HEADINGS[code] || BIBLIOGRAPHY_HEADINGS.en;
}

export function getBibliographyDomainLabel(domainId, lang) {
  const code = String(lang || "pt").toLowerCase().slice(0, 2);
  const dom = BIBLIOGRAPHY_DOMAINS.find((d) => d.id === domainId);
  if (!dom) return domainId;
  return dom.labels[code] || dom.labels.en;
}

export function getBibliographyById(id) {
  return ENTRY_BY_ID.get(id) || null;
}

export function formatCitationText(entry) {
  if (!entry) return "";
  return entry.authors + " (" + entry.year + "). " + entry.title + ". " + entry.publisher + ".";
}

export function listBibliographyByDomain() {
  return BIBLIOGRAPHY_DOMAINS.map((dom) => ({
    ...dom,
    entries: BIBLIOGRAPHY_ENTRIES.filter((e) => e.domain === dom.id)
  }));
}

export function resolveBibliographyForLesson(opts = {}) {
  const studio = String(opts.studioId || "").toLowerCase();
  const haystack = [opts.lessonId || "", opts.moduleId || "", opts.textHint || ""].join(" ").toLowerCase();
  const maxItems = Math.max(1, Math.min(6, Number(opts.maxItems) || 3));
  const picks = [];
  const add = (...ids) => {
    for (const id of ids) {
      if (ENTRY_BY_ID.has(id) && !picks.includes(id)) picks.push(id);
    }
  };

  if (/53|koma|coma|ussak|uşşak|istanbul|otomano|ottoman|segah|segâh|arel/.test(haystack)) {
    add("signell_1977", "arel_1968", "bozkurt_2009", "aydemir_2010");
  }
  if (/zalzal|farabi|11\/9|27\/22/.test(haystack)) {
    add("al_farabi_kitab", "al_urmawi_adwar", "abu_shumays_farraj_2019");
  }
  if (/plomp|levelt|rugosidade|roughness|dissonanc|espectr|spectral/.test(haystack)) {
    add("plomp_levelt_1965", "sethares_2005", "helmholtz_1863");
  }
  if (/beating|batimento|harmonic_series|serie_harmonica|série harmônica|5\/4|just_5limit|just_intonation|intonation|4:5:6/.test(haystack)) {
    add("helmholtz_1863", "partch_1974", "duffin_2007", "sethares_2005");
  }
  if (/meantone|wolf|lobo|werckmeister|kirnberger|vallotti|young|pythag|pitag/.test(haystack)) {
    add("barbour_1951", "duffin_2007", "jorgensen_1991");
  }
  if (/31-?edo|31-?tet|huygens|19-?edo|19-?tet|32-?tet|32-?edo|edo|scala|\.scl|kbm|bohlen/.test(haystack)) {
    add("gann_2019", "huygens_1691", "op_de_coul_scala", "sethares_2005");
  }
  if (/tonnetz|isomorf|isomorph|mediant|voice|voicing|chord_builder|campo_harmonico|field|radar|modul/.test(haystack)) {
    add("tymoczko_2011", "gann_2019", "levine_1995");
  }
  if (/tension|baritone|barítono|multiscale|8str|7str|railsback|corda|string_tension|luthier/.test(haystack)) {
    add("fletcher_rossing_1998", "cheveigne_yin_2002");
  }
  if (/yin|line_mode|strobe|estrobo|qarar_lock|hazza|onset|pitch/.test(haystack)) {
    add("cheveigne_yin_2002", "fletcher_rossing_1998");
  }
  if (/aksak|aqsaq|samai|sama'i|jurjina|9\/8|10\/8|odd_meter|ímpar/.test(haystack)) {
    add("brailoiu_1951", "abu_shumays_farraj_2019", "toussaint_2019");
  }
  if (/clave|son_clave|rumba|bembe|polyr|polimet|hemiola|wheel|roda|iqa|maqsum|baladi|saidi|wahda|malfuf|masmudi|zakhrafa/.test(haystack)) {
    add("toussaint_2019", "arom_1991", "abu_shumays_farraj_2019", "marcus_2007");
  }
  if (/baiao|baião|armorial|maracatu|bossa|brasil|brazil|nordest/.test(haystack)) {
    add("sandroni_2001", "andrade_1928", "toussaint_2019");
  }
  if (/shur|koron|persian|persa|radif|dastgah/.test(haystack)) {
    add("farhat_1990", "touma_1996");
  }
  if (/raga|bhairav|andolan|meend|rupak|tintal|tala|indian|indiano/.test(haystack)) {
    add("bor_1999", "clayton_2000");
  }
  if (/gamelan|pelog|slendro/.test(haystack)) {
    add("tenzer_2000", "sethares_2005");
  }
  if (/flamenco|andalus|andaluz|ziryab|phrygian_dom|frígio dominante/.test(haystack)) {
    add("manuel_1986", "touma_1996", "abu_shumays_farraj_2019");
  }
  if (/messiaen|slonimsky|pitch_class|posttonal|post-tonal|atonal|symmetr|simetr|cluster|viennese|all_interval/.test(haystack)) {
    add("messiaen_1944", "slonimsky_1947", "forte_1973", "tymoczko_2011");
  }
  if (/jazz|quartal|so_what|dorian|lydian|lídio|ii_v_i|swing|standards|modal_vs_tonal|greek_modes/.test(haystack)) {
    add("russell_1953", "levine_1995", "tymoczko_2011");
  }
  if (/blues|7\/4|7\/6|septimal|blue_note/.test(haystack)) {
    add("partch_1974", "gann_2019", "levine_1995");
  }
  if (/taqsim|qafla|istihlal|dhirwa|tarab/.test(haystack)) {
    add("racy_2003", "abu_shumays_farraj_2019", "marcus_2007");
  }
  if (/maqam|jins|ajnas|rast|bayati|hijaz|saba|sikah|huzam|kurd|nahawand|nikriz|nawa|suznak|jiharkah|ajam|dulab|bashraf|longa|sayr|ghammaz|qarar/.test(haystack)) {
    add("abu_shumays_farraj_2019", "shumays_2013", "touma_1996", "marcus_2007");
  }

  if (picks.length < 2) {
    if (studio === "oud") add("abu_shumays_farraj_2019", "touma_1996", "racy_2003");
    else if (studio === "melograph") add("abu_shumays_farraj_2019", "cheveigne_yin_2002", "signell_1977");
    else if (studio === "fretlab") add("russell_1953", "fletcher_rossing_1998", "abu_shumays_farraj_2019");
    else if (studio === "microlab") add("barbour_1951", "duffin_2007", "sethares_2005");
    else if (studio === "iqa") add("toussaint_2019", "abu_shumays_farraj_2019", "brailoiu_1951");
    else add("abu_shumays_farraj_2019", "duffin_2007", "toussaint_2019");
  }

  return picks.slice(0, maxItems).map((id) => ENTRY_BY_ID.get(id)).filter(Boolean);
}
