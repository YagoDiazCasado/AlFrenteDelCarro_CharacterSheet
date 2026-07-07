/*
 * store.js
 * SINGLE SOURCE OF TRUTH for the front-end of the "Al Frente del Carro"
 * RPG sheet. Holds API base, the DOM id map (IDS), CSS class map
 * (CLASSES), view enum (VIEWS), color PALETTES, domain option lists
 * (blood/race/faith/slots/containers), the stat layout + derived-field
 * descriptors, bar step sizes, and the mutable shared `state`. NOTHING
 * here touches the DOM or the network — that is service.js / dom-utils.js.
 */

export const API_BASE = "/api";

export const VIEWS = Object.freeze({
  PLAYERS: "players",
  CHARACTER: "character",
  SHEET: "sheet",
  INVENTORY: "inventory",
  SKILLS: "skills",
  MAP: "map",
  RULES: "rules",
});

// Domain vocabularies (mirror backend Models/Enums.cs).
export const SANGRE = ["Omega", "Alfa", "Beta", "Gamma", "Delta", "Zeta"];
export const RAZA = ["Oro", "Plata", "Hierro"];
export const FE = ["Holathay", "Silbante", "Vornak", "Morthia", "Zefir", "Yldra"];
export const TREE_CATEGORIES = ["Raza", "Sangre", "Fe"];
export const BODY_SLOTS = ["Cabeza", "Brazos", "Manos", "Pecho", "Pecho2", "Piernas", "Botas", "Extra1", "Extra2"];
export const WEAPON_SLOTS = ["Principal", "Secundaria"];
export const CONTAINERS = { BACKPACK: "Mochila", COMODIN: "Comodin" };
export const MAX_TREE_LEVEL = 15;

// Stat caps + starting budget (changed: max 12→15, start points 70→60, base 5→1).
export const MAX_STAT_LEVEL = 15;

// Dice tier for a stat level (1–15). Scales ~every 3 points. Used as the
// die a player rolls for that stat. Levels: 1-2 d4 · 3-5 d6 · 6-9 d8 ·
// 10-12 d10 · 13-15 d12.
export function diceForLevel(level) {
  const n = Math.round(Number(level) || 0);
  if (n <= 2) return "d4";
  if (n <= 5) return "d6";
  if (n <= 9) return "d8";
  if (n <= 12) return "d10";
  return "d12";
}

// Step sizes for the clickable +/- bars.
export const BAR_STEP = Object.freeze({ xp: 0.5, locura: 0.5, hp: 1, sangre: 1 });

// For each tree category, which character field holds its key.
export const TREE_KEY_FIELD = { Raza: "raza", Sangre: "sangre", Fe: "fe" };

// Stat layout: 4 primaries, each the average of 3 editable secondaries.
export const STAT_GROUPS = Object.freeze([
  { primary: "Destreza", derivedKey: "destreza", secondaries: [
    { key: "unionCuerpoMente", label: "Coordinación" },
    { key: "precision", label: "Precisión" },
    { key: "aprendizaje", label: "Aprendizaje" },
  ]},
  { primary: "Atletismo", derivedKey: "atletismo", secondaries: [
    { key: "cardio", label: "Cardio" },
    { key: "fuerza", label: "Fuerza" },
    { key: "explosividad", label: "Explosividad" },
  ]},
  { primary: "Resistencia", derivedKey: "resistencia", secondaries: [
    { key: "robustez", label: "Robustez" },
    { key: "endereza", label: "Endereza" },
    { key: "recuperacion", label: "Recuperación" },
  ]},
  { primary: "Mente", derivedKey: "mente", secondaries: [
    { key: "memoria", label: "Memoria" },
    { key: "percepcion", label: "Percepción" },
    { key: "personalidad", label: "Personalidad" },
  ]},
]);

export const SECONDARY_KEYS = STAT_GROUPS.flatMap(g => g.secondaries.map(s => s.key));

// Per-stat tooltip: brief mathematical influence on derived calculations.
export const STAT_INFO = Object.freeze({
  // Destreza group
  unionCuerpoMente: "Media → Destreza. Suma a Daño base (÷4).",
  precision: "Media → Destreza. Suma a Daño base (÷4).",
  aprendizaje: "Media → Destreza. Sin efecto derivado aún.",
  // Atletismo group
  cardio: "Media → Atletismo. Parte de la Carga máx (÷3).",
  fuerza: "Media → Atletismo. Suma a Daño base (÷4) y a Carga máx.",
  explosividad: "Media → Atletismo. Suma a Iniciativa (÷3) y Daño base (÷4).",
  // Resistencia group
  robustez: "Peso = Robustez×1.7+50 → fija Sangre máx (×0.7), HP máx (vía sangre) y Carga; baja Velocidad (−Robustez/2). Media → Resistencia.",
  endereza: "Media → Resistencia.",
  recuperacion: "Media → Resistencia.",
  // Mente group
  memoria: "Media → Mente.",
  percepcion: "Media → Mente. Suma a Iniciativa (÷3).",
  personalidad: "Media → Mente. Suma a Iniciativa (÷3).",
});

