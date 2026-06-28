/*
 * map-view.js
 * Controller for the multi-map system. A caravan (Player) owns many maps;
 * this view lists them (tabs), creates/renames/deletes them, and edits the
 * active one: background image, grid size, a caravan token and one token per
 * character. Tokens drag + snap to a tile and persist their coordinates bound
 * to THIS map instance. Orchestration only: service -> store.state -> dom-utils.
 */
import { state, IDS, VIEWS } from "../store.js";
import * as svc from "../service.js";
import * as ui from "../dom-utils.js";

let iconTarget = null;   // 'caravan' or a characterId, set when uploading a token image
let _pollTimer  = null;
let _polling    = false;

export function init() {
  // Create a new map.
  ui.$(IDS.mapCreateForm).addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.currentPlayer) return ui.flashError("Elige una caravana primero.");
    const name = ui.$(IDS.mapNameInput).value.trim() || "Mapa";
    try {
      const created = await svc.createMap(state.currentPlayer.id, { name, cols: 12, rows: 8 });
      ui.$(IDS.mapNameInput).value = "";
      state.currentMapId = created.id;
      await render();
    } catch (err) { ui.flashError(err.message); }
  });

  // Save active map settings (name + grid).
  ui.$(IDS.mapSettingsForm).addEventListener("submit", (e) => {
    e.preventDefault();
    const m = state.currentMap; if (!m) return;
    save(() => svc.updateMap(m.id, {
      name: ui.$(IDS.mapRenameInput).value.trim() || m.name,
      imageData: null, caravanTokenImage: null,
      cols: clampInt(ui.$(IDS.mapColsInput).value, m.cols),
      rows: clampInt(ui.$(IDS.mapRowsInput).value, m.rows),
    }));
  });

  // Background image: pick / drop / clear.
  ui.$(IDS.mapBgBtn).addEventListener("click", () => { iconTarget = null; openFile(false); });
  ui.$(IDS.mapBgClear).addEventListener("click", () => state.currentMap && saveImage("bg", ""));
  ui.$(IDS.mapDeleteBtn).addEventListener("click", deleteCurrent);
  ui.wireMapBgDrop(ui.$(IDS.mapStage), (file) => readImage(file, (url) => saveImage("bg", url)));

  // Token image upload (caravan or a character icon).
  ui.$(IDS.mapBgFile).addEventListener("change", (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (f) readImage(f, (url) => saveImage("bg", url));
  });
  ui.$(IDS.mapTokenFile).addEventListener("change", (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f || iconTarget == null) return;
    readImage(f, (url) => iconTarget === "caravan"
      ? saveImage("caravan", url)
      : save(async () => { await svc.setCharIcon(iconTarget, url); return svc.getMap(state.currentMap.id); }));
  });
}

export async function render() {
  if (!state.currentPlayer) { stopPoll(); return; }
  try {
    state.maps = await svc.getMaps(state.currentPlayer.id);
  } catch (err) { return ui.flashError(err.message); }

  if (!state.maps.length) {
    state.currentMap = null; state.currentMapId = null;
    ui.renderMapTabs(ui.$(IDS.mapTabs), [], null, { onSelect: selectMap });
    ui.$(IDS.mapToolbar).classList.add("is-hidden");
    ui.clear(ui.$(IDS.mapStage)); ui.clear(ui.$(IDS.mapRoster));
    stopPoll(); return;
  }
  if (!state.maps.some((m) => m.id === state.currentMapId)) state.currentMapId = state.maps[0].id;
  await selectMap(state.currentMapId);
  startPoll();
}

export function stopPoll() {
  if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
}

function startPoll() {
  stopPoll();
  _pollTimer = setInterval(pollMap, 1000);
}

