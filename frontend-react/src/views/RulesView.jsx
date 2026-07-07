/*
 * RulesView.jsx — port of rules-view.js + dom-utils.renderRules.
 * Global editable rule entries: add, edit (save), delete.
 */
import { useEffect, useState } from "react";
import { useApp } from "../state/AppContext.jsx";
import * as svc from "../api/client.js";

function RuleEntry({ rule, onSave, onDelete }) {
  const [title, setTitle] = useState(rule.title || "");
  const [content, setContent] = useState(rule.content || "");
  // Re-seed if the underlying rule identity changes.
  useEffect(() => { setTitle(rule.title || ""); setContent(rule.content || ""); }, [rule.id]);

  return (
    <div className="rule-entry">
      <input className="rule-entry__title" value={title} placeholder="Título" onChange={(e) => setTitle(e.target.value)} />
      <textarea className="rule-entry__content" rows="3" placeholder="Contenido" value={content} onChange={(e) => setContent(e.target.value)} />
      <div className="rule-entry__actions">
        <button type="button" className="mini" title="Guardar cambios" onClick={() => onSave(rule.id, { title: title.trim(), content })}>Guardar</button>
        <button type="button" className="mini del" onClick={() => onDelete(rule.id)}>Borrar</button>
      </div>
    </div>
  );
}

export default function RulesView() {
  const { patch, flash } = useApp();
  const [rules, setRules] = useState([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  async function render() {
    try { setRules(await svc.getRules()); }
    catch (err) { flash(err.message); }
  }
  useEffect(() => { render(); }, []);

  async function add(e) {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    try { await svc.addRule({ title: title.trim(), content: content.trim() }); setTitle(""); setContent(""); await render(); }
    catch (err) { flash(err.message); }
  }
  const onSave = async (id, payload) => { try { await svc.updateRule(id, payload); await render(); } catch (err) { flash(err.message); } };
  const onDelete = async (id) => { try { await svc.deleteRule(id); await render(); } catch (err) { flash(err.message); } };

  return (
    <section id="view-rules" className="view fade-in">
      <h2>Reglas</h2>
      <p className="muted">Episodios/entradas editables. Añade título y contenido; edita o borra cualquiera.</p>
      <form className="inline-form" onSubmit={add}>
        <input placeholder="Título de la entrada" autoComplete="off" title="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input placeholder="Contenido" autoComplete="off" title="Texto de la regla" value={content} onChange={(e) => setContent(e.target.value)} />
        <button type="submit">Añadir entrada</button>
      </form>
      <div id="rules-list" className="rules-list">
        {rules.length === 0
          ? <p className="muted">Sin reglas. Añade una entrada.</p>
          : rules.map((r) => <RuleEntry key={r.id} rule={r} onSave={onSave} onDelete={onDelete} />)}
      </div>
    </section>
  );
}