// Per-primary tooltip.
export const PRIMARY_INFO = Object.freeze({
  destreza: "Destreza = media(Unión, Precisión, Aprendizaje).",
  atletismo: "Atletismo = media(Cardio, Fuerza, Explosividad). Sube Velocidad y Acciones/turno.",
  resistencia: "Resistencia = media(Robustez, Endereza, Recuperación). Resta a Acciones/turno.",
  mente: "Mente = media(Memoria, Percepción, Personalidad). Suma a Acciones/turno.",
});

// Exact math behind each derived stat (shown in its tooltip), spelling out
// the base-stat dependencies. Mirrors backend/Services/StatFormulaService.cs.
export const DERIVED_INFO = Object.freeze({
  hp: "HP máx = (Peso × 0.7 × 0.8) a sangre llena. Escala con la Sangre actual. Peso = Robustez×1.7+50.",
  sangreDisponible: "Sangre máx = Peso × 0.7. Peso = Robustez×1.7+50.",
  armadura: "Armadura = Σ armadura de las piezas EQUIPADAS (las sin equipar dan 0).",
  iniciativaBase: "Iniciativa = (Percepción + Personalidad + Explosividad) / 3.",
  velocidad: "Velocidad = redondeo(Atletismo − Robustez/2 + 5).",
  accionesPorTurno: "Acciones/Turno = techo((Atletismo + Mente − Resistencia) / 2). Tasa ½.",
  danoBase: "Daño base = (Fuerza + Precisión + Explosividad + Coordinación) / 4.",
  pesoKg: "Peso = Robustez × 1.7 + 50 (kg).",
});

// Derived combat/body fields shown in the "Derivados" list (read-only).
export const DERIVED_FIELDS = Object.freeze([
  { key: "hp", label: "HP máx" },
  { key: "sangreDisponible", label: "Sangre máx" },
  { key: "armadura", label: "Armadura" },
  { key: "iniciativaBase", label: "Iniciativa" },
  { key: "velocidad", label: "Velocidad" },
  { key: "accionesPorTurno", label: "Acciones/Turno" },
  { key: "danoBase", label: "Daño base" },
  { key: "pesoKg", label: "Peso", unit: "kg" },
]);

// DOM ids. Sections must be `view-<name>`. The Hoja is now container-based:
// JS builds the inner content, HTML only declares the layout slots.
export const IDS = Object.freeze({
  app: "app",
  intro: "intro-overlay",
  // sections
  sectionPlayers: "view-players",
  sectionCharacter: "view-character",
  sectionSheet: "view-sheet",
  sectionInventory: "view-inventory",
  sectionSkills: "view-skills",
  sectionMap: "view-map",
  sectionRules: "view-rules",
  // maps (caravan owns many)
  mapCreateForm: "map-create-form",
  mapNameInput: "map-name-input",
  mapTabs: "map-tabs",
  mapToolbar: "map-toolbar",
  mapSettingsForm: "map-settings-form",
  mapRenameInput: "map-rename-input",
  mapColsInput: "map-cols-input",
  mapRowsInput: "map-rows-input",
  mapBgBtn: "map-bg-btn",
  mapBgClear: "map-bg-clear",
  mapDeleteBtn: "map-delete-btn",
  mapBgFile: "map-bg-file",
  mapTokenFile: "map-token-file",
  mapStage: "map-stage",
  mapRoster: "map-roster",
  // rules
  rulesList: "rules-list",
  ruleForm: "rule-form",
  ruleTitleInput: "rule-title-input",
  ruleContentInput: "rule-content-input",
  // players
  playerList: "player-list",
  playerForm: "player-form",
  playerNameInput: "player-name-input",
  // characters
  playerSubtitle: "player-subtitle",
  characterTitle: "character-title",
  characterList: "character-list",
  characterForm: "character-form",
  characterNameInput: "character-name-input",
  characterSangreSelect: "character-sangre-select",
  characterRazaSelect: "character-raza-select",
  characterFeSelect: "character-fe-select",
  characterPaletteSelect: "character-palette-select",
  enemyForm: "enemy-form",
  enemyLevelInput: "enemy-level-input",
  enemyRazaSelect: "enemy-raza-select",
  // sheet — layout slots
  sheetTop: "sheet-top",            // Nombre
  sheetLevels: "sheet-levels",      // Nv Físico | Nv Espíritu
  xpBar: "xp-bar",                  // XP progress bar + level-up
  locuraBar: "locura-bar",          // Locura progress bar + ungirse
  sheetLeft: "sheet-left",          // stats + derived + points
  portrait: "portrait-dropzone",    // image dropzone (center)
  sheetRight: "sheet-right",        // equip/weapons/weight/prayers/skills
  hpBar: "hp-bar",                  // HP bar (below image)
  bloodBar: "blood-bar",            // Sangre bar (below image)
  // prayers config now lives in the Skills view (Hoja shows summary only)
  skillOracionForm: "skill-oracion-form",
  skillOracionNameInput: "skill-oracion-name-input",
  skillOracionEfectoInput: "skill-oracion-efecto-input",
  skillOracionList: "skill-oracion-list",
  skillOracionCount: "skill-oracion-count",
  // inventory
  invSettingsForm: "inv-settings-form",
  invEspacioInput: "inv-espacio-input",
  invBackpackNameInput: "inv-backpack-name-input",
  invSummary: "inv-summary",
  invForm: "inv-form",
  invNameInput: "inv-name-input",
  invDescInput: "inv-desc-input",
  invQtyInput: "inv-qty-input",
  invWeightInput: "inv-weight-input",
  invTargetSelect: "inv-target-select",
  backpackTitle: "backpack-title",
  backpackList: "backpack-list",     // drop target: Mochila
  comodinList: "comodin-list",       // drop target: Comodin (infinite)
  equipList: "equip-list",
  equipForm: "equip-form",
  equipSlotSelect: "equip-slot-select",
  equipNameInput: "equip-name-input",
  equipDescInput: "equip-desc-input",
  equipWeightInput: "equip-weight-input",
  equipArmorInput: "equip-armor-input",
  weaponList: "weapon-list",
  weaponForm: "weapon-form",
  weaponSlotSelect: "weapon-slot-select",
  weaponNameInput: "weapon-name-input",
  weaponDescInput: "weapon-desc-input",
  weaponDmgInput: "weapon-dmg-input",
  // inventory add-item modals
  modalScrim: "modal-scrim",
  invItemModal: "inv-item-modal",
  invItemModalTitle: "inv-item-modal-title",
  equipModal: "equip-modal",
  weaponModal: "weapon-modal",
  // skills — 3 side-by-side panels + faith selector + catalog editor
  skillFaithSelect: "skill-faith-select",
  skillPanels: "skill-panels",
  catalogForm: "catalog-form",
  catalogCatSelect: "catalog-cat-select",
  catalogLevelInput: "catalog-level-input",
  catalogOptionSelect: "catalog-option-select",
  catalogNameInput: "catalog-name-input",
  catalogDescInput: "catalog-desc-input",
  // chrome: sidebar + settings
  sidebar: "sidebar",
  navToggle: "nav-toggle",
  settingsBtn: "settings-btn",
  settingsFab: "settings-fab",
  settingsPanel: "settings-panel",
  settingsThemeSelect: "settings-theme-select",
  settingsPaletteSelect: "settings-palette-select",
  settingsSideToggle: "settings-side-toggle",
});

