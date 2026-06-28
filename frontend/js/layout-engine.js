/*
 * layout-engine.js
 * 2-column drag-dashboard layout manager for the sheet view.
 * Panels live in two flex-columns (left / right). State serialises to JSON
 * and is persisted per-character in the backend (Character.LayoutConfig).
 *
 * Panel IDs (= data-panel attribute on .dash-panel elements):
 *   identity, bars, vitals, stats  →  left column by default
 *   gear                           →  right column by default
 *   (portrait is now embedded inside the identity panel)
 */

export const PANEL_IDS = ["identity", "bars", "vitals", "stats", "gear"];

const DEFAULTS = {
  left:  ["identity", "stats"],
  right: ["vitals", "bars", "gear"],
};

export class LayoutEngine {
  constructor() {
    this.layout = { left: DEFAULTS.left.slice(), right: DEFAULTS.right.slice() };
  }

  // Load saved JSON. Falls back to defaults if missing, invalid, or panel list
  // doesn't match the current PANEL_IDS set (handles schema additions cleanly).
  load(json) {
    if (!json) return;
    try {
      const p = JSON.parse(json);
      const all = [].concat(p.left || [], p.right || []);
      const valid = PANEL_IDS.length === all.length && PANEL_IDS.every(function(id) { return all.indexOf(id) !== -1; });
      if (valid) { this.layout = { left: p.left.slice(), right: p.right.slice() }; }
    } catch (_) {}   // malformed JSON silently falls back to DEFAULTS
  }

  // Move DOM panels into the correct columns in the correct order.
  apply() {
    var leftCol  = document.getElementById("dash-col-left");
    var rightCol = document.getElementById("dash-col-right");
    if (!leftCol || !rightCol) return;

    for (var i = 0; i < this.layout.left.length; i++) {
      var el = document.getElementById("dash-" + this.layout.left[i]);
      if (el) leftCol.appendChild(el);
    }
    for (var j = 0; j < this.layout.right.length; j++) {
      var el2 = document.getElementById("dash-" + this.layout.right[j]);
      if (el2) rightCol.appendChild(el2);
    }
  }

  // Sync state from the current DOM order (call after user finishes a drop).
  syncFromDOM() {
    var leftCol  = document.getElementById("dash-col-left");
    var rightCol = document.getElementById("dash-col-right");
    if (!leftCol || !rightCol) return;
    this.layout.left  = Array.prototype.map.call(leftCol.querySelectorAll(".dash-panel"),  function(p) { return p.dataset.panel; }).filter(Boolean);
    this.layout.right = Array.prototype.map.call(rightCol.querySelectorAll(".dash-panel"), function(p) { return p.dataset.panel; }).filter(Boolean);
  }

  serialize() {
    return JSON.stringify(this.layout);
  }

  reset() {
    this.layout = { left: DEFAULTS.left.slice(), right: DEFAULTS.right.slice() };
  }

  // After each drop, check that every known panel is inside a column.
  // Any panel found outside (e.g. moved to document.body due to ghost-target bug)
  // is appended to the right column so it is never permanently lost.
  recover() {
    var rightCol = document.getElementById("dash-col-right");
    if (!rightCol) return;
    var recovered = false;
    for (var i = 0; i < PANEL_IDS.length; i++) {
      var el = document.getElementById("dash-" + PANEL_IDS[i]);
      if (!el) continue;
      if (!el.closest("#dash-col-left, #dash-col-right")) {
        rightCol.appendChild(el);
        recovered = true;
      }
    }
    if (recovered) this.syncFromDOM();
  }
}

export const layoutEngine = new LayoutEngine();
