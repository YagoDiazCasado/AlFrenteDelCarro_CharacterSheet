/*
 * useSettings.js — global UI settings, ported from frontend/js/settings.js.
 * Theme -> <html data-theme>, palette -> --accent vars on <html>, sidebar
 * side -> #app.sidebar-right. Persists to localStorage, applies on load.
 */
import { useCallback, useEffect, useState } from "react";
import { SETTINGS, THEMES, PALETTES } from "./constants.js";

function applyTheme(theme) {
  if (!THEMES[theme]) theme = "notebook";
  document.documentElement.dataset.theme = theme;
}
function applyPalette(name) {
  const palette = PALETTES[name] || PALETTES.default;
  for (const [prop, val] of Object.entries(palette)) {
    document.documentElement.style.setProperty(prop, val);
  }
}

export function useSettings() {
  const [theme, setThemeState] = useState(() => localStorage.getItem(SETTINGS.theme) || "notebook");
  const [palette, setPaletteState] = useState(() => localStorage.getItem(SETTINGS.palette) || "default");
  const [side, setSideState] = useState(() => localStorage.getItem(SETTINGS.side) || "left");

  useEffect(() => { applyTheme(theme); localStorage.setItem(SETTINGS.theme, theme); }, [theme]);
  useEffect(() => { applyPalette(palette); localStorage.setItem(SETTINGS.palette, palette); }, [palette]);
  useEffect(() => { localStorage.setItem(SETTINGS.side, side); }, [side]);

  const toggleSide = useCallback(() => setSideState((s) => (s === "right" ? "left" : "right")), []);
  return { theme, palette, side, setTheme: setThemeState, setPalette: setPaletteState, toggleSide };
}
