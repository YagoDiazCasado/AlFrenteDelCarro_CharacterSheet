/*
 * drag-manager.js
 * Premium drag-and-drop for the sheet dashboard panels.
 * Mouse + touch. Ghost follows cursor; FLIP animation on drop.
 *
 * Drop modes (determined by cursor position within target panel):
 *   swap  — cursor in middle 40% of target → panels exchange positions
 *   push  — cursor in top/bottom 30%      → panel inserts before / after
 *
 * Live placeholder: during push-mode drag a dashed ghost panel is inserted
 * at the drop position so adjacent panels visually shift aside (FLIP).
 *
 * Collapse: .panel-toggle inside .drag-handle toggles .dash-panel--collapsed.
 *
 * Saves layout to backend (debounced 800 ms) after each successful drop.
 */
import { layoutEngine } from "./layout-engine.js";
import * as svc from "./service.js";
import { state } from "./store.js";
import * as ui from "./dom-utils.js";

var drag          = null;   // { panel, ghost, ox, oy }
var placeholder   = null;   // live dashed-border placeholder div
var lastTargetKey = null;   // avoids re-FLIPping when target unchanged
var saveTimer     = null;
var docListened   = false;

// ─── public API ────────────────────────────────────────────────────────────

export function init() {
  if (docListened) return;
  docListened = true;
  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("mouseup",   onMouseUp);
  document.addEventListener("touchmove", onTouchMove, { passive: false });
  document.addEventListener("touchend",  onTouchEnd,  { passive: false });
}

export function attachPanel(panel) {
  if (!panel || panel.dataset.dragWired) return;
  panel.dataset.dragWired = "1";
  var handle = panel.querySelector(".drag-handle");
  if (!handle) return;

  // Collapse toggle — must not start a drag
  var toggle = handle.querySelector(".panel-toggle");
  if (toggle) {
    toggle.addEventListener("mousedown",  function(e) { e.stopPropagation(); });
    toggle.addEventListener("touchstart", function(e) { e.stopPropagation(); }, { passive: true });
    toggle.addEventListener("click", function(e) {
      e.stopPropagation();
      panel.classList.toggle("dash-panel--collapsed");
    });
  }

  handle.addEventListener("mousedown", function(e) {
    if (e.button !== 0) return;
    if (e.target.closest("button, input, select, a, textarea")) return;
    e.preventDefault();
    startDrag(panel, e.clientX, e.clientY);
  });

  handle.addEventListener("touchstart", function(e) {
    if (e.target.closest("button, input, select, a, textarea")) return;
    e.preventDefault();
    var t = e.touches[0];
    startDrag(panel, t.clientX, t.clientY);
  }, { passive: false });
}

// ─── drag lifecycle ─────────────────────────────────────────────────────────

function startDrag(panel, cx, cy) {
  var rect = panel.getBoundingClientRect();
  var ghost = panel.cloneNode(true);
  ghost.removeAttribute("id");
  ghost.classList.add("drag-ghost");
  ghost.style.cssText = [
    "position:fixed", "pointer-events:none", "z-index:9999",
    "width:" + rect.width + "px", "margin:0",
    "left:" + rect.left + "px", "top:" + rect.top + "px",
  ].join(";");
  document.body.appendChild(ghost);
  panel.classList.add("dash-panel--dragging");
  lastTargetKey = null;
  drag = { panel: panel, ghost: ghost, ox: cx - rect.left, oy: cy - rect.top, startX: cx, startY: cy, moved: false };
}

function moveGhost(cx, cy) {
  if (!drag) return;
  if (!drag.moved) {
    var dx = Math.abs(cx - drag.startX), dy = Math.abs(cy - drag.startY);
    if (dx < 6 && dy < 6) return;  // haven't crossed threshold yet
    drag.moved = true;
  }
  drag.ghost.style.left = (cx - drag.ox) + "px";
  drag.ghost.style.top  = (cy - drag.oy) + "px";
}

