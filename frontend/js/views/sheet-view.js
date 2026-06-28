/*
 * sheet-view.js
 * Controller for the inline Hoja layout. Orchestrates only:
 * service -> store.state -> dom-utils. Builds the top row, the clickable
 * XP/Locura/HP/Sangre bars (with level-up on max), the portrait dropzone,
 * the stats+derived left column and the gear/prayers/skills right column.
 * NO game math: stats commit to the server (on change) and the recomputed
 * sheet (HP, daño, etc.) is rendered back.
 */
import { state, IDS, SECONDARY_KEYS, BAR_STEP, TREE_KEY_FIELD } from "../store.js";
import * as svc from "../service.js";
import * as ui from "../dom-utils.js";
import { layoutEngine } from "../layout-engine.js";
import * as dragMgr from "../drag-manager.js";

let onGoInventory = () => {};
let wired = false;
let lastCharId = null;   // detect character changes for layout re-application

export function init(hooks = {}) {
  onGoInventory = hooks.onGoInventory || onGoInventory;
  if (wired) return;
  wired = true;

  dragMgr.init();   // attach document-level listeners once

  // Stat edits commit on change (blur/Enter), then the server-derived sheet
  // is re-rendered. Steppers/bars are buttons (no focus concerns).
  ui.$(IDS.sheetLeft).addEventListener("change", (e) => {
    if (e.target.matches("input[data-key]")) saveStats();
  });
  // Prayers are configured in the Skills view now; the Hoja only summarizes.
}

// Bar colors (fixed per vital, independent of the character palette).
const BAR_COLOR = { xp: "#2b8cff", locura: "#9b5bff", hp: "#1fd17a", sangre: "#ff3b5c" };

// Full render of the sheet from state.currentCharacter.
export function render() {
  const c = state.currentCharacter;
  if (!c) return;
  const d = c.derived;

  // Apply saved panel layout on character change (not on every stat-update render).
  if (c.id !== lastCharId) {
    lastCharId = c.id;
    layoutEngine.load(c.layoutConfig || "");
    layoutEngine.apply();
    document.querySelectorAll(".dash-panel").forEach((p) => dragMgr.attachPanel(p));
  }

  ui.renderSheetTop(ui.$(IDS.sheetTop), c, { onName: (name) => commit({ name }) });
  ui.renderWeightBtnInline(document.getElementById("weight-btn-slot"), d, () => onGoInventory());
  ui.renderSheetLevels(ui.$(IDS.sheetLevels), c, {
    onFisico: (v) => commit({ nivelFisico: Math.max(1, v) }),
    // Manual Espíritu ± mirrors the Locura/Gold "Ungirse" level-up: every
    // spirit shift drags Physical by the same delta (Espíritu +1 ⇒ Físico +1).
    onEspiritu: (v) => {
      const next = Math.max(1, v);
      const delta = next - c.nivelEspiritu;
      commit({ nivelEspiritu: next, nivelFisico: Math.max(1, c.nivelFisico + delta) });
    },
  });

  // XP bar — max click: +1 Físico, deduct required XP. Bulk delta input.
  ui.renderBar(ui.$(IDS.xpBar), {
    label: "XP Físico", current: c.xpFisico, max: d.goalXpFisico, color: BAR_COLOR.xp,
    onMinus: () => commit({ xpFisico: c.xpFisico - BAR_STEP.xp }),
    onPlus: () => commit({ xpFisico: c.xpFisico + BAR_STEP.xp }),
    onDelta: (n) => commit({ xpFisico: c.xpFisico + n }),
    levelUpLabel: "Subir Nivel Físico",
    onLevelUp: () => commit({ nivelFisico: c.nivelFisico + 1, xpFisico: c.xpFisico - d.goalXpFisico }),
  });

  // Locura bar — max click: +1 Físico (keep XP) +1 Espíritu, consume gold.
  // 3 per-third indicators: -1 | -d4 | -2d4.
  ui.renderBar(ui.$(IDS.locuraBar), {
    label: "Locura (g)", current: c.locura, max: d.goalLocura, unit: "g", color: BAR_COLOR.locura,
    segments: ["-1", "-d4", "-2d4"],
    onMinus: () => commit({ locura: c.locura - BAR_STEP.locura }),
    onPlus: () => commit({ locura: c.locura + BAR_STEP.locura }),
    onDelta: (n) => commit({ locura: c.locura + n }),
    levelUpLabel: "Ungirse (+Físico +Espíritu)",
    onLevelUp: () => commit({ nivelFisico: c.nivelFisico + 1, nivelEspiritu: c.nivelEspiritu + 1, locura: c.locura - d.goalLocura }),
  });

  ui.renderSheetLeft(ui.$(IDS.sheetLeft), c);

  ui.renderPortrait(ui.$(IDS.portrait), c, onPortraitFile, () => setImage(""));

  // HP bar — current vs DYNAMIC max (max scales with current blood). Bulk input.
  // "Dormir" refills current HP to the max allowed by current blood.
  ui.renderBar(ui.$(IDS.hpBar), {
    label: "HP", current: d.effectiveHp, max: d.hp, maxed: false, color: BAR_COLOR.hp,
    onMinus: () => setVitals(d.effectiveHp - BAR_STEP.hp, null),
    onPlus: () => setVitals(d.effectiveHp + BAR_STEP.hp, null),
    onDelta: (n) => setVitals(d.effectiveHp + n, null),
    extra: { label: "💤 Dormir", title: "Rellena HP al máximo permitido por la sangre actual", onClick: () => setVitals(d.hp, null) },
  });

  // Sangre bar — current vs blood capacity. Changing blood re-scales max HP.
  ui.renderBar(ui.$(IDS.bloodBar), {
    label: "Sangre", current: d.effectiveSangre, max: d.sangreDisponible, maxed: false, color: BAR_COLOR.sangre,
    onMinus: () => setVitals(null, d.effectiveSangre - BAR_STEP.sangre),
    onPlus: () => setVitals(null, d.effectiveSangre + BAR_STEP.sangre),
    onDelta: (n) => setVitals(null, d.effectiveSangre + n),
  });

  ui.renderSheetRight(ui.$(IDS.sheetRight), {
    equipment: c.equipment, weapons: c.weapons, derived: d,
    oraciones: c.oraciones, skillsSummary: skillsSummary(c),
  }, {
    onWeight: () => onGoInventory(),
  });
}

