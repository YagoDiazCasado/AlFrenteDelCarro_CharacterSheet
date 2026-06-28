/*
 * inventory-view.js
 * Controller for the Inventory & Equipment view. Manages backpack (renamed
 * via settings), the infinite "Comodín" vault, drag&drop item movement
 * between containers, plus armor slots and weapons. Add-forms now live in
 * compact popup MODALS opened from each panel's "+" button. Weapons & armor
 * cards drag into the Comodín vault (stashed as items) and items drag back
 * onto the gear panels (rebuilt into a free slot). Orchestration only.
 */
import { state, IDS, BODY_SLOTS, WEAPON_SLOTS, CONTAINERS } from "../store.js";
import * as svc from "../service.js";
import * as ui from "../dom-utils.js";

export function init() {
  ui.fillSelect(ui.$(IDS.equipSlotSelect), BODY_SLOTS);
  ui.fillSelect(ui.$(IDS.weaponSlotSelect), WEAPON_SLOTS);
  ui.fillSelect(ui.$(IDS.invTargetSelect), [CONTAINERS.BACKPACK, CONTAINERS.COMODIN]);

  wireModals();

  // Settings: Espacio (L) + backpack rename.
  ui.$(IDS.invSettingsForm).addEventListener("submit", guard(async () => {
    const c = state.currentCharacter;
    state.currentCharacter = await svc.setInventorySettings(c.id, {
      espacioL: Number(ui.$(IDS.invEspacioInput).value) || 0,
      backpackName: ui.$(IDS.invBackpackNameInput).value.trim() || c.backpackName,
    });
    render();
  }));

  // Add item to chosen container (default = backpack).
  ui.$(IDS.invForm).addEventListener("submit", guard(async () => {
    const c = state.currentCharacter;
    const name = ui.$(IDS.invNameInput).value.trim();
    if (!name) return;
    state.currentCharacter = await svc.addInventory(c.id, {
      name,
      description: ui.$(IDS.invDescInput).value.trim(),
      cantidad: Number(ui.$(IDS.invQtyInput).value) || 1,
      peso: Number(ui.$(IDS.invWeightInput).value) || 0,
      container: ui.$(IDS.invTargetSelect).value,
    });
    ui.$(IDS.invNameInput).value = ""; ui.$(IDS.invDescInput).value = ""; ui.$(IDS.invWeightInput).value = "";
    closeModals();
    render();
  }));

  // Armor slot upsert.
  ui.$(IDS.equipForm).addEventListener("submit", guard(async () => {
    const c = state.currentCharacter;
    state.currentCharacter = await svc.upsertEquipment(c.id, {
      slot: ui.$(IDS.equipSlotSelect).value,
      name: ui.$(IDS.equipNameInput).value.trim(),
      description: ui.$(IDS.equipDescInput).value.trim(),
      peso: Number(ui.$(IDS.equipWeightInput).value) || 0,
      armadura: Number(ui.$(IDS.equipArmorInput).value) || 0,
    });
    ui.$(IDS.equipNameInput).value = ""; ui.$(IDS.equipDescInput).value = ""; ui.$(IDS.equipWeightInput).value = ""; ui.$(IDS.equipArmorInput).value = "";
    closeModals();
    render();
  }));

  // Weapon slot upsert.
  ui.$(IDS.weaponForm).addEventListener("submit", guard(async () => {
    const c = state.currentCharacter;
    state.currentCharacter = await svc.upsertWeapon(c.id, {
      slot: ui.$(IDS.weaponSlotSelect).value,
      name: ui.$(IDS.weaponNameInput).value.trim(),
      description: ui.$(IDS.weaponDescInput).value.trim(),
      danoArma: Number(ui.$(IDS.weaponDmgInput).value) || 0,
    });
    ui.$(IDS.weaponNameInput).value = ""; ui.$(IDS.weaponDescInput).value = ""; ui.$(IDS.weaponDmgInput).value = "";
    closeModals();
    render();
  }));

  // Drop an inventory item back onto a gear panel -> rebuild into a free slot.
  ui.wireGearPanel(document.getElementById("equip-panel"), (itemId) => itemToGear(itemId, "equip"));
  ui.wireGearPanel(document.getElementById("weapon-panel"), (itemId) => itemToGear(itemId, "weapon"));

  // Every inventory panel collapses to save space.
  ["backpack-panel", "comodin-panel", "equip-panel", "weapon-panel"]
    .forEach((id) => ui.makeCollapsible(document.getElementById(id)));
}