function cancelDrag() {
  if (!drag) return;
  drag.panel.classList.remove("dash-panel--dragging");
  drag.ghost.remove();
  clearHighlights();
  removePlaceholder();
  cancelLiveFlips();
  drag = null;
}

// ─── helpers ────────────────────────────────────────────────────────────────

function realPanels() {
  // Exclude the drag-ghost: it's a cloned .dash-panel appended to body and can
  // accidentally be picked as a drop target, moving the real panel to document.body.
  return Array.prototype.slice.call(document.querySelectorAll(
    ".dash-panel:not(.drag-ghost):not(.dash-panel--dragging):not(.dash-panel--placeholder)"
  ));
}

function snapRects(panels) {
  return panels.map(function(p) { return p.getBoundingClientRect(); });
}

function getDropTarget(cx, cy) {
  var panels = realPanels();
  var best = null; var bestDist = Infinity;
  for (var i = 0; i < panels.length; i++) {
    var r = panels[i].getBoundingClientRect();
    if (cx < r.left - 60 || cx > r.right + 60) continue;
    var cy2  = r.top + r.height / 2;
    var dist = Math.abs(cy - cy2);
    if (dist < bestDist) {
      bestDist = dist;
      var relY = r.height > 0 ? (cy - r.top) / r.height : 0.5;
      var mode = (relY > 0.30 && relY < 0.70) ? "swap" : (cy < cy2 ? "before" : "after");
      best = { el: panels[i], mode: mode };
    }
  }
  return best;
}

function clearHighlights() {
  document.querySelectorAll(".drop-before,.drop-after,.drop-swap").forEach(function(el) {
    el.classList.remove("drop-before", "drop-after", "drop-swap");
  });
}

function ensurePlaceholder() {
  if (!placeholder) {
    placeholder = document.createElement("div");
    placeholder.className = "dash-panel dash-panel--placeholder";
    placeholder.setAttribute("aria-hidden", "true");
    placeholder.setAttribute("data-panel", "placeholder");
  }
}

