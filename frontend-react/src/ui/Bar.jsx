/*
 * Bar.jsx — port of dom-utils.renderBar. Thin colored clickable progress
 * bar with +/- steppers, click-to-edit-value modal, optional per-third
 * segments, level-up button (when maxed), and an extra action button.
 */
import { useState } from "react";
import { fmt, pct } from "../util.js";

export default function Bar({ label, current, max, maxed, color, unit, segments, onMinus, onPlus, onDelta, levelUpLabel, onLevelUp, extra }) {
  const [editVal, setEditVal] = useState(null); // null = closed
  const isMax = maxed ?? (max > 0 && current >= max);
  const value = `${fmt(current)} / ${fmt(max)}${unit ? " " + unit : ""}`;

  const submitEdit = (e) => {
    e.preventDefault();
    const n = parseInt(editVal, 10);
    setEditVal(null);
    if (Number.isFinite(n) && n - current !== 0) onDelta(n - current);
  };

  return (
    <div className={`pbar pbar--thin${isMax ? " pbar--max" : ""}`} title={`${label}: ${value}`}>
      <div className="pbar__head"><span className="pbar__name">{label}</span><span>{value}</span></div>
      <div className="pbar__row">
        {onMinus && <button className="step step--sm" type="button" title={`Bajar ${label} en 1`} onClick={onMinus}>−</button>}
        <div className={`bar${onDelta ? " bar--clickable" : ""}`} title={onDelta ? `${label}: clic para editar valor` : undefined}
          onClick={onDelta ? () => setEditVal(String(current)) : undefined}>
          <div className="bar__fill" style={{ width: `${pct(current, max)}%`, background: color && !isMax ? color : undefined }} />
        </div>
        {onPlus && <button className="step step--sm" type="button" title={`Subir ${label} en 1`} onClick={onPlus}>+</button>}
      </div>

      {segments?.length > 0 && (
        <div className="bar-seg">{segments.map((s, i) => <span key={i} className="bar-seg__cell" title={`Tercio: ${s}`}>{s}</span>)}</div>
      )}
      {isMax && onLevelUp && <button className="levelup" type="button" onClick={onLevelUp}>{levelUpLabel || "Subir nivel"}</button>}
      {extra && <button className="bar-extra" type="button" title={extra.title || extra.label} onClick={extra.onClick}>{extra.label}</button>}

      {editVal !== null && (
        <>
          <div className="modal-scrim" onClick={() => setEditVal(null)} />
          <div className="modal modal--bar" role="dialog" aria-modal="true">
            <div className="modal__head"><h3>Editar {label}</h3>
              <button type="button" className="modal__close" title="Cerrar" onClick={() => setEditVal(null)}>✕</button></div>
            <form className="modal__form" onSubmit={submitEdit}>
              <label className="field"><span className="field__label">Nuevo valor (0 – {fmt(max)})</span>
                <input type="number" step="1" min="0" max={String(max)} autoFocus value={editVal} onChange={(e) => setEditVal(e.target.value)} /></label>
              <button type="submit">Guardar</button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
