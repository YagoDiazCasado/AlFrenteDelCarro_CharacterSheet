/*
 * InventoryView.jsx — port of inventory-view.js + dom-utils inventory/gear
 * renderers. Backpack + infinite Comodín vault with drag&drop between them,
 * armor slots + weapons, add-modals, collapsible panels, and lossless
 * gear<->container transfers. Native HTML5 DnD (text/plain = item id,
 * GEAR_MIME = weapon/armor JSON), mirroring the original payload contract.
 */
import { useEffect, useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import { BODY_SLOTS, WEAPON_SLOTS, CONTAINERS } from "../state/constants.js";
import * as svc from "../api/client.js";
import { fmt } from "../util.js";

const GEAR_MIME = "application/x-afc-gear";

function Collapsible({ title, extra, addKind, onAdd, children }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`panel${collapsed ? " panel--collapsed" : ""}`}>
      <div className="panel__head collapse-head" onClick={(e) => { if (e.target.closest("button")) return; setCollapsed((c) => !c); }}>
        <h3>{title} {extra}</h3>
        {addKind && <button type="button" className="add-btn" title="Añadir" onClick={() => onAdd(addKind)}>+</button>}
        <span className="collapse-chevron" aria-hidden="true">▾</span>
      </div>
      <div className="collapse-body"><div className="collapse-inner">{children}</div></div>
    </div>
  );
}

function ItemCard({ item, onSave, onDelete }) {
  const [qty, setQty] = useState(item.cantidad);
  const [peso, setPeso] = useState(item.peso);
  const [desc, setDesc] = useState(item.description || "");
  useEffect(() => { setQty(item.cantidad); setPeso(item.peso); setDesc(item.description || ""); }, [item.id]);
  const isGear = item.kind === "weapon" || item.kind === "armor";

  return (
    <div className="item-card" draggable="true"
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(item.id)); e.dataTransfer.effectAllowed = "move"; }}>
      <div className="item-card__name">{item.name}</div>
      {isGear && (
        <div className="item-card__gear" title={`${item.kind === "weapon" ? "Arma" : "Armadura"}${item.slot ? " · slot " + item.slot : ""} · arrastra a Armas/Armadura para re-equipar`}>
          {item.kind === "weapon" ? "⚔" : "🛡"} {item.kind === "weapon" ? `daño ${fmt(item.danoArma)}` : `def ${fmt(item.armadura)}`}{item.slot ? " · " + item.slot : ""}
        </div>
      )}
      <div className="item-card__fields">
        <label className="numfield"><span className="numfield__label">Cant.</span><input className="numfield__input" type="number" step="1" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
        <label className="numfield"><span className="numfield__label">Peso</span><input className="numfield__input" type="number" step="0.1" value={peso} onChange={(e) => setPeso(e.target.value)} /></label>
      </div>
      <input className="item-desc" value={desc} placeholder="Descripción" onChange={(e) => setDesc(e.target.value)} />
      <div className="item-card__actions">
        <button type="button" className="mini" onClick={() => onSave(item.id, { name: item.name, description: desc, cantidad: Number(qty) || 0, peso: Number(peso) || 0 })}>Guardar</button>
        <button type="button" className="mini del" onClick={() => onDelete(item.id)}>✕</button>
      </div>
    </div>
  );
}

function ContainerList({ items, container, onSave, onDelete, onDropItem, onDropGear }) {
  const [over, setOver] = useState(false);
  const onDrop = (e) => {
    e.preventDefault(); e.stopPropagation(); setOver(false);
    const gearRaw = e.dataTransfer.getData(GEAR_MIME);
    if (gearRaw) { try { onDropGear(JSON.parse(gearRaw), container); } catch (err) { console.error(err); } return; }
    const id = Number(e.dataTransfer.getData("text/plain"));
    if (id) onDropItem(id, container);
  };
  return (
    <div className={`list dropzone-list${over ? " drop-over" : ""}`}
      onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
      onDragOver={(e) => { e.preventDefault(); }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}>
      {items.length === 0 ? <p className="muted">Vacío. Arrastra aquí.</p>
        : items.map((it) => <ItemCard key={it.id} item={it} onSave={onSave} onDelete={onDelete} />)}
    </div>
  );
}

function GearCard({ gear, children }) {
  return (
    <div className="item-card gear-draggable" draggable="true"
      title="Arrastra al Comodín para guardar"
      onDragStart={(e) => { e.dataTransfer.setData(GEAR_MIME, JSON.stringify(gear)); e.dataTransfer.effectAllowed = "move"; }}>
      {children}
    </div>
  );
}

