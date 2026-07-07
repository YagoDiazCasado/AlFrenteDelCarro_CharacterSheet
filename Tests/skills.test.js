/*
 * skills.test.js — Habilidades (Skills) features: 3 shared-pool trees,
 * mutually-exclusive A/B picks + undo, faith-switch history preservation,
 * the DM catalog editor, and prayers.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { api, createPlayer, delPlayer, mkChar, updateChar } from "./helpers.js";

let player;
before(async () => { player = await createPlayer("TEST_skills_" + Date.now()); });
after(async () => { await delPlayer(player.id).catch(() => {}); });

const choose = (id, category, option) => api(`/characters/${id}/skill-choice`, { method: "POST", body: { category, option } });
const undo = (id) => api(`/characters/${id}/skill-choice/last`, { method: "DELETE" });

test("3 trees share one level pool (one pick total per level)", async () => {
  let c = await mkChar(player.id);
  c = await updateChar(c, { nivelEspiritu: 5 });
  await choose(c.id, "Raza", "A");        // level 1
  const after2 = await choose(c.id, "Sangre", "B"); // level 2 (shared counter advanced)
  const levels = after2.skillChoices.map((ch) => ch.level).sort();
  assert.deepEqual(levels, [1, 2]);
  assert.equal(new Set(levels).size, levels.length, "at most one pick per level");
});

test("Pick A/B then deselect (undo last) frees the level", async () => {
  let c = await mkChar(player.id);
  c = await updateChar(c, { nivelEspiritu: 5 });
  await choose(c.id, "Raza", "A");
  const two = await choose(c.id, "Raza", "B");
  assert.equal(two.skillChoices.length, 2);
  const one = await undo(c.id);
  assert.equal(one.skillChoices.length, 1);
});

test("Faith switch preserves prior picks (old key kept)", async () => {
  let c = await mkChar(player.id, { fe: "Zefir" });
  c = await updateChar(c, { nivelEspiritu: 5 });
  await choose(c.id, "Fe", "A");                 // recorded with key = Zefir
  await updateChar({ ...c, fe: "Zefir" }, { fe: "Morthia" }); // change faith
  const reloaded = await api(`/characters/${c.id}`);
  const fePick = reloaded.skillChoices.find((ch) => ch.category === "Fe");
  assert.ok(fePick, "old Fe pick still present");
  assert.equal(fePick.key, "Zefir", "historic faith key preserved");
});

test("DM catalog editor: upsert then delete a node", async () => {
  const c = await mkChar(player.id, { raza: "Oro" });
  await api("/skills/catalog", { method: "POST", body: { category: "Raza", key: "Oro", level: 1, option: "A", name: "GolpeTest", description: "d" } });
  let nodes = await api(`/skills/catalog?category=Raza&key=${encodeURIComponent("Oro")}`);
  const node = nodes.find((n) => n.level === 1 && n.option === "A" && n.name === "GolpeTest");
  assert.ok(node, "node created");
  await api(`/skills/catalog/${node.id}`, { method: "DELETE" });
  nodes = await api(`/skills/catalog?category=Raza&key=${encodeURIComponent("Oro")}`);
  assert.ok(!nodes.some((n) => n.id === node.id), "node deleted");
});

test("Oraciones: add/list + máx from Nivel Espíritu", async () => {
  let c = await mkChar(player.id);
  c = await updateChar(c, { nivelEspiritu: 4 });
  const withO = await api(`/characters/${c.id}/oraciones`, { method: "POST", body: { name: "Rezo", efecto: "cura" } });
  assert.ok(withO.oraciones.some((o) => o.name === "Rezo"));
  assert.equal(withO.derived.oracionesMax, Math.round(4 * 1.3));
  const o = withO.oraciones.find((o) => o.name === "Rezo");
  const removed = await api(`/characters/${c.id}/oraciones/${o.id}`, { method: "DELETE" });
  assert.ok(!removed.oraciones.some((x) => x.id === o.id));
});
