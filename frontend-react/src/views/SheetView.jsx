/*
 * SheetView.jsx — port of sheet-view.js + dom-utils sheet renderers +
 * drag-manager + layout-engine. Drag-reorderable 2-column dashboard
 * (identity/bars/vitals/stats/gear), collapsible panels, clickable
 * XP/Locura/HP/Sangre bars, stat dials + dot-scales, derived nodes,
 * portrait dropzone. No game math — stats commit to the server and the
 * recomputed sheet renders back. ponytail: native HTML5 DnD reorder
 * (persisted) without the FLIP ghost animation.
 */
import { useEffect, useRef, useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import { SECONDARY_KEYS, BAR_STEP, STAT_GROUPS, STAT_INFO, PRIMARY_INFO, DERIVED_FIELDS, DERIVED_INFO, MAX_STAT_LEVEL } from "../state/constants.js";
import * as svc from "../api/client.js";
import { fmt } from "../util.js";
import { loadLayout, serializeLayout, movePanel } from "../state/layout.js";
import Bar from "../ui/Bar.jsx";
import { Dial, DotScale, StatNode } from "../ui/StatWidgets.jsx";

const BAR_COLOR = { xp: "#2b8cff", locura: "#9b5bff", hp: "#1fd17a", sangre: "#ff3b5c" };
const PANEL_LABEL = { identity: "Identidad", bars: "Progreso", vitals: "Vitalidad", stats: "Estadísticas", gear: "Equipo y Derivados" };

function payload(c, ov = {}) {
  const base = {
    name: c.name, paletteName: c.paletteName, sangre: c.sangre, raza: c.raza, fe: c.fe,
    nivelFisico: c.nivelFisico, nivelEspiritu: c.nivelEspiritu, xpFisico: c.xpFisico, locura: c.locura,
  };
  for (const k of SECONDARY_KEYS) base[k] = c[k];
  return { ...base, ...ov };
}

function Panel({ id, col, label, onDragPanel, onDropPanel, children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [over, setOver] = useState(false);
  return (
    <div className={`dash-panel${collapsed ? " dash-panel--collapsed" : ""}${over ? " drop-swap" : ""}`}
      data-panel={id}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onDropPanel(col, id); }}>
      <div className="drag-handle" draggable="true"
        onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDragPanel(id); }}>
        <span className="drag-dots">⠿</span>
        <span className="drag-label">{label}</span>
        <button className="panel-toggle" type="button" title="Colapsar / Expandir" onClick={(e) => { e.stopPropagation(); setCollapsed((c) => !c); }}>▾</button>
      </div>
      <div className="panel-body">{children}</div>
    </div>
  );
}

function Stepper({ label, value, onSet }) {
  return (
    <div className="stepper">
      <span className="field__label">{label}</span>
      <button className="step" type="button" onClick={() => onSet(value - 1)}>−</button>
      <span className="stepper__val">{value}</span>
      <button className="step" type="button" onClick={() => onSet(value + 1)}>+</button>
    </div>
  );
}

function GearBlock({ title, children }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`rblock collapsible${collapsed ? " panel--collapsed" : ""}`}>
      <h3 className="collapse-head" onClick={(e) => { if (e.target.closest("button,input")) return; setCollapsed((c) => !c); }}>
        {title}<span className="collapse-chevron" aria-hidden="true">▾</span>
      </h3>
      <div className="collapse-body"><div className="collapse-inner">{children}</div></div>
    </div>
  );
}

