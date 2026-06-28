/*
 * players-view.js
 * Controller for the Players <section>. Orchestrates only:
 * service (network) -> store.state (data) -> dom-utils (render).
 * Selecting a player loads its characters and advances to the
 * character view. No fetch internals, no DOM internals here.
 */
import { state, IDS, VIEWS } from "../store.js";
import * as svc from "../service.js";
import * as ui from "../dom-utils.js";

let onPlayerSelected = () => {};
let onNavUpdate = () => {};

export function init(hooks = {}) {
  onPlayerSelected = hooks.onPlayerSelected || onPlayerSelected;
  onNavUpdate = hooks.onNavUpdate || onNavUpdate;
  ui.$(IDS.playerForm).addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = ui.$(IDS.playerNameInput);
    const name = input.value.trim();
    if (!name) return;
    try {
      await svc.createPlayer(name);
      input.value = "";
      await refresh();
    } catch (err) { ui.flashError(err.message); }
  });
}

export async function refresh() {
  try {
    state.players = await svc.getPlayers();
    ui.renderCardList(ui.$(IDS.playerList), state.players, {
      label: (p) => `${p.name}  ·  ${p.characterCount} hojas`,
      selectedId: state.currentPlayer?.id,
      emptyText: "Sin caravanas. Crea una para empezar.",
      onSelect: select,
      actions: (p) => [
        { label: "✕", cls: "del", title: `Borrar caravana "${p.name}" y todos sus personajes`, onClick: () => removePlayer(p) },
      ],
    });
  } catch (err) { ui.flashError(err.message); }
}

async function removePlayer(p) {
  if (!confirm(`¿Borrar la caravana "${p.name}"?\nSe eliminarán todos sus personajes, mapas e inventario. No se puede deshacer.`)) return;
  try {
    await svc.deletePlayer(p.id);
    if (state.currentPlayer?.id === p.id) {
      state.currentPlayer = null;
      state.currentCharacter = null;
      onNavUpdate();
    }
    await refresh();
  } catch (err) { ui.flashError(err.message); }
}

async function select(player) {
  state.currentPlayer = player;
  try {
    state.characters = await svc.getPlayerCharacters(player.id);
    state.currentCharacter = null;
    onPlayerSelected(VIEWS.CHARACTER);
  } catch (err) { ui.flashError(err.message); }
}
