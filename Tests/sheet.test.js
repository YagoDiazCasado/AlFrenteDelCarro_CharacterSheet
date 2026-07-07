/*
 * sheet.test.js — Hoja (Sheet) features that touch the backend: derived-stat
 * formulas, stats→primaries, vitals, levels, points budget, portrait, layout.
 * (Drag-reorder, collapse, tooltips, the weight-button jump, and the bar
 * click UI are client-only → see MANUAL-TESTS.md.)
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { api, createPlayer, delPlayer, mkChar, updateChar, near, SECONDARY_KEYS } from "./helpers.js";

let player;
before(async () => { player = await createPlayer("TEST_sheet_" + Date.now()); });
after(async () => { await delPlayer(player.id).catch(() => {}); });

test("Levels: Nivel Físico + Nivel Espíritu persist", async () => {
  const c = await mkChar(player.id);
  const u = await updateChar(c, { nivelFisico: 4, nivelEspiritu: 3 });
  assert.equal(u.nivelFisico, 4);
  assert.equal(u.nivelEspiritu, 3);
});

test("Identity name edit persists", async () => {
  const c = await mkChar(player.id);
  const u = await updateChar(c, { name: "Renamed" });
  assert.equal(u.name, "Renamed");
});

test("Stats: 4 primaries are the mean of their 3 secondaries", async () => {
  const c = await mkChar(player.id);
  const u = await updateChar(c, { unionCuerpoMente: 6, precision: 3, aprendizaje: 0 }); // mean 3
  near(u.derived.destreza, 3);
});

test("Derived stats: Peso / Sangre / HP formulas (Robustez=10)", async () => {
  const c = await mkChar(player.id);
  const u = await updateChar(c, { robustez: 10 });      // peso = 10*1.7+50 = 67
  near(u.derived.pesoKg, 67);
  near(u.derived.sangreDisponible, 46.9);               // 67 * 0.7
  assert.equal(u.derived.hp, Math.round(67 * 0.7 * 0.8)); // 38
});

test("Derived: Daño base = (Fuerza+Precisión+Explosividad+Coordinación)/4", async () => {
  const c = await mkChar(player.id);
  const u = await updateChar(c, { fuerza: 4, precision: 4, explosividad: 4, unionCuerpoMente: 4 });
  near(u.derived.danoBase, 4);
});

test("Points budget: repartidos = Σ secondaries, faltantes = máx − repartidos", async () => {
  const c = await mkChar(player.id);
  const u = await updateChar(c, { fuerza: 5, robustez: 5, precision: 2 });
  const sum = SECONDARY_KEYS.reduce((s, k) => s + u[k], 0); // includes the default-1 stats
  assert.equal(u.derived.repartidos, sum);
  near(u.derived.faltantes, u.derived.puntosMax - sum);
});

test("XP/Locura goals + oracionesMax scale with level", async () => {
  const c = await mkChar(player.id);
  const u = await updateChar(c, { nivelFisico: 4, nivelEspiritu: 4 });
  near(u.derived.goalXpFisico, 4 * 5.5);
  near(u.derived.goalLocura, 4 * 3.5);
  assert.equal(u.derived.oracionesMax, Math.round(4 * 1.3));
});

test("HP + Sangre bars: setVitals updates effective values", async () => {
  const c = await mkChar(player.id);
  const u = await api(`/characters/${c.id}/vitals`, { method: "PUT", body: { currentHp: 5, currentSangre: 10 } });
  assert.equal(u.derived.effectiveHp, 5);
  assert.equal(u.derived.effectiveSangre, 10);
});

test("Portrait image upload persists", async () => {
  const c = await mkChar(player.id);
  const img = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==";
  const u = await api(`/characters/${c.id}/image`, { method: "PUT", body: { imageData: img } });
  assert.equal(u.imageData, img);
});

test("Per-character panel layout persists", async () => {
  const c = await mkChar(player.id);
  const json = JSON.stringify({ left: ["identity", "bars"], right: ["vitals", "stats", "gear"] });
  await api(`/characters/${c.id}/layout`, { method: "PUT", body: { json } });
  const reloaded = await api(`/characters/${c.id}`);
  assert.equal(reloaded.layoutConfig, json);
});
