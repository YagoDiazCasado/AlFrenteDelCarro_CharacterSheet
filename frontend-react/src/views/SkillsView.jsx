/*
 * SkillsView.jsx — port of skills-view.js + dom-utils.renderSkillPanels.
 * 3 side-by-side trees (Raza/Sangre/Fe) sharing one Spirit-level pool;
 * levels 1-15 with mutually-exclusive A/B forks. DM catalog editor +
 * prayers (oraciones). ponytail: native `title` tooltip on nodes instead
 * of the custom cursor-following .skill-tip element (add later if wanted).
 */
import { useEffect, useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import { TREE_CATEGORIES, FE, TREE_KEY_FIELD, MAX_TREE_LEVEL, SECONDARY_KEYS } from "../state/constants.js";
import * as svc from "../api/client.js";
import { fetchCatalog } from "../api/catalog.js";
import { fmt } from "../util.js";

const nodeOf = (nodes, key, level, option) => nodes.find((n) => n.key === key && n.level === level && n.option === option);

function fullCharPayload(c, ov = {}) {
  const base = {
    name: c.name, paletteName: c.paletteName, sangre: c.sangre, raza: c.raza, fe: c.fe,
    nivelFisico: c.nivelFisico, nivelEspiritu: c.nivelEspiritu, xpFisico: c.xpFisico, locura: c.locura,
  };
  for (const k of SECONDARY_KEYS) base[k] = c[k];
  return { ...base, ...ov };
}

function SkillNode({ tree, lvl, choice, made, slots, isOpen, onChoose, onUndo }) {
  const chosenHere = choice && choice.category === tree.category;
  const takenElsewhere = choice && choice.category !== tree.category;

  return ["A", "B"].map((option) => {
    const node = nodeOf(tree.nodes, tree.key, lvl, option)
      || (chosenHere && option === choice.option ? nodeOf(tree.nodes, choice.key, lvl, option) : null);
    const name = node?.name || "(sin nombre)";
    const desc = node?.description || "(sin descripción)";
    const cls = ["skill-node", "skill-branch"];
    let tag = null, button = null;

    if (chosenHere && option === choice.option) {
      cls.push("skill-node--selected");
      const history = choice.key !== tree.key;
      if (history) { cls.push("skill-node--history"); tag = `Fe anterior: ${choice.key}`; }
      if (lvl === made) button = <button className="mini del" type="button" title="Deshacer la última elección" onClick={(e) => { e.stopPropagation(); onUndo(); }}>Deshacer</button>;
    } else if (chosenHere) {
      cls.push("skill-branch--faded");
    } else if (takenElsewhere) {
      cls.push("skill-node--locked"); tag = `▶ ${choice.category}`;
    } else if (isOpen) {
      button = <button className="mini" type="button" title={`Elegir ${tree.category} ${option}`} onClick={(e) => { e.stopPropagation(); onChoose(tree.category, option); }}>Elegir</button>;
    } else {
      cls.push("skill-node--locked"); tag = lvl <= slots ? "—" : "🔒";
    }

    return (
      <div key={option} className={cls.join(" ")} title={`Opción ${option}: ${name}\n${desc}`}>
        <div className="skill-node__head">{option}: {name}</div>
        {tag && <div className="skill-node__tag">{tag}</div>}
        {button}
      </div>
    );
  });
}

function SkillPanel({ tree, choices, made, slots, onChoose, onUndo }) {
  const [collapsed, setCollapsed] = useState(false);
  const nextLevel = made + 1;
  return (
    <div className={`skill-panel${collapsed ? " skill-panel--collapsed" : ""}`}>
      <div className="skill-panel__head" title={`Árbol de ${tree.category}: ${tree.key} — toca para plegar/desplegar`} onClick={() => setCollapsed((c) => !c)}>
        {tree.category} <span className="muted">{tree.key}</span><span className="skill-panel__fold">▾</span>
      </div>
      <div className="skill-panel__body">
        {Array.from({ length: MAX_TREE_LEVEL }, (_, i) => i + 1).map((lvl) => {
          const choice = choices.find((ch) => ch.level === lvl);
          const isOpen = !choice && lvl === nextLevel && lvl <= slots;
          return (
            <div key={lvl} className="skill-slot">
              <div className="skill-slot__lvl">Nivel {lvl}</div>
              <div className="skill-fork">
                <SkillNode tree={tree} lvl={lvl} choice={choice} made={made} isOpen={isOpen} slots={slots} onChoose={onChoose} onUndo={onUndo} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SkillsView() {
  const { state, patch, flash } = useApp();
  const c = state.currentCharacter;
  const [catLevel, setCatLevel] = useState(1);
  const [catCat, setCatCat] = useState("Raza");
  const [catOption, setCatOption] = useState("A");
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [oracName, setOracName] = useState("");
  const [oracEfecto, setOracEfecto] = useState("");

  // Ensure the catalog matches the current character's keys.
  useEffect(() => {
    if (!c) return;
    const ok = state.catalog?.Raza?.key === c.raza && state.catalog?.Sangre?.key === c.sangre && state.catalog?.Fe?.key === c.fe;
    if (!ok) fetchCatalog(c).then((catalog) => patch({ catalog })).catch((err) => flash(err.message));
  }, [c?.id, c?.raza, c?.sangre, c?.fe]);

  if (!c) return <section id="view-skills" className="view fade-in"><p className="muted">Elige un personaje.</p></section>;

  const run = async (fn) => { try { patch({ currentCharacter: await fn() }); } catch (err) { flash(err.message); } };

  async function changeFaith(newFe) {
    try {
      const updated = await svc.updateCharacter(c.id, fullCharPayload(c, { fe: newFe }));
      const catalog = await fetchCatalog(updated);
      patch({ currentCharacter: updated, catalog });
    } catch (err) { flash(err.message); }
  }

  async function saveCatalogNode(e) {
    e.preventDefault();
    try {
      await svc.upsertCatalog({ category: catCat, key: c[TREE_KEY_FIELD[catCat]], level: Number(catLevel) || 1, option: catOption, name: catName.trim(), description: catDesc.trim() });
      setCatName(""); setCatDesc("");
      patch({ catalog: await fetchCatalog(c) });
    } catch (err) { flash(err.message); }
  }

  async function addOracion(e) {
    e.preventDefault();
    if (!oracName.trim()) return;
    await run(() => svc.addOracion(c.id, { name: oracName.trim(), efecto: oracEfecto.trim() }));
    setOracName(""); setOracEfecto("");
  }

  const slots = Math.min(c.nivelEspiritu, MAX_TREE_LEVEL);
  const made = c.skillChoices.length;
  const trees = TREE_CATEGORIES.map((category) => ({ category, key: c[TREE_KEY_FIELD[category]], nodes: state.catalog[category]?.nodes || [] }));

  return (
    <section id="view-skills" className="view fade-in">
      <div className="skills-head">
        <h2>Árboles de Habilidad</h2>
        <label className="field field--inline"><span className="field__label">Cambiar Fe</span>
          <select title="Fe" value={c.fe} onChange={(e) => changeFaith(e.target.value)}>{FE.map((o) => <option key={o} value={o}>{o}</option>)}</select></label>
      </div>
      <p className="muted">Las 3 ramas comparten nivel: cada Nivel Espíritu desbloquea un slot en cada árbol. Al cambiar de Fe, las habilidades anteriores se conservan y las nuevas continúan desde el último nivel elegido.</p>

      <div id="skill-panels" className="skill-panels">
        {trees.map((t) => (
          <SkillPanel key={t.category} tree={t} choices={c.skillChoices} made={made} slots={slots}
            onChoose={(category, option) => run(() => svc.chooseSkill(c.id, category, option))}
            onUndo={() => run(() => svc.undoSkill(c.id))} />
        ))}
      </div>

      <details className="fold">
        <summary>Editor de catálogo (DM)</summary>
        <div className="fold__body">
          <form className="inline-form" onSubmit={saveCatalogNode}>
            <select title="Árbol al que pertenece el nodo" value={catCat} onChange={(e) => setCatCat(e.target.value)}>{TREE_CATEGORIES.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <input type="number" min="1" max="15" title="Nivel (1-15)" value={catLevel} onChange={(e) => setCatLevel(e.target.value)} />
            <select title="Opción A o B" value={catOption} onChange={(e) => setCatOption(e.target.value)}><option value="A">A</option><option value="B">B</option></select>
            <input placeholder="Nombre habilidad" autoComplete="off" title="Nombre de la habilidad" value={catName} onChange={(e) => setCatName(e.target.value)} />
            <input placeholder="Descripción" autoComplete="off" title="Descripción (tooltip)" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
            <button type="submit">Guardar nodo</button>
          </form>
        </div>
      </details>

      <details className="fold">
        <summary>Oraciones <span className="muted">{c.derived ? `(máx ${fmt(c.derived.oracionesMax)})` : ""}</span></summary>
        <div className="fold__body">
          <form className="inline-form" onSubmit={addOracion}>
            <input placeholder="Nombre de la oración" autoComplete="off" title="Nombre de la oración" value={oracName} onChange={(e) => setOracName(e.target.value)} />
            <input placeholder="Efecto" autoComplete="off" title="Efecto del rezo" value={oracEfecto} onChange={(e) => setOracEfecto(e.target.value)} />
            <button type="submit">Añadir oración</button>
          </form>
          <div className="list">
            {c.oraciones.length === 0
              ? <p className="muted">Vacío.</p>
              : c.oraciones.map((o) => (
                <div key={o.id} className="list-row">
                  <div><strong>{o.name}</strong> <span className="muted">{o.efecto || ""}</span></div>
                  {o.id > 0 && <button className="del" type="button" onClick={() => run(() => svc.deleteOracion(c.id, o.id))}>✕</button>}
                </div>
              ))}
          </div>
        </div>
      </details>
    </section>
  );
}
