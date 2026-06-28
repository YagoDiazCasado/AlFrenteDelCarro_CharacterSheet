/*
 * skills-view.js
 * Controller for the Skill Trees view: 3 side-by-side panels (Raza /
 * Sangre / Fe). Node definitions are GLOBAL (shared by all characters of
 * the same key); each character only stores its pick per level. Spirit
 * level unlocks the next slot across all 3 trees. Changing Fe preserves
 * old faith picks (shown as history) and continues new picks from the next
 * free level. Includes a DM catalog editor. Orchestration only.
 */
import { state, IDS, TREE_CATEGORIES, FE, TREE_KEY_FIELD, MAX_TREE_LEVEL, SECONDARY_KEYS } from "../store.js";
import * as svc from "../service.js";
import * as ui from "../dom-utils.js";

export function init() {
  ui.fillSelect(ui.$(IDS.skillFaithSelect), FE);
  ui.fillSelect(ui.$(IDS.catalogCatSelect), TREE_CATEGORIES);
  ui.fillSelect(ui.$(IDS.catalogOptionSelect), ["A", "B"]);

  // Change faith: persist new Fe, reload its catalog, re-render. Old picks
  // are preserved server-side (their Key was stored at choose time).
  ui.$(IDS.skillFaithSelect).addEventListener("change", async () => {
    const c = state.currentCharacter; if (!c) return;
    await run(() => svc.updateCharacter(c.id, fullCharPayload(c, { fe: ui.$(IDS.skillFaithSelect).value })));
    await loadCatalog(state.currentCharacter);
    render();
  });

  // DM catalog editor: define a node for the current character's key.
  ui.$(IDS.catalogForm).addEventListener("submit", async (e) => {
    e.preventDefault();
    const c = state.currentCharacter; if (!c) return ui.flashError("Elige un personaje primero.");
    const category = ui.$(IDS.catalogCatSelect).value;
    const key = c[TREE_KEY_FIELD[category]];
    try {
      await svc.upsertCatalog({
        category, key,
        level: Number(ui.$(IDS.catalogLevelInput).value) || 1,
        option: ui.$(IDS.catalogOptionSelect).value,
        name: ui.$(IDS.catalogNameInput).value.trim(),
        description: ui.$(IDS.catalogDescInput).value.trim(),
      });
      ui.$(IDS.catalogNameInput).value = ""; ui.$(IDS.catalogDescInput).value = "";
      await loadCatalog(c);
      render();
    } catch (err) { ui.flashError(err.message); }
  });

  // Prayers config (moved here from the Hoja).
  ui.$(IDS.skillOracionForm).addEventListener("submit", async (e) => {
    e.preventDefault();
    const c = state.currentCharacter; if (!c) return ui.flashError("Elige un personaje primero.");
    const name = ui.$(IDS.skillOracionNameInput).value.trim();
    if (!name) return;
    await run(() => svc.addOracion(c.id, { name, efecto: ui.$(IDS.skillOracionEfectoInput).value.trim() }));
    ui.$(IDS.skillOracionNameInput).value = ""; ui.$(IDS.skillOracionEfectoInput).value = "";
  });
}

// Fetch the 3 global trees for the character's current keys into state.catalog.
export async function loadCatalog(c) {
  if (!c) return;
  try {
    await Promise.all(TREE_CATEGORIES.map(async (category) => {
      const key = c[TREE_KEY_FIELD[category]];
      const nodes = await svc.getCatalog(category, key);
      state.catalog[category] = { key, nodes };
    }));
  } catch (err) { ui.flashError(err.message); }
}

export function render() {
  const c = state.currentCharacter;
  if (!c) return;
  ui.$(IDS.skillFaithSelect).value = c.fe;

  const slots = Math.min(c.nivelEspiritu, MAX_TREE_LEVEL);
  const trees = TREE_CATEGORIES.map((category) => ({
    category,
    key: c[TREE_KEY_FIELD[category]],
    nodes: state.catalog[category]?.nodes || [],
  }));

  // Mutually exclusive levels: one pick total per level across all trees.
  ui.renderSkillPanels(ui.$(IDS.skillPanels), {
    trees,
    choices: c.skillChoices,
    made: c.skillChoices.length,
    slots,
  }, {
    onChoose: (category, option) => run(() => svc.chooseSkill(c.id, category, option)),
    onUndo: () => run(() => svc.undoSkill(c.id)),
  });

  // Prayers list (config lives here).
  ui.$(IDS.skillOracionCount).textContent = c.derived ? `(máx ${ui.fmt(c.derived.oracionesMax)})` : "";
  ui.renderList(ui.$(IDS.skillOracionList), c.oraciones,
    (o) => `<strong>${o.name}</strong> <span class="muted">${o.efecto || ""}</span>`,
    (id) => run(() => svc.deleteOracion(c.id, id)));
}

// Build a full UpdateCharacterDto from the character + overrides (used for
// the faith change so we don't clobber other fields).
function fullCharPayload(c, ov = {}) {
  const base = {
    name: c.name, paletteName: c.paletteName, sangre: c.sangre, raza: c.raza, fe: c.fe,
    nivelFisico: c.nivelFisico, nivelEspiritu: c.nivelEspiritu, xpFisico: c.xpFisico, locura: c.locura,
  };
  for (const k of SECONDARY_KEYS) base[k] = c[k];
  return { ...base, ...ov };
}

async function run(fn) {
  try {
    state.currentCharacter = await fn();
    render();
  } catch (err) { ui.flashError(err.message); }
}
