/*
 * layout.js — dashboard panel layout, ported from layout-engine.js.
 * Two columns of panels; state is {left:[], right:[]} of panel ids,
 * persisted per character in Character.LayoutConfig (JSON).
 */
export const PANEL_IDS = ["identity", "bars", "vitals", "stats", "gear"];
const DEFAULTS = { left: ["identity", "stats"], right: ["vitals", "bars", "gear"] };

export function loadLayout(json) {
  if (json) {
    try {
      const p = JSON.parse(json);
      const all = [].concat(p.left || [], p.right || []);
      const valid = PANEL_IDS.length === all.length && PANEL_IDS.every((id) => all.includes(id));
      if (valid) return { left: p.left.slice(), right: p.right.slice() };
    } catch { /* fall through to defaults */ }
  }
  return { left: DEFAULTS.left.slice(), right: DEFAULTS.right.slice() };
}

export const serializeLayout = (layout) => JSON.stringify(layout);

// Move `panelId` to `col` ("left"|"right") just before `beforeId` (or to the
// column end if beforeId is null). Returns a new layout; panels are never lost.
export function movePanel(layout, panelId, col, beforeId) {
  const left = layout.left.filter((id) => id !== panelId);
  const right = layout.right.filter((id) => id !== panelId);
  const next = { left, right };
  const target = next[col];
  const idx = beforeId ? target.indexOf(beforeId) : -1;
  if (idx >= 0) target.splice(idx, 0, panelId);
  else target.push(panelId);
  return next;
}
