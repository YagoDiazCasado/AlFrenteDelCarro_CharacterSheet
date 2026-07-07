/*
 * inventory.test.js — Inventario y Equipo features. The drag interactions
 * are client-only, but the endpoints they orchestrate are all covered here
 * (move between containers, gear<->container round-trip).
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { api, createPlayer, delPlayer, mkChar, near } from "./helpers.js";

let player;
before(async () => { player = await createPlayer("TEST_inv_" + Date.now()); });
after(async () => { await delPlayer(player.id).catch(() => {}); });

const addItem = (id, body) => api(`/characters/${id}/inventory`, { method: "POST", body });

test("Inventory settings: Espacio (L) + backpack name", async () => {
  const c = await mkChar(player.id);
  const u = await api(`/characters/${c.id}/inventory-settings`, { method: "PUT", body: { espacioL: 8.5, backpackName: "Morral" } });
  near(u.espacioL, 8.5);
  assert.equal(u.backpackName, "Morral");
});

test("Backpack add + summary carga reflects item weight", async () => {
  const c = await mkChar(player.id);
  const u = await addItem(c.id, { name: "Yunque", cantidad: 1, peso: 4, container: "Mochila" });
  assert.ok(u.inventory.some((i) => i.name === "Yunque" && i.container === "Mochila"));
  near(u.derived.pesoInventario, 4);
});

test("Comodín vault ignores weight (infinite)", async () => {
  const c = await mkChar(player.id);
  const u = await addItem(c.id, { name: "Piano", cantidad: 1, peso: 200, container: "Comodin" });
  assert.ok(u.inventory.some((i) => i.name === "Piano" && i.container === "Comodin"));
  near(u.derived.pesoInventario, 0); // comodín weight not counted
});

test("Move item between backpack ⇄ comodín", async () => {
  const c = await mkChar(player.id);
  const withItem = await addItem(c.id, { name: "Soga", cantidad: 1, peso: 1, container: "Mochila" });
  const item = withItem.inventory.find((i) => i.name === "Soga");
  const moved = await api(`/characters/${c.id}/inventory/${item.id}/move`, { method: "PUT", body: { container: "Comodin" } });
  assert.equal(moved.inventory.find((i) => i.id === item.id).container, "Comodin");
});

test("Armadura piece + equip toggle affects total armadura", async () => {
  const c = await mkChar(player.id);
  const equipped = await api(`/characters/${c.id}/equipment`, { method: "PUT", body: { slot: "Pecho", name: "Coraza", peso: 3, armadura: 5 } });
  near(equipped.derived.armadura, 5);
  const piece = equipped.equipment.find((p) => p.slot === "Pecho");
  const toggled = await api(`/characters/${c.id}/equipment/${piece.id}/toggle`, { method: "PUT" });
  near(toggled.derived.armadura, 0); // unequipped → 0 defense
});

test("Weapon: danoReal = danoArma + danoBase", async () => {
  const c = await mkChar(player.id);
  const u = await api(`/characters/${c.id}/weapons`, { method: "PUT", body: { slot: "Principal", name: "Hacha", danoArma: 6 } });
  const w = u.weapons.find((w) => w.slot === "Principal");
  near(w.danoReal, 6 + u.derived.danoBase);
});

test("Gear ⇄ container round-trip (stash weapon, re-equip from item)", async () => {
  const c = await mkChar(player.id);
  const withW = await api(`/characters/${c.id}/weapons`, { method: "PUT", body: { slot: "Principal", name: "Espada", danoArma: 5 } });
  const weapon = withW.weapons.find((w) => w.slot === "Principal" && w.id > 0);
  // stash: add as item (kind=weapon) then remove the weapon slot
  await addItem(c.id, { name: "Espada", cantidad: 1, peso: 0, container: "Comodin", kind: "weapon", slot: "Principal", danoArma: 5 });
  const stashed = await api(`/characters/${c.id}/weapons/${weapon.id}`, { method: "DELETE" });
  assert.ok(!stashed.weapons.some((w) => w.id === weapon.id));
  const item = stashed.inventory.find((i) => i.kind === "weapon");
  // re-equip: upsert weapon from item, delete the item
  await api(`/characters/${c.id}/weapons`, { method: "PUT", body: { slot: "Principal", name: item.name, danoArma: item.danoArma } });
  const back = await api(`/characters/${c.id}/inventory/${item.id}`, { method: "DELETE" });
  assert.ok(back.weapons.some((w) => w.slot === "Principal" && w.name === "Espada"));
});

test("Edit + delete an inventory item", async () => {
  const c = await mkChar(player.id);
  const withItem = await addItem(c.id, { name: "Antorcha", cantidad: 1, peso: 0.5, container: "Mochila" });
  const item = withItem.inventory.find((i) => i.name === "Antorcha");
  const edited = await api(`/characters/${c.id}/inventory/${item.id}`, { method: "PUT", body: { name: "Antorcha", description: "encendida", cantidad: 3, peso: 0.5 } });
  assert.equal(edited.inventory.find((i) => i.id === item.id).cantidad, 3);
  const deleted = await api(`/characters/${c.id}/inventory/${item.id}`, { method: "DELETE" });
  assert.ok(!deleted.inventory.some((i) => i.id === item.id));
});
