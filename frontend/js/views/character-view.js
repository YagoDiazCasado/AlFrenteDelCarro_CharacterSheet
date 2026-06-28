/*
 * character-view.js
 * Controller for the Characters <section> of the selected player.
 * Lists characters and creates them with their origin (sangre/raza/fe)
 * and palette. Selecting a character loads the full sheet, applies its
 * palette and routes to the Sheet view. Orchestration only.
 */
import { state, IDS, VIEWS, SANGRE, RAZA, FE, PALETTES } from "../store.js";
import * as svc from "../service.js";
import * as ui from "../dom-utils.js";
import * as skills from "./skills-view.js";

let onCharacterSelected = () => {};
let onNavUpdate = () => {};

export function init(hooks = {}) {
  onCharacterSelected = hooks.onCharacterSelected || onCharacterSelected;
  onNavUpdate = hooks.onNavUpdate || onNavUpdate;

  // Character search filter
  const searchEl = ui.$("char-search");
  if (searchEl) {
    searchEl.addEventListener("input", () => {
      const q = searchEl.value.trim().toLowerCase();
      const list = ui.$(IDS.characterList);
      const cards = list ? Array.from(list.children) : [];
      let lastMatch = null, matchCount = 0;
      for (const c of cards) {
        const name = c.dataset.name || "";
        const show = !q || name.includes(q);
        c.style.display = show ? "" : "none";
        if (show && q) { lastMatch = c; matchCount++; }
      }
      if (matchCount === 1 && lastMatch) {
        lastMatch.scrollIntoView({ behavior: "smooth", block: "center" });
        lastMatch.classList.add("card--found");
        setTimeout(() => lastMatch.classList.remove("card--found"), 1400);
      }
    });
  }

  // Populate the create-form selectors from the store vocabularies.
  ui.fillSelect(ui.$(IDS.characterSangreSelect), SANGRE, "Zeta");
  ui.fillSelect(ui.$(IDS.characterRazaSelect), RAZA, "Oro");
  ui.fillSelect(ui.$(IDS.characterFeSelect), FE, "Zefir");
  ui.fillSelect(ui.$(IDS.characterPaletteSelect), Object.keys(PALETTES), "default");
  ui.fillSelect(ui.$(IDS.enemyRazaSelect), RAZA, "Oro");

  // Random enemy: only Level + Race; the server rolls everything else.
  ui.$(IDS.enemyForm).addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.currentPlayer) return ui.flashError("Elige una caravana primero.");
    try {
      await svc.generateEnemy(state.currentPlayer.id, {
        level: Number(ui.$(IDS.enemyLevelInput).value) || 1,
        raza: ui.$(IDS.enemyRazaSelect).value,
      });
      await refresh();
    } catch (err) { ui.flashError(err.message); }
  });

  ui.$(IDS.characterForm).addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.currentPlayer) return ui.flashError("Elige una caravana primero.");
    const payload = {
      playerId: state.currentPlayer.id,
      name: ui.$(IDS.characterNameInput).value.trim(),
      sangre: ui.$(IDS.characterSangreSelect).value,
      raza: ui.$(IDS.characterRazaSelect).value,
      fe: ui.$(IDS.characterFeSelect).value,
      paletteName: ui.$(IDS.characterPaletteSelect).value,
    };
    if (!payload.name) return;
    try {
      await svc.createCharacter(payload);
      ui.$(IDS.characterNameInput).value = "";
      await refresh();
    } catch (err) { ui.flashError(err.message); }
  });
}

export async function refresh() {
  if (!state.currentPlayer) return;
  try {
    state.characters = await svc.getPlayerCharacters(state.currentPlayer.id);
    const sub = ui.$(IDS.playerSubtitle);
    if (sub) sub.textContent = state.currentPlayer.name;
    ui.renderCardList(ui.$(IDS.characterList), state.characters, {
      label: (c) => `${c.name}  ·  Fís ${c.nivelFisico} / Esp ${c.nivelEspiritu}  ·  ${c.raza}`,
      selectedId: state.currentCharacter?.id,
      emptyText: "Sin personajes todavía.",
      onSelect: select,
      isProtected: (c) => c.isProtected,
      actions: (c) => [
        { label: "Clonar", title: "Duplicar este personaje", onClick: () => cloneChar(c) },
        { label: c.isProtected ? "🛡️ Jugador" : "Proteger", cls: c.isProtected ? "" : "mini--off",
          title: c.isProtected ? "Quitar protección" : "Marcar como Jugador (evita borrado accidental)", onClick: () => toggleProtect(c) },
        { label: "✕", cls: "del", disabled: c.isProtected,
          title: c.isProtected ? "Protegido — no se puede borrar" : "Borrar personaje", onClick: () => removeChar(c) },
      ],
    });
  } catch (err) { ui.flashError(err.message); }
}

async function cloneChar(c) {
  try { await svc.cloneCharacter(c.id); await refresh(); }
  catch (err) { ui.flashError(err.message); }
}

async function toggleProtect(c) {
  try {
    const updated = await svc.setProtect(c.id, !c.isProtected);
    if (state.currentCharacter?.id === c.id) state.currentCharacter = updated;
    await refresh();
  } catch (err) { ui.flashError(err.message); }
}

async function removeChar(c) {
  if (c.isProtected) return ui.flashError("Personaje protegido. Quita la protección para borrarlo.");
  if (!confirm(`¿Borrar "${c.name}"? No se puede deshacer.`)) return;
  try {
    await svc.deleteCharacter(c.id);
    if (state.currentCharacter?.id === c.id) { state.currentCharacter = null; onNavUpdate(); }
    await refresh();
  } catch (err) { ui.flashError(err.message); }
}

async function select(character) {
  try {
    state.currentCharacter = await svc.getCharacter(character.id);
    // Visual theme/accent are global (Settings); not per-character anymore.
    // Preload the global skill catalog so the Hoja can resolve skill names.
    await skills.loadCatalog(state.currentCharacter);
    onCharacterSelected(VIEWS.SHEET);
  } catch (err) { ui.flashError(err.message); }
}
