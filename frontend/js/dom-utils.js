/*
 * dom-utils.js
 * PRESENTATION LAYER ONLY. DOM creation/mutation + animations for the
 * "Al Frente del Carro" sheet. Builds the inline Hoja layout (top row,
 * clickable XP/Locura/HP/Sangre bars with level-up, portrait dropzone,
 * stats+derived columns, gear summary), the drag&drop inventory and the
 * 3-panel skill trees. Knows IDS/CLASSES/descriptors from the store.
 * Must NOT make network calls and must NOT own application state — views
 * pass data + callbacks; helpers render.
 */
import {
  IDS, CLASSES, PALETTES, VIEWS,
  STAT_GROUPS, DERIVED_FIELDS, DERIVED_INFO, SECONDARY_KEYS, STAT_INFO, PRIMARY_INFO,
  MAX_STAT_LEVEL, MAX_TREE_LEVEL, diceForLevel,
} from "./store.js";

// --- tiny helpers ---
export const $ = (id) => document.getElementById(id);
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); };
export const fmt = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : 0);
export const pct = (cur, max) => (max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0);

export function el(tag, { cls, text, attrs, on, html } = {}) {
  const node = document.createElement(tag);
  if (cls) node.className = Array.isArray(cls) ? cls.filter(Boolean).join(" ") : cls;
  if (text != null) node.textContent = text;
  if (html != null) node.innerHTML = html;
  if (attrs) for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (on) for (const [evt, fn] of Object.entries(on)) node.addEventListener(evt, fn);
  return node;
}

export function fillSelect(selectEl, options, selected) {
  clear(selectEl);
  for (const opt of options) {
    const o = el("option", { text: opt, attrs: { value: opt } });
    if (opt === selected) o.selected = true;
    selectEl.appendChild(o);
  }
}

// Read all [data-key] number inputs inside a container -> { key: number }.
export function readNumberInputs(container) {
  const out = {};
  container.querySelectorAll("input[data-key]").forEach((inp) => {
    out[inp.dataset.key] = Number(inp.value) || 0;
  });
  return out;
}

// --- view switching ---
const SECTION_BY_VIEW = {
  [VIEWS.PLAYERS]: IDS.sectionPlayers,
  [VIEWS.CHARACTER]: IDS.sectionCharacter,
  [VIEWS.SHEET]: IDS.sectionSheet,
  [VIEWS.INVENTORY]: IDS.sectionInventory,
  [VIEWS.SKILLS]: IDS.sectionSkills,
  [VIEWS.MAP]: IDS.sectionMap,
  [VIEWS.RULES]: IDS.sectionRules,
};

export function showView(view) {
  for (const [v, secId] of Object.entries(SECTION_BY_VIEW)) {
    const sec = $(secId);
    if (!sec) continue;
    const isTarget = v === view;
    sec.classList.toggle(CLASSES.hidden, !isTarget);
    if (isTarget) {
      sec.classList.remove(CLASSES.fadeIn);
      void sec.offsetWidth;
      sec.classList.add(CLASSES.fadeIn);
    }
  }
  document.querySelectorAll(`.${CLASSES.navBtn}`).forEach((btn) => {
    btn.classList.toggle(CLASSES.navBtnActive, btn.dataset.view === view);
  });
}

export function applyPalette(name) {
  const palette = PALETTES[name] || PALETTES.default;
  const root = document.documentElement;
  for (const [prop, val] of Object.entries(palette)) root.style.setProperty(prop, val);
}

// --- generic card list (players / characters) ---
// opts.actions(item) -> [{label, cls, title, onClick}] renders a button row
// under a clickable title (used by characters for clone/protect/delete).
// opts.isProtected(item) -> bool highlights the card as a protected Player.
export function renderCardList(container, items, opts = {}) {
  clear(container);
  if (!items.length) {
    container.appendChild(el("p", { cls: "muted", text: opts.emptyText || "Vacío." }));
    return;
  }
  for (const item of items) {
    const selected = opts.selectedId != null && item.id === opts.selectedId;
    const label = opts.label ? opts.label(item) : String(item.id);
    const protectedOn = opts.isProtected ? opts.isProtected(item) : false;

    if (!opts.actions) {
      container.appendChild(el("button", {
        cls: [CLASSES.card, selected ? CLASSES.cardSelected : ""],
        attrs: { type: "button", "data-name": label.toLowerCase() },
        text: label,
        on: { click: () => opts.onSelect && opts.onSelect(item) },
      }));
      continue;
    }

    const card = el("div", { cls: [CLASSES.card, "card--actions", selected ? CLASSES.cardSelected : "", protectedOn ? "card--protected" : ""], attrs: { "data-name": label.toLowerCase() } });
    const main = el("button", { cls: "card__main", attrs: { type: "button" },
      html: `${protectedOn ? '<span class="card__shield" title="Protegido (Jugador)">🛡️</span>' : ""}${escapeHtml(label)}`,
      on: { click: () => opts.onSelect && opts.onSelect(item) } });
    card.appendChild(main);
    const acts = el("div", { cls: "card__acts" });
    for (const a of opts.actions(item)) {
      if (!a) continue;
      acts.appendChild(el("button", { cls: ["mini", a.cls].filter(Boolean), text: a.label,
        attrs: { type: "button", title: a.title || a.label, ...(a.disabled ? { disabled: "" } : {}) },
        on: { click: (e) => { e.stopPropagation(); a.onClick(); } } }));
    }
    card.appendChild(acts);
    container.appendChild(card);
  }
}

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = String(s);
  return d.innerHTML;
}

/* ===================== SHEET ===================== */

// Compact weight indicator rendered inside the identity panel next to the name.
export function renderWeightBtnInline(container, derived, onWeight) {
  clear(container);
  const d = derived || {};
  const over = (d.pesoInventario ?? 0) > (d.cargaMax ?? 1);
  container.appendChild(el("button", {
    cls: ["weight-btn", "weight-btn--inline", over ? "danger-border" : ""],
    attrs: { type: "button", title: "Ir al Inventario" },
    html: `<span class="muted">⚖</span><span>${fmt(d.pesoInventario)} / ${fmt(d.cargaMax)} kg</span><span class="muted small">→ Inv</span>`,
    on: { click: onWeight },
  }));
}

// Name row only (the portrait sits beside it on mobile, level steppers below).
export function renderSheetTop(container, c, h) {
  clear(container);
  const name = el("input", { cls: "sheet-name", attrs: { value: c.name, title: "Nombre" } });
  name.addEventListener("change", () => h.onName(name.value.trim() || c.name));
  container.appendChild(field("Nombre", name));
}

// Level indicators: Nv Físico + Nv Espíritu steppers.
export function renderSheetLevels(container, c, h) {
  clear(container);
  container.appendChild(stepper("Nv Físico", c.nivelFisico, h.onFisico));
  container.appendChild(stepper("Nv Espíritu", c.nivelEspiritu, h.onEspiritu));
}

function field(label, inputEl) {
  const w = el("label", { cls: "field field--inline" });
  w.appendChild(el("span", { cls: "field__label", text: label }));
  w.appendChild(inputEl);
  return w;
}