// Resolve chosen skills to names/descriptions using the cached catalog.
function skillsSummary(c) {
  const out = [];
  for (const ch of c.skillChoices) {
    const tree = state.catalog[ch.category];
    const node = tree?.nodes.find((n) => n.key === ch.key && n.level === ch.level && n.option === ch.option);
    out.push({ category: ch.category, level: ch.level, name: node?.name || "", description: node?.description || "" });
  }
  return out.sort((a, b) => a.category.localeCompare(b.category) || a.level - b.level);
}

// --- persistence helpers ---

// Build a full UpdateCharacterDto from state + overrides.
function payload(c, ov = {}) {
  const base = {
    name: c.name, paletteName: c.paletteName,
    sangre: c.sangre, raza: c.raza, fe: c.fe,
    nivelFisico: c.nivelFisico, nivelEspiritu: c.nivelEspiritu,
    xpFisico: c.xpFisico, locura: c.locura,
  };
  for (const k of SECONDARY_KEYS) base[k] = c[k];
  return { ...base, ...ov };
}

// Commit an override set (levels/xp/locura/name) and re-render.
async function commit(ov) {
  const c = state.currentCharacter; if (!c) return;
  await run(() => svc.updateCharacter(c.id, payload(c, ov)));
}

// Commit the live stat inputs.
async function saveStats() {
  const c = state.currentCharacter; if (!c) return;
  const stats = ui.readNumberInputs(ui.$(IDS.sheetLeft));
  await run(() => svc.updateCharacter(c.id, payload(c, stats)));
}

async function setVitals(hp, sangre) {
  const c = state.currentCharacter; if (!c) return;
  const body = {
    currentHp: hp == null ? c.derived.effectiveHp : Math.max(0, hp),
    currentSangre: sangre == null ? c.derived.effectiveSangre : Math.max(0, sangre),
  };
  await run(() => svc.setVitals(c.id, body));
}

async function setImage(dataUrl) {
  const c = state.currentCharacter; if (!c) return;
  await run(() => svc.setImage(c.id, dataUrl));
}

function onPortraitFile(file) {
  const reader = new FileReader();
  reader.onload = () => setImage(String(reader.result));
  reader.readAsDataURL(file);
}

// Run a service call, store result, re-render. Central error funnel.
async function run(fn) {
  try {
    state.currentCharacter = await fn();
    render();
  } catch (err) { ui.flashError(err.message); }
}
