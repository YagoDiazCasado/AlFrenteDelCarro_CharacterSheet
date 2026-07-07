/*
 * PlayersView.jsx — port of players-view.js. Create/list/select/delete
 * caravans. Selecting one loads its characters and advances to Characters.
 */
import { useEffect, useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import { VIEWS } from "../state/constants.js";
import * as svc from "../api/client.js";
import CardList from "../ui/CardList.jsx";

export default function PlayersView({ goto }) {
  const { state, patch, flash } = useApp();
  const [name, setName] = useState("");

  async function refresh() {
    try { patch({ players: await svc.getPlayers() }); }
    catch (err) { flash(err.message); }
  }

  useEffect(() => { refresh(); }, []); // load on mount

  async function create(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    try { await svc.createPlayer(n); setName(""); await refresh(); }
    catch (err) { flash(err.message); }
  }

  async function removePlayer(p) {
    if (!confirm(`¿Borrar la caravana "${p.name}"?\nSe eliminarán todos sus personajes, mapas e inventario. No se puede deshacer.`)) return;
    try {
      await svc.deletePlayer(p.id);
      if (state.currentPlayer?.id === p.id) patch({ currentPlayer: null, currentCharacter: null });
      await refresh();
    } catch (err) { flash(err.message); }
  }

  async function select(player) {
    try {
      const characters = await svc.getPlayerCharacters(player.id);
      patch({ currentPlayer: player, characters, currentCharacter: null });
      goto(VIEWS.CHARACTER);
    } catch (err) { flash(err.message); }
  }

  return (
    <section id="view-players" className="view fade-in">
      <h2>Caravanas</h2>
      <form className="inline-form" onSubmit={create}>
        <input
          placeholder="Nombre de la caravana"
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit">Añadir caravana</button>
      </form>
      <div id="player-list" className="card-grid">
        <CardList
          items={state.players}
          label={(p) => `${p.name}  ·  ${p.characterCount} hojas`}
          selectedId={state.currentPlayer?.id}
          emptyText="Sin caravanas. Crea una para empezar."
          onSelect={select}
          actions={(p) => [
            { label: "✕", cls: "del", title: `Borrar caravana "${p.name}" y todos sus personajes`, onClick: () => removePlayer(p) },
          ]}
        />
      </div>
    </section>
  );
}
