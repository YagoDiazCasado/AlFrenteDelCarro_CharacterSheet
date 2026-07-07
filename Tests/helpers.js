/*
 * helpers.js — shared harness for the API integration tests.
 * Zero dependencies: uses Node's global fetch. Talks to the live backend
 * (default http://localhost:8080/api, override with API_BASE). Each test
 * file creates its own caravan fixture and deletes it after (cascade wipes
 * children), so runs are isolated and never touch real data.
 */
import assert from "node:assert/strict";

export const BASE = process.env.API_BASE || "http://localhost:8080/api";

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${await res.text().catch(() => "")}`);
  return res.status === 204 ? null : res.json();
}

// The 12 editable secondary stats (mirror of the app's SECONDARY_KEYS).
export const SECONDARY_KEYS = [
  "unionCuerpoMente", "precision", "aprendizaje",
  "cardio", "fuerza", "explosividad",
  "robustez", "endereza", "recuperacion",
  "memoria", "percepcion", "personalidad",
];

export const createPlayer = (name) => api("/players", { method: "POST", body: { name } });
export const delPlayer = (id) => api(`/players/${id}`, { method: "DELETE" });

// Create a character and return its FULL dto (incl. .derived).
export async function mkChar(playerId, ov = {}) {
  const created = await api("/characters", {
    method: "POST",
    body: { playerId, name: "T", sangre: "Zeta", raza: "Oro", fe: "Zefir", paletteName: "default", ...ov },
  });
  return api(`/characters/${created.id}`);
}

// Build the full UpdateCharacterDto from a character + overrides (the app
// sends the whole editable surface on every PUT).
export function updatePayload(c, ov = {}) {
  const b = {
    name: c.name, paletteName: c.paletteName, sangre: c.sangre, raza: c.raza, fe: c.fe,
    nivelFisico: c.nivelFisico, nivelEspiritu: c.nivelEspiritu, xpFisico: c.xpFisico, locura: c.locura,
  };
  for (const k of SECONDARY_KEYS) b[k] = c[k];
  return { ...b, ...ov };
}

export const updateChar = (c, ov = {}) => api(`/characters/${c.id}`, { method: "PUT", body: updatePayload(c, ov) });

// Assert a ~equals b within eps (derived stats are floating point).
export const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `expected ${a} ≈ ${b}`);
