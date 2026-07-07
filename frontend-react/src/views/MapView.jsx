/*
 * MapView.jsx — port of map-view.js + dom-utils map renderers. A caravan
 * owns many maps: tabs, create/rename/delete, background image, grid size,
 * a caravan token + one token per character. Tokens drag+snap to a tile and
 * persist. 1s polling keeps clients in sync (paused while dragging/panning).
 * Pan/zoom + token drag are done imperatively via refs (high-frequency
 * pointer updates); token positions come from server state on each render.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import * as svc from "../api/client.js";

const clampInt = (v, fb) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(1, Math.min(60, n)) : fb; };
const tokenSnapshot = (m) => JSON.stringify([
  m.caravanX, m.caravanY, m.caravanLocked,
  ...[...m.tokens].sort((a, b) => a.characterId - b.characterId).map((t) => [t.characterId, t.x, t.y, t.locked]),
]);

function MapStage({ m, onMoveChar, onMoveCaravan, onBgFile }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const vp = useRef({ zoom: 1, panX: 0, panY: 0, init: false, cw: 0, ch: 0 });

  const apply = useCallback(() => {
    const cv = canvasRef.current; if (!cv) return;
    cv.style.transform = `translate(${vp.current.panX}px, ${vp.current.panY}px) scale(${vp.current.zoom})`;
  }, []);

  // Size canvas to the bg image; fit on first load.
  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    if (m.imageData) {
      const img = new Image();
      img.onload = () => {
        cv.style.width = `${img.naturalWidth}px`; cv.style.height = `${img.naturalHeight}px`;
        vp.current.cw = img.naturalWidth; vp.current.ch = img.naturalHeight;
        if (!vp.current.init) {
          const sr = stageRef.current.getBoundingClientRect();
          const z = Math.min(sr.width / img.naturalWidth, sr.height / img.naturalHeight) || 1;
          vp.current.zoom = z; vp.current.panX = (sr.width - img.naturalWidth * z) / 2; vp.current.panY = (sr.height - img.naturalHeight * z) / 2;
          vp.current.init = true;
        }
        apply();
      };
      img.src = m.imageData;
    } else { cv.style.width = "100%"; cv.style.height = "100%"; apply(); }
  }, [m.imageData, apply]);

  const zoomBy = (f) => {
    const sr = stageRef.current.getBoundingClientRect(), mx = sr.width / 2, my = sr.height / 2;
    const nz = Math.max(0.1, Math.min(8, vp.current.zoom * f));
    vp.current.panX = mx - (mx - vp.current.panX) * (nz / vp.current.zoom);
    vp.current.panY = my - (my - vp.current.panY) * (nz / vp.current.zoom);
    vp.current.zoom = nz; apply();
  };

  const onWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const sr = stageRef.current.getBoundingClientRect();
    const mx = e.clientX - sr.left, my = e.clientY - sr.top;
    const nz = Math.max(0.1, Math.min(8, vp.current.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    vp.current.panX = mx - (mx - vp.current.panX) * (nz / vp.current.zoom);
    vp.current.panY = my - (my - vp.current.panY) * (nz / vp.current.zoom);
    vp.current.zoom = nz; apply();
  };

  const onPointerDown = (e) => {
    if (e.target.closest(".map-token")) return; // tokens handle their own drag
    e.preventDefault();
    const stage = stageRef.current;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("map-stage--panning");
    const sx = e.clientX, sy = e.clientY, px = vp.current.panX, py = vp.current.panY;
    const mv = (ev) => { vp.current.panX = px + (ev.clientX - sx); vp.current.panY = py + (ev.clientY - sy); apply(); };
    const up = () => { stage.removeEventListener("pointermove", mv); stage.removeEventListener("pointerup", up); stage.classList.remove("map-stage--panning"); };
    stage.addEventListener("pointermove", mv); stage.addEventListener("pointerup", up);
  };

  const startTokenDrag = (e, onDrop) => {
    e.preventDefault(); e.stopPropagation();
    const tok = e.currentTarget, canvas = canvasRef.current;
    tok.setPointerCapture(e.pointerId); tok.classList.add("map-token--drag");
    const at = (ev) => { const rect = canvas.getBoundingClientRect(); return { px: Math.max(0, Math.min(rect.width - 1, ev.clientX - rect.left)), py: Math.max(0, Math.min(rect.height - 1, ev.clientY - rect.top)), rect }; };
    const move = (ev) => { const { px, py, rect } = at(ev); tok.style.left = `${(px / rect.width) * 100}%`; tok.style.top = `${(py / rect.height) * 100}%`; };
    const up = (ev) => {
      tok.releasePointerCapture(e.pointerId); tok.removeEventListener("pointermove", move); tok.removeEventListener("pointerup", up);
      tok.classList.remove("map-token--drag");
      const { px, py, rect } = at(ev);
      const col = Math.max(0, Math.min(m.cols - 1, Math.floor(px / (rect.width / m.cols))));
      const row = Math.max(0, Math.min(m.rows - 1, Math.floor(py / (rect.height / m.rows))));
      onDrop(col, row);
    };
    tok.addEventListener("pointermove", move); tok.addEventListener("pointerup", up);
  };

  const Token = ({ spec, onDrop }) => (
    <div className={`map-token${spec.cls ? " " + spec.cls : ""}${spec.locked ? " map-token--locked" : ""}`}
      title={`${spec.name}${spec.locked ? " · fijado" : " · arrastra para mover"}`}
      style={{ left: `${((spec.x + 0.5) / m.cols) * 100}%`, top: `${((spec.y + 0.5) / m.rows) * 100}%` }}
      onPointerDown={spec.locked ? undefined : (e) => startTokenDrag(e, onDrop)}>
      {spec.image ? <img className="map-token__img" src={spec.image} alt={spec.name} /> : <span className="map-token__ini">{spec.glyph}</span>}
      <span className="map-token__name">{spec.name}</span>
      {spec.locked && <span className="map-token__lock">🔒</span>}
    </div>
  );

  const lines = [];
  for (let cc = 0; cc <= m.cols; cc++) lines.push(<line key={`c${cc}`} x1={cc} y1={0} x2={cc} y2={m.rows} className="map-grid__line" />);
  for (let rr = 0; rr <= m.rows; rr++) lines.push(<line key={`r${rr}`} x1={0} y1={rr} x2={m.cols} y2={rr} className="map-grid__line" />);

  return (
    <div ref={stageRef} id="map-stage" className={`map-stage${m.imageData ? "" : " map-stage--empty"}`}
      onWheel={onWheel} onPointerDown={onPointerDown}
      onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("drop-over"); }}
      onDragLeave={(e) => e.currentTarget.classList.remove("drop-over")}
      onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove("drop-over"); const f = e.dataTransfer?.files?.[0]; if (f && f.type.startsWith("image/")) onBgFile(f); }}>
      <div ref={canvasRef} className="map-canvas" style={{ backgroundImage: m.imageData ? `url("${m.imageData}")` : "none" }}>
        {!m.imageData && <div className="map-stage__hint">🗺️<br />Suelta una imagen de fondo o pulsa “Fondo…”</div>}
        <svg className="map-grid" viewBox={`0 0 ${m.cols} ${m.rows}`} preserveAspectRatio="none">{lines}</svg>
        {m.caravanX >= 0 && m.caravanY >= 0 && (
          <Token spec={{ cls: "map-token--caravan", name: "Caravana", image: m.caravanTokenImage, glyph: "🐪", x: m.caravanX, y: m.caravanY, locked: m.caravanLocked }} onDrop={onMoveCaravan} />
        )}
        {m.tokens.filter((t) => t.x >= 0 && t.y >= 0).map((t) => (
          <Token key={t.characterId} spec={{ name: t.name, image: t.iconImage, glyph: (t.name || "?").trim().charAt(0).toUpperCase() || "?", x: t.x, y: t.y, locked: t.locked }} onDrop={(col, row) => onMoveChar(t.characterId, col, row)} />
        ))}
      </div>
      <div className="map-zoom">
        <div className="map-zoom__hint" title="La rueda desplaza la página; Ctrl/⌘ + rueda hace zoom">Ctrl+rueda = zoom</div>
        <button className="map-zoom__btn" type="button" title="Acercar" onClick={(e) => { e.stopPropagation(); zoomBy(1.2); }}>＋</button>
        <button className="map-zoom__btn" type="button" title="Alejar" onClick={(e) => { e.stopPropagation(); zoomBy(1 / 1.2); }}>－</button>
      </div>
    </div>
  );
}

function RosterRow({ r, onPlace, onRemove, onLock, onIcon }) {
  return (
    <div className={`map-roster__row${r.id === "caravan" ? " map-roster__row--caravan" : ""}`}>
      <span className="map-roster__name">{r.name}</span>
      <span className="muted">{r.placed ? `casilla (${r.x + 1}, ${r.y + 1})` : "sin colocar"}</span>
      <button className="mini" type="button" onClick={() => onPlace(r.id)}>{r.placed ? "Recolocar" : "Colocar"}</button>
      {r.placed && <button className="mini del" type="button" onClick={() => onRemove(r.id)}>Quitar</button>}
      <button className={`mini${r.locked ? "" : " mini--off"}`} type="button" title="Fijar / liberar" onClick={() => onLock(r.id, !r.locked)}>{r.locked ? "🔒 Fijado" : "🔓 Libre"}</button>
      <button className="mini" type="button" title="Subir imagen del token" onClick={() => onIcon(r.id)}>{r.iconLabel}</button>
    </div>
  );
}

export default function MapView() {
  const { state, flash } = useApp();
  const player = state.currentPlayer;
  const [maps, setMaps] = useState([]);
  const [map, setMap] = useState(null);
  const [newName, setNewName] = useState("");
  const [rename, setRename] = useState("");
  const [cols, setCols] = useState(12);
  const [rows, setRows] = useState(8);
  const bgInput = useRef(null);
  const tokenInput = useRef(null);
  const iconTarget = useRef(null);
  const mapRef = useRef(null);   // latest map for the poller
  mapRef.current = map;

  const selectMap = useCallback(async (id) => {
    try { const m = await svc.getMap(id); setMap(m); setRename(m.name); setCols(m.cols); setRows(m.rows); }
    catch (err) { flash(err.message); }
  }, [flash]);

  const loadMaps = useCallback(async () => {
    if (!player) return;
    try {
      const list = await svc.getMaps(player.id);
      setMaps(list);
      if (!list.length) { setMap(null); return; }
      const cur = mapRef.current && list.some((m) => m.id === mapRef.current.id) ? mapRef.current.id : list[0].id;
      await selectMap(cur);
    } catch (err) { flash(err.message); }
  }, [player, selectMap, flash]);

  useEffect(() => { loadMaps(); }, [player?.id]);

  // 1s polling: refresh token positions if changed, unless mid-drag/pan.
  useEffect(() => {
    const t = setInterval(async () => {
      const m = mapRef.current; if (!m) return;
      const stage = document.getElementById("map-stage");
      if (stage && (stage.classList.contains("map-stage--panning") || stage.querySelector(".map-token--drag"))) return;
      try { const fresh = await svc.getMap(m.id); if (tokenSnapshot(fresh) !== tokenSnapshot(m)) setMap(fresh); } catch { /* ignore poll errors */ }
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const save = async (fn) => { try { const m = await fn(); setMap(m); setRename(m.name); setCols(m.cols); setRows(m.rows); } catch (err) { flash(err.message); } };

  async function createMap(e) {
    e.preventDefault();
    try { const created = await svc.createMap(player.id, { name: newName.trim() || "Mapa", cols: 12, rows: 8 }); setNewName(""); const list = await svc.getMaps(player.id); setMaps(list); await selectMap(created.id); }
    catch (err) { flash(err.message); }
  }
  const saveSettings = (e) => { e.preventDefault(); if (!map) return; save(() => svc.updateMap(map.id, { name: rename.trim() || map.name, imageData: null, caravanTokenImage: null, cols: clampInt(cols, map.cols), rows: clampInt(rows, map.rows) })); };
  const saveImage = (kind, url) => map && save(() => svc.updateMap(map.id, { name: map.name, cols: map.cols, rows: map.rows, imageData: kind === "bg" ? url : null, caravanTokenImage: kind === "caravan" ? url : null }));
  const readImage = (file, cb) => { if (!file.type.startsWith("image/")) return flash("El archivo no es una imagen."); const r = new FileReader(); r.onload = () => cb(String(r.result)); r.readAsDataURL(file); };

  async function deleteCurrent() {
    if (!map || !confirm(`¿Borrar el mapa "${map.name}"?`)) return;
    try { await svc.deleteMap(map.id); setMap(null); await loadMaps(); } catch (err) { flash(err.message); }
  }

  const place = (id, x, y, locked) => id === "caravan"
    ? save(() => svc.moveCaravanToken(map.id, { x, y, locked }))
    : save(() => svc.moveMapToken(map.id, id, { x, y, locked }));
  const xyOf = (id) => { if (id === "caravan") return { x: map.caravanX, y: map.caravanY }; const t = map.tokens.find((t) => t.characterId === id); return { x: t?.x ?? -1, y: t?.y ?? -1 }; };

  function onTokenFile(e) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f || iconTarget.current == null) return;
    readImage(f, (url) => iconTarget.current === "caravan" ? saveImage("caravan", url) : save(async () => { await svc.setCharIcon(iconTarget.current, url); return svc.getMap(map.id); }));
  }

  return (
    <section id="view-map" className="view fade-in">
      <div className="map-head">
        <h2>Mapas de la Caravana</h2>
        <form className="inline-form" onSubmit={createMap}>
          <input placeholder="Nombre del mapa" autoComplete="off" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit">+ Nuevo mapa</button>
        </form>
      </div>

      <div id="map-tabs" className="map-tabs">
        {maps.length === 0 ? <p className="muted">Sin mapas. Crea uno arriba.</p>
          : maps.map((mp) => (
            <button key={mp.id} type="button" className={`map-tab${map && mp.id === map.id ? " map-tab--active" : ""}`} title={`${mp.cols}×${mp.rows}${mp.hasImage ? " · con fondo" : ""}`} onClick={() => selectMap(mp.id)}>{mp.name || "(sin nombre)"}</button>
          ))}
      </div>

      {map && (
        <div id="map-toolbar" className="map-toolbar">
          <form className="inline-form" onSubmit={saveSettings}>
            <label className="field field--inline"><span className="field__label">Nombre</span><input value={rename} onChange={(e) => setRename(e.target.value)} /></label>
            <label className="field field--inline"><span className="field__label">Cols</span><input type="number" min="1" max="60" step="1" value={cols} onChange={(e) => setCols(e.target.value)} /></label>
            <label className="field field--inline"><span className="field__label">Filas</span><input type="number" min="1" max="60" step="1" value={rows} onChange={(e) => setRows(e.target.value)} /></label>
            <button type="submit">Guardar</button>
            <button type="button" className="mini" onClick={() => { iconTarget.current = null; bgInput.current.click(); }}>Fondo…</button>
            <button type="button" className="mini del" onClick={() => saveImage("bg", "")}>Quitar fondo</button>
            <button type="button" className="mini del" onClick={deleteCurrent}>Borrar mapa</button>
          </form>
        </div>
      )}

      <div className="map-wrap">
        {map && <MapStage m={map} onMoveChar={(cid, x, y) => place(cid, x, y, false)} onMoveCaravan={(x, y) => place("caravan", x, y, false)} onBgFile={(f) => readImage(f, (url) => saveImage("bg", url))} />}
      </div>

      {map && (
        <div id="map-roster" className="map-roster">
          <RosterRow r={{ name: "🐪 Caravana", placed: map.caravanX >= 0 && map.caravanY >= 0, x: map.caravanX, y: map.caravanY, locked: map.caravanLocked, id: "caravan", iconLabel: "Imagen" }}
            onPlace={(id) => place(id, Math.floor(map.cols / 2), Math.floor(map.rows / 2), false)} onRemove={(id) => place(id, -1, -1, false)} onLock={(id, locked) => { const xy = xyOf(id); place(id, xy.x, xy.y, locked); }} onIcon={(id) => { iconTarget.current = id; tokenInput.current.click(); }} />
          {map.tokens.map((t) => (
            <RosterRow key={t.characterId} r={{ name: t.name || "(sin nombre)", placed: t.x >= 0 && t.y >= 0, x: t.x, y: t.y, locked: t.locked, id: t.characterId, iconLabel: "Icono" }}
              onPlace={(id) => place(id, Math.floor(map.cols / 2), Math.floor(map.rows / 2), false)} onRemove={(id) => place(id, -1, -1, false)} onLock={(id, locked) => { const xy = xyOf(id); place(id, xy.x, xy.y, locked); }} onIcon={(id) => { iconTarget.current = id; tokenInput.current.click(); }} />
          ))}
        </div>
      )}

      <input ref={bgInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) readImage(f, (url) => saveImage("bg", url)); }} />
      <input ref={tokenInput} type="file" accept="image/*" hidden onChange={onTokenFile} />
    </section>
  );
}