// ---- Modals: open from "+" buttons, close on scrim/✕/Esc ----
function wireModals() {
  document.querySelectorAll("[data-add]").forEach((btn) =>
    btn.addEventListener("click", () => openModal(btn.dataset.add)));
  ui.$(IDS.modalScrim).addEventListener("click", closeModals);
  document.querySelectorAll("#view-inventory [data-close]").forEach((b) => b.addEventListener("click", closeModals));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModals(); });
}

function openModal(kind) {
  if (!state.currentCharacter) return ui.flashError("Elige un personaje primero.");
  closeModals();
  ui.$(IDS.modalScrim).classList.remove("is-hidden");
  if (kind === "equip") return show(IDS.equipModal, IDS.equipNameInput);
  if (kind === "weapon") return show(IDS.weaponModal, IDS.weaponNameInput);
  // backpack / comodin -> the item modal, target preselected.
  const target = kind === "comodin" ? CONTAINERS.COMODIN : CONTAINERS.BACKPACK;
  ui.$(IDS.invTargetSelect).value = target;
  ui.$(IDS.invItemModalTitle).textContent = `Añadir a ${target === CONTAINERS.COMODIN ? "Comodín" : "Mochila"}`;
  show(IDS.invItemModal, IDS.invNameInput);
}

function show(modalId, focusId) {
  ui.$(modalId).classList.remove("is-hidden");
  const f = ui.$(focusId); if (f) setTimeout(() => f.focus(), 30);
}

function closeModals() {
  ui.$(IDS.modalScrim).classList.add("is-hidden");
  [IDS.invItemModal, IDS.equipModal, IDS.weaponModal].forEach((id) => ui.$(id).classList.add("is-hidden"));
}

export function render() {
  const c = state.currentCharacter;
  if (!c) return;

  // Settings fields.
  ui.$(IDS.invEspacioInput).value = c.espacioL;
  ui.$(IDS.invBackpackNameInput).value = c.backpackName;
  ui.$(IDS.backpackTitle).textContent = c.backpackName;

  ui.renderInvSummary(ui.$(IDS.invSummary), c);

  const backpack = c.inventory.filter((i) => i.container === CONTAINERS.BACKPACK);
  const comodin = c.inventory.filter((i) => i.container === CONTAINERS.COMODIN);

  const itemHandlers = {
    onDelete: delItem, onDrop: moveItem, onDropGear: gearToContainer,
    onSave: (itemId, payload) => saveCall(svc.updateInventory, itemId, payload),
  };
  ui.renderContainerItems(ui.$(IDS.backpackList), backpack, CONTAINERS.BACKPACK, itemHandlers);
  ui.renderContainerItems(ui.$(IDS.comodinList), comodin, CONTAINERS.COMODIN, itemHandlers);

  ui.renderEquipmentList(ui.$(IDS.equipList), c.equipment, {
    onToggle: (id) => del(svc.toggleEquipment, id),
    onDelete: (id) => del(svc.deleteEquipment, id),
    onSave: (slot, payload) => saveDirect(svc.upsertEquipment, { slot, ...payload }),
  });
  ui.renderWeaponsList(ui.$(IDS.weaponList), c.weapons, {
    onDelete: (id) => del(svc.deleteWeapon, id),
    onSave: (slot, payload) => saveDirect(svc.upsertWeapon, { slot, ...payload }),
  });
}