export default function SheetView({ goto }) {
  const { state, patch, flash } = useApp();
  const c = state.currentCharacter;
  const [layout, setLayout] = useState(() => loadLayout(c?.layoutConfig));
  const [name, setName] = useState(c?.name || "");
  const dragId = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => { if (c) { setLayout(loadLayout(c.layoutConfig)); setName(c.name); } }, [c?.id]);
  if (!c) return <section id="view-sheet" className="view fade-in"><p className="muted">Elige un personaje.</p></section>;
  const d = c.derived || {};

  const run = async (fn) => { try { patch({ currentCharacter: await fn() }); } catch (err) { flash(err.message); } };
  const commit = (ov) => run(() => svc.updateCharacter(c.id, payload(c, ov)));
  const setVitals = (hp, sangre) => run(() => svc.setVitals(c.id, {
    currentHp: hp == null ? d.effectiveHp : Math.max(0, hp),
    currentSangre: sangre == null ? d.effectiveSangre : Math.max(0, sangre),
  }));
  const setImage = (url) => run(() => svc.setImage(c.id, url));

  function onDropPanel(col, beforeId) {
    const id = dragId.current;
    if (!id || id === beforeId) return;
    const next = movePanel(layout, id, col, beforeId);
    setLayout(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => svc.setLayout(c.id, serializeLayout(next)).catch((e) => flash("Layout no guardado: " + e.message)), 600);
  }

  function onPortraitFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.readAsDataURL(file);
  }

  function skillsSummary() {
    return c.skillChoices.map((ch) => {
      const node = state.catalog[ch.category]?.nodes.find((n) => n.key === ch.key && n.level === ch.level && n.option === ch.option);
      return { category: ch.category, level: ch.level, name: node?.name || "", description: node?.description || "" };
    }).sort((a, b) => a.category.localeCompare(b.category) || a.level - b.level);
  }

  const over = (d.pesoInventario ?? 0) > (d.cargaMax ?? 1);
  const weightBtn = (
    <button className={`weight-btn weight-btn--inline${over ? " danger-border" : ""}`} type="button" title="Ir al Inventario" onClick={() => goto && goto("inventory")}>
      <span className="muted">⚖</span><span>{fmt(d.pesoInventario)} / {fmt(d.cargaMax)} kg</span><span className="muted small">→ Inv</span>
    </button>
  );

  const PANELS = {
    identity: (
      <div className="identity-portrait-layout">
        <div className="portrait-side">
          <div id="portrait-dropzone" className="dropzone"
            onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("drop-over"); }}
            onDragLeave={(e) => e.currentTarget.classList.remove("drop-over")}
            onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove("drop-over"); onPortraitFile(e.dataTransfer?.files?.[0]); }}>
            {c.imageData ? (
              <>
                <img className="portrait-img" src={c.imageData} alt={c.name} />
                <button className="portrait-clear" type="button" title="Quitar imagen" onClick={() => setImage("")}>✕</button>
              </>
            ) : (
              <label className="portrait-empty" title="Clic para elegir imagen · también puedes arrastrar">
                🖼️<br /><span>Clic o arrastra<br />una imagen</span>
                <input type="file" accept="image/*" hidden onChange={(e) => onPortraitFile(e.target.files?.[0])} />
              </label>
            )}
          </div>
        </div>
        <div className="identity-side">
          <div className="sheet-top">
            <label className="field field--inline"><span className="field__label">Nombre</span>
              <input className="sheet-name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => commit({ name: name.trim() || c.name })} /></label>
          </div>
          <div className="sheet-levels">
            <Stepper label="Nv Físico" value={c.nivelFisico} onSet={(v) => commit({ nivelFisico: Math.max(1, v) })} />
            <Stepper label="Nv Espíritu" value={c.nivelEspiritu} onSet={(v) => { const next = Math.max(1, v); const delta = next - c.nivelEspiritu; commit({ nivelEspiritu: next, nivelFisico: Math.max(1, c.nivelFisico + delta) }); }} />
          </div>
          <div>{weightBtn}</div>
        </div>
      </div>
    ),
    bars: (
      <div className="bars-row">
        <div className="bar-cell">
          <Bar label="Locura (g)" current={c.locura} max={d.goalLocura} unit="g" color={BAR_COLOR.locura} segments={["-1", "-d4", "-2d4"]}
            onMinus={() => commit({ locura: c.locura - BAR_STEP.locura })} onPlus={() => commit({ locura: c.locura + BAR_STEP.locura })}
            onDelta={(n) => commit({ locura: c.locura + n })}
            levelUpLabel="Ungirse (+Físico +Espíritu)" onLevelUp={() => commit({ nivelFisico: c.nivelFisico + 1, nivelEspiritu: c.nivelEspiritu + 1, locura: c.locura - d.goalLocura })} />
        </div>
        <div className="bar-cell">
          <Bar label="XP Físico" current={c.xpFisico} max={d.goalXpFisico} color={BAR_COLOR.xp}
            onMinus={() => commit({ xpFisico: c.xpFisico - BAR_STEP.xp })} onPlus={() => commit({ xpFisico: c.xpFisico + BAR_STEP.xp })}
            onDelta={(n) => commit({ xpFisico: c.xpFisico + n })}
            levelUpLabel="Subir Nivel Físico" onLevelUp={() => commit({ nivelFisico: c.nivelFisico + 1, xpFisico: c.xpFisico - d.goalXpFisico })} />
        </div>
      </div>
    ),
    vitals: (
      <div className="vitals-left">
        <div className="bar-cell">
          <Bar label="HP" current={d.effectiveHp} max={d.hp} maxed={false} color={BAR_COLOR.hp}
            onMinus={() => setVitals(d.effectiveHp - BAR_STEP.hp, null)} onPlus={() => setVitals(d.effectiveHp + BAR_STEP.hp, null)}
            onDelta={(n) => setVitals(d.effectiveHp + n, null)}
            extra={{ label: "💤 Dormir", title: "Rellena HP al máximo permitido por la sangre actual", onClick: () => setVitals(d.hp, null) }} />
        </div>
        <div className="bar-cell">
          <Bar label="Sangre" current={d.effectiveSangre} max={d.sangreDisponible} maxed={false} color={BAR_COLOR.sangre}
            onMinus={() => setVitals(null, d.effectiveSangre - BAR_STEP.sangre)} onPlus={() => setVitals(null, d.effectiveSangre + BAR_STEP.sangre)}
            onDelta={(n) => setVitals(null, d.effectiveSangre + n)} />
        </div>
      </div>
    ),
    stats: (
      <div className="sheet-stats">
        <div className="points-banner points-banner--col">
          <span title="Nivel Físico + 59 (nivel 1 = 60 puntos)">Máx: {fmt(d.puntosMax)}</span>
          <span title="Suma de las 12 estadísticas secundarias">Repartidos: {fmt(d.repartidos)}</span>
          <span className={(d.faltantes ?? 0) >= 0 ? "ok" : "danger"} title="Máx − Repartidos">Faltan: {fmt(d.faltantes)}</span>
        </div>
        <div className="stats-block">
          {STAT_GROUPS.map((g) => (
            <div key={g.primary} className="stat-group2">
              <Dial value={d[g.derivedKey] ?? 0} maxScale={MAX_STAT_LEVEL} label={g.primary} tip={PRIMARY_INFO[g.derivedKey]} />
              <div className="stat-group2__rows">
                {g.secondaries.map((s) => (
                  <DotScale key={s.key} statKey={s.key} value={c[s.key] ?? 0} label={s.label} tip={STAT_INFO[s.key] || s.label} faltantes={d.faltantes ?? 0}
                    onSet={(key, val) => commit({ [key]: val })} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="node-grid">
          {DERIVED_FIELDS.map((fld) => (
            <StatNode key={fld.key} value={`${fmt(d[fld.key])}${fld.unit ? " " + fld.unit : ""}`} label={fld.label} tip={DERIVED_INFO[fld.key] || fld.label} />
          ))}
        </div>
      </div>
    ),
    gear: (
      <div className="sheet-col sheet-gear">
        <GearBlock title="Equipo">
          <div className="kv" title="Suma de armadura de piezas equipadas"><span className="muted">Armadura total</span><strong>{fmt(d.armadura)}</strong></div>
          {c.equipment.filter((p) => p.equipped).length === 0 ? <p className="muted">Sin armadura equipada.</p>
            : c.equipment.filter((p) => p.equipped).map((p) => (
              <div key={p.id} className="mini-row" title={`${fmt(p.peso)} kg${p.description ? " — " + p.description : ""}`}>{p.slot}: {p.name || "—"} (def {fmt(p.armadura)})</div>
            ))}
        </GearBlock>
        <GearBlock title="Armas">
          <div className="kv" title="Daño real = daño arma + daño base"><span className="muted">Daño real total</span><strong>{fmt(c.weapons.reduce((s, w) => s + (w.danoReal || 0), 0))}</strong></div>
          {c.weapons.length === 0 ? <p className="muted">Sin armas.</p>
            : c.weapons.map((w) => <div key={w.id > 0 ? w.id : `v${w.slot}`} className="mini-row" title={`Arma ${fmt(w.danoArma)} + base${w.description ? " — " + w.description : ""}`}>{w.slot}: {w.name || "—"} → {fmt(w.danoReal)}</div>)}
        </GearBlock>
        <GearBlock title={`Oraciones (máx ${fmt(d.oracionesMax)})`}>
          {c.oraciones.length === 0 ? <p className="muted">Sin oraciones.</p>
            : c.oraciones.map((o) => <div key={o.id} className="mini-row" title={o.efecto || ""}><strong>{o.name}</strong> <span className="muted">{o.efecto || ""}</span></div>)}
        </GearBlock>
        <GearBlock title="Habilidades desbloqueadas">
          {skillsSummary().length === 0 ? <p className="muted">Ninguna elegida.</p>
            : skillsSummary().map((s, i) => <div key={i} className="mini-row" title={s.description || ""}>[{s.category} {s.level}] {s.name || "(sin nombre)"}</div>)}
        </GearBlock>
      </div>
    ),
  };

  const renderCol = (col) => (
    <div className="dash-col" id={`dash-col-${col}`} data-col={col}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); onDropPanel(col, null); }}>
      {layout[col].map((id) => (
        <Panel key={id} id={id} col={col} label={PANEL_LABEL[id]} onDragPanel={(pid) => { dragId.current = pid; }} onDropPanel={onDropPanel}>
          {PANELS[id]}
        </Panel>
      ))}
    </div>
  );

  return (
    <section id="view-sheet" className="view fade-in">
      <div className="dash-grid" id="sheet-dash">
        {renderCol("left")}
        {renderCol("right")}
      </div>
    </section>
  );
}
