/*
 * StatWidgets.jsx — port of dom-utils dial/dot-scale/stat-node/dice-badge.
 * SVG radial dial for primaries, dot-scale editor for secondaries, circular
 * node for derived. Tooltips via native `title` (ponytail: skipped the
 * custom cursor-following .skill-tip).
 */
import { diceForLevel, MAX_STAT_LEVEL } from "../state/constants.js";
import { fmt } from "../util.js";

export function DiceBadge({ level, extraCls }) {
  const die = diceForLevel(level);
  return <span className={`die die--${die}${extraCls ? " " + extraCls : ""}`} title={`${die} — Tirada de estadística (nivel ${fmt(level)})`}>{die}</span>;
}

export function Dial({ value, maxScale, label, sub, tip, dice = true }) {
  const r = 26, cx = 32, cy = 32, circ = 2 * Math.PI * r;
  const frac = maxScale > 0 ? Math.max(0, Math.min(1, value / maxScale)) : 0;
  return (
    <div className="dial" title={tip ? `${label} — ${tip}` : label}>
      <svg viewBox="0 0 64 64" className="dial__svg">
        <circle cx={cx} cy={cy} r={r} className="dial__track" />
        <circle cx={cx} cy={cy} r={r} className="dial__arc" transform={`rotate(-90 ${cx} ${cy})`}
          strokeDasharray={circ} strokeDashoffset={circ * (1 - frac)} />
        <text x={cx} y={cy + 5} textAnchor="middle" className="dial__num">{fmt(value)}</text>
      </svg>
      <div className="dial__label">{label}</div>
      {dice && <DiceBadge level={value} extraCls="die--dial" />}
      {sub && <div className="dial__sub">{sub}</div>}
    </div>
  );
}

export function DotScale({ statKey, value, label, tip, faltantes = Infinity, onSet }) {
  const maxReach = value + Math.max(0, faltantes);
  return (
    <div className="dot-row" title={tip ? `${label} — ${tip}` : label}>
      <span className="dot-row__label">{label}</span>
      <div className="dot-row__dots">
        {Array.from({ length: MAX_STAT_LEVEL }, (_, i) => i + 1).map((i) => (
          <button key={i} type="button"
            className={`dot${value >= i ? " dot--on" : ""}`}
            disabled={i > maxReach}
            onClick={() => onSet(statKey, value === i ? i - 1 : i)} />
        ))}
      </div>
      <span className="dot-row__val">{value}</span>
      <DiceBadge level={value} extraCls="die--row" />
    </div>
  );
}

export function StatNode({ value, label, tip }) {
  return (
    <div className="stat-node" title={tip ? `${label} — ${tip}` : label}>
      <div className="stat-node__ring">{value}</div>
      <div className="stat-node__label">{label}</div>
    </div>
  );
}