// localStorage keys for global UI settings.
export const SETTINGS = Object.freeze({
  theme: "afc.theme",     // notebook | clean | clean-frio | clean-tierra | clean-noche | clean-alto
  palette: "afc.palette", // accent variant
  side: "afc.side",       // "left" | "right"
});

// Whole-visual themes (set on <html data-theme>). Label shown in settings.
export const THEMES = Object.freeze({
  notebook:      "Cuaderno (tinta)",
  clean:         "Papel Limpio",
  "clean-frio":  "Papel · Índigo",
  "clean-tierra":"Papel · Bosque",
  "clean-noche": "Papel · Noche",
  "clean-alto":  "Papel · Contraste",
});

export const CLASSES = Object.freeze({
  hidden: "is-hidden",
  card: "card",
  cardSelected: "card--selected",
  navBtn: "nav__btn",
  navBtnActive: "nav__btn--active",
  fadeIn: "fade-in",
  introHidden: "intro--hidden",
  bar: "bar",
  barFill: "bar__fill",
  barMax: "pbar--max",           // reveals gradient fill + level-up button
  dropOver: "drop-over",         // drag-over highlight
  skillNode: "skill-node",
  skillNodeSelected: "skill-node--selected",
  skillNodeLocked: "skill-node--locked",
  skillNodeHistory: "skill-node--history",
});

// Accent variants. applyPalette() writes ONLY --accent/--accent-2 over the
// active theme's base colors (themes own bg/panel/ink; palette tints accent).
export const PALETTES = Object.freeze({
  default: { "--accent": "#8a3324", "--accent-2": "#a8842c" },   // wax red + gold
  sangre:  { "--accent": "#9c2316", "--accent-2": "#b5662b" },
  bosque:  { "--accent": "#3f6b32", "--accent-2": "#8a7a2c" },
  real:    { "--accent": "#284a86", "--accent-2": "#b08a2c" },
  cristal: { "--accent": "#22d3ee", "--accent-2": "#a855f7" },   // neon cian + violeta
});

// Mutable shared runtime state. Views read/write here.
export const state = {
  currentPlayer: null,
  currentCharacter: null,   // full CharacterDto incl. .derived
  players: [],
  characters: [],
  activeView: VIEWS.PLAYERS,
  // skills: cached global catalog for the current character's 3 keys.
  // shape: { Raza: {key, nodes:[]}, Sangre: {...}, Fe: {...} }
  catalog: { Raza: null, Sangre: null, Fe: null },
  // maps: a caravan owns many. `maps` = summaries; `currentMap` = full dto.
  maps: [],
  currentMapId: null,
  currentMap: null,
};
