/*
 * maps.test.js — Mapas features. Token dragging + stage pan/zoom are
 * client-only, but the persistence they drive (move/lock, and the 1s-poll
 * "getMap reflects another client's change") is covered here.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { api, createPlayer, delPlayer, mkChar } from "./helpers.js";

let player, char;
before(async () => {
  player = await createPlayer("TEST_maps_" + Date.now());
  char = await mkChar(player.id, { name: "Explorador" });
});
after(async () => { await delPlayer(player.id).catch(() => {}); });

const newMap = () => api(`/players/${player.id}/maps`, { method: "POST", body: { name: "M", cols: 12, rows: 8 } });

test("Multi-map CRUD (create / rename / delete) + tabs list", async () => {
  const m = await newMap();
  const list = await api(`/players/${player.id}/maps`);
  assert.ok(list.some((x) => x.id === m.id), "appears in tabs list");
  const renamed = await api(`/maps/${m.id}`, { method: "PUT", body: { name: "Bosque", cols: m.cols, rows: m.rows, imageData: null, caravanTokenImage: null } });
  assert.equal(renamed.name, "Bosque");
  await api(`/maps/${m.id}`, { method: "DELETE" });
  await assert.rejects(() => api(`/maps/${m.id}`), /40[04]/);
});

test("Grid size (cols × rows)", async () => {
  const m = await newMap();
  const u = await api(`/maps/${m.id}`, { method: "PUT", body: { name: m.name, cols: 20, rows: 15, imageData: null, caravanTokenImage: null } });
  assert.equal(u.cols, 20);
  assert.equal(u.rows, 15);
});

test("Background image (set)", async () => {
  const m = await newMap();
  const img = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==";
  const u = await api(`/maps/${m.id}`, { method: "PUT", body: { name: m.name, cols: m.cols, rows: m.rows, imageData: img, caravanTokenImage: null } });
  assert.ok(u.imageData, "background image stored");
});

test("Character token + caravan token move & persist", async () => {
  const m = await newMap();
  const full = await api(`/maps/${m.id}`);
  assert.ok(full.tokens.some((t) => t.characterId === char.id), "caravan character has a token");
  const movedChar = await api(`/maps/${m.id}/token/${char.id}`, { method: "PUT", body: { x: 5, y: 6, locked: false } });
  const tok = movedChar.tokens.find((t) => t.characterId === char.id);
  assert.deepEqual([tok.x, tok.y], [5, 6]);
  const movedCaravan = await api(`/maps/${m.id}/caravan-token`, { method: "PUT", body: { x: 2, y: 3, locked: false } });
  assert.deepEqual([movedCaravan.caravanX, movedCaravan.caravanY], [2, 3]);
});

test("Token lock state persists", async () => {
  const m = await newMap();
  const u = await api(`/maps/${m.id}/token/${char.id}`, { method: "PUT", body: { x: 1, y: 1, locked: true } });
  assert.equal(u.tokens.find((t) => t.characterId === char.id).locked, true);
});

test("Live sync data path: a fresh getMap reflects another client's move", async () => {
  const m = await newMap();
  await api(`/maps/${m.id}/caravan-token`, { method: "PUT", body: { x: 7, y: 4, locked: false } }); // "other client" moves
  const fresh = await api(`/maps/${m.id}`); // poller re-fetch
  assert.deepEqual([fresh.caravanX, fresh.caravanY], [7, 4]);
});