function stepper(label, value, onSet) {
  const w = el("div", { cls: "stepper" });
  w.appendChild(el("span", { cls: "field__label", text: label }));
  w.appendChild(el("button", { cls: "step", text: "−", attrs: { type: "button" }, on: { click: () => onSet(value - 1) } }));
  w.appendChild(el("span", { cls: "stepper__val", text: String(value) }));
  w.appendChild(el("button", { cls: "step", text: "+", attrs: { type: "button" }, on: { click: () => onSet(value + 1) } }));
  return w;
}

// Singleton modal for direct bar-value editing (opened by clicking the bar fill).
let _barEditModal = null;
function _barModal() {
  if (_barEditModal) return _barEditModal;
  const scrim = el("div", { cls: ["modal-scrim", "is-hidden"] });
  const dlg   = el("div", { cls: ["modal", "modal--bar", "is-hidden"], attrs: { role: "dialog", "aria-modal": "true" } });
  document.body.appendChild(scrim);
  document.body.appendChild(dlg);
  const close = () => { scrim.classList.add("is-hidden"); dlg.classList.add("is-hidden"); };
  scrim.addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !dlg.classList.contains("is-hidden")) close(); });
  _barEditModal = { scrim, dlg, close };
  return _barEditModal;
}

function openBarEdit(label, current, max, onDelta) {
  const { scrim, dlg, close } = _barModal();
  clear(dlg);
  const head = el("div", { cls: "modal__head" });
  head.appendChild(el("h3", { text: `Editar ${label}` }));
  const closeBtn = el("button", { cls: "modal__close", attrs: { type: "button", title: "Cerrar" }, text: "✕" });
  closeBtn.addEventListener("click", close);
  head.appendChild(closeBtn);
  dlg.appendChild(head);
  const form = el("form", { cls: "modal__form" });
  const lbl = el("label", { cls: "field" });
  lbl.appendChild(el("span", { cls: "field__label", text: `Nuevo valor (0 – ${fmt(max)})` }));
  const inp = el("input", { attrs: { type: "number", step: "1", min: "0", max: String(max), value: String(current) } });
  lbl.appendChild(inp);
  form.appendChild(lbl);
  form.appendChild(el("button", { text: "Guardar", attrs: { type: "submit" } }));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const n = parseInt(inp.value, 10);
    if (Number.isFinite(n)) { close(); const delta = n - current; if (delta !== 0) onDelta(delta); }
  });
  dlg.appendChild(form);
  scrim.classList.remove("is-hidden");
  dlg.classList.remove("is-hidden");
  requestAnimationFrame(() => { inp.focus(); inp.select(); });
}

// THIN colored clickable progress bar, filled relative to max, with a name
// label. opts: { label, current, max, maxed, color, onMinus, onPlus, onDelta,
// segments, levelUpLabel, onLevelUp, unit }
//   onDelta(intN): clicking the bar opens a modal for direct value entry (delta = newVal - current).
//   segments: array of labels (e.g. ["-1","-d4","-2d4"]) shown one per third.
export function renderBar(container, opts) {
  clear(container);
  const maxed = opts.maxed ?? (opts.max > 0 && opts.current >= opts.max);
  const value = `${fmt(opts.current)} / ${fmt(opts.max)}${opts.unit ? " " + opts.unit : ""}`;
  const wrap = el("div", { cls: ["pbar", "pbar--thin", maxed ? CLASSES.barMax : ""], attrs: { title: `${opts.label}: ${value}` } });

  // Name label + current/max.
  wrap.appendChild(el("div", { cls: "pbar__head", html: `<span class="pbar__name">${opts.label}</span><span>${value}</span>` }));

  const row = el("div", { cls: "pbar__row" });
  if (opts.onMinus) row.appendChild(el("button", { cls: "step step--sm", text: "−", attrs: { type: "button", title: `Bajar ${opts.label} en 1` }, on: { click: opts.onMinus } }));
  const bar = el("div", { cls: CLASSES.bar });
  const fill = el("div", { cls: CLASSES.barFill });
  if (opts.color && !maxed) fill.style.background = opts.color;
  // Clicking the bar fill opens the direct-value modal.
  if (opts.onDelta) {
    bar.classList.add("bar--clickable");
    bar.setAttribute("title", `${opts.label}: clic para editar valor`);
    bar.addEventListener("click", () => openBarEdit(opts.label, opts.current, opts.max, opts.onDelta));
  }
  bar.appendChild(fill);
  row.appendChild(bar);
  if (opts.onPlus) row.appendChild(el("button", { cls: "step step--sm", text: "+", attrs: { type: "button", title: `Subir ${opts.label} en 1` }, on: { click: opts.onPlus } }));
  wrap.appendChild(row);

  // Per-third visual indicators (e.g. Madness: -1 | -d4 | -2d4).
  if (opts.segments?.length) {
    const seg = el("div", { cls: "bar-seg" });
    for (const s of opts.segments) seg.appendChild(el("span", { cls: "bar-seg__cell", text: s, attrs: { title: `Tercio: ${s}` } }));
    wrap.appendChild(seg);
  }

  if (maxed && opts.onLevelUp) {
    wrap.appendChild(el("button", { cls: "levelup", text: opts.levelUpLabel || "Subir nivel", attrs: { type: "button" }, on: { click: opts.onLevelUp } }));
  }
  // Optional secondary action (e.g. HP "Dormir").
  if (opts.extra) {
    wrap.appendChild(el("button", { cls: "bar-extra", text: opts.extra.label, attrs: { type: "button", title: opts.extra.title || opts.extra.label }, on: { click: opts.extra.onClick } }));
  }
  container.appendChild(wrap);
  requestAnimationFrame(() => { fill.style.width = `${pct(opts.current, opts.max)}%`; });
}

