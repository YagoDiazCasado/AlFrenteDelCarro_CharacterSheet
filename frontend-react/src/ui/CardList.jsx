/*
 * CardList.jsx — port of dom-utils.renderCardList. Same markup/classes so
 * the ported CSS styles it unchanged. Two modes: plain (no actions -> a
 * button card) and actions (div card + main button + acts row).
 */
export default function CardList({ items, label, selectedId, emptyText, onSelect, actions, isProtected }) {
  if (!items.length) return <p className="muted">{emptyText || "Vacío."}</p>;

  return items.map((item) => {
    const selected = selectedId != null && item.id === selectedId;
    const text = label ? label(item) : String(item.id);
    const protectedOn = isProtected ? isProtected(item) : false;
    const acts = actions ? actions(item).filter(Boolean) : null;

    if (!acts) {
      return (
        <button
          key={item.id}
          type="button"
          className={`card${selected ? " card--selected" : ""}`}
          data-name={text.toLowerCase()}
          onClick={() => onSelect && onSelect(item)}
        >
          {text}
        </button>
      );
    }

    return (
      <div
        key={item.id}
        className={`card card--actions${selected ? " card--selected" : ""}${protectedOn ? " card--protected" : ""}`}
        data-name={text.toLowerCase()}
      >
        <button type="button" className="card__main" onClick={() => onSelect && onSelect(item)}>
          {protectedOn && <span className="card__shield" title="Protegido (Jugador)">🛡️</span>}
          {text}
        </button>
        <div className="card__acts">
          {acts.map((a, i) => (
            <button
              key={i}
              type="button"
              className={["mini", a.cls].filter(Boolean).join(" ")}
              title={a.title || a.label}
              disabled={a.disabled}
              onClick={(e) => { e.stopPropagation(); a.onClick(); }}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    );
  });
}