// ---- Gear <-> container transfers (orchestrated via existing endpoints) ----

// Weapon/armor card dropped onto a container: stash it as an inventory line
// that PRESERVES its unique attributes (kind/slot/def/dmg), then remove the
// source slot entity. Weapons carry no weight; armor keeps its.
async function gearToContainer(gear, container) {
  const c = state.currentCharacter; if (!c) return;
  const isWeapon = gear.kind === "weapon";
  try {
    await svc.addInventory(c.id, {
      name: gear.name || (isWeapon ? "Arma" : "Armadura"),
      description: gear.description || "",
      cantidad: 1, peso: isWeapon ? 0 : (gear.peso || 0), container,
      kind: isWeapon ? "weapon" : "armor", slot: gear.slot || "",
      armadura: isWeapon ? 0 : (gear.armadura || 0),
      danoArma: isWeapon ? (gear.danoArma || 0) : 0,
    });
    state.currentCharacter = isWeapon
      ? await svc.deleteWeapon(c.id, gear.id)
      : await svc.deleteEquipment(c.id, gear.id);
    render();
  } catch (err) { ui.flashError(err.message); }
}

// Inventory item dropped onto a gear panel: rebuild it into its original slot
// (if free) or the first free one, RESTORING the def/dmg it carried, then
// remove the item. Lossless round-trip.
async function itemToGear(itemId, kind) {
  const c = state.currentCharacter; if (!c) return;
  const item = c.inventory.find((i) => i.id === itemId);
  if (!item) return;
  const freeSlot = (all, used) => (item.slot && !used.has(item.slot)) ? item.slot : all.find((s) => !used.has(s));
  try {
    if (kind === "weapon") {
      const used = new Set(c.weapons.filter((w) => w.id > 0).map((w) => w.slot));
      const slot = freeSlot(WEAPON_SLOTS, used);
      if (!slot) return ui.flashError("Sin slots de arma libres (Principal/Secundaria).");
      await svc.upsertWeapon(c.id, { slot, name: item.name, description: item.description, danoArma: item.danoArma || 0 });
    } else {
      const used = new Set(c.equipment.map((e) => e.slot));
      const slot = freeSlot(BODY_SLOTS, used);
      if (!slot) return ui.flashError("Sin slots de armadura libres.");
      await svc.upsertEquipment(c.id, { slot, name: item.name, description: item.description, peso: item.peso, armadura: item.armadura || 0 });
    }
    state.currentCharacter = await svc.deleteInventory(c.id, itemId);
    render();
  } catch (err) { ui.flashError(err.message); }
}

// Save by id (inventory update): serviceFn(charId, itemId, payload).
async function saveCall(serviceFn, itemId, payload) {
  const c = state.currentCharacter;
  try { state.currentCharacter = await serviceFn(c.id, itemId, payload); render(); }
  catch (err) { ui.flashError(err.message); }
}

// Save by slot (equipment/weapon upsert): serviceFn(charId, payload).
async function saveDirect(serviceFn, payload) {
  const c = state.currentCharacter;
  try { state.currentCharacter = await serviceFn(c.id, payload); render(); }
  catch (err) { ui.flashError(err.message); }
}

// Drag&drop: move an item into the target container.
async function moveItem(itemId, container) {
  const c = state.currentCharacter;
  try {
    state.currentCharacter = await svc.moveInventory(c.id, itemId, container);
    render();
  } catch (err) { ui.flashError(err.message); }
}

async function delItem(itemId) { await del(svc.deleteInventory, itemId); }

async function del(serviceFn, childId) {
  const c = state.currentCharacter;
  try {
    state.currentCharacter = await serviceFn(c.id, childId);
    render();
  } catch (err) { ui.flashError(err.message); }
}

function guard(fn) {
  return async (e) => {
    e.preventDefault();
    if (!state.currentCharacter) return ui.flashError("Elige un personaje primero.");
    try { await fn(); } catch (err) { ui.flashError(err.message); }
  };
}