// Portrait dropzone. DnD listeners attached once (guard via dataset).
export function renderPortrait(container, c, onFile, onClear) {
  if (!container.dataset.wired) {
    container.dataset.wired = "1";
    const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
    ["dragenter", "dragover"].forEach((ev) => container.addEventListener(ev, (e) => { stop(e); container.classList.add(CLASSES.dropOver); }));
    ["dragleave", "dragend"].forEach((ev) => container.addEventListener(ev, (e) => { stop(e); container.classList.remove(CLASSES.dropOver); }));
    container.addEventListener("drop", (e) => {
      stop(e); container.classList.remove(CLASSES.dropOver);
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) onFile(file);
    });
  }
  clear(container);
  if (c.imageData) {
    container.appendChild(el("img", {
      cls: "portrait-img",
      attrs: { src: c.imageData, alt: c.name, title: "Clic para ampliar" },
      on: { click: (e) => { e.stopPropagation(); openPortraitLightbox(c.imageData, c.name); } },
    }));
    container.appendChild(el("button", { cls: "portrait-clear", text: "✕", attrs: { type: "button", title: "Quitar imagen" }, on: { click: onClear } }));
  } else {
    const empty = el("button", {
      cls: "portrait-empty",
      attrs: { type: "button", title: "Clic para elegir imagen · también puedes arrastrar" },
      html: "🖼️<br><span>Clic o arrastra<br>una imagen</span>",
    });
    empty.addEventListener("click", () => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/*";
      inp.addEventListener("change", () => { if (inp.files[0]) onFile(inp.files[0]); });
      inp.click();
    });
    container.appendChild(empty);
  }
}

function openPortraitLightbox(src, alt) {
  const overlay = document.createElement("div");
  overlay.className = "portrait-lightbox";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", alt || "Imagen del personaje");

  const img = document.createElement("img");
  img.src = src;
  img.alt = alt || "";
  img.className = "portrait-lightbox__img";
  overlay.appendChild(img);
  document.body.appendChild(overlay);

  const close = () => {
    overlay.classList.remove("portrait-lightbox--open");
    overlay.addEventListener("transitionend", () => overlay.remove(), { once: true });
    document.removeEventListener("keydown", onKey);
  };

  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);

  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("portrait-lightbox--open")));
}

// --- circular stat widgets (SVG, no libs) ---

const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

// Small die badge (d4..d12) for a stat level. Reused by dials + dot rows.
export function diceBadge(level, extraCls) {
  const die = diceForLevel(level);
  const badge = el("span", { cls: ["die", `die--${die}`, extraCls].filter(Boolean), text: die });
  wireTip(badge, die, `Tirada de estadística (nivel ${fmt(level)})`);
  return badge;
}

// Radial dial: arc proportional to value/maxScale, big number in the center,
// die tier badge below. `dice` (default true) shows the d4..d12 chip.
export function renderDial(value, maxScale, label, sub, tip, dice = true) {
  const r = 26, cx = 32, cy = 32, circ = 2 * Math.PI * r;
  const frac = maxScale > 0 ? Math.max(0, Math.min(1, value / maxScale)) : 0;
  const wrap = el("div", { cls: "dial" });
  const svg = svgEl("svg", { viewBox: "0 0 64 64", class: "dial__svg" });
  svg.appendChild(svgEl("circle", { cx, cy, r, class: "dial__track" }));
  const arc = svgEl("circle", { cx, cy, r, class: "dial__arc",
    transform: `rotate(-90 ${cx} ${cy})`, "stroke-dasharray": circ, "stroke-dashoffset": circ });
  svg.appendChild(arc);
  const num = svgEl("text", { x: cx, y: cy + 5, "text-anchor": "middle", class: "dial__num" });
  num.textContent = fmt(value);
  svg.appendChild(num);
  wrap.appendChild(svg);
  wrap.appendChild(el("div", { cls: "dial__label", text: label }));
  if (dice) wrap.appendChild(diceBadge(value, "die--dial"));
  if (sub) wrap.appendChild(el("div", { cls: "dial__sub", text: sub }));
  requestAnimationFrame(() => { arc.setAttribute("stroke-dashoffset", String(circ * (1 - frac))); });
  wireTip(wrap, label, tip || "");
  return wrap;
}

// Circular stat node (PF2E-style): value in a ring + label + subtitle.
export function renderStatNode(value, label, sub, tip) {
  const node = el("div", { cls: "stat-node" });
  node.appendChild(el("div", { cls: "stat-node__ring", text: String(value) }));
  node.appendChild(el("div", { cls: "stat-node__label", text: label }));
  if (sub) node.appendChild(el("div", { cls: "stat-node__sub", text: sub }));
  wireTip(node, label, tip || "");
  return node;
}

// Dot-scale editor for one secondary stat. Clicking dot k sets the value to k
// (clicking the highest filled dot clears to 0). A hidden number input carries
// data-key so the existing autosave (change delegation) persists it.
const DOTS = MAX_STAT_LEVEL;   // 15 (was 12)
function renderDotScale(key, value, label, tip, faltantes = Infinity) {
  const row = el("div", { cls: "dot-row" });
  wireTip(row, label, tip || "");
  row.appendChild(el("span", { cls: "dot-row__label", text: label }));
  const input = el("input", { cls: "dot-row__input", attrs: { type: "number", step: "1", min: "0", max: String(MAX_STAT_LEVEL), "data-key": key, value } });
  const dots = el("div", { cls: "dot-row__dots" });
  const set = (v) => { input.value = String(Math.max(0, Math.min(MAX_STAT_LEVEL, v))); input.dispatchEvent(new Event("change", { bubbles: true })); };
  // Max reachable dot = current value + remaining budget (clamp budget ≥ 0 so negatives don't unlock)
  const maxReach = value + Math.max(0, faltantes);
  for (let i = 1; i <= DOTS; i++) {
    const filled = value >= i;
    const locked = i > maxReach;   // can't reach this dot with remaining points
    dots.appendChild(el("button", { cls: ["dot", filled ? "dot--on" : ""].filter(Boolean),
      attrs: { type: "button", ...(locked ? { disabled: "" } : {}) },
      on: { click: () => set(value === i ? i - 1 : i) } }));
  }
  row.appendChild(dots);
  // Exact value chip + the die this stat rolls right beside it.
  row.appendChild(el("span", { cls: "dot-row__val", text: String(value) }));
  row.appendChild(diceBadge(value, "die--row"));
  row.appendChild(input);   // hidden via CSS; holds data-key for autosave
  return row;
}

// Left column: PRIMARIES as radial dials + SECONDARIES as dot-scales +
// DERIVED as circular nodes. Stats stay integer; backend computes derived.
export function renderSheetLeft(container, c) {
  clear(container);
  const d = c.derived || {};

  // Points budget banner.
  const pts = el("div", { cls: "points-banner points-banner--col" });
  const ptMax = el("span", { text: `Máx: ${fmt(d.puntosMax)}` });
  wireTip(ptMax, "Puntos máximos", "Nivel Físico + 59 (nivel 1 = 60 puntos)");
  pts.appendChild(ptMax);
  const ptRep = el("span", { text: `Repartidos: ${fmt(d.repartidos)}` });
  wireTip(ptRep, "Repartidos", "Suma de las 12 estadísticas secundarias");
  pts.appendChild(ptRep);
  const ptFalt = el("span", { cls: (d.faltantes ?? 0) >= 0 ? "ok" : "danger", text: `Faltan: ${fmt(d.faltantes)}` });
  wireTip(ptFalt, "Puntos faltantes", "Máx − Repartidos");
  pts.appendChild(ptFalt);
  container.appendChild(pts);

  // Stat groups: dial (primary) + 3 dot-scales (secondaries).
  const stats = el("div", { cls: "stats-block" });
  for (const g of STAT_GROUPS) {
    const grp = el("div", { cls: "stat-group2" });
    grp.appendChild(renderDial(d[g.derivedKey] ?? 0, MAX_STAT_LEVEL, g.primary, null, PRIMARY_INFO[g.derivedKey]));
    const rows = el("div", { cls: "stat-group2__rows" });
    for (const s of g.secondaries)
      rows.appendChild(renderDotScale(s.key, c[s.key] ?? 0, s.label, STAT_INFO[s.key] || s.label, d.faltantes ?? 0));
    grp.appendChild(rows);
    stats.appendChild(grp);
  }
  container.appendChild(stats);

  // Derived as circular nodes.
  const der = el("div", { cls: "node-grid" });
  for (const f of DERIVED_FIELDS)
    der.appendChild(renderStatNode(`${fmt(d[f.key])}${f.unit ? " " + f.unit : ""}`, f.label, "", DERIVED_INFO[f.key] || f.label));
  container.appendChild(der);
}

// Right column: equipment + 2 weapons summary, weight button, prayers, skills.
// data: { equipment[], weapons[], derived, oraciones[], skillsSummary[] }
// h: { onWeight }   (prayers here are a READ-ONLY summary; config in Skills view)
export function renderSheetRight(container, data, h) {
  clear(container);
  const d = data.derived || {};

  // Equipment summary — ONLY equipped (highlighted) pieces.
  const equipped = data.equipment.filter((p) => p.equipped);
  const eq = block("Equipo");
  const kvArm = el("div", { cls: "kv", html: `<span class="muted">Armadura total</span><strong>${fmt(d.armadura)}</strong>` });
  wireTip(kvArm, "Armadura total", "Suma de armadura de piezas equipadas");
  eq.appendChild(kvArm);
  if (!equipped.length) eq.appendChild(el("p", { cls: "muted", text: "Sin armadura equipada." }));
  for (const p of equipped) {
    const rp = el("div", { cls: "mini-row", text: `${p.slot}: ${p.name || "—"} (def ${fmt(p.armadura)})` });
    wireTip(rp, p.name || "—", `${fmt(p.peso)} kg${p.description ? " — " + p.description : ""}`);
    eq.appendChild(rp);
  }
  container.appendChild(makeCollapsible(eq));

  // Weapons summary (2 slots) with precalculated real damage.
  const totalDmg = data.weapons.reduce((s, w) => s + (w.danoReal || 0), 0);
  const wp = block("Armas");
  const kvDmg = el("div", { cls: "kv", html: `<span class="muted">Daño real total</span><strong>${fmt(totalDmg)}</strong>` });
  wireTip(kvDmg, "Daño real total", "Daño real = daño arma + daño base");
  wp.appendChild(kvDmg);
  if (!data.weapons.length) wp.appendChild(el("p", { cls: "muted", text: "Sin armas." }));
  for (const w of data.weapons) {
    const rw = el("div", { cls: "mini-row", text: `${w.slot}: ${w.name || "—"} → ${fmt(w.danoReal)}` });
    wireTip(rw, w.name || "—", `Arma ${fmt(w.danoArma)} + base${w.description ? " — " + w.description : ""}`);
    wp.appendChild(rw);
  }
  container.appendChild(makeCollapsible(wp));

  // Prayers — read-only summary (configure them in the Skills view).
  const pr = block(`Oraciones (máx ${fmt(d.oracionesMax)})`);
  if (!data.oraciones.length) pr.appendChild(el("p", { cls: "muted", text: "Sin oraciones." }));
  for (const o of data.oraciones) {
    const ro = el("div", { cls: "mini-row", html: `<strong>${o.name}</strong> <span class="muted">${o.efecto || ""}</span>` });
    if (o.efecto) wireTip(ro, o.name, o.efecto);
    pr.appendChild(ro);
  }
  container.appendChild(makeCollapsible(pr));

  // Unlocked skills summary (resolved names + descriptive tooltips).
  const sk = block("Habilidades desbloqueadas");
  if (!data.skillsSummary.length) sk.appendChild(el("p", { cls: "muted", text: "Ninguna elegida." }));
  for (const s of data.skillsSummary) {
    const rs = el("div", { cls: "mini-row", text: `[${s.category} ${s.level}] ${s.name || "(sin nombre)"}` });
    wireTip(rs, s.name || "(sin nombre)", s.description || "");
    sk.appendChild(rs);
  }
  container.appendChild(makeCollapsible(sk));
}

function block(title) {
  const b = el("div", { cls: "rblock" });
  b.appendChild(el("h3", { text: title }));
  return b;
}

// Turn any panel into a collapsible one: its heading (.panel__head or first
// h3) becomes a clickable toggle that smoothly folds the rest of the content
// (grid-rows 1fr↔0fr + fade). Idempotent. Clicks on inner buttons/inputs don't
// toggle. opts.collapsed starts it folded.
export function makeCollapsible(panel, opts = {}) {
  if (!panel || panel.dataset.collapsible) return panel;
  const head = panel.querySelector(":scope > .panel__head") || panel.querySelector(":scope > h3");
  if (!head) return panel;
  panel.dataset.collapsible = "1";
  panel.classList.add("collapsible");

  const inner = el("div", { cls: "collapse-inner" });
  let node = head.nextSibling;
  while (node) { const next = node.nextSibling; inner.appendChild(node); node = next; }
  const body = el("div", { cls: "collapse-body" });
  body.appendChild(inner);
  panel.appendChild(body);

  head.classList.add("collapse-head");
  head.appendChild(el("span", { cls: "collapse-chevron", text: "▾", attrs: { "aria-hidden": "true" } }));
  head.addEventListener("click", (e) => {
    if (e.target.closest("button, input, select, a, textarea") && !e.target.classList.contains("collapse-chevron")) return;
    panel.classList.toggle("panel--collapsed");
  });
  if (opts.collapsed) panel.classList.add("panel--collapsed");
  return panel;
}

/* ===================== INVENTORY ===================== */

export function renderInvSummary(container, c) {
  clear(container);
  const d = c.derived || {};
  const over = d.pesoInventario > d.cargaMax;
  container.appendChild(el("span", { cls: over ? "danger" : "ok", text: `Carga: ${fmt(d.pesoInventario)} / ${fmt(d.cargaMax)} kg` }));
  container.appendChild(el("span", { text: `Armadura total: ${fmt(d.armadura)}` }));
  container.appendChild(el("span", { cls: "muted", text: `Comodín: peso ignorado` }));
}

// Custom drag payload for weapons/armor moving into a container vault.
const GEAR_MIME = "application/x-afc-gear";

// Render one container's items as draggable cards with editable description +
// quantity (and weight). Save persists; delete removes. h: { onDelete, onDrop,
// onDropGear(gear,container), onSave(id,{name,description,cantidad,peso}) }.
export function renderContainerItems(listEl, items, container, h) {
  clear(listEl);
  if (!items.length) listEl.appendChild(el("p", { cls: "muted", text: "Vacío. Arrastra aquí." }));
  for (const it of items) {
    const card = el("div", { cls: "item-card", attrs: { draggable: "true" } });
    // Drag from the header only (so inputs stay usable).
    card.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", String(it.id)); e.dataTransfer.effectAllowed = "move"; });

    card.appendChild(el("div", { cls: "item-card__name", text: it.name }));
    // Preserved gear attributes (so def/dmg survive container transfers).
    if (it.kind === "weapon" || it.kind === "armor") {
      const stat = it.kind === "weapon" ? `daño ${fmt(it.danoArma)}` : `def ${fmt(it.armadura)}`;
      card.appendChild(el("div", { cls: "item-card__gear", attrs: { title: `${it.kind === "weapon" ? "Arma" : "Armadura"}${it.slot ? " · slot " + it.slot : ""} · arrastra a Armas/Armadura para re-equipar` },
        text: `${it.kind === "weapon" ? "⚔" : "🛡"} ${stat}${it.slot ? " · " + it.slot : ""}` }));
    }

    const fields = el("div", { cls: "item-card__fields" });
    const qty = numField(fields, "Cant.", it.cantidad, "1");
    const peso = numField(fields, "Peso", it.peso, "0.1");
    card.appendChild(fields);

    const desc = el("input", { cls: "item-desc", attrs: { value: it.description || "", placeholder: "Descripción", title: it.description || "Descripción" } });
    card.appendChild(desc);

    const bar = el("div", { cls: "item-card__actions" });
    bar.appendChild(el("button", { cls: "mini", text: "Guardar", attrs: { type: "button" },
      on: { click: () => h.onSave(it.id, { name: it.name, description: desc.value, cantidad: Number(qty.value) || 0, peso: Number(peso.value) || 0 }) } }));
    bar.appendChild(el("button", { cls: "mini del", text: "✕", attrs: { type: "button" }, on: { click: () => h.onDelete(it.id) } }));
    card.appendChild(bar);
    listEl.appendChild(card);
  }
  wireDropTarget(listEl, container, h.onDrop, h.onDropGear);
}

// Small labeled number input; returns the input element.
function numField(parent, label, value, step) {
  const w = el("label", { cls: "numfield" });
  w.appendChild(el("span", { cls: "numfield__label", text: label }));
  const inp = el("input", { cls: "numfield__input", attrs: { type: "number", step, value } });
  w.appendChild(inp);
  parent.appendChild(w);
  return inp;
}

function wireDropTarget(listEl, container, onDrop, onDropGear) {
  listEl.dataset.container = container;
  // Re-bind handlers each render so the latest closures (current character) win.
  listEl._onDrop = onDrop; listEl._onDropGear = onDropGear;
  if (listEl.dataset.dropWired) return;
  listEl.dataset.dropWired = "1";
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  ["dragenter", "dragover"].forEach((ev) => listEl.addEventListener(ev, (e) => { stop(e); listEl.classList.add(CLASSES.dropOver); }));
  ["dragleave", "dragend"].forEach((ev) => listEl.addEventListener(ev, (e) => { stop(e); listEl.classList.remove(CLASSES.dropOver); }));
  listEl.addEventListener("drop", (e) => {
    stop(e); listEl.classList.remove(CLASSES.dropOver);
    const gearRaw = e.dataTransfer.getData(GEAR_MIME);
    if (gearRaw && listEl._onDropGear) { try { listEl._onDropGear(JSON.parse(gearRaw), listEl.dataset.container); } catch (e) { console.error("Gear drop parse error:", e); } return; }
    const id = Number(e.dataTransfer.getData("text/plain"));
    if (id && listEl._onDrop) listEl._onDrop(id, listEl.dataset.container);
  });
}

// Make a weapon/armor card draggable into a container vault (carries a gear
// payload the container drop handler understands).
function makeGearDraggable(card, gear) {
  card.setAttribute("draggable", "true");
  card.classList.add("gear-draggable");
  card.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData(GEAR_MIME, JSON.stringify(gear));
    e.dataTransfer.effectAllowed = "move";
  });
}

