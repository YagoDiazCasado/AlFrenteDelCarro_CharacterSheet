/*
 * characters.test.js — Personajes (Characters) features.
 * (Live search/filter is client-side only → see MANUAL-TESTS.md.)
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { api, createPlayer, delPlayer, mkChar } from "./helpers.js";

let player;
before(async () => { player = await createPlayer("TEST_chars_" + Date.now()); });
after(async () => { await delPlayer(player.id).catch(() => {}); });

test("Create character with origin (sangre/raza/fe) + palette", async () => {
  const c = await mkChar(player.id, { name: "Rowan", sangre: "Alfa", raza: "Plata", fe: "Morthia", paletteName: "bosque" });
  assert.equal(c.sangre, "Alfa");
  assert.equal(c.raza, "Plata");
  assert.equal(c.fe, "Morthia");
  assert.equal(c.paletteName, "bosque");
});

test("List a caravan's characters", async () => {
  const list = await api(`/players/${player.id}/characters`);
  assert.ok(Array.isArray(list) && list.length >= 1);
});

test("Select character → full load includes derived block", async () => {
  const c = await mkChar(player.id);
  const full = await api(`/characters/${c.id}`);
  assert.ok(full.derived);
  assert.ok(Array.isArray(full.inventory) && Array.isArray(full.skillChoices));
});

test("Delete character", async () => {
  const c = await mkChar(player.id);
  await api(`/characters/${c.id}`, { method: "DELETE" });
  await assert.rejects(() => api(`/characters/${c.id}`), /40[04]/);
});

test("Clone character", async () => {
  const c = await mkChar(player.id, { name: "Original" });
  const clone = await api(`/characters/${c.id}/clone`, { method: "POST" });
  assert.notEqual(clone.id, c.id);
  assert.match(clone.name, /Original/);
});

test("Protect character (lock against delete)", async () => {
  const c = await mkChar(player.id);
  const prot = await api(`/characters/${c.id}/protect`, { method: "PUT", body: { protected: true } });
  assert.equal(prot.isProtected, true);
  await assert.rejects(() => api(`/characters/${c.id}`, { method: "DELETE" })); // protected -> refused
  await api(`/characters/${c.id}/protect`, { method: "PUT", body: { protected: false } });
});

test("Enemy generator: level + raza → auto-rolled enemy", async () => {
  const enemy = await api(`/players/${player.id}/generate-enemy`, { method: "POST", body: { level: 6, raza: "Hierro" } });
  assert.equal(enemy.nivelFisico, 6);
  assert.match(enemy.name, /\(N6\)/);
  assert.ok(enemy.weapons.length >= 1, "enemy has weapons");
  assert.ok(enemy.equipment.length >= 1, "enemy has armor");
});
