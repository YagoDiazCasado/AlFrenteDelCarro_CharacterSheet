/*
 * CharactersView.jsx — port of character-view.js. Lists a caravan's
 * characters; creates them (origin + palette); generates enemies; clone /
 * protect / delete. Selecting one loads the full sheet + skill catalog and
 * routes to the Sheet view.
 */
import { useEffect, useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import { VIEWS, SANGRE, RAZA, FE, PALETTES } from "../state/constants.js";
import * as svc from "../api/client.js";
import { fetchCatalog } from "../api/catalog.js";
import CardList from "../ui/CardList.jsx";

export default function CharactersView({ goto }) {
  const { state, patch, flash } = useApp();
  const [name, setName] = useState("");
  const [sangre, setSangre] = useState("Zeta");
  const [raza, setRaza] = useState("Oro");
  const [fe, setFe] = useState("Zefir");
  const [palette, setPalette] = useState("default");
  const [enemyLevel, setEnemyLevel] = useState(3);
  const [enemyRaza, setEnemyRaza] = useState("Oro");
  const [query, setQuery] = useState("");

  async function refresh() {
    if (!state.currentPlayer) return;
    try { patch({ characters: await svc.getPlayerCharacters(state.currentPlayer.id) }); }
    catch (err) { flash(err.message); }
  }
  useEffect(() => { refresh(); }, [state.currentPlayer?.id]);

  async function create(e) {
    e.preventDefault();
    if (!state.currentPlayer) return flash("Elige una caravana primero.");
    if (!name.trim()) return;
    try {
      await svc.createCharacter({ playerId: state.currentPlayer.id, name: name.trim(), sangre, raza, fe, paletteName: palette });
      setName("");
      await refresh();
    } catch (err) { flash(err.message); }
  }

  async function genEnemy(e) {
    e.preventDefault();
    if (!state.currentPlayer) return flash("Elige una caravana primero.");
    try { await svc.generateEnemy(state.currentPlayer.id, { level: Number(enemyLevel) || 1, raza: enemyRaza }); await refresh(); }
    catch (err) { flash(err.message); }
  }

  const cloneChar = async (c) => { try { await svc.cloneCharacter(c.id); await refresh(); } catch (err) { flash(err.message); } };
  const toggleProtect = async (c) => {
    try {
      const updated = await svc.setProtect(c.id, !c.isProtected);
      if (state.currentCharacter?.id === c.id) patch({ currentCharacter: updated });
      await refresh();
    } catch (err) { flash(err.message); }
  };
  const removeChar = async (c) => {
    if (c.isProtected) return flash("Personaje protegido. Quita la protección para borrarlo.");
    if (!confirm(`¿Borrar "${c.name}"? No se puede deshacer.`)) return;
    try {
      await svc.deleteCharacter(c.id);
      if (state.currentCharacter?.id === c.id) patch({ currentCharacter: null });
      await refresh();
    } catch (err) { flash(err.message); }
  };

  async function select(character) {
    try {
      const full = await svc.getCharacter(character.id);
      const catalog = await fetchCatalog(full); // preload so the Hoja can resolve skill names
      patch({ currentCharacter: full, catalog });
      goto(VIEWS.SHEET);
    } catch (err) { flash(err.message); }
  }

  const label = (c) => `${c.name}  ·  Fís ${c.nivelFisico} / Esp ${c.nivelEspiritu}  ·  ${c.raza}`;
  const q = query.trim().toLowerCase();
  // ponytail: plain filter; skipped the scroll-to + highlight-on-single-match polish.
  const shown = q ? state.characters.filter((c) => label(c).toLowerCase().includes(q)) : state.characters;

  return (
    <section id="view-character" className="view fade-in">
      <div className="char-view-head">
        <h2 id="character-title">Personajes</h2>
        <p id="player-subtitle" className="view-subtitle">{state.currentPlayer?.name || ""}</p>
        <div className="char-actions-row">
          <form className="inline-form" onSubmit={create}>
            <input placeholder="Nombre del personaje" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
            <select title="Sangre" value={sangre} onChange={(e) => setSangre(e.target.value)}>{SANGRE.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <select title="Raza" value={raza} onChange={(e) => setRaza(e.target.value)}>{RAZA.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <select title="Fe" value={fe} onChange={(e) => setFe(e.target.value)}>{FE.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <select title="Paleta" value={palette} onChange={(e) => setPalette(e.target.value)}>{Object.keys(PALETTES).map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <button type="submit">Crear personaje</button>
          </form>
          <form className="inline-form enemy-form" onSubmit={genEnemy}>
            <span className="field__label enemy-form__label">⚔️ Enemigo</span>
            <label className="field field--inline"><span className="field__label">Nv.</span>
              <input type="number" min="1" max="30" style={{ width: "52px" }} value={enemyLevel} onChange={(e) => setEnemyLevel(e.target.value)} /></label>
            <select title="Raza" value={enemyRaza} onChange={(e) => setEnemyRaza(e.target.value)}>{RAZA.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <button type="submit" className="mini">Generar</button>
          </form>
        </div>
      </div>

      <input type="search" placeholder="Buscar personaje…" autoComplete="off" className="char-search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div id="character-list" className="card-grid">
        <CardList
          items={shown}
          label={label}
          selectedId={state.currentCharacter?.id}
          emptyText="Sin personajes todavía."
          onSelect={select}
          isProtected={(c) => c.isProtected}
          actions={(c) => [
            { label: "Clonar", title: "Duplicar este personaje", onClick: () => cloneChar(c) },
            { label: c.isProtected ? "🛡️ Jugador" : "Proteger", cls: c.isProtected ? "" : "mini--off",
              title: c.isProtected ? "Quitar protección" : "Marcar como Jugador (evita borrado accidental)", onClick: () => toggleProtect(c) },
            { label: "✕", cls: "del", disabled: c.isProtected,
              title: c.isProtected ? "Protegido — no se puede borrar" : "Borrar personaje", onClick: () => removeChar(c) },
          ]}
        />
      </div>
    </section>
  );
}