// Wire a gear PANEL (Armadura / Armas) to accept inventory items dropped back
// onto it. onDropItem(itemId) reconstructs a slot entity from the item.
export function wireGearPanel(panelEl, onDropItem) {
  if (!panelEl || panelEl.dataset.gearWired) return;
  panelEl.dataset.gearWired = "1";
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  ["dragenter", "dragover"].forEach((ev) => panelEl.addEventListener(ev, (e) => {
    if (!e.dataTransfer.types.includes("text/plain")) return;   // only items, not gear
    stop(e); panelEl.classList.add(CLASSES.dropOver);
  }));
  ["dragleave", "dragend", "drop"].forEach((ev) => panelEl.addEventListener(ev, (e) => { stop(e); panelEl.classList.remove(CLASSES.dropOver); }));
  panelEl.addEventListener("drop", (e) => {
    if (e.dataTransfer.getData(GEAR_MIME)) return;              // ignore gear-on-gear
    const id = Number(e.dataTransfer.getData("text/plain"));
    if (id) onDropItem(id);
  });
}

// Generic list. Delete button hidden for virtual rows (id <= 0).
export function renderList(container, items, fmtRow, onDelete) {
  clear(container);
  if (!items.length) { container.appendChild(el("p", { cls: "muted", text: "Vacío." })); return; }
  for (const it of items) {
    const row = el("div", { cls: "list-row" });
    row.appendChild(el("div", { html: fmtRow(it) }));
    if (onDelete && it.id > 0)
      row.appendChild(el("button", { cls: "del", text: "✕", attrs: { type: "button" }, on: { click: () => onDelete(it.id) } }));
    container.appendChild(row);
  }
}