function GearPanel({ title, addKind, onAdd, onDropItem, children }) {
  const [over, setOver] = useState(false);
  return (
    <div className={`panel gear-drop${over ? " drop-over" : ""}`}
      onDragEnter={(e) => { if (e.dataTransfer.types.includes("text/plain")) { e.preventDefault(); setOver(true); } }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("text/plain")) e.preventDefault(); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.getData(GEAR_MIME)) return; const id = Number(e.dataTransfer.getData("text/plain")); if (id) onDropItem(id); }}>
      <div className="panel__head"><h3>{title}</h3>
        <button type="button" className="add-btn" title="Añadir" onClick={() => onAdd(addKind)}>+</button></div>
      <div className="list">{children}</div>
    </div>
  );
}

export default function InventoryView() {
  const { state, patch, flash } = useApp();
  const c = state.currentCharacter;
  const [modal, setModal] = useState(null); // 'backpack'|'comodin'|'equip'|'weapon'
  const [espacio, setEspacio] = useState(c?.espacioL ?? 0);
  const [backpackName, setBackpackName] = useState(c?.backpackName ?? "");
  // add-item modal fields
  const [f, setF] = useState({ name: "", desc: "", qty: 1, weight: "", target: CONTAINERS.BACKPACK, slot: "", armor: "", dmg: "" });

  useEffect(() => { if (c) { setEspacio(c.espacioL); setBackpackName(c.backpackName); } }, [c?.id]);
  if (!c) return <section id="view-inventory" className="view fade-in"><p className="muted">Elige un personaje.</p></section>;

  const run = async (fn) => { try { patch({ currentCharacter: await fn() }); } catch (err) { flash(err.message); } };
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  async function saveSettings(e) {
    e.preventDefault();
    await run(() => svc.setInventorySettings(c.id, { espacioL: Number(espacio) || 0, backpackName: backpackName.trim() || c.backpackName }));
  }

  function openModal(kind) {
    const target = kind === "comodin" ? CONTAINERS.COMODIN : CONTAINERS.BACKPACK;
    setF({ name: "", desc: "", qty: 1, weight: "", target, slot: kind === "equip" ? BODY_SLOTS[0] : WEAPON_SLOTS[0], armor: "", dmg: "" });
    setModal(kind);
  }
  const closeModal = () => setModal(null);

  async function submitModal(e) {
    e.preventDefault();
    try {
      if (modal === "equip") {
        if (!f.name.trim() && !f.slot) return;
        await run(() => svc.upsertEquipment(c.id, { slot: f.slot, name: f.name.trim(), description: f.desc.trim(), peso: Number(f.weight) || 0, armadura: Number(f.armor) || 0 }));
      } else if (modal === "weapon") {
        await run(() => svc.upsertWeapon(c.id, { slot: f.slot, name: f.name.trim(), description: f.desc.trim(), danoArma: Number(f.dmg) || 0 }));
      } else {
        if (!f.name.trim()) return;
        await run(() => svc.addInventory(c.id, { name: f.name.trim(), description: f.desc.trim(), cantidad: Number(f.qty) || 1, peso: Number(f.weight) || 0, container: f.target }));
      }
      closeModal();
    } catch (err) { flash(err.message); }
  }

  // gear <-> container transfers (ported from inventory-view.js)
  async function gearToContainer(gear, container) {
    const isWeapon = gear.kind === "weapon";
    try {
      await svc.addInventory(c.id, {
        name: gear.name || (isWeapon ? "Arma" : "Armadura"), description: gear.description || "",
        cantidad: 1, peso: isWeapon ? 0 : (gear.peso || 0), container,
        kind: isWeapon ? "weapon" : "armor", slot: gear.slot || "",
        armadura: isWeapon ? 0 : (gear.armadura || 0), danoArma: isWeapon ? (gear.danoArma || 0) : 0,
      });
      patch({ currentCharacter: isWeapon ? await svc.deleteWeapon(c.id, gear.id) : await svc.deleteEquipment(c.id, gear.id) });
    } catch (err) { flash(err.message); }
  }

  async function itemToGear(itemId, kind) {
    const item = c.inventory.find((i) => i.id === itemId);
    if (!item) return;
    const freeSlot = (all, used) => (item.slot && !used.has(item.slot)) ? item.slot : all.find((s) => !used.has(s));
    try {
      if (kind === "weapon") {
        const used = new Set(c.weapons.filter((w) => w.id > 0).map((w) => w.slot));
        const slot = freeSlot(WEAPON_SLOTS, used);
        if (!slot) return flash("Sin slots de arma libres (Principal/Secundaria).");
        await svc.upsertWeapon(c.id, { slot, name: item.name, description: item.description, danoArma: item.danoArma || 0 });
      } else {
        const used = new Set(c.equipment.map((e) => e.slot));
        const slot = freeSlot(BODY_SLOTS, used);
        if (!slot) return flash("Sin slots de armadura libres.");
        await svc.upsertEquipment(c.id, { slot, name: item.name, description: item.description, peso: item.peso, armadura: item.armadura || 0 });
      }
      patch({ currentCharacter: await svc.deleteInventory(c.id, itemId) });
    } catch (err) { flash(err.message); }
  }

  const onSaveItem = (id, payload) => run(() => svc.updateInventory(c.id, id, payload));
  const onDeleteItem = (id) => run(() => svc.deleteInventory(c.id, id));
  const onMoveItem = (id, container) => run(() => svc.moveInventory(c.id, id, container));

  const d = c.derived || {};
  const backpack = c.inventory.filter((i) => i.container === CONTAINERS.BACKPACK);
  const comodin = c.inventory.filter((i) => i.container === CONTAINERS.COMODIN);

  return (
    <section id="view-inventory" className="view fade-in">
      <div className="inv-head">
        <h2>Inventario y Equipo</h2>
        <form className="inline-form" onSubmit={saveSettings}>
          <label className="field field--inline"><span className="field__label">Espacio (L)</span>
            <input type="number" step="0.1" className="field__input" value={espacio} onChange={(e) => setEspacio(e.target.value)} /></label>
          <label className="field field--inline"><span className="field__label">Mochila</span>
            <input placeholder="Nombre mochila" autoComplete="off" value={backpackName} onChange={(e) => setBackpackName(e.target.value)} /></label>
          <button type="submit">Guardar ajustes</button>
        </form>
      </div>

      <div id="inv-summary" className="points-banner">
        <span className={d.pesoInventario > d.cargaMax ? "danger" : "ok"}>Carga: {fmt(d.pesoInventario)} / {fmt(d.cargaMax)} kg</span>
        <span>Armadura total: {fmt(d.armadura)}</span>
        <span className="muted">Comodín: peso ignorado</span>
      </div>

      <div className="inv-grid">
        <Collapsible title={backpackName} addKind="backpack" onAdd={openModal}>
          <ContainerList items={backpack} container={CONTAINERS.BACKPACK} onSave={onSaveItem} onDelete={onDeleteItem} onDropItem={onMoveItem} onDropGear={gearToContainer} />
        </Collapsible>
        <Collapsible title="Comodín" extra={<span className="muted">(peso infinito)</span>} addKind="comodin" onAdd={openModal}>
          <ContainerList items={comodin} container={CONTAINERS.COMODIN} onSave={onSaveItem} onDelete={onDeleteItem} onDropItem={onMoveItem} onDropGear={gearToContainer} />
        </Collapsible>
      </div>

      <GearPanel title="Armadura (slots)" addKind="equip" onAdd={openModal} onDropItem={(id) => itemToGear(id, "equip")}>
        {c.equipment.length === 0 ? <p className="muted">Sin armadura.</p> : c.equipment.map((p) => (
          <EquipRow key={p.id} p={p}
            onToggle={() => run(() => svc.toggleEquipment(c.id, p.id))}
            onDelete={() => run(() => svc.deleteEquipment(c.id, p.id))}
            onSave={(payload) => run(() => svc.upsertEquipment(c.id, { slot: p.slot, ...payload }))} />
        ))}
      </GearPanel>

      <GearPanel title="Armas" addKind="weapon" onAdd={openModal} onDropItem={(id) => itemToGear(id, "weapon")}>
        {c.weapons.length === 0 ? <p className="muted">Sin armas.</p> : c.weapons.map((w) => (
          <WeaponRow key={w.id > 0 ? w.id : `v${w.slot}`} w={w}
            onDelete={() => run(() => svc.deleteWeapon(c.id, w.id))}
            onSave={(payload) => run(() => svc.upsertWeapon(c.id, { slot: w.slot, ...payload }))} />
        ))}
      </GearPanel>

      {modal && <div className="modal-scrim" onClick={closeModal}></div>}
      {modal && (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal__head">
            <h3>{modal === "equip" ? "Añadir armadura" : modal === "weapon" ? "Añadir arma" : `Añadir a ${f.target === CONTAINERS.COMODIN ? "Comodín" : "Mochila"}`}</h3>
            <button type="button" className="modal__close" title="Cerrar" onClick={closeModal}>✕</button>
          </div>
          <form className="modal__form" onSubmit={submitModal}>
            {modal === "equip" ? (
              <>
                <select value={f.slot} onChange={(e) => set("slot", e.target.value)}>{BODY_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                <input placeholder="Prenda" autoComplete="off" value={f.name} onChange={(e) => set("name", e.target.value)} />
                <input placeholder="Descripción" autoComplete="off" value={f.desc} onChange={(e) => set("desc", e.target.value)} />
                <input type="number" step="0.1" placeholder="Peso kg" value={f.weight} onChange={(e) => set("weight", e.target.value)} />
                <input type="number" step="0.5" placeholder="Armadura" value={f.armor} onChange={(e) => set("armor", e.target.value)} />
                <button type="submit">Equipar</button>
              </>
            ) : modal === "weapon" ? (
              <>
                <select value={f.slot} onChange={(e) => set("slot", e.target.value)}>{WEAPON_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                <input placeholder="Arma" autoComplete="off" value={f.name} onChange={(e) => set("name", e.target.value)} />
                <input placeholder="Descripción" autoComplete="off" value={f.desc} onChange={(e) => set("desc", e.target.value)} />
                <input type="number" step="0.5" placeholder="Daño arma" value={f.dmg} onChange={(e) => set("dmg", e.target.value)} />
                <button type="submit">Equipar</button>
              </>
            ) : (
              <>
                <input placeholder="Objeto" autoComplete="off" value={f.name} onChange={(e) => set("name", e.target.value)} />
                <input placeholder="Descripción" autoComplete="off" value={f.desc} onChange={(e) => set("desc", e.target.value)} />
                <input type="number" step="1" value={f.qty} onChange={(e) => set("qty", e.target.value)} />
                <input type="number" step="0.1" placeholder="Peso kg" value={f.weight} onChange={(e) => set("weight", e.target.value)} />
                <select value={f.target} onChange={(e) => set("target", e.target.value)}>{[CONTAINERS.BACKPACK, CONTAINERS.COMODIN].map((t) => <option key={t} value={t}>{t}</option>)}</select>
                <button type="submit">Añadir</button>
              </>
            )}
          </form>
        </div>
      )}
    </section>
  );
}

function EquipRow({ p, onToggle, onDelete, onSave }) {
  const [desc, setDesc] = useState(p.description || "");
  useEffect(() => { setDesc(p.description || ""); }, [p.id]);
  return (
    <GearCard gear={{ kind: "equip", id: p.id, name: p.name, description: p.description, peso: p.peso, armadura: p.armadura, slot: p.slot }}>
      <div className={`equip-row${p.equipped ? " equip-row--on" : ""}`}>
        <div className="item-card__name"><strong>{p.slot}</strong> · {p.name || "—"} · {fmt(p.peso)} kg · def {p.equipped ? fmt(p.armadura) : 0}</div>
        <input className="item-desc" value={desc} placeholder="Descripción" onChange={(e) => setDesc(e.target.value)} />
        <div className="item-card__actions">
          <button type="button" className="mini" onClick={() => onSave({ name: p.name, description: desc, peso: p.peso, armadura: p.armadura })}>Guardar</button>
          <button type="button" className={`mini${p.equipped ? "" : " mini--off"}`} onClick={onToggle}>{p.equipped ? "Equipada" : "Equipar"}</button>
          <button type="button" className="del" onClick={onDelete}>✕</button>
        </div>
      </div>
    </GearCard>
  );
}

function WeaponRow({ w, onDelete, onSave }) {
  const virtual = !(w.id > 0);
  const [desc, setDesc] = useState(w.description || "");
  useEffect(() => { setDesc(w.description || ""); }, [w.id]);
  const inner = (
    <>
      <div className="item-card__name"><strong>{w.slot}</strong> · {w.name || "—"} · arma {fmt(w.danoArma)} → real {fmt(w.danoReal)}{virtual && <span className="muted"> (por defecto)</span>}</div>
      <input className="item-desc" value={desc} placeholder="Descripción" disabled={virtual} onChange={(e) => setDesc(e.target.value)} />
      {!virtual && (
        <div className="item-card__actions">
          <button type="button" className="mini" onClick={() => onSave({ name: w.name, description: desc, danoArma: w.danoArma })}>Guardar</button>
          <button type="button" className="del" onClick={onDelete}>✕</button>
        </div>
      )}
    </>
  );
  return virtual ? <div className="item-card">{inner}</div>
    : <GearCard gear={{ kind: "weapon", id: w.id, name: w.name, description: w.description, danoArma: w.danoArma, slot: w.slot }}>{inner}</GearCard>;
}