async function pollMap() {
  if (_polling || state.activeView !== VIEWS.MAP) return;
  if (!state.currentMap || !state.currentMapId) return;
  // Don't re-render while the user is dragging a token or panning the stage.
  const stage = ui.$(IDS.mapStage);
  if (stage && (stage.classList.contains("map-stage--panning") || stage.querySelector(".map-token--drag"))) return;
  _polling = true;
  try {
    const fresh = await svc.getMap(state.currentMapId);
    if (tokenSnapshot(fresh) !== tokenSnapshot(state.currentMap)) {
      state.currentMap = fresh;
      draw();
    }
  } catch (_) {}
  finally { _polling = false; }
}

// Stable snapshot of all token positions + lock state for change detection.
function tokenSnapshot(m) {
  const toks = [...m.tokens].sort((a, b) => a.characterId - b.characterId);
  return JSON.stringify([
    m.caravanX, m.caravanY, m.caravanLocked,
    ...toks.map((t) => [t.characterId, t.x, t.y, t.locked]),
  ]);
}

async function selectMap(id) {
  state.currentMapId = id;
  try { state.currentMap = await svc.getMap(id); }
  catch (err) { return ui.flashError(err.message); }
  draw();
}

function draw() {
  const m = state.currentMap; if (!m) return;
  ui.renderMapTabs(ui.$(IDS.mapTabs), state.maps, m.id, { onSelect: selectMap });
  ui.$(IDS.mapToolbar).classList.remove("is-hidden");
  ui.$(IDS.mapRenameInput).value = m.name;
  ui.$(IDS.mapColsInput).value = m.cols;
  ui.$(IDS.mapRowsInput).value = m.rows;

  ui.renderMapStage(ui.$(IDS.mapStage), m, {
    onMoveChar: (cid, x, y) => moveChar(cid, x, y, false),
    onMoveCaravan: (x, y) => moveCaravan(x, y, false),
  });

  ui.renderMapRoster(ui.$(IDS.mapRoster), m, {
    onPlace: (id) => place(id, Math.floor(m.cols / 2), Math.floor(m.rows / 2), false),
    onRemove: (id) => place(id, -1, -1, false),
    onLock: (id, locked) => { const xy = xyOf(id); place(id, xy.x, xy.y, locked); },
    onIcon: (id) => { iconTarget = id; openFile(true); },
  });
}

// --- token persistence ---
function place(id, x, y, locked) {
  return id === "caravan" ? moveCaravan(x, y, locked) : moveChar(id, x, y, locked);
}
function xyOf(id) {
  const m = state.currentMap;
  if (id === "caravan") return { x: m.caravanX, y: m.caravanY };
  const t = m.tokens.find((t) => t.characterId === id);
  return { x: t?.x ?? -1, y: t?.y ?? -1 };
}
function moveChar(cid, x, y, locked) { save(() => svc.moveMapToken(state.currentMap.id, cid, { x, y, locked })); }
function moveCaravan(x, y, locked) { save(() => svc.moveCaravanToken(state.currentMap.id, { x, y, locked })); }

function saveImage(kind, url) {
  const m = state.currentMap;
  save(() => svc.updateMap(m.id, {
    name: m.name, cols: m.cols, rows: m.rows,
    imageData: kind === "bg" ? url : null,
    caravanTokenImage: kind === "caravan" ? url : null,
  }));
}

async function deleteCurrent() {
  const m = state.currentMap; if (!m) return;
  if (!confirm(`¿Borrar el mapa "${m.name}"?`)) return;
  try {
    await svc.deleteMap(m.id);
    state.currentMapId = null;
    await render();
  } catch (err) { ui.flashError(err.message); }
}

async function save(fn) {
  try { state.currentMap = await fn(); draw(); }
  catch (err) { ui.flashError(err.message); }
}

function openFile(isToken) { ui.$(isToken ? IDS.mapTokenFile : IDS.mapBgFile).click(); }

function clampInt(v, fallback) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(60, n)) : fallback;
}

function readImage(file, cb) {
  if (!file.type.startsWith("image/")) return ui.flashError("El archivo no es una imagen.");
  const reader = new FileReader();
  reader.onload = () => cb(String(reader.result));
  reader.readAsDataURL(file);
}
