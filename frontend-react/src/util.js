// Small shared formatters, ported from dom-utils.js.
export const fmt = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : 0);
export const pct = (cur, max) => (max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0);