// Armor list: shows ALL pieces (equipped + unequipped). Equipped rows are
// highlighted; toggle equips/unequips; editable description + save.
// h: { onToggle, onDelete, onSave(slot,{name,description,peso,armadura}) }
export function renderEquipmentList(container, pieces, h) {
  clear(container);
  if (!pieces.length) { container.appendChild(el("p", { cls: "muted", text: "Sin armadura." })); return; }
  for (const p of pieces) {
    const card = el("div", { cls: ["item-card", "equip-row", p.equipped ? "equip-row--on" : ""],
      attrs: { title: p.equipped ? "Equipada (cuenta defensa) · arrastra al Comodín para guardar" : "Sin equipar (0 defensa, peso permanece) · arrastra al Comodín para guardar" } });
    makeGearDraggable(card, { kind: "equip", id: p.id, name: p.name, description: p.description, peso: p.peso, armadura: p.armadura, slot: p.slot });
    card.appendChild(el("div", { cls: "item-card__name", html:
      `<strong>${p.slot}</strong> · ${p.name || "—"} · ${fmt(p.peso)} kg · def ${p.equipped ? fmt(p.armadura) : 0}` }));

    const desc = el("input", { cls: "item-desc", attrs: { value: p.description || "", placeholder: "Descripción", title: p.description || "Descripción" } });
    card.appendChild(desc);

    const actions = el("div", { cls: "item-card__actions" });
    actions.appendChild(el("button", { cls: "mini", text: "Guardar", attrs: { type: "button", title: "Guardar descripción" },
      on: { click: () => h.onSave(p.slot, { name: p.name, description: desc.value, peso: p.peso, armadura: p.armadura }) } }));
    actions.appendChild(el("button", { cls: ["mini", p.equipped ? "" : "mini--off"], text: p.equipped ? "Equipada" : "Equipar",
      attrs: { type: "button", title: p.equipped ? "Desequipar" : "Equipar" }, on: { click: () => h.onToggle(p.id) } }));
    actions.appendChild(el("button", { cls: "del", text: "✕", attrs: { type: "button" }, on: { click: () => h.onDelete(p.id) } }));
    card.appendChild(actions);
    container.appendChild(card);
  }
}