function removePlaceholder() {
  if (placeholder && placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
  lastTargetKey = null;
}

function cancelLiveFlips() {
  realPanels().forEach(function(p) { p.style.transition = ""; p.style.transform = ""; });
}

// ─── live drop preview (push-shift FLIP) ─────────────────────────────────

function updateLiveDrop(cx, cy) {
  if (!drag || !drag.moved) return;
  var t = getDropTarget(cx, cy);
  clearHighlights();

  if (!t) { removePlaceholder(); return; }

  if (t.mode === "swap") {
    removePlaceholder();
    t.el.classList.add("drop-swap");
    lastTargetKey = "swap:" + (t.el.dataset.panel || "");
    return;
  }

  var key = t.mode + ":" + (t.el.dataset.panel || "");
  if (key === lastTargetKey) return;   // no change → skip FLIP
  lastTargetKey = key;

  ensurePlaceholder();
  placeholder.style.height = drag.panel.getBoundingClientRect().height + "px";

  var panels = realPanels();
  var rects1 = snapRects(panels);

  var ref = t.mode === "before" ? t.el : t.el.nextSibling;
  if (placeholder.nextSibling !== ref || placeholder.parentNode !== t.el.parentNode) {
    t.el.parentNode.insertBefore(placeholder, ref || null);
  }

  var rects2 = snapRects(panels);

  // FLIP: panels animate from old positions to new
  panels.forEach(function(p, i) {
    var dy = rects1[i].top - rects2[i].top;
    if (Math.abs(dy) < 0.5) return;
    p.style.transition = "none";
    p.style.transform  = "translateY(" + dy + "px)";
    requestAnimationFrame(function() {
      requestAnimationFrame(function() {
        p.style.transition = "transform 200ms ease";
        p.style.transform  = "";
        p.addEventListener("transitionend", function cb() {
          p.removeEventListener("transitionend", cb);
          p.style.transition = "";
          p.style.transform  = "";
        });
      });
    });
  });
}

// ─── commit drop ────────────────────────────────────────────────────────────

function commitDrop(cx, cy) {
  if (!drag) return;
  if (!drag.moved) { cancelDrag(); return; }   // click without drag → restore, no layout change
  var t = getDropTarget(cx, cy);
  clearHighlights();
  cancelLiveFlips();
  removePlaceholder();   // remove placeholder; panels snap to natural positions

  var leftCol  = document.getElementById("dash-col-left");
  var rightCol = document.getElementById("dash-col-right");
  var targetCol = null;
  if (leftCol && rightCol) {
    targetCol = (cx <= leftCol.getBoundingClientRect().right) ? leftCol : rightCol;
  }

  // Snapshot BEFORE real DOM change — exclude ghost (not in a column) and placeholder (already removed).
  var all       = Array.prototype.slice.call(document.querySelectorAll(".dash-panel:not(.drag-ghost):not(.dash-panel--placeholder)"));
  var snapFirst = all.map(function(p) { return { el: p, r: p.getBoundingClientRect() }; });

  var panel = drag.panel;

  if (t) {
    if (t.mode === "swap") {
      // Exchange positions using a temporary anchor
      var targetNext   = t.el.nextSibling;
      var targetParent = t.el.parentNode;
      var sourceNext   = panel.nextSibling;
      var sourceParent = panel.parentNode;

      if (targetNext === panel) {
        targetParent.insertBefore(panel, t.el);
      } else if (sourceNext === t.el) {
        sourceParent.insertBefore(t.el, panel);
      } else {
        var anchor = document.createElement("div");
        sourceParent.insertBefore(anchor, panel);
        targetParent.insertBefore(panel, t.el);
        sourceParent.insertBefore(t.el, anchor);
        sourceParent.removeChild(anchor);
      }
    } else if (t.mode === "before") {
      t.el.parentNode.insertBefore(panel, t.el);
    } else {
      t.el.parentNode.insertBefore(panel, t.el.nextSibling);
    }
  } else if (targetCol) {
    targetCol.appendChild(panel);
  }

  panel.classList.remove("dash-panel--dragging");
  drag.ghost.remove();
  drag = null;

  // FLIP: animate all panels from pre-drop to post-drop positions
  var snapLast = all.map(function(p) { return p.getBoundingClientRect(); });
  all.forEach(function(p, i) {
    var dx = snapFirst[i].r.left - snapLast[i].left;
    var dy = snapFirst[i].r.top  - snapLast[i].top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    p.style.transition = "none";
    p.style.transform  = "translate(" + dx + "px," + dy + "px)";
    requestAnimationFrame(function() {
      requestAnimationFrame(function() {
        p.style.transition = "transform 320ms cubic-bezier(0.2,0,0,1)";
        p.style.transform  = "";
        p.addEventListener("transitionend", function cb() {
          p.removeEventListener("transitionend", cb);
          p.style.transition = "";
          p.style.transform  = "";
        });
      });
    });
  });

  layoutEngine.syncFromDOM();
  layoutEngine.recover();   // ensure no panel escaped the columns
  scheduleSave();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function() {
    var c = state.currentCharacter;
    if (!c) return;
    svc.setLayout(c.id, layoutEngine.serialize())
      .catch(function(err) { ui.flashError("Layout no guardado: " + err.message); });
  }, 800);
}

// ─── event handlers ─────────────────────────────────────────────────────────

function onMouseMove(e) {
  if (!drag) return;
  moveGhost(e.clientX, e.clientY);
  updateLiveDrop(e.clientX, e.clientY);
}

function onMouseUp(e) {
  if (!drag) return;
  commitDrop(e.clientX, e.clientY);
}

function onTouchMove(e) {
  if (!drag) return;
  e.preventDefault();
  var t = e.touches[0];
  moveGhost(t.clientX, t.clientY);
  updateLiveDrop(t.clientX, t.clientY);
}

function onTouchEnd(e) {
  if (!drag) return;
  var t = e.changedTouches[0];
  if (!t) { cancelDrag(); return; }
  commitDrop(t.clientX, t.clientY);
}
