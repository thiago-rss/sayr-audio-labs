// @ts-check
/**
 * themes.js — Galeria Unificada de 16 Temas WCAG AA/AAA × 16 Motivos × 4 Arquiteturas
 * Fonte canônica compartilhada (Sayr Audio Labs: App-Oud-Visualizer + app-sayr-fretlab)
 */

export const THEME_PALETTE_STORAGE_KEY = "sayr_theme_palette_v1";
export const LEGACY_THEME_PALETTE_STORAGE_KEY = "oud_theme_palette_v1";
export const THEME_MODE_STORAGE_KEY = "sayr_theme_mode_v1";
export const LEGACY_THEME_MODE_STORAGE_KEY = "oud_theme_pref";
export const THEME_STORAGE_KEY = "sayr_melo_theme_v1";
export const SHAPE_STORAGE_KEY = "sayr_arch_shape_v1";

export const ARCHITECTURES = Object.freeze([
  Object.freeze({ id: "fluid", meloShape: "pill_liquid", labelPt: "Fluido", labelEn: "Fluid" }),
  Object.freeze({ id: "faceted", meloShape: "chamfer_architectural", labelPt: "Facetado", labelEn: "Faceted" }),
  Object.freeze({ id: "editorial", meloShape: "arch_editorial", labelPt: "Editorial", labelEn: "Editorial" }),
  Object.freeze({ id: "monolith", meloShape: "monolith_swiss", labelPt: "Monolito", labelEn: "Monolith" })
]);

export const VALID_ARCHITECTURE_IDS = new Set(ARCHITECTURES.map((a) => a.id));

const SHAPE_ALIAS_MAP = Object.freeze({
  pill_liquid: "fluid",
  chamfer_architectural: "faceted",
  arch_editorial: "editorial",
  monolith_swiss: "monolith"
});

// Mapa legado para Sayr FretLab / Melograph (preserva aliases históricos exatos)
const LEGACY_THEME_MAP = Object.freeze({
  layl: "damascus_oud",
  nahar: "fez_ivory",
  analog70s: "baghdad_cedar",
  doom: "chiaroscuro",
  djent: "aleppo_obsidian",
  avant: "kufic_linen",
  brasilidade: "andalus_sand",
  shoegaze: "isfahan_lapis",
  kintsugi: "tezhip_parchment",
  bluenote: "cairo_night",
  bosphorus: "cairo_night",
  baghdad: "baghdad_cedar",
  oled: "samarqand_teal",
  timbuktu: "istanbul_ebony",
  andalus: "andalus_sand",
  brasilia: "bosphorus_day",
  ukiyoe: "cordoba_stone",
  manuscript: "levant_marble",
  isfahan: "isfahan_lapis",
  aleppo: "aleppo_obsidian",
  fez: "fez_ivory",
  tezhip: "tezhip_parchment",
  kufic: "kufic_linen"
});

// Mapeamento bijetor 1:1 dos 16 IDs clássicos do App-Oud-Visualizer
const OUD_LEGACY_THEME_MAP = Object.freeze({
  layl: "damascus_oud",
  bosphorus: "cairo_night",
  timbuktu: "istanbul_ebony",
  baghdad: "baghdad_cedar",
  isfahan: "isfahan_lapis",
  aleppo: "aleppo_obsidian",
  chiaroscuro: "chiaroscuro",
  oled: "samarqand_teal",
  fez: "fez_ivory",
  tezhip: "tezhip_parchment",
  kufic: "kufic_linen",
  andalus: "andalus_sand",
  ukiyoe: "cordoba_stone",
  nahar: "nile_papyrus",
  manuscript: "levant_marble",
  brasilia: "bosphorus_day"
});

const DEFAULT_DARK_GEMS = Object.freeze({
  root: ["#ef6b6b", "#b92b2b", "#6e1616"],
  ghammaz: ["#f3c969", "#c6831c", "#6d4309"],
  fixed: ["#7692b8", "#3b5984", "#1e3250"],
  micro: ["#d8b4f8", "#8b4db8", "#481e6b"],
  sayr: "#e2b963",
  sayrActive: "#c49be0"
});

const DEFAULT_LIGHT_GEMS = Object.freeze({
  root: ["#ea6363", "#b82828", "#6e1414"],
  ghammaz: ["#f0c15a", "#bd7915", "#693e06"],
  fixed: ["#6e8eb8", "#345480", "#1b304d"],
  micro: ["#c89cf0", "#7b3fa8", "#431b63"],
  sayr: "#a66c18",
  sayrActive: "#6b3f8c"
});

function buildStaffFallback(theme) {
  const isLight = theme.scheme === "light";
  return Object.freeze({
    bg: theme.bgPanel || (isLight ? "#faf5ec" : "#15100d"),
    border: theme.borderStrong || (isLight ? "rgba(143, 94, 28, 0.34)" : "rgba(201, 154, 73, 0.30)"),
    staffLine: isLight ? "rgba(82, 60, 38, 0.36)" : "rgba(226, 217, 200, 0.30)",
    clef: theme.accentGold || (isLight ? "#8f5e1c" : "#d4a84f"),
    textMain: theme.textPrimary || (isLight ? "#2b1e14" : "#efe6d8"),
    textMuted: theme.textMuted || (isLight ? "#6b5540" : "#b5a694"),
    gold: theme.accentGold || (isLight ? "#8f5e1c" : "#d4a84f"),
    plum: theme.accentMicro || (isLight ? "#6b3f8c" : "#c49be0"),
    plumSoft: isLight ? "rgba(107, 63, 140, 0.12)" : "rgba(196, 155, 224, 0.14)",
    plumSolid: theme.accentMicro || (isLight ? "#6b3f8c" : "#7e4ca3"),
    rootFill: theme.statusDanger || "#c53030",
    ghammazFill: theme.accentGold || "#c6831c",
    fixedFill: theme.accentCompare || "#3b5984",
    microFill: theme.accentMicro || "#8b4db8",
    stemColor: isLight ? "rgba(43, 30, 20, 0.68)" : "rgba(239, 230, 216, 0.70)",
    inspBg: theme.bgElevated || (isLight ? "#f3ebdd" : "#1d1612")
  });
}

function normalizeTheme(raw) {
  const scheme = raw.scheme === "light" || raw.mode === "light" ? "light" : "dark";
  const baseLuthier = raw.luthier || {};
  const gemsDefault = scheme === "light" ? DEFAULT_LIGHT_GEMS : DEFAULT_DARK_GEMS;

  const luthier = Object.freeze({
    ...baseLuthier,
    palette: Object.freeze({
      raqma: scheme === "light" ? "#452718" : "#2b1c14",
      ...(baseLuthier.palette || {})
    }),
    pegbox: Object.freeze({
      chamberBot: scheme === "light" ? "#26150b" : "#18100b",
      purfling: scheme === "light" ? "#f5e3be" : "#ebe1ce",
      purflingOpacity: "0.80",
      pegLight: scheme === "light" ? "#6f3c1e" : "#3b2e27",
      pegDark: scheme === "light" ? "#2a1408" : "#120c09",
      crownShape: "octagram",
      ...(baseLuthier.pegbox || {})
    }),
    gems: Object.freeze({
      ...gemsDefault,
      ...(baseLuthier.gems || {})
    }),
    staff: Object.freeze({
      ...buildStaffFallback({ ...raw, scheme }),
      ...(baseLuthier.staff || {})
    })
  });

  return Object.freeze({
    ...raw,
    scheme,
    mode: scheme,
    icon: raw.icon ?? "",
    metaColor: raw.metaColor || raw.themeColor || raw.bgPrimary,
    guitarArtisticForm: raw.artisticForm,
    luthier
  });
}