// Weapons list: editable description + save (re-upsert by slot). Virtual
// defaults (id <= 0) are read-only. h: { onDelete, onSave(slot,{name,description,danoArma}) }
export function renderWeaponsList(container, weapons, h) {
  clear(container);
  if (!weapons.length) { container.appendChild(el("p", { cls: "muted", text: "Sin armas." })); return; }
  for (const w of weapons) {
    const virtual = !(w.id > 0);
    const card = el("div", { cls: "item-card" });
    if (!virtual) {
      card.setAttribute("title", "Arrastra al Comodín para guardar");
      makeGearDraggable(card, { kind: "weapon", id: w.id, name: w.name, description: w.description, danoArma: w.danoArma, slot: w.slot });
    }
    card.appendChild(el("div", { cls: "item-card__name", html:
      `<strong>${w.slot}</strong> · ${w.name || "—"} · arma ${fmt(w.danoArma)} → real ${fmt(w.danoReal)}${virtual ? ' <span class="muted">(por defecto)</span>' : ""}` }));
    const desc = el("input", { cls: "item-desc", attrs: { value: w.description || "", placeholder: "Descripción", title: w.description || "Descripción" } });
    if (virtual) desc.disabled = true;
    card.appendChild(desc);
    if (!virtual) {
      const actions = el("div", { cls: "item-card__actions" });
      actions.appendChild(el("button", { cls: "mini", text: "Guardar", attrs: { type: "button" },
        on: { click: () => h.onSave(w.slot, { name: w.name, description: desc.value, danoArma: w.danoArma }) } }));
      actions.appendChild(el("button", { cls: "del", text: "✕", attrs: { type: "button" }, on: { click: () => h.onDelete(w.id) } }));
      card.appendChild(actions);
    }
    container.appendChild(card);
  }
}

/* ===================== RULES ===================== */

// Editable rule entries. Each: title input + content textarea + save/delete.
// h: { onSave(id,{title,content}), onDelete(id) }
export function renderRules(container, rules, h) {
  clear(container);
  if (!rules.length) { container.appendChild(el("p", { cls: "muted", text: "Sin reglas. Añade una entrada." })); return; }
  for (const r of rules) {
    const card = el("div", { cls: "rule-entry" });
    const title = el("input", { cls: "rule-entry__title", attrs: { value: r.title, placeholder: "Título" } });
    const content = el("textarea", { cls: "rule-entry__content", attrs: { rows: "3", placeholder: "Contenido" } });
    content.value = r.content || "";
    const bar = el("div", { cls: "rule-entry__actions" });
    bar.appendChild(el("button", { cls: "mini", text: "Guardar", attrs: { type: "button", title: "Guardar cambios" },
      on: { click: () => h.onSave(r.id, { title: title.value.trim(), content: content.value }) } }));
    bar.appendChild(el("button", { cls: "mini del", text: "Borrar", attrs: { type: "button" }, on: { click: () => h.onDelete(r.id) } }));
    card.appendChild(title);
    card.appendChild(content);
    card.appendChild(bar);
    container.appendChild(card);
  }
}

/* ===================== SKILLS ===================== */

// 3 side-by-side panels. Each panel is a LINE that branches into TWO paths
// (Opción A / Opción B) at EVERY level. Levels are mutually exclusive across
// the 3 trees (one pick total per level). Every choice node shows a custom
// fade tooltip (Name + Description) on hover. Panels collapse on mobile.
// info: { trees:[{category,key,nodes[]}], choices:[all], made, slots }
// h: { onChoose(category, option), onUndo() }
export function renderSkillPanels(container, info, h) {
  clear(container);
  const { trees, choices, made, slots } = info;
  const nextLevel = made + 1;             // single open slot across all trees
  for (const t of trees) {
    const panel = el("div", { cls: "skill-panel" });
    const head = el("div", { cls: "skill-panel__head", attrs: { title: `Árbol de ${t.category}: ${t.key} — toca para plegar/desplegar` }, html:
      `${t.category} <span class="muted">${t.key}</span><span class="skill-panel__fold">▾</span>` });
    head.addEventListener("click", () => panel.classList.toggle("skill-panel--collapsed"));
    panel.appendChild(head);

    const body = el("div", { cls: "skill-panel__body" });
    for (let lvl = 1; lvl <= MAX_TREE_LEVEL; lvl++) {
      const choice = choices.find((ch) => ch.level === lvl);   // global pick at this level
      body.appendChild(skillSlot(t, lvl, choice, nextLevel, slots, made, h));
    }
    panel.appendChild(body);
    container.appendChild(panel);
  }
}

function nodeOf(nodes, key, level, option) {
  return nodes.find((n) => n.key === key && n.level === level && n.option === option);
}

// One level = the spine label + a 2-way fork (A path | B path). Both options
// always render so the branching reads clearly; states style each path.
function skillSlot(tree, lvl, choice, nextLevel, slots, made, h) {
  const slot = el("div", { cls: "skill-slot" });
  slot.appendChild(el("div", { cls: "skill-slot__lvl", text: `Nivel ${lvl}` }));

  const chosenHere = choice && choice.category === tree.category;
  const takenElsewhere = choice && choice.category !== tree.category;
  const isOpen = !choice && lvl === nextLevel && lvl <= slots;

  const fork = el("div", { cls: "skill-fork" });
  for (const option of ["A", "B"]) {
    // Resolve the node definition (current key; fall back to the historic key
    // for the actually-chosen option after a Fe change).
    const node = nodeOf(tree.nodes, tree.key, lvl, option)
      || (chosenHere && option === choice.option ? nodeOf(tree.nodes, choice.key, lvl, option) : null);
    const name = node?.name || "(sin nombre)";
    const desc = node?.description || "(sin descripción)";

    const cls = [CLASSES.skillNode, "skill-branch"];
    const card = el("div", { cls });
    card.appendChild(el("div", { cls: "skill-node__head", text: `${option}: ${name}` }));
    wireTip(card, `Opción ${option}: ${name}`, desc);

    if (chosenHere && option === choice.option) {
      card.classList.add(CLASSES.skillNodeSelected);
      const history = choice.key !== tree.key;
      if (history) { card.classList.add(CLASSES.skillNodeHistory); card.appendChild(el("div", { cls: "skill-node__tag", text: `Fe anterior: ${choice.key}` })); }
      if (lvl === made) card.appendChild(el("button", { cls: "mini del", text: "Deshacer", attrs: { type: "button", title: "Deshacer la última elección" }, on: { click: (e) => { e.stopPropagation(); h.onUndo(); } } }));
    } else if (chosenHere) {
      card.classList.add("skill-branch--faded");   // sibling path not taken
    } else if (takenElsewhere) {
      card.classList.add(CLASSES.skillNodeLocked);
      card.appendChild(el("div", { cls: "skill-node__tag", text: `▶ ${choice.category}` }));
    } else if (isOpen) {
      card.appendChild(el("button", { cls: "mini", text: "Elegir", attrs: { type: "button", title: `Elegir ${tree.category} ${option} (bloquea este nivel en los otros árboles)` }, on: { click: (e) => { e.stopPropagation(); h.onChoose(tree.category, option); } } }));
    } else {
      card.classList.add(CLASSES.skillNodeLocked);
      card.appendChild(el("div", { cls: "skill-node__tag", text: lvl <= slots ? "—" : "🔒" }));
    }
    fork.appendChild(card);
  }
  slot.appendChild(fork);
  return slot;
}

// --- custom fade tooltip (one shared element, follows the cursor) ---
let _skillTip = null;
function skillTipEl() {
  if (_skillTip) return _skillTip;
  _skillTip = el("div", { cls: "skill-tip" });
  document.body.appendChild(_skillTip);
  // On touch devices the simulated mouseleave never fires, so hide on finger-up.
  document.addEventListener("touchend", () => _skillTip.classList.remove("is-on"), { passive: true });
  return _skillTip;
}

