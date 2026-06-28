/*
 * app.js
 * BOOTSTRAP + ROUTER for the "Al Frente del Carro" sheet. Wires the nav,
 * initializes every view module, fires the intro animation, and switches
 * sections — re-rendering the target view from the shared state. Only
 * module that knows about all views; views stay independent and navigate
 * back through the hooks supplied here.
 */
import { state, CLASSES, VIEWS } from "./store.js";
import * as ui from "./dom-utils.js";
import * as players from "./views/players-view.js";
import * as characters from "./views/character-view.js";
import * as sheet from "./views/sheet-view.js";
import * as inventory from "./views/inventory-view.js";
import * as skills from "./views/skills-view.js";
import * as map from "./views/map-view.js";
import * as rules from "./views/rules-view.js";
import * as settings from "./settings.js";

// Dim nav buttons that require state not yet available.
function updateNav() {
  const needsPlayer = [VIEWS.CHARACTER, VIEWS.MAP];
  const needsChar   = [VIEWS.SHEET, VIEWS.INVENTORY, VIEWS.SKILLS];
  document.querySelectorAll(`.${CLASSES.navBtn}`).forEach((btn) => {
    const v = btn.dataset.view;
    const locked = (needsPlayer.includes(v) && !state.currentPlayer)
                || (needsChar.includes(v)   && !state.currentCharacter);
    btn.disabled = locked;
  });
}

function goto(view) {
  map.stopPoll();   // cancel any running poll; map.render() restarts it if view === MAP
  const needsChar = [VIEWS.SHEET, VIEWS.INVENTORY, VIEWS.SKILLS];
  if (needsChar.includes(view) && !state.currentCharacter) {
    ui.flashError("Elige un personaje primero.");
    view = state.currentPlayer ? VIEWS.CHARACTER : VIEWS.PLAYERS;
  }
  // The shared map belongs to a caravan (player), not a single character.
  if (view === VIEWS.MAP && !state.currentPlayer) {
    ui.flashError("Elige una caravana primero.");
    view = VIEWS.PLAYERS;
  }

  state.activeView = view;
  ui.showView(view);
  updateNav();

  if (view === VIEWS.CHARACTER) characters.refresh();
  if (view === VIEWS.SHEET) sheet.render();
  if (view === VIEWS.INVENTORY) inventory.render();
  if (view === VIEWS.SKILLS) enterSkills();
  if (view === VIEWS.MAP) map.render();
  if (view === VIEWS.RULES) rules.render();
}

// Skills view: refresh the catalog (keys may have changed in the Hoja) then render.
async function enterSkills() {
  await skills.loadCatalog(state.currentCharacter);
  skills.render();
}

function wireNav() {
  const app = document.getElementById("app");
  const closeDrawer = () => app.classList.remove("nav-open");

  document.querySelectorAll(`.${CLASSES.navBtn}`).forEach((btn) => {
    btn.addEventListener("click", () => { goto(btn.dataset.view); closeDrawer(); });
  });

  // Mobile drawer: floating toggle + scrim to close.
  document.getElementById("nav-toggle").addEventListener("click", () => app.classList.toggle("nav-open"));
  document.getElementById("nav-scrim").addEventListener("click", closeDrawer);
}

async function main() {
  settings.init();          // applies saved palette + sidebar side
  ui.playIntro();
  wireNav();

  players.init({ onPlayerSelected: goto, onNavUpdate: updateNav });
  characters.init({ onCharacterSelected: goto, onNavUpdate: updateNav });
  sheet.init({ onGoInventory: () => goto(VIEWS.INVENTORY) });
  inventory.init();
  skills.init();
  map.init();
  rules.init();

  await players.refresh();
  goto(VIEWS.PLAYERS);
}

document.addEventListener("DOMContentLoaded", main);
