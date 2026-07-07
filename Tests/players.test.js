/*
 * players.test.js — Caravanas (Players) features.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { api, createPlayer, delPlayer, mkChar } from "./helpers.js";

let player;
before(async () => { player = await createPlayer("TEST_players_" + Date.now()); });
after(async () => { await delPlayer(player.id).catch(() => {}); });

test("Create caravan (name)", () => {
  assert.ok(player.id > 0);
  assert.equal(player.characterCount, 0);
});

test("List caravans as cards", async () => {
  const list = await api("/players");
  assert.ok(Array.isArray(list));
  assert.ok(list.some((p) => p.id === player.id));
});

test("Select active caravan → loads its characters", async () => {
  await mkChar(player.id, { name: "Hijo" });
  const chars = await api(`/players/${player.id}/characters`);
  assert.equal(chars.length, 1);
  assert.equal(chars[0].name, "Hijo");
});

test("Delete caravan cascades to its characters", async () => {
  const victim = await createPlayer("TEST_cascade_" + Date.now());
  const child = await mkChar(victim.id);
  await delPlayer(victim.id);
  await assert.rejects(() => api(`/characters/${child.id}`), /40[04]/); // child gone
});