// Generic cursor-following tooltip used everywhere in the app.
// title = bold accent header; body = muted description line (optional).
export function wireTip(node, title, body = "") {
  const a11yText = body ? `${title} — ${body}` : title;
  node.setAttribute("title", a11yText);   // a11y / touch fallback (removed on hover to suppress browser native)
  node.addEventListener("mouseenter", () => {
    node.removeAttribute("title");          // prevent native browser tooltip racing ours
    const t = skillTipEl();
    const kids = [el("strong", { text: title })];
    if (body) kids.push(el("span", { text: body }));
    t.replaceChildren(...kids);
    t.classList.add("is-on");
  });
  node.addEventListener("mousemove", (e) => {
    const t = skillTipEl(); const pad = 14;
    let x = e.clientX + pad, y = e.clientY + pad;
    const r = t.getBoundingClientRect();
    if (x + r.width > window.innerWidth) x = e.clientX - r.width - pad;
    if (y + r.height > window.innerHeight) y = e.clientY - r.height - pad;
    t.style.left = `${Math.max(4, x)}px`; t.style.top = `${Math.max(4, y)}px`;
  });
  node.addEventListener("mouseleave", () => {
    node.setAttribute("title", a11yText);   // restore for a11y/touch
    skillTipEl().classList.remove("is-on");
  });
}
/* ===================== MAP (multi-map per caravan) ===================== */

// Map tabs: one chip per map, the active one highlighted. h: { onSelect(id) }.
export function renderMapTabs(container, maps, currentId, h) {
  clear(container);
  if (!maps.length) { container.appendChild(el("p", { cls: "muted", text: "Sin mapas. Crea uno arriba." })); return; }
  for (const mp of maps) {
    container.appendChild(el("button", {
      cls: ["map-tab", mp.id === currentId ? "map-tab--active" : ""], attrs: { type: "button", title: `${mp.cols}×${mp.rows}${mp.hasImage ? " · con fondo" : ""}` },
      text: mp.name || "(sin nombre)", on: { click: () => h.onSelect(mp.id) },
    }));
  }
}

// Per-stage zoom/pan state, preserved across re-renders (token moves re-render).
const _vp = new WeakMap();   // stage -> { zoom, panX, panY, init }

// Stage = a fixed VIEWPORT (overflow hidden) holding a transformable CANVAS:
// background sized to the image + a grid overlay (cols×rows) + the caravan
// token + one token per placed character. Wheel = zoom, drag empty = pan,
// drag token = move/snap. h: { onMoveChar(charId,col,row), onMoveCaravan(col,row) }
export function renderMapStage(stage, m, h) {
  const vp = _vp.get(stage) || { zoom: 1, panX: 0, panY: 0, init: false };
  _vp.set(stage, vp);
  clear(stage);
  stage.classList.toggle("map-stage--empty", !m.imageData);

  const canvas = el("div", { cls: "map-canvas" });
  stage.appendChild(canvas);
  const apply = () => { canvas.style.transform = `translate(${vp.panX}px, ${vp.panY}px) scale(${vp.zoom})`; };

  // Canvas dimensions auto-match the incoming background image; otherwise it
  // fills the viewport. The grid + tokens live inside, so they scale together.
  if (m.imageData) {
    canvas.style.backgroundImage = `url("${m.imageData}")`;
    const img = new Image();
    img.onload = () => {
      canvas.style.width = `${img.naturalWidth}px`;
      canvas.style.height = `${img.naturalHeight}px`;
      vp.cw = img.naturalWidth; vp.ch = img.naturalHeight;
      if (!vp.init) { fitCanvas(stage, img.naturalWidth, img.naturalHeight, vp); vp.init = true; }
      apply();
    };
    img.src = m.imageData;
  } else {
    canvas.style.backgroundImage = "none";
    canvas.style.width = "100%"; canvas.style.height = "100%";
    canvas.appendChild(el("div", { cls: "map-stage__hint", html: "🗺️<br>Suelta una imagen de fondo o pulsa “Fondo…”" }));
  }

  const svg = svgEl("svg", { class: "map-grid", viewBox: `0 0 ${m.cols} ${m.rows}`, preserveAspectRatio: "none" });
  for (let c = 0; c <= m.cols; c++) svg.appendChild(svgEl("line", { x1: c, y1: 0, x2: c, y2: m.rows, class: "map-grid__line" }));
  for (let r = 0; r <= m.rows; r++) svg.appendChild(svgEl("line", { x1: 0, y1: r, x2: m.cols, y2: r, class: "map-grid__line" }));
  canvas.appendChild(svg);

  if (m.caravanX >= 0 && m.caravanY >= 0)
    canvas.appendChild(token(canvas, m, {
      cls: "map-token--caravan", name: "Caravana", image: m.caravanTokenImage, glyph: "🐪",
      x: m.caravanX, y: m.caravanY, locked: m.caravanLocked,
    }, (col, row) => h.onMoveCaravan(col, row)));

  for (const t of m.tokens) {
    if (t.x < 0 || t.y < 0) continue;
    canvas.appendChild(token(canvas, m, {
      name: t.name, image: t.iconImage, glyph: (t.name || "?").trim().charAt(0).toUpperCase() || "?",
      x: t.x, y: t.y, locked: t.locked,
    }, (col, row) => h.onMoveChar(t.characterId, col, row)));
  }

  apply();
  wirePanZoom(stage, vp, apply);

  // On-screen zoom controls (touch-friendly; wheel still works on desktop).
  const zoomBy = (f) => {
    const sr = stage.getBoundingClientRect(), mx = sr.width / 2, my = sr.height / 2;
    const nz = Math.max(0.1, Math.min(8, vp.zoom * f));
    vp.panX = mx - (mx - vp.panX) * (nz / vp.zoom);
    vp.panY = my - (my - vp.panY) * (nz / vp.zoom);
    vp.zoom = nz; apply();
  };
  const ctrls = el("div", { cls: "map-zoom" });
  ctrls.appendChild(el("div", { cls: "map-zoom__hint", text: "Ctrl+rueda = zoom", attrs: { title: "La rueda desplaza la página; Ctrl/⌘ + rueda hace zoom" } }));
  const zbtn = (txt, fn, title) => el("button", { cls: "map-zoom__btn", text: txt, attrs: { type: "button", title }, on: { click: (e) => { e.stopPropagation(); fn(); } } });
  ctrls.appendChild(zbtn("＋", () => zoomBy(1.2), "Acercar"));
  ctrls.appendChild(zbtn("－", () => zoomBy(1 / 1.2), "Alejar"));
  ctrls.appendChild(zbtn("⤢", () => { if (vp.cw) fitCanvas(stage, vp.cw, vp.ch, vp); else { vp.zoom = 1; vp.panX = 0; vp.panY = 0; } apply(); }, "Ajustar"));
  stage.appendChild(ctrls);
}

// Center + fit the canvas inside the viewport at load.
function fitCanvas(stage, cw, ch, vp) {
  const sr = stage.getBoundingClientRect();
  if (!cw || !ch || !sr.width) { vp.zoom = 1; vp.panX = 0; vp.panY = 0; return; }
  vp.zoom = Math.min(sr.width / cw, sr.height / ch) || 1;
  vp.panX = (sr.width - cw * vp.zoom) / 2;
  vp.panY = (sr.height - ch * vp.zoom) / 2;
}

