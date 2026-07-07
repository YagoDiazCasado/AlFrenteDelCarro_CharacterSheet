/*
 * constants.js — domain constants ported 1:1 from frontend/js/store.js.
 * No DOM, no fetch. React components read class/id strings literally to
 * match the ported CSS, so the old IDS/CLASSES maps are not needed here.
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

// Order + metadata for the sidebar nav.
export const NAV = Object.freeze([
  { view: VIEWS.PLAYERS, ico: "🐪", label: "Caravanas" },
  { view: VIEWS.CHARACTER, ico: "🛡️", label: "Personajes" },
  { view: VIEWS.SHEET, ico: "📜", label: "Hoja" },
  { view: VIEWS.INVENTORY, ico: "🎒", label: "Inventario" },
  { view: VIEWS.SKILLS, ico: "✨", label: "Habilidades" },
  { view: VIEWS.MAP, ico: "🗺️", label: "Mapa" },
  { view: VIEWS.RULES, ico: "⚔️", label: "Reglas" },
]);

export const SANGRE = ["Omega", "Alfa", "Beta", "Gamma", "Delta", "Zeta"];
export const RAZA = ["Oro", "Plata", "Hierro"];
export const FE = ["Holathay", "Silbante", "Vornak", "Morthia", "Zefir", "Yldra"];
export const TREE_CATEGORIES = ["Raza", "Sangre", "Fe"];
export const BODY_SLOTS = ["Cabeza", "Brazos", "Manos", "Pecho", "Pecho2", "Piernas", "Botas", "Extra1", "Extra2"];
export const WEAPON_SLOTS = ["Principal", "Secundaria"];
export const CONTAINERS = { BACKPACK: "Mochila", COMODIN: "Comodin" };
export const MAX_TREE_LEVEL = 15;
export const MAX_STAT_LEVEL = 15;

// Dice tier for a stat level (1–15). 1-2 d4 · 3-5 d6 · 6-9 d8 · 10-12 d10 · 13-15 d12.
export function diceForLevel(level) {
  const n = Math.round(Number(level) || 0);
  if (n <= 2) return "d4";
  if (n <= 5) return "d6";
  if (n <= 9) return "d8";
  if (n <= 12) return "d10";
  return "d12";
}

export const BAR_STEP = Object.freeze({ xp: 0.5, locura: 0.5, hp: 1, sangre: 1 });
export const TREE_KEY_FIELD = { Raza: "raza", Sangre: "sangre", Fe: "fe" };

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

export const STAT_INFO = Object.freeze({
  unionCuerpoMente: "Media → Destreza. Suma a Daño base (÷4).",
  precision: "Media → Destreza. Suma a Daño base (÷4).",
  aprendizaje: "Media → Destreza. Sin efecto derivado aún.",
  cardio: "Media → Atletismo. Parte de la Carga máx (÷3).",
  fuerza: "Media → Atletismo. Suma a Daño base (÷4) y a Carga máx.",
  explosividad: "Media → Atletismo. Suma a Iniciativa (÷3) y Daño base (÷4).",
  robustez: "Peso = Robustez×1.7+50 → fija Sangre máx (×0.7), HP máx (vía sangre) y Carga; baja Velocidad (−Robustez/2). Media → Resistencia.",
  endereza: "Media → Resistencia.",
  recuperacion: "Media → Resistencia.",
  memoria: "Media → Mente.",
  percepcion: "Media → Mente. Suma a Iniciativa (÷3).",
  personalidad: "Media → Mente. Suma a Iniciativa (÷3).",
});

export const PRIMARY_INFO = Object.freeze({
  destreza: "Destreza = media(Unión, Precisión, Aprendizaje).",
  atletismo: "Atletismo = media(Cardio, Fuerza, Explosividad). Sube Velocidad y Acciones/turno.",
  resistencia: "Resistencia = media(Robustez, Endereza, Recuperación). Resta a Acciones/turno.",
  mente: "Mente = media(Memoria, Percepción, Personalidad). Suma a Acciones/turno.",
});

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

export const SETTINGS = Object.freeze({
  theme: "afc.theme",
  palette: "afc.palette",
  side: "afc.side",
});

export const THEMES = Object.freeze({
  notebook:      "Cuaderno (tinta)",
  clean:         "Papel Limpio",
  "clean-frio":  "Papel · Índigo",
  "clean-tierra":"Papel · Bosque",
  "clean-noche": "Papel · Noche",
  "clean-alto":  "Papel · Contraste",
});

// applyPalette() writes ONLY --accent/--accent-2 over the active theme.
export const PALETTES = Object.freeze({
  default: { "--accent": "#8a3324", "--accent-2": "#a8842c" },
  sangre:  { "--accent": "#9c2316", "--accent-2": "#b5662b" },
  bosque:  { "--accent": "#3f6b32", "--accent-2": "#8a7a2c" },
  real:    { "--accent": "#284a86", "--accent-2": "#b08a2c" },
  cristal: { "--accent": "#22d3ee", "--accent-2": "#a855f7" },
});
