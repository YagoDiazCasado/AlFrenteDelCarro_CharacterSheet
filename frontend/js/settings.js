/*
 * settings.js
 * Global UI settings: visual THEME, accent PALETTE, and sidebar side.
 * Theme sets <html data-theme> (full visual style via CSS). Palette tints
 * only the accent over the theme. All persist to localStorage and apply on
 * load. Mounts the settings dropdown (open/close + controls).
 */
import { IDS, SETTINGS, PALETTES, THEMES } from "./store.js";
import * as ui from "./dom-utils.js";

export function init() {
  const saved = read();
  applyTheme(saved.theme);
  applySide(saved.side);
  ui.applyPalette(saved.palette);

  // Theme selector (id -> label).
  const themeSel = ui.$(IDS.settingsThemeSelect);
  for (const [id, label] of Object.entries(THEMES)) {
    const o = document.createElement("option");
    o.value = id; o.textContent = label;
    if (id === saved.theme) o.selected = true;
    themeSel.appendChild(o);
  }
  themeSel.addEventListener("change", () => { applyTheme(themeSel.value); write({ theme: themeSel.value }); });

  // Accent palette selector.
  const palSel = ui.$(IDS.settingsPaletteSelect);
  ui.fillSelect(palSel, Object.keys(PALETTES), saved.palette);
  palSel.addEventListener("change", () => { ui.applyPalette(palSel.value); write({ palette: palSel.value }); });

  // Sidebar side toggle.
  ui.$(IDS.settingsSideToggle).addEventListener("click", () => {
    const side = read().side === "right" ? "left" : "right";
    applySide(side); write({ side });
  });

  // Open/close the panel. Two triggers: the sidebar button (desktop) and the
  // isolated floating FAB (mobile, outside the nav). Both fold/unfold the panel.
  const panel = ui.$(IDS.settingsPanel);
  const fab = ui.$(IDS.settingsFab);
  const triggers = [ui.$(IDS.settingsBtn), fab];
  const toggle = (e) => {
    e.stopPropagation();
    const open = panel.classList.toggle("is-hidden") === false;
    if (fab) fab.classList.toggle("settings-fab--open", open);
  };
  triggers.forEach((t) => t && t.addEventListener("click", toggle));
  document.addEventListener("click", (e) => {
    if (panel.classList.contains("is-hidden")) return;
    if (panel.contains(e.target) || triggers.some((t) => t && t.contains(e.target))) return;
    panel.classList.add("is-hidden");
    if (fab) fab.classList.remove("settings-fab--open");
  });
}

function applyTheme(theme) {
  if (!THEMES[theme]) {
    localStorage.removeItem(SETTINGS.theme);   // drop stale key so next load uses default
    theme = "notebook";
  }
  document.documentElement.dataset.theme = theme;
}
function applySide(side) {
  ui.$(IDS.app).classList.toggle("sidebar-right", side === "right");
}

function read() {
  return {
    theme: localStorage.getItem(SETTINGS.theme) || "notebook",
    palette: localStorage.getItem(SETTINGS.palette) || "default",
    side: localStorage.getItem(SETTINGS.side) || "left",
  };
}
function write(patch) {
  if (patch.theme != null) localStorage.setItem(SETTINGS.theme, patch.theme);
  if (patch.palette != null) localStorage.setItem(SETTINGS.palette, patch.palette);
  if (patch.side != null) localStorage.setItem(SETTINGS.side, patch.side);
}