// Wheel-zoom (around cursor) + drag-to-pan on empty stage. Property handlers
// so re-renders never stack duplicates.
function wirePanZoom(stage, vp, apply) {
  stage.onwheel = (e) => {
    // Plain wheel scrolls the panel natively; Ctrl/⌘+wheel zooms the map.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const sr = stage.getBoundingClientRect();
    const mx = e.clientX - sr.left, my = e.clientY - sr.top;
    const nz = Math.max(0.1, Math.min(8, vp.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    vp.panX = mx - (mx - vp.panX) * (nz / vp.zoom);
    vp.panY = my - (my - vp.panY) * (nz / vp.zoom);
    vp.zoom = nz;
    apply();
  };
  stage.onpointerdown = (e) => {
    if (e.target.closest(".map-token")) return;   // tokens handle their own drag
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("map-stage--panning");
    const sx = e.clientX, sy = e.clientY, px = vp.panX, py = vp.panY;
    const mv = (ev) => { vp.panX = px + (ev.clientX - sx); vp.panY = py + (ev.clientY - sy); apply(); };
    const up = () => { stage.removeEventListener("pointermove", mv); stage.removeEventListener("pointerup", up); stage.classList.remove("map-stage--panning"); };
    stage.addEventListener("pointermove", mv);
    stage.addEventListener("pointerup", up);
  };
}

// Generic token element (positioned as % of the CANVAS). spec: { cls?, name,
// image, glyph, x, y, locked }. Drag math uses the canvas rect so it stays
// correct under any zoom/pan.
function token(canvas, m, spec, onDrop) {
  const tok = el("div", { cls: ["map-token", spec.cls, spec.locked ? "map-token--locked" : ""].filter(Boolean),
    attrs: { title: `${spec.name}${spec.locked ? " · fijado" : " · arrastra para mover"}` } });
  tok.style.left = `${((spec.x + 0.5) / m.cols) * 100}%`;
  tok.style.top = `${((spec.y + 0.5) / m.rows) * 100}%`;
  if (spec.image) tok.appendChild(el("img", { cls: "map-token__img", attrs: { src: spec.image, alt: spec.name } }));
  else tok.appendChild(el("span", { cls: "map-token__ini", text: spec.glyph }));
  tok.appendChild(el("span", { cls: "map-token__name", text: spec.name }));
  if (spec.locked) tok.appendChild(el("span", { cls: "map-token__lock", text: "🔒" }));
  else wireTokenDrag(tok, canvas, m, onDrop);
  return tok;
}

function wireTokenDrag(tok, canvas, m, onDrop) {
  tok.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();                         // don't trigger stage panning
    tok.setPointerCapture(e.pointerId);
    tok.classList.add("map-token--drag");
    const at = (ev) => {
      const rect = canvas.getBoundingClientRect();
      return {
        px: Math.max(0, Math.min(rect.width - 1, ev.clientX - rect.left)),
        py: Math.max(0, Math.min(rect.height - 1, ev.clientY - rect.top)),
        rect,
      };
    };
    const move = (ev) => {
      const { px, py, rect } = at(ev);
      tok.style.left = `${(px / rect.width) * 100}%`;
      tok.style.top = `${(py / rect.height) * 100}%`;
    };
    const up = (ev) => {
      tok.releasePointerCapture(e.pointerId);
      tok.removeEventListener("pointermove", move);
      tok.removeEventListener("pointerup", up);
      tok.classList.remove("map-token--drag");
      const { px, py, rect } = at(ev);
      const col = Math.max(0, Math.min(m.cols - 1, Math.floor(px / (rect.width / m.cols))));
      const row = Math.max(0, Math.min(m.rows - 1, Math.floor(py / (rect.height / m.rows))));
      onDrop(col, row);
    };
    tok.addEventListener("pointermove", move);
    tok.addEventListener("pointerup", up);
  });
}

// Roster: a caravan-token control row + one row per character (place / remove /
// lock / icon image). h: { onPlace(id|'caravan'), onRemove(...), onLock(...,locked),
// onIcon(...) }  where id is a characterId or the string 'caravan'.
export function renderMapRoster(container, m, h) {
  clear(container);
  container.appendChild(rosterRow({
    name: "🐪 Caravana", placed: m.caravanX >= 0 && m.caravanY >= 0, x: m.caravanX, y: m.caravanY,
    locked: m.caravanLocked, id: "caravan", iconLabel: "Imagen",
  }, h));
  for (const t of m.tokens)
    container.appendChild(rosterRow({
      name: t.name || "(sin nombre)", placed: t.x >= 0 && t.y >= 0, x: t.x, y: t.y,
      locked: t.locked, id: t.characterId, iconLabel: "Icono",
    }, h));
}

function rosterRow(r, h) {
  const row = el("div", { cls: ["map-roster__row", r.id === "caravan" ? "map-roster__row--caravan" : ""].filter(Boolean) });
  row.appendChild(el("span", { cls: "map-roster__name", text: r.name }));
  row.appendChild(el("span", { cls: "muted", text: r.placed ? `casilla (${r.x + 1}, ${r.y + 1})` : "sin colocar" }));
  row.appendChild(el("button", { cls: "mini", text: r.placed ? "Recolocar" : "Colocar", attrs: { type: "button" }, on: { click: () => h.onPlace(r.id) } }));
  if (r.placed) row.appendChild(el("button", { cls: "mini del", text: "Quitar", attrs: { type: "button" }, on: { click: () => h.onRemove(r.id) } }));
  row.appendChild(el("button", { cls: ["mini", r.locked ? "" : "mini--off"], text: r.locked ? "🔒 Fijado" : "🔓 Libre", attrs: { type: "button", title: "Fijar / liberar" }, on: { click: () => h.onLock(r.id, !r.locked) } }));
  row.appendChild(el("button", { cls: "mini", text: r.iconLabel, attrs: { type: "button", title: "Subir imagen del token" }, on: { click: () => h.onIcon(r.id) } }));
  return row;
}

// Drop an image file onto the stage to set the background.
export function wireMapBgDrop(stage, onFile) {
  if (!stage || stage.dataset.bgWired) return;
  stage.dataset.bgWired = "1";
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  ["dragenter", "dragover"].forEach((ev) => stage.addEventListener(ev, (e) => { stop(e); stage.classList.add(CLASSES.dropOver); }));
  ["dragleave", "dragend"].forEach((ev) => stage.addEventListener(ev, (e) => { stop(e); stage.classList.remove(CLASSES.dropOver); }));
  stage.addEventListener("drop", (e) => {
    stop(e); stage.classList.remove(CLASSES.dropOver);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith("image/")) onFile(file);
  });
}

/* ===================== misc ===================== */

export function playIntro() {
  const overlay = $(IDS.intro);
  if (!overlay) return;
  setTimeout(() => overlay.classList.add(CLASSES.introHidden), 1600);
}

export function flashError(message) {
  console.error(message);
  const host = $(IDS.app);
  if (!host) return;
  const note = el("div", { cls: "error-note", text: message });
  host.appendChild(note);
  setTimeout(() => note.remove(), 4000);
}