const RAW_THEMES = [
  {
    id: "damascus_oud",
    oudPalette: "layl",
    oudArtisticForm: "arabesque",
    name: "Damasco",
    namePt: "Damasco · Sadaf & Nogueira",
    nameEn: "Damascus · Sadaf & Walnut",
    scheme: "dark",
    motifId: "sadaf_octagram",
    material: "wood",
    shape: "fluid",
    eraPt: "Escuro Quente",
    eraEn: "Warm Dark",
    ornamentTagPt: "Sadaf · Fluido",
    ornamentTagEn: "Sadaf · Fluid",
    subtitlePt: "Abeto âmbar, ébano profundo, latão e ameixa",
    subtitleEn: "Amber spruce, deep ebony, aged brass & plum",
    descPt: "Campo escuro âmbar-marfim com geometria abstrata e contraste AAA.",
    descEn: "Warm amber-ivory dark field with abstract geometry and AAA contrast.",
    fontPreview: '"Cinzel", Georgia, serif',
    bgPrimary: "#110e0b",
    bgPanel: "#191511",
    bgElevated: "#211c17",
    bgControl: "#2b241e",
    textPrimary: "#f2eadf",
    textMuted: "#bfb3a3",
    accentGold: "#dfb86c",
    accentMicro: "#c8a3de",
    accentCompare: "#7bb8de",
    ambientA: "#2a2016",
    ambientB: "#1c171c",
    statusOk: "#5bc994",
    statusWarn: "#e3a452",
    statusDanger: "#e07575",
    borderSubtle: "rgba(242, 234, 223, 0.12)",
    borderStrong: "rgba(223, 184, 108, 0.34)",
    inlayStyle: "armorial_sun",
    nodeShape: "jewel",
    themeColor: "#110e0b",
    fretboardHex: "#191511",
    swatches: ["#110e0b", "#211c17", "#dfb86c", "#7bb8de", "#c8a3de"],
    fretboard: {
      woodStops: ["#211c17", "#191511", "#110e0b"],
      bindingColor: "rgba(223, 184, 108, 0.34)",
      inlayStyle: "armorial_sun",
      inlayFill: "#dfb86c",
      inlayStroke: "#7bb8de",
      nodeShape: "jewel",
      bindingStroke: "#dfb86c",
      fretStops: ["#bfb3a3", "#f2eadf", "#2b241e"],
      grainColor: "transparent",
      grainStyle: "#dfb86c",
      headstockFill: "#dfb86c",
      nutStops: ["#dfb86c", "#2b241e", "#bfb3a3"],
      sideDotColor: "#dfb86c",
      stringPlain: "#dfb86c",
      stringWound: "#dfb86c"
    },
    artisticForm: "orbital",
    luthier: {
      palette: {
        soundboard: "#bd8d57",
        soundboardEdge: "#744c26",
        ebony: "#17120f",
        ebonyLight: "#29201b",
        ebonyDark: "#0b0807",
        rosetteRing: "#d4a64e",
        inlayStripe: "#ece2cf",
        sadaf: "#efe5d4",
        raqma: "#2b1c14",
        bassString: "#cf9342",
        trebleString: "#dde5ef"
      },
      pegbox: {
        woodLight: "#573924",
        woodMid: "#2e1c11",
        woodDark: "#140b06",
        chamberTop: "#080503",
        chamberBot: "#18100b",
        purfling: "#ebe1ce",
        purflingOpacity: "0.78",
        trim: "#d8ac54",
        pegLight: "#3b2e27",
        pegDark: "#120c09",
        collar: "#e1b760",
        eye: "#f5edde",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "cairo_night",
    oudPalette: "bosphorus",
    oudArtisticForm: "iznik",
    name: "Cairo",
    namePt: "Cairo · Shamsa & Índigo",
    nameEn: "Cairo · Shamsa & Indigo",
    scheme: "dark",
    motifId: "cairo_shamsa",
    material: "lacquer",
    shape: "fluid",
    eraPt: "Azul Profundo",
    eraEn: "Deep Indigo",
    ornamentTagPt: "Shamsa · Fluido",
    ornamentTagEn: "Shamsa · Fluid",
    subtitlePt: "Abeto claro anatólio, espelho ardósia & prata-azul",
    subtitleEn: "Pale Anatolian spruce, slate ebony & silver-blue",
    descPt: "Azul noturno sóbrio com acentos dourados e linhas ciano.",
    descEn: "Sober night indigo with gold accents and crisp cyan lines.",
    fontPreview: '"Space Grotesk", sans-serif',
    bgPrimary: "#0b1017",
    bgPanel: "#121923",
    bgElevated: "#182230",
    bgControl: "#202d3f",
    textPrimary: "#edf2f7",
    textMuted: "#a8b7c9",
    accentGold: "#e3bc6b",
    accentMicro: "#c9a3de",
    accentCompare: "#73bfe3",
    ambientA: "#162436",
    ambientB: "#1e1a14",
    statusOk: "#57cf98",
    statusWarn: "#e6aa57",
    statusDanger: "#e37878",
    borderSubtle: "rgba(220, 234, 248, 0.12)",
    borderStrong: "rgba(227, 188, 107, 0.34)",
    inlayStyle: "doom_monolith",
    nodeShape: "brass_ring",
    themeColor: "#0b1017",
    fretboardHex: "#121923",
    swatches: ["#0b1017", "#182230", "#e3bc6b", "#73bfe3", "#c9a3de"],
    fretboard: {
      woodStops: ["#182230", "#121923", "#0b1017"],
      bindingColor: "rgba(227, 188, 107, 0.34)",
      inlayStyle: "doom_monolith",
      inlayFill: "#e3bc6b",
      inlayStroke: "#73bfe3",
      nodeShape: "brass_ring",
      bindingStroke: "#e3bc6b",
      fretStops: ["#a8b7c9", "#edf2f7", "#202d3f"],
      grainColor: "transparent",
      grainStyle: "#e3bc6b",
      headstockFill: "#e3bc6b",
      nutStops: ["#e3bc6b", "#202d3f", "#a8b7c9"],
      sideDotColor: "#e3bc6b",
      stringPlain: "#e3bc6b",
      stringWound: "#e3bc6b"
    },
    artisticForm: "lyre_wing",
    luthier: {
      palette: {
        soundboard: "#d9c6a3",
        soundboardEdge: "#85704e",
        ebony: "#101826",
        ebonyLight: "#1f2d45",
        ebonyDark: "#070c14",
        rosetteRing: "#e2bd6d",
        inlayStripe: "#dfeef9",
        sadaf: "#a9d4ea",
        raqma: "#182334",
        bassString: "#d8b26a",
        trebleString: "#e4f0fb"
      },
      pegbox: {
        woodLight: "#2b3e5a",
        woodMid: "#182538",
        woodDark: "#0a101a",
        chamberTop: "#05080e",
        chamberBot: "#121b29",
        purfling: "#cfe4f5",
        purflingOpacity: "0.72",
        trim: "#e0b964",
        pegLight: "#28364a",
        pegDark: "#0d131d",
        collar: "#a9d4ea",
        eye: "#f0f7ff",
        crownShape: "lozenge"
      }
    }
  },
  {
    id: "istanbul_ebony",
    oudPalette: "timbuktu",
    oudArtisticForm: "african",
    name: "Istambul",
    namePt: "Istambul · Tulipa & Laca",
    nameEn: "Istanbul · Tulip & Lacquer",
    scheme: "dark",
    motifId: "istanbul_tulip",
    material: "lacquer",
    shape: "editorial",
    eraPt: "Editorial Escuro",
    eraEn: "Dark Editorial",
    ornamentTagPt: "Tulipa · Editorial",
    ornamentTagEn: "Tulip · Editorial",
    subtitlePt: "Superfície carmesim profunda, ouro suave e tipografia editorial",
    subtitleEn: "Deep crimson lacquer, soft gold & editorial typography",
    descPt: "Superfície carmesim profunda com tipografia editorial e ouro suave.",
    descEn: "Deep crimson surface with editorial typography and soft gold.",
    fontPreview: '"Cormorant Garamond", Georgia, serif',
    bgPrimary: "#140d10",
    bgPanel: "#1d1317",
    bgElevated: "#26191e",
    bgControl: "#312027",
    textPrimary: "#f5ecee",
    textMuted: "#c9b2b9",
    accentGold: "#e3b96d",
    accentMicro: "#dda1bc",
    accentCompare: "#80bddc",
    ambientA: "#2b161d",
    ambientB: "#211b14",
    statusOk: "#5dce98",
    statusWarn: "#e6a855",
    statusDanger: "#e87b88",
    borderSubtle: "rgba(245, 228, 234, 0.13)",
    borderStrong: "rgba(227, 185, 109, 0.35)",
    inlayStyle: "archtop_split_block",
    nodeShape: "bloom",
    themeColor: "#140d10",
    fretboardHex: "#1d1317",
    swatches: ["#140d10", "#26191e", "#e3b96d", "#80bddc", "#dda1bc"],
    fretboard: {
      woodStops: ["#26191e", "#1d1317", "#140d10"],
      bindingColor: "rgba(227, 185, 109, 0.35)",
      inlayStyle: "archtop_split_block",
      inlayFill: "#e3b96d",
      inlayStroke: "#80bddc",
      nodeShape: "bloom",
      bindingStroke: "#e3b96d",
      fretStops: ["#c9b2b9", "#f5ecee", "#312027"],
      grainColor: "transparent",
      grainStyle: "#e3b96d",
      headstockFill: "#e3b96d",
      nutStops: ["#e3b96d", "#312027", "#c9b2b9"],
      sideDotColor: "#e3b96d",
      stringPlain: "#e3b96d",
      stringWound: "#e3b96d"
    },
    artisticForm: "botanical_crown",
    luthier: {
      palette: {
        soundboard: "#c78c6c",
        soundboardEdge: "#6e322e",
        ebony: "#1e0e14",
        ebonyLight: "#331823",
        ebonyDark: "#0e0609",
        rosetteRing: "#ebb65e",
        inlayStripe: "#f5e2e8",
        sadaf: "#f5dce4",
        raqma: "#3a1624",
        bassString: "#db9c58",
        trebleString: "#f2e8ec"
      },
      pegbox: {
        woodLight: "#6b293b",
        woodMid: "#3f1622",
        woodDark: "#1b080e",
        chamberTop: "#0c0407",
        chamberBot: "#210b13",
        purfling: "#f4e1e8",
        purflingOpacity: "0.78",
        trim: "#ebb65e",
        pegLight: "#54202e",
        pegDark: "#1d090f",
        collar: "#f2c374",
        eye: "#fff0f5",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "baghdad_cedar",
    oudPalette: "baghdad",
    oudArtisticForm: "mesopotamia",
    name: "Bagdá",
    namePt: "Bagdá · Astrolábio & Cedro",
    nameEn: "Baghdad · Astrolabe & Cedar",
    scheme: "dark",
    motifId: "baghdad_astrolabe",
    material: "wood",
    shape: "faceted",
    eraPt: "Cedro Facetado",
    eraEn: "Faceted Cedar",
    ornamentTagPt: "Astrolábio · Facetado",
    ornamentTagEn: "Astrolabe · Faceted",
    subtitlePt: "Tampo de cedro vermelho, jacarandá, cobre & esmeralda",
    subtitleEn: "Red cedar top, dark rosewood, copper & emerald",
    descPt: "Cedro e cobre em geometria chanfrada de estúdio.",
    descEn: "Cedar and bronze in precision faceted studio geometry.",
    fontPreview: '"Chakra Petch", sans-serif',
    bgPrimary: "#130f0b",
    bgPanel: "#1c1610",
    bgElevated: "#251d16",
    bgControl: "#30261d",
    textPrimary: "#f4ece2",
    textMuted: "#c7b5a3",
    accentGold: "#e6ae5c",
    accentMicro: "#d1a0b6",
    accentCompare: "#7abed4",
    ambientA: "#2b1d12",
    ambientB: "#152124",
    statusOk: "#5fce96",
    statusWarn: "#e6a450",
    statusDanger: "#e37770",
    borderSubtle: "rgba(244, 232, 218, 0.13)",
    borderStrong: "rgba(230, 174, 92, 0.36)",
    inlayStyle: "avant_crosshair",
    nodeShape: "hex",
    themeColor: "#130f0b",
    fretboardHex: "#1c1610",
    swatches: ["#130f0b", "#251d16", "#e6ae5c", "#7abed4", "#d1a0b6"],
    fretboard: {
      woodStops: ["#251d16", "#1c1610", "#130f0b"],
      bindingColor: "rgba(230, 174, 92, 0.36)",
      inlayStyle: "avant_crosshair",
      inlayFill: "#e6ae5c",
      inlayStroke: "#7abed4",
      nodeShape: "hex",
      bindingStroke: "#e6ae5c",
      fretStops: ["#c7b5a3", "#f4ece2", "#30261d"],
      grainColor: "transparent",
      grainStyle: "#e6ae5c",
      headstockFill: "#e6ae5c",
      nutStops: ["#e6ae5c", "#30261d", "#c7b5a3"],
      sideDotColor: "#e6ae5c",
      stringPlain: "#e6ae5c",
      stringWound: "#e6ae5c"
    },
    artisticForm: "terraces",
    luthier: {
      palette: {
        soundboard: "#ba6c42",
        soundboardEdge: "#683219",
        ebony: "#1e1410",
        ebonyLight: "#302019",
        ebonyDark: "#0e0806",
        rosetteRing: "#e49d5d",
        inlayStripe: "#e8dcc8",
        sadaf: "#7cdcb2",
        raqma: "#182820",
        bassString: "#e09452",
        trebleString: "#e8e3d8"
      },
      pegbox: {
        woodLight: "#65331d",
        woodMid: "#3c1c0f",
        woodDark: "#1c0c06",
        chamberTop: "#0b0604",
        chamberBot: "#1c100a",
        purfling: "#c8e8d8",
        purflingOpacity: "0.72",
        trim: "#e49d5d",
        pegLight: "#5c2f1b",
        pegDark: "#210e07",
        collar: "#e8a86a",
        eye: "#7cdcb2",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "isfahan_lapis",
    oudPalette: "isfahan",
    oudArtisticForm: "safavid",
    name: "Isfahan",
    namePt: "Isfahan · Girih & Lápis",
    nameEn: "Isfahan · Girih & Lapis",
    scheme: "dark",
    motifId: "isfahan_girih",
    material: "ceramic",
    shape: "faceted",
    eraPt: "Mineral Azul",
    eraEn: "Mineral Blue",
    ornamentTagPt: "Girih · Facetado",
    ornamentTagEn: "Girih · Faceted",
    subtitlePt: "Lápis-lazúli safávida, ouro 24k & turquesa Firuze",
    subtitleEn: "Safavid lapis lazuli, 24k gold & Firuze turquoise",
    descPt: "Azul mineral fosco com malha geométrica e brilho turquesa.",
    descEn: "Matte mineral blue with geometric lattice and turquoise highlights.",
    fontPreview: '"Syne", sans-serif',
    bgPrimary: "#0c121e",
    bgPanel: "#131c2e",
    bgElevated: "#1a263d",
    bgControl: "#22314f",
    textPrimary: "#edf2fa",
    textMuted: "#aabbd4",
    accentGold: "#e3bf6e",
    accentMicro: "#bea6e6",
    accentCompare: "#6bc9c4",
    ambientA: "#162745",
    ambientB: "#10292c",
    statusOk: "#5bd19d",
    statusWarn: "#e6ad5a",
    statusDanger: "#e67c84",
    borderSubtle: "rgba(218, 230, 250, 0.14)",
    borderStrong: "rgba(107, 201, 196, 0.36)",
    inlayStyle: "armorial_sun",
    nodeShape: "hex",
    themeColor: "#0c121e",
    fretboardHex: "#131c2e",
    swatches: ["#0c121e", "#1a263d", "#e3bf6e", "#6bc9c4", "#bea6e6"],
    fretboard: {
      woodStops: ["#1a263d", "#131c2e", "#0c121e"],
      bindingColor: "rgba(107, 201, 196, 0.36)",
      inlayStyle: "armorial_sun",
      inlayFill: "#e3bf6e",
      inlayStroke: "#6bc9c4",
      nodeShape: "hex",
      bindingStroke: "#e3bf6e",
      fretStops: ["#aabbd4", "#edf2fa", "#22314f"],
      grainColor: "transparent",
      grainStyle: "#e3bf6e",
      headstockFill: "#e3bf6e",
      nutStops: ["#e3bf6e", "#22314f", "#aabbd4"],
      sideDotColor: "#e3bf6e",
      stringPlain: "#e3bf6e",
      stringWound: "#e3bf6e"
    },
    artisticForm: "ogival",
    luthier: {
      palette: {
        soundboard: "#b89054",
        soundboardEdge: "#5c4223",
        ebony: "#0e182c",
        ebonyLight: "#1c2d4f",
        ebonyDark: "#060c18",
        rosetteRing: "#e5b95a",
        inlayStripe: "#6fd1d4",
        sadaf: "#f2e5c6",
        raqma: "#1b2c4c",
        bassString: "#d9a44a",
        trebleString: "#dfeef7"
      },
      pegbox: {
        woodLight: "#264275",
        woodMid: "#152748",
        woodDark: "#091224",
        chamberTop: "#050a16",
        chamberBot: "#121f38",
        purfling: "#72d4d7",
        purflingOpacity: "0.82",
        trim: "#e6ba5e",
        pegLight: "#2a416b",
        pegDark: "#0e172a",
        collar: "#6fd1d4",
        eye: "#f7eedb",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "aleppo_obsidian",
    oudPalette: "aleppo",
    oudArtisticForm: "khatam",
    name: "Alepo",
    namePt: "Alepo · Hexagrama & Basalto",
    nameEn: "Aleppo · Hexagram & Basalt",
    scheme: "dark",
    motifId: "aleppo_hexagram",
    material: "stone",
    shape: "monolith",
    eraPt: "Grafite Técnico",
    eraEn: "Technical Slate",
    ornamentTagPt: "Hexagrama · Monolito",
    ornamentTagEn: "Hexagram · Monolith",
    subtitlePt: "Basalto grafite, madrepérola fria & bronze técnico",
    subtitleEn: "Graphite basalt, cool mother-of-pearl & technical bronze",
    descPt: "Basalto minimalista de precisão com contraste metálico neutro.",
    descEn: "Minimalist basalt surface with neutral metallic contrast.",
    fontPreview: '"JetBrains Mono", monospace',
    bgPrimary: "#0f1215",
    bgPanel: "#171b20",
    bgElevated: "#1f252c",
    bgControl: "#293038",
    textPrimary: "#eff3f6",
    textMuted: "#aeb9c4",
    accentGold: "#dcc07b",
    accentMicro: "#b8a8e0",
    accentCompare: "#7dc0e3",
    ambientA: "#1c242c",
    ambientB: "#1d1b16",
    statusOk: "#58cf98",
    statusWarn: "#e3aa56",
    statusDanger: "#e37878",
    borderSubtle: "rgba(226, 236, 245, 0.12)",
    borderStrong: "rgba(220, 192, 123, 0.34)",
    inlayStyle: "offset_block",
    nodeShape: "hex",
    themeColor: "#0f1215",
    fretboardHex: "#171b20",
    swatches: ["#0f1215", "#1f252c", "#dcc07b", "#7dc0e3", "#b8a8e0"],
    fretboard: {
      woodStops: ["#1f252c", "#171b20", "#0f1215"],
      bindingColor: "rgba(220, 192, 123, 0.34)",
      inlayStyle: "offset_block",
      inlayFill: "#dcc07b",
      inlayStroke: "#7dc0e3",
      nodeShape: "hex",
      bindingStroke: "#dcc07b",
      fretStops: ["#aeb9c4", "#eff3f6", "#293038"],
      grainColor: "transparent",
      grainStyle: "#dcc07b",
      headstockFill: "#dcc07b",
      nutStops: ["#dcc07b", "#293038", "#aeb9c4"],
      sideDotColor: "#dcc07b",
      stringPlain: "#dcc07b",
      stringWound: "#dcc07b"
    },
    artisticForm: "faceted_prism",
    luthier: {
      palette: {
        soundboard: "#8a929e",
        soundboardEdge: "#414954",
        ebony: "#14191f",
        ebonyLight: "#242d36",
        ebonyDark: "#090c0f",
        rosetteRing: "#e0bc6c",
        inlayStripe: "#e4ecf2",
        sadaf: "#e4edf5",
        raqma: "#252c36",
        bassString: "#cfa862",
        trebleString: "#e4edf6"
      },
      pegbox: {
        woodLight: "#36414c",
        woodMid: "#202830",
        woodDark: "#0e1217",
        chamberTop: "#070a0d",
        chamberBot: "#151a20",
        purfling: "#e4ecf2",
        purflingOpacity: "0.80",
        trim: "#e0bc6c",
        pegLight: "#2e3740",
        pegDark: "#101418",
        collar: "#d6e2ec",
        eye: "#f5f9fc",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "chiaroscuro",
    oudPalette: "chiaroscuro",
    oudArtisticForm: "baroque",
    name: "Chiaroscuro",
    namePt: "Chiaroscuro · Abertura & Ébano",
    nameEn: "Chiaroscuro · Aperture & Ebony",
    scheme: "dark",
    motifId: "chiaroscuro_aperture",
    material: "obsidian",
    shape: "monolith",
    eraPt: "Monolito Puro",
    eraEn: "Pure Monolith",
    ornamentTagPt: "Abertura · Monolito",
    ornamentTagEn: "Aperture · Monolith",
    subtitlePt: "Preto absoluto de concerto, ouro luminoso e alto contraste",
    subtitleEn: "Obsidian concert black, radiant gold & high contrast",
    descPt: "Preto absoluto de estúdio com contraste AAA e traço silencioso.",
    descEn: "Absolute studio black with AAA contrast and quiet precision lines.",
    fontPreview: '"Space Mono", monospace',
    bgPrimary: "#080808",
    bgPanel: "#111111",
    bgElevated: "#1a1a1a",
    bgControl: "#242424",
    textPrimary: "#f5f5f5",
    textMuted: "#b5b5b5",
    accentGold: "#e5c87a",
    accentMicro: "#ccaee6",
    accentCompare: "#82bfe8",
    ambientA: "#1a1a1a",
    ambientB: "#121212",
    statusOk: "#5cd69a",
    statusWarn: "#e8b058",
    statusDanger: "#e87a7a",
    borderSubtle: "rgba(255, 255, 255, 0.13)",
    borderStrong: "rgba(229, 200, 122, 0.38)",
    inlayStyle: "avant_crosshair",
    nodeShape: "bauhaus",
    themeColor: "#080808",
    fretboardHex: "#111111",
    swatches: ["#080808", "#1a1a1a", "#e5c87a", "#82bfe8", "#ccaee6"],
    fretboard: {
      woodStops: ["#1a1a1a", "#111111", "#080808"],
      bindingColor: "rgba(229, 200, 122, 0.38)",
      inlayStyle: "avant_crosshair",
      inlayFill: "#e5c87a",
      inlayStroke: "#82bfe8",
      nodeShape: "bauhaus",
      bindingStroke: "#e5c87a",
      fretStops: ["#b5b5b5", "#f5f5f5", "#242424"],
      grainColor: "transparent",
      grainStyle: "#e5c87a",
      headstockFill: "#e5c87a",
      nutStops: ["#e5c87a", "#242424", "#b5b5b5"],
      sideDotColor: "#e5c87a",
      stringPlain: "#e5c87a",
      stringWound: "#e5c87a"
    },
    artisticForm: "artdeco",
    luthier: {
      palette: {
        soundboard: "#302c2a",
        soundboardEdge: "#121114",
        ebony: "#070709",
        ebonyLight: "#18181f",
        ebonyDark: "#010102",
        rosetteRing: "#f4c86a",
        inlayStripe: "#f5ebd4",
        sadaf: "#f4c86a",
        raqma: "#131116",
        bassString: "#f0b956",
        trebleString: "#f2f5fa"
      },
      pegbox: {
        woodLight: "#292830",
        woodMid: "#15151b",
        woodDark: "#060608",
        chamberTop: "#000000",
        chamberBot: "#0c0c11",
        purfling: "#f4c86a",
        purflingOpacity: "0.86",
        trim: "#f4c86a",
        pegLight: "#2c2a33",
        pegDark: "#09090d",
        collar: "#f7d078",
        eye: "#ffffff",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "samarqand_teal",
    oudPalette: "oled",
    oudArtisticForm: "artdeco",
    name: "Samarqand",
    namePt: "Samarqand · Mosaico & Turquesa",
    nameEn: "Samarkand · Mosaic & Teal",
    scheme: "dark",
    motifId: "samarqand_mosaic",
    material: "ceramic",
    shape: "faceted",
    eraPt: "Verde-Azul Escuro",
    eraEn: "Deep Mineral Teal",
    ornamentTagPt: "Mosaico · Facetado",
    ornamentTagEn: "Mosaic · Faceted",
    subtitlePt: "Turquesa mineral profunda, ouro quente & ciano harmônico",
    subtitleEn: "Deep mineral teal, warm gold & harmonic cyan",
    descPt: "Turquesa mineral profunda com acentos dourados e ciano.",
    descEn: "Deep mineral teal with warm gold and cyan harmonic accents.",
    fontPreview: '"Plus Jakarta Sans", sans-serif',
    bgPrimary: "#0a1517",
    bgPanel: "#112023",
    bgElevated: "#172b2f",
    bgControl: "#1f383d",
    textPrimary: "#eaf4f4",
    textMuted: "#a3bebe",
    accentGold: "#e3bc6d",
    accentMicro: "#c9a6e0",
    accentCompare: "#70cfe0",
    ambientA: "#122e33",
    ambientB: "#211c12",
    statusOk: "#5bd49e",
    statusWarn: "#e6ae5a",
    statusDanger: "#e67c7c",
    borderSubtle: "rgba(214, 240, 240, 0.14)",
    borderStrong: "rgba(112, 207, 224, 0.36)",
    inlayStyle: "armorial_sun",
    nodeShape: "ceramic",
    themeColor: "#0a1517",
    fretboardHex: "#112023",
    swatches: ["#0a1517", "#172b2f", "#e3bc6d", "#70cfe0", "#c9a6e0"],
    fretboard: {
      woodStops: ["#172b2f", "#112023", "#0a1517"],
      bindingColor: "rgba(112, 207, 224, 0.36)",
      inlayStyle: "armorial_sun",
      inlayFill: "#e3bc6d",
      inlayStroke: "#70cfe0",
      nodeShape: "ceramic",
      bindingStroke: "#e3bc6d",
      fretStops: ["#a3bebe", "#eaf4f4", "#1f383d"],
      grainColor: "transparent",
      grainStyle: "#e3bc6d",
      headstockFill: "#e3bc6d",
      nutStops: ["#e3bc6d", "#1f383d", "#a3bebe"],
      sideDotColor: "#e3bc6d",
      stringPlain: "#e3bc6d",
      stringWound: "#e3bc6d"
    },
    artisticForm: "totem",
    luthier: {
      palette: {
        soundboard: "#2d8084",
        soundboardEdge: "#124246",
        ebony: "#0b2024",
        ebonyLight: "#15363c",
        ebonyDark: "#051113",
        rosetteRing: "#f2c45e",
        inlayStripe: "#d4f5f2",
        sadaf: "#94ece6",
        raqma: "#122e33",
        bassString: "#e4b054",
        trebleString: "#e0f7f6"
      },
      pegbox: {
        woodLight: "#1b4f54",
        woodMid: "#0f3236",
        woodDark: "#071a1c",
        chamberTop: "#041012",
        chamberBot: "#0c2427",
        purfling: "#c8f2ef",
        purflingOpacity: "0.78",
        trim: "#f2c45e",
        pegLight: "#184347",
        pegDark: "#081b1d",
        collar: "#7ae3dc",
        eye: "#eefcfa",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "fez_ivory",
    oudPalette: "fez",
    oudArtisticForm: "zellij",
    name: "Fez",
    namePt: "Fez · Zellige & Marfim",
    nameEn: "Fez · Zellige & Ivory",
    scheme: "light",
    motifId: "fez_zellige",
    material: "ceramic",
    shape: "faceted",
    eraPt: "Claro Mineral",
    eraEn: "Light Mineral",
    ornamentTagPt: "Zellige · Facetado",
    ornamentTagEn: "Zellige · Faceted",
    subtitlePt: "Estuque marfim Tadelakt, ocre e azul-Fez de alta leitura",
    subtitleEn: "Ivory Tadelakt stucco, warm ochre & Fez cobalt",
    descPt: "Marfim luminoso com acentos ocre e cobalto de alta leitura.",
    descEn: "Luminous ivory with ochre and cobalt studio accents.",
    fontPreview: '"Fraunces", Georgia, serif',
    bgPrimary: "#f2ede4",
    bgPanel: "#e8e1d5",
    bgElevated: "#f9f6f0",
    bgControl: "#dcd3c3",
    textPrimary: "#1c1712",
    textMuted: "#52493f",
    accentGold: "#7c4d0e",
    accentMicro: "#652e8a",
    accentCompare: "#165285",
    ambientA: "#e6dccb",
    ambientB: "#dce3eb",
    statusOk: "#136641",
    statusWarn: "#854a0a",
    statusDanger: "#9e2424",
    borderSubtle: "rgba(28, 23, 18, 0.14)",
    borderStrong: "rgba(124, 77, 14, 0.38)",
    inlayStyle: "armorial_sun",
    nodeShape: "ceramic",
    themeColor: "#f2ede4",
    fretboardHex: "#e8e1d5",
    swatches: ["#f2ede4", "#f9f6f0", "#7c4d0e", "#165285", "#652e8a"],
    fretboard: {
      woodStops: ["#f9f6f0", "#e8e1d5", "#f2ede4"],
      bindingColor: "rgba(124, 77, 14, 0.38)",
      inlayStyle: "armorial_sun",
      inlayFill: "#7c4d0e",
      inlayStroke: "#165285",
      nodeShape: "ceramic",
      bindingStroke: "#7c4d0e",
      fretStops: ["#52493f", "#dcd3c3", "#1c1712"],
      grainColor: "transparent",
      grainStyle: "#7c4d0e",
      headstockFill: "#7c4d0e",
      nutStops: ["#7c4d0e", "#dcd3c3", "#52493f"],
      sideDotColor: "#7c4d0e",
      stringPlain: "#7c4d0e",
      stringWound: "#7c4d0e"
    },
    artisticForm: "solar_horizon",
    luthier: {
      palette: {
        soundboard: "#d6a464",
        soundboardEdge: "#95612c",
        ebony: "#241711",
        ebonyLight: "#39251b",
        ebonyDark: "#130b07",
        rosetteRing: "#b87d2a",
        inlayStripe: "#f6ecd8",
        sadaf: "#f2e4c8",
        raqma: "#452718",
        bassString: "#c98634",
        trebleString: "#f4efe6"
      },
      pegbox: {
        woodLight: "#784523",
        woodMid: "#4d2a13",
        woodDark: "#241207",
        chamberTop: "#120904",
        chamberBot: "#26150b",
        purfling: "#f5e3be",
        purflingOpacity: "0.80",
        trim: "#c98f36",
        pegLight: "#6f3c1e",
        pegDark: "#2a1408",
        collar: "#e3b254",
        eye: "#fff6e5",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "tezhip_parchment",
    oudPalette: "tezhip",
    oudArtisticForm: "tezhip",
    name: "Tezhip",
    namePt: "Tezhip · Iluminura & Pergaminho",
    nameEn: "Tezhip · Illuminated & Vellum",
    scheme: "light",
    motifId: "tezhip_shamsa",
    material: "vellum",
    shape: "editorial",
    eraPt: "Papel Editorial",
    eraEn: "Editorial Paper",
    ornamentTagPt: "Iluminura · Editorial",
    ornamentTagEn: "Illuminated · Editorial",
    subtitlePt: "Papel Ahar creme, sépia caligráfica & ouro fosco",
    subtitleEn: "Warm Ahar paper, calligraphic sepia & matte gold",
    descPt: "Papel arquivístico claro com contraste profundo para longas sessões.",
    descEn: "Light archival paper tone with deep contrast for long study sessions.",
    fontPreview: '"Playfair Display", Georgia, serif',
    bgPrimary: "#f2eadc",
    bgPanel: "#e7ddc9",
    bgElevated: "#faf5eb",
    bgControl: "#dbd0b8",
    textPrimary: "#21180e",
    textMuted: "#574835",
    accentGold: "#7e490a",
    accentMicro: "#702a73",
    accentCompare: "#175080",
    ambientA: "#e6d8be",
    ambientB: "#e8d6d2",
    statusOk: "#14663f",
    statusWarn: "#82480a",
    statusDanger: "#9e2328",
    borderSubtle: "rgba(33, 24, 14, 0.15)",
    borderStrong: "rgba(126, 73, 10, 0.40)",
    inlayStyle: "doom_monolith",
    nodeShape: "hanko",
    themeColor: "#f2eadc",
    fretboardHex: "#e7ddc9",
    swatches: ["#f2eadc", "#faf5eb", "#7e490a", "#175080", "#702a73"],
    fretboard: {
      woodStops: ["#faf5eb", "#e7ddc9", "#f2eadc"],
      bindingColor: "rgba(126, 73, 10, 0.40)",
      inlayStyle: "doom_monolith",
      inlayFill: "#7e490a",
      inlayStroke: "#175080",
      nodeShape: "hanko",
      bindingStroke: "#7e490a",
      fretStops: ["#574835", "#dbd0b8", "#21180e"],
      grainColor: "transparent",
      grainStyle: "#7e490a",
      headstockFill: "#7e490a",
      nutStops: ["#7e490a", "#dbd0b8", "#574835"],
      sideDotColor: "#7e490a",
      stringPlain: "#7e490a",
      stringWound: "#7e490a"
    },
    artisticForm: "sumie_wave",
    luthier: {
      palette: {
        soundboard: "#e4d3b3",
        soundboardEdge: "#b09164",
        ebony: "#1d2530",
        ebonyLight: "#2f3c4e",
        ebonyDark: "#10151c",
        rosetteRing: "#c48d2d",
        inlayStripe: "#faf3e4",
        sadaf: "#fcf7ec",
        raqma: "#4a241d",
        bassString: "#c88d32",
        trebleString: "#e8eff7"
      },
      pegbox: {
        woodLight: "#384f6e",
        woodMid: "#213147",
        woodDark: "#111a27",
        chamberTop: "#0b121c",
        chamberBot: "#172538",
        purfling: "#f7eedb",
        purflingOpacity: "0.82",
        trim: "#d49f3a",
        pegLight: "#5c2f29",
        pegDark: "#24110e",
        collar: "#e0ac44",
        eye: "#fff8eb",
        crownShape: "rosette"
      }
    }
  },
  {
    id: "kufic_linen",
    oudPalette: "kufic",
    oudArtisticForm: "kufic",
    name: "Kufic",
    namePt: "Kufic · Labirinto & Linho",
    nameEn: "Kufic · Maze & Linen",
    scheme: "light",
    motifId: "kufic_maze",
    material: "linen",
    shape: "monolith",
    eraPt: "Grade Clara",
    eraEn: "Light Grid",
    ornamentTagPt: "Labirinto · Monolito",
    ornamentTagEn: "Maze · Monolith",
    subtitlePt: "Linho frio ortogonal, nanquim carvão & bronze escovado",
    subtitleEn: "Cool orthogonal linen, charcoal ink & brushed bronze",
    descPt: "Superfície ortogonal limpa sobre linho frio de estúdio.",
    descEn: "Clean orthogonal surface over cool studio linen.",
    fontPreview: '"Work Sans", sans-serif',
    bgPrimary: "#f1f2f4",
    bgPanel: "#e6e8ec",
    bgElevated: "#fafafa",
    bgControl: "#d8dce3",
    textPrimary: "#14171c",
    textMuted: "#4a515c",
    accentGold: "#6e4b10",
    accentMicro: "#58308c",
    accentCompare: "#145082",
    ambientA: "#e2e5ea",
    ambientB: "#eae7e1",
    statusOk: "#136643",
    statusWarn: "#82490a",
    statusDanger: "#9e2328",
    borderSubtle: "rgba(20, 23, 28, 0.15)",
    borderStrong: "rgba(20, 23, 28, 0.34)",
    inlayStyle: "offset_block",
    nodeShape: "bauhaus",
    themeColor: "#f1f2f4",
    fretboardHex: "#e6e8ec",
    swatches: ["#f1f2f4", "#fafafa", "#6e4b10", "#145082", "#58308c"],
    fretboard: {
      woodStops: ["#fafafa", "#e6e8ec", "#f1f2f4"],
      bindingColor: "rgba(20, 23, 28, 0.34)",
      inlayStyle: "offset_block",
      inlayFill: "#6e4b10",
      inlayStroke: "#145082",
      nodeShape: "bauhaus",
      bindingStroke: "#6e4b10",
      fretStops: ["#4a515c", "#d8dce3", "#14171c"],
      grainColor: "transparent",
      grainStyle: "#6e4b10",
      headstockFill: "#6e4b10",
      nutStops: ["#6e4b10", "#d8dce3", "#4a515c"],
      sideDotColor: "#6e4b10",
      stringPlain: "#6e4b10",
      stringWound: "#6e4b10"
    },
    artisticForm: "bauhaus",
    luthier: {
      palette: {
        soundboard: "#e6dfd0",
        soundboardEdge: "#beb095",
        ebony: "#232730",
        ebonyLight: "#363c4a",
        ebonyDark: "#12151a",
        rosetteRing: "#8c5a20",
        inlayStripe: "#f5f5f2",
        sadaf: "#d2dce8",
        raqma: "#353942",
        bassString: "#a6753d",
        trebleString: "#eef2f6"
      },
      pegbox: {
        woodLight: "#404654",
        woodMid: "#262a34",
        woodDark: "#12141a",
        chamberTop: "#0a0b0e",
        chamberBot: "#1c1f26",
        purfling: "#e8e4da",
        purflingOpacity: "0.80",
        trim: "#a87030",
        pegLight: "#3a3f4a",
        pegDark: "#15171c",
        collar: "#c49558",
        eye: "#f8fafc",
        crownShape: "lozenge"
      }
    }
  },
  {
    id: "andalus_sand",
    oudPalette: "andalus",
    oudArtisticForm: "artnouveau",
    name: "Andalus",
    namePt: "Andalus · Arco & Terracota",
    nameEn: "Andalus · Arch & Sandstone",
    scheme: "light",
    motifId: "andalus_arch",
    material: "stone",
    shape: "editorial",
    eraPt: "Areia Editorial",
    eraEn: "Warm Sand",
    ornamentTagPt: "Arco · Editorial",
    ornamentTagEn: "Arch · Editorial",
    subtitlePt: "Cipreste solar, golpeador terracota & azul azulejo",
    subtitleEn: "Sunlit cypress, terracotta pickguard & tile cobalt",
    descPt: "Areia cálida com acentos terracota em equilíbrio editorial.",
    descEn: "Warm sand surface with soft terracotta editorial accents.",
    fontPreview: '"Cormorant Garamond", Georgia, serif',
    bgPrimary: "#f3eae2",
    bgPanel: "#e8dcd1",
    bgElevated: "#fbf6f1",
    bgControl: "#dbccbe",
    textPrimary: "#221610",
    textMuted: "#59463b",
    accentGold: "#854312",
    accentMicro: "#732c70",
    accentCompare: "#16537d",
    ambientA: "#e8d5c6",
    ambientB: "#e8dec8",
    statusOk: "#15633e",
    statusWarn: "#85450a",
    statusDanger: "#9c2424",
    borderSubtle: "rgba(34, 22, 16, 0.15)",
    borderStrong: "rgba(133, 67, 18, 0.38)",
    inlayStyle: "archtop_split_block",
    nodeShape: "bloom",
    themeColor: "#f3eae2",
    fretboardHex: "#e8dcd1",
    swatches: ["#f3eae2", "#fbf6f1", "#854312", "#16537d", "#732c70"],
    fretboard: {
      woodStops: ["#fbf6f1", "#e8dcd1", "#f3eae2"],
      bindingColor: "rgba(133, 67, 18, 0.38)",
      inlayStyle: "archtop_split_block",
      inlayFill: "#854312",
      inlayStroke: "#16537d",
      nodeShape: "bloom",
      bindingStroke: "#854312",
      fretStops: ["#59463b", "#dbccbe", "#221610"],
      grainColor: "transparent",
      grainStyle: "#854312",
      headstockFill: "#854312",
      nutStops: ["#854312", "#dbccbe", "#59463b"],
      sideDotColor: "#854312",
      stringPlain: "#854312",
      stringWound: "#854312"
    },
    artisticForm: "stained_glass",
    luthier: {
      palette: {
        soundboard: "#e5c696",
        soundboardEdge: "#aa7745",
        ebony: "#2d1c15",
        ebonyLight: "#452c21",
        ebonyDark: "#180e0a",
        rosetteRing: "#b8502e",
        inlayStripe: "#f8f0e2",
        sadaf: "#6ca0cf",
        raqma: "#6b2f1c",
        bassString: "#cc7a3d",
        trebleString: "#f7f3eb"
      },
      pegbox: {
        woodLight: "#8a4227",
        woodMid: "#5b2816",
        woodDark: "#2b1209",
        chamberTop: "#140804",
        chamberBot: "#2a130b",
        purfling: "#f4e5cc",
        purflingOpacity: "0.84",
        trim: "#d47344",
        pegLight: "#783a22",
        pegDark: "#2e140a",
        collar: "#e09a5c",
        eye: "#9ac5ec",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "cordoba_stone",
    oudPalette: "ukiyoe",
    oudArtisticForm: "ukiyoe",
    name: "Córdoba",
    namePt: "Córdoba · Nervuras & Calcário",
    nameEn: "Córdoba · Ribs & Limestone",
    scheme: "light",
    motifId: "cordoba_ribs",
    material: "stone",
    shape: "editorial",
    eraPt: "Pedra Editorial",
    eraEn: "Editorial Stone",
    ornamentTagPt: "Nervuras · Editorial",
    ornamentTagEn: "Ribs · Editorial",
    subtitlePt: "Calcário claro, linhas arquitetônicas & bronze suave",
    subtitleEn: "Light limestone, architectural ribs & soft bronze",
    descPt: "Pedra neutra clara cortada por linhas geométricas sutis.",
    descEn: "Neutral light limestone crossed by subtle geometric lines.",
    fontPreview: '"DM Sans", sans-serif',
    bgPrimary: "#eeece7",
    bgPanel: "#e3e0d8",
    bgElevated: "#f7f6f2",
    bgControl: "#d6d2c7",
    textPrimary: "#1c1a17",
    textMuted: "#504c45",
    accentGold: "#754a12",
    accentMicro: "#663182",
    accentCompare: "#174e7c",
    ambientA: "#e3ddd3",
    ambientB: "#e3d9d6",
    statusOk: "#156341",
    statusWarn: "#82480a",
    statusDanger: "#9e2424",
    borderSubtle: "rgba(28, 26, 23, 0.15)",
    borderStrong: "rgba(117, 74, 18, 0.36)",
    inlayStyle: "avant_crosshair",
    nodeShape: "hex",
    themeColor: "#eeece7",
    fretboardHex: "#e3e0d8",
    swatches: ["#eeece7", "#f7f6f2", "#754a12", "#174e7c", "#663182"],
    fretboard: {
      woodStops: ["#f7f6f2", "#e3e0d8", "#eeece7"],
      bindingColor: "rgba(117, 74, 18, 0.36)",
      inlayStyle: "avant_crosshair",
      inlayFill: "#754a12",
      inlayStroke: "#174e7c",
      nodeShape: "hex",
      bindingStroke: "#754a12",
      fretStops: ["#504c45", "#d6d2c7", "#1c1a17"],
      grainColor: "transparent",
      grainStyle: "#754a12",
      headstockFill: "#754a12",
      nutStops: ["#754a12", "#d6d2c7", "#504c45"],
      sideDotColor: "#754a12",
      stringPlain: "#754a12",
      stringWound: "#754a12"
    },
    artisticForm: "baroque",
    luthier: {
      palette: {
        soundboard: "#c9975a",
        soundboardEdge: "#7a4d22",
        ebony: "#231812",
        ebonyLight: "#38271d",
        ebonyDark: "#120c08",
        rosetteRing: "#b36e28",
        inlayStripe: "#f2e6d0",
        sadaf: "#f4ead8",
        raqma: "#3f2214",
        bassString: "#c78538",
        trebleString: "#f2ebe0"
      },
      pegbox: {
        woodLight: "#694022",
        woodMid: "#402411",
        woodDark: "#1d1007",
        chamberTop: "#0e0703",
        chamberBot: "#241308",
        purfling: "#f0deb9",
        purflingOpacity: "0.78",
        trim: "#c98534",
        pegLight: "#542e16",
        pegDark: "#1b0d05",
        collar: "#dfa450",
        eye: "#faf0dc",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "nile_papyrus",
    oudPalette: "nahar",
    oudArtisticForm: "egyptian",
    name: "Nilo",
    namePt: "Nilo · Lótus & Papiro",
    nameEn: "Nile · Lotus & Papyrus",
    scheme: "light",
    motifId: "nile_lotus",
    material: "vellum",
    shape: "fluid",
    eraPt: "Verde Mineral",
    eraEn: "Mineral Sage",
    ornamentTagPt: "Lótus · Fluido",
    ornamentTagEn: "Lotus · Fluid",
    subtitlePt: "Papiro mineral sereno, cedro mel & leitura descansada",
    subtitleEn: "Serene mineral papyrus, honey spruce & rested legibility",
    descPt: "Verde mineral claro sereno com leitura descansada.",
    descEn: "Serene light mineral sage with effortless readability.",
    fontPreview: '"Shippori Mincho", serif',
    bgPrimary: "#edf2ec",
    bgPanel: "#e0e8df",
    bgElevated: "#f7faf6",
    bgControl: "#d2ddd0",
    textPrimary: "#141e16",
    textMuted: "#425446",
    accentGold: "#6b4d0e",
    accentMicro: "#613085",
    accentCompare: "#14547a",
    ambientA: "#d8e5d8",
    ambientB: "#e6e2d3",
    statusOk: "#12633c",
    statusWarn: "#80480a",
    statusDanger: "#9c2424",
    borderSubtle: "rgba(20, 30, 22, 0.14)",
    borderStrong: "rgba(18, 99, 60, 0.36)",
    inlayStyle: "pearl_dot",
    nodeShape: "ceramic",
    themeColor: "#edf2ec",
    fretboardHex: "#e0e8df",
    swatches: ["#edf2ec", "#f7faf6", "#6b4d0e", "#14547a", "#613085"],
    fretboard: {
      woodStops: ["#f7faf6", "#e0e8df", "#edf2ec"],
      bindingColor: "rgba(18, 99, 60, 0.36)",
      inlayStyle: "pearl_dot",
      inlayFill: "#6b4d0e",
      inlayStroke: "#14547a",
      nodeShape: "ceramic",
      bindingStroke: "#6b4d0e",
      fretStops: ["#425446", "#d2ddd0", "#141e16"],
      grainColor: "transparent",
      grainStyle: "#6b4d0e",
      headstockFill: "#6b4d0e",
      nutStops: ["#6b4d0e", "#d2ddd0", "#425446"],
      sideDotColor: "#6b4d0e",
      stringPlain: "#6b4d0e",
      stringWound: "#6b4d0e"
    },
    artisticForm: "mosaic_star",
    luthier: {
      palette: {
        soundboard: "#cfa266",
        soundboardEdge: "#855a2c",
        ebony: "#162720",
        ebonyLight: "#254035",
        ebonyDark: "#0b1611",
        rosetteRing: "#187c64",
        inlayStripe: "#f3ecdc",
        sadaf: "#f5f0e2",
        raqma: "#1d453b",
        bassString: "#c2863a",
        trebleString: "#f4f2ea"
      },
      pegbox: {
        woodLight: "#245749",
        woodMid: "#15382f",
        woodDark: "#0a1c17",
        chamberTop: "#06120f",
        chamberBot: "#122c25",
        purfling: "#f2ead6",
        purflingOpacity: "0.84",
        trim: "#c99445",
        pegLight: "#3e4b45",
        pegDark: "#141f1b",
        collar: "#d9a857",
        eye: "#faf6ec",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "levant_marble",
    oudPalette: "manuscript",
    oudArtisticForm: "bauhaus",
    name: "Levante",
    namePt: "Levante · Ablaq & Mármore",
    nameEn: "Levant · Ablaq & Marble",
    scheme: "light",
    motifId: "levant_ablaq",
    material: "stone",
    shape: "monolith",
    eraPt: "Mármore Claro",
    eraEn: "Light Marble",
    ornamentTagPt: "Ablaq · Monolito",
    ornamentTagEn: "Ablaq · Monolith",
    subtitlePt: "Mármore suave, contraste violeta & ocre arquitetônico",
    subtitleEn: "Soft marble, architectural plum & warm ochre contrast",
    descPt: "Mármore suave com contraste violeta e ocre arquitetônico.",
    descEn: "Soft marble tone with architectural plum and ochre contrast.",
    fontPreview: '"Oswald", sans-serif',
    bgPrimary: "#f2eef2",
    bgPanel: "#e7e1e7",
    bgElevated: "#faf8fa",
    bgControl: "#dad2da",
    textPrimary: "#1e161e",
    textMuted: "#534653",
    accentGold: "#754910",
    accentMicro: "#69298a",
    accentCompare: "#174e82",
    ambientA: "#e5dce5",
    ambientB: "#e6e0d8",
    statusOk: "#146340",
    statusWarn: "#82480a",
    statusDanger: "#9c232b",
    borderSubtle: "rgba(30, 22, 30, 0.14)",
    borderStrong: "rgba(105, 41, 138, 0.36)",
    inlayStyle: "doom_monolith",
    nodeShape: "hanko",
    themeColor: "#f2eef2",
    fretboardHex: "#e7e1e7",
    swatches: ["#f2eef2", "#faf8fa", "#754910", "#174e82", "#69298a"],
    fretboard: {
      woodStops: ["#faf8fa", "#e7e1e7", "#f2eef2"],
      bindingColor: "rgba(105, 41, 138, 0.36)",
      inlayStyle: "doom_monolith",
      inlayFill: "#754910",
      inlayStroke: "#174e82",
      nodeShape: "hanko",
      bindingStroke: "#754910",
      fretStops: ["#534653", "#dad2da", "#1e161e"],
      grainColor: "transparent",
      grainStyle: "#754910",
      headstockFill: "#754910",
      nutStops: ["#754910", "#dad2da", "#534653"],
      sideDotColor: "#754910",
      stringPlain: "#754910",
      stringWound: "#754910"
    },
    artisticForm: "monolith_portal",
    luthier: {
      palette: {
        soundboard: "#d5c6d4",
        soundboardEdge: "#8f798e",
        ebony: "#241826",
        ebonyLight: "#3a273d",
        ebonyDark: "#120b14",
        rosetteRing: "#8c4e96",
        inlayStripe: "#f5eef5",
        sadaf: "#efe4f2",
        raqma: "#382132",
        bassString: "#b8844c",
        trebleString: "#f4eef7"
      },
      pegbox: {
        woodLight: "#57365c",
        woodMid: "#351f38",
        woodDark: "#180d1a",
        chamberTop: "#0d060e",
        chamberBot: "#21121c",
        purfling: "#f0e7f4",
        purflingOpacity: "0.84",
        trim: "#b88248",
        pegLight: "#492c3e",
        pegDark: "#180d14",
        collar: "#d6a468",
        eye: "#faf2fc",
        crownShape: "octagram"
      }
    }
  },
  {
    id: "bosphorus_day",
    oudPalette: "brasilia",
    oudArtisticForm: "vanguarda",
    name: "Bósforo",
    namePt: "Bósforo · Rosa Náutica & Safira",
    nameEn: "Bosphorus · Compass & Sapphire",
    scheme: "light",
    motifId: "bosphorus_compass",
    material: "ceramic",
    shape: "fluid",
    eraPt: "Azul Claro",
    eraEn: "Light Mist",
    ornamentTagPt: "Rosa Náutica · Fluido",
    ornamentTagEn: "Compass · Fluid",
    subtitlePt: "Porcelana clara diurna, azul safira & latão solar",
    subtitleEn: "Daylight porcelain, sapphire blue & solar brass",
    descPt: "Porcelana clara nítida com leitura limpa à luz do dia.",
    descEn: "Crisp porcelain tone built for daylight clarity.",
    fontPreview: '"Space Grotesk", sans-serif',
    bgPrimary: "#ecf1f6",
    bgPanel: "#dfe7ef",
    bgElevated: "#f7fafc",
    bgControl: "#d0dce8",
    textPrimary: "#121c26",
    textMuted: "#415263",
    accentGold: "#734a0e",
    accentMicro: "#5b2f8f",
    accentCompare: "#125088",
    ambientA: "#d7e3ef",
    ambientB: "#e6e2d5",
    statusOk: "#126341",
    statusWarn: "#82480a",
    statusDanger: "#9e2229",
    borderSubtle: "rgba(18, 28, 38, 0.14)",
    borderStrong: "rgba(18, 80, 136, 0.36)",
    inlayStyle: "avant_crosshair",
    nodeShape: "brass_ring",
    themeColor: "#ecf1f6",
    fretboardHex: "#dfe7ef",
    swatches: ["#ecf1f6", "#f7fafc", "#734a0e", "#125088", "#5b2f8f"],
    fretboard: {
      woodStops: ["#f7fafc", "#dfe7ef", "#ecf1f6"],
      bindingColor: "rgba(18, 80, 136, 0.36)",
      inlayStyle: "avant_crosshair",
      inlayFill: "#734a0e",
      inlayStroke: "#125088",
      nodeShape: "brass_ring",
      bindingStroke: "#734a0e",
      fretStops: ["#415263", "#d0dce8", "#121c26"],
      grainColor: "transparent",
      grainStyle: "#734a0e",
      headstockFill: "#734a0e",
      nutStops: ["#734a0e", "#d0dce8", "#415263"],
      sideDotColor: "#734a0e",
      stringPlain: "#734a0e",
      stringWound: "#734a0e"
    },
    artisticForm: "neoconcrete",
    luthier: {
      palette: {
        soundboard: "#dfd0b4",
        soundboardEdge: "#ab8b5e",
        ebony: "#162436",
        ebonyLight: "#263c57",
        ebonyDark: "#0c1521",
        rosetteRing: "#1f5da8",
        inlayStripe: "#f5f2ea",
        sadaf: "#f8f5ee",
        raqma: "#1d3557",
        bassString: "#c77d1e",
        trebleString: "#dce6f2"
      },
      pegbox: {
        woodLight: "#2c4c78",
        woodMid: "#1a304f",
        woodDark: "#0e1b2e",
        chamberTop: "#091220",
        chamberBot: "#15253d",
        purfling: "#f2e6cf",
        purflingOpacity: "0.84",
        trim: "#dfa02e",
        pegLight: "#233d63",
        pegDark: "#0f1b2e",
        collar: "#e3a634",
        eye: "#fff8eb",
        crownShape: "lozenge"
      }
    }
  }
];

// Catálogo canônico (Sayr FretLab & Melograph: artisticForm = formas de guitarra)
export const THEMES = Object.freeze(RAW_THEMES.map(normalizeTheme));
export const SAYR_THEMES = THEMES;

// Visão canônica para App-Oud-Visualizer (mesmas 16 paletas, artisticForm = formas do Oud)
export const STUDIO_THEMES = Object.freeze(
  THEMES.map((th) =>
    Object.freeze({
      ...th,
      artisticForm: th.oudArtisticForm,
      guitarArtisticForm: th.artisticForm
    })
  )
);

export const VALID_THEME_IDS = new Set([
  ...THEMES.map((t) => t.id),
  ...Object.keys(LEGACY_THEME_MAP),
  ...Object.keys(OUD_LEGACY_THEME_MAP)
]);

export function normalizeShapeId(shapeId) {
  const key = String(shapeId || "").trim();
  if (!key) return null;
  const mapped = Object.prototype.hasOwnProperty.call(SHAPE_ALIAS_MAP, key)
    ? SHAPE_ALIAS_MAP[/** @type {keyof typeof SHAPE_ALIAS_MAP} */ (key)]
    : key;
  return VALID_ARCHITECTURE_IDS.has(mapped) ? mapped : null;
}

export function resolveThemeId(idOrMode) {
  const key = String(idOrMode || "").trim().toLowerCase();
  if (!key) return THEMES[0].id;
  if (key === "light") return "fez_ivory";
  if (key === "dark") return THEMES[0].id;
  if (THEMES.some((t) => t.id === key)) return key;
  if (Object.prototype.hasOwnProperty.call(LEGACY_THEME_MAP, key)) {
    return LEGACY_THEME_MAP[/** @type {keyof typeof LEGACY_THEME_MAP} */ (key)];
  }
  return THEMES[0].id;
}

export function getThemeById(idOrMode) {
  const resolved = resolveThemeId(idOrMode);
  return THEMES.find((t) => t.id === resolved) || THEMES[0];
}

// Contrato Sayr FretLab / Melograph (data-theme = theme.id)
export function applyThemeToDocument(id, shapeId = null) {
  const th = getThemeById(id);
  const arch = normalizeShapeId(shapeId) || th.shape;

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.theme = th.id;
    root.dataset.colorScheme = th.scheme;
    root.dataset.motif = th.motifId;
    root.dataset.material = th.material;
    root.dataset.shape = arch;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", th.themeColor || th.metaColor || th.bgPrimary);
    }
  }

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, th.id);
      window.localStorage.setItem(THEME_PALETTE_STORAGE_KEY, th.id);
    }
  } catch {}

  return th;
}

// Contrato App-Oud-Visualizer (mapeamento bijetor 1:1 para STUDIO_THEMES)
export function resolveStudioTheme(idOrMode) {
  const key = String(idOrMode || "").trim().toLowerCase();
  if (!key || key === "dark") return STUDIO_THEMES[0];
  if (key === "light") {
    return STUDIO_THEMES.find((t) => t.id === "nile_papyrus") || STUDIO_THEMES.find((t) => t.mode === "light") || STUDIO_THEMES[0];
  }
  const direct = STUDIO_THEMES.find((t) => t.id === key);
  if (direct) return direct;
  if (Object.prototype.hasOwnProperty.call(OUD_LEGACY_THEME_MAP, key)) {
    const mappedId = OUD_LEGACY_THEME_MAP[/** @type {keyof typeof OUD_LEGACY_THEME_MAP} */ (key)];
    return STUDIO_THEMES.find((t) => t.id === mappedId) || STUDIO_THEMES[0];
  }
  if (Object.prototype.hasOwnProperty.call(LEGACY_THEME_MAP, key)) {
    const mappedId = LEGACY_THEME_MAP[/** @type {keyof typeof LEGACY_THEME_MAP} */ (key)];
    return STUDIO_THEMES.find((t) => t.id === mappedId) || STUDIO_THEMES[0];
  }
  return STUDIO_THEMES[0];
}

export function getActiveStudioTheme() {
  if (typeof document !== "undefined") {
    const pal =
      document.documentElement.dataset.sayrTheme ||
      document.documentElement.getAttribute("data-palette") ||
      document.body?.getAttribute("data-palette") ||
      document.documentElement.dataset.theme ||
      document.body?.dataset.theme;
    if (pal) return resolveStudioTheme(pal);

    const mode =
      document.documentElement.dataset.colorScheme ||
      document.body?.dataset.colorScheme;
    if (mode) return resolveStudioTheme(mode);
  }
  return STUDIO_THEMES[0];
}

export function loadSavedThemePalette(fallbackMode = "dark") {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const saved =
        window.localStorage.getItem(THEME_PALETTE_STORAGE_KEY) ||
        window.localStorage.getItem(THEME_STORAGE_KEY) ||
        window.localStorage.getItem(LEGACY_THEME_PALETTE_STORAGE_KEY);
      if (saved) return resolveStudioTheme(saved);
    }
  } catch {}
  return resolveStudioTheme(fallbackMode === "light" ? "nahar" : "layl");
}

export function saveThemePalette(themeId) {
  const theme = resolveStudioTheme(themeId);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(THEME_PALETTE_STORAGE_KEY, theme.id);
      window.localStorage.setItem(THEME_STORAGE_KEY, theme.id);
      window.localStorage.setItem(LEGACY_THEME_PALETTE_STORAGE_KEY, theme.id);
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, theme.scheme);
      window.localStorage.setItem(LEGACY_THEME_MODE_STORAGE_KEY, theme.scheme);
    }
  } catch {}
  return theme;
}

export function applyStudioThemeToDom(themeId, shapeId = null) {
  const th = resolveStudioTheme(themeId);
  const arch = normalizeShapeId(shapeId) || th.shape;
  const legacyPal = th.oudPalette || th.id;

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.setAttribute("data-theme", th.mode);
    root.setAttribute("data-palette", legacyPal);
    root.dataset.sayrTheme = th.id;
    root.dataset.colorScheme = th.scheme;
    root.dataset.motif = th.motifId;
    root.dataset.material = th.material;
    root.dataset.shape = arch;

    if (document.body) {
      document.body.setAttribute("data-theme", th.mode);
      document.body.setAttribute("data-palette", legacyPal);
      document.body.dataset.sayrTheme = th.id;
      document.body.dataset.colorScheme = th.scheme;
      document.body.dataset.shape = arch;
      document.body.classList.toggle("theme-light", th.mode === "light");
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", th.metaColor || th.themeColor || th.bgPrimary);
    }
  }

  return th;
}

// Helpers canônicos de arquitetura/persistência (unificação Melograph + Suite v2.0.0)
export function toCanonicalArchId(shapeId) {
  return normalizeShapeId(shapeId) || "fluid";
}
export function loadSavedShapeOverride() {
  try {
    const saved = typeof window !== "undefined" ? window.localStorage?.getItem(SHAPE_STORAGE_KEY) : null;
    return normalizeShapeId(saved);
  } catch {}
  return null;
}
export function saveShapeOverride(shapeId) {
  const norm = normalizeShapeId(shapeId);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (norm) window.localStorage.setItem(SHAPE_STORAGE_KEY, norm);
      else window.localStorage.removeItem(SHAPE_STORAGE_KEY);
    }
  } catch {}
  return norm;
}
export function loadSavedThemeId() {
  try {
    const saved = typeof window !== "undefined"
      ? (window.localStorage?.getItem(THEME_PALETTE_STORAGE_KEY) || window.localStorage?.getItem(THEME_STORAGE_KEY))
      : null;
    if (saved) return resolveThemeId(saved);
  } catch {}
  return THEMES[0].id;
}
