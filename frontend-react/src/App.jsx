/*
 * App.jsx — shell + router, ported from app.js + index.html + settings.js.
 * Renders the active view, nav (with lock logic), settings panel, intro
 * overlay, and the flash toast. `goto` validates state gates before
 * switching, mirroring app.js goto().
 */
import { useEffect, useState } from "react";
import { useApp } from "./state/AppContext.jsx";
import { useSettings } from "./state/useSettings.js";
import { NAV, VIEWS, THEMES, PALETTES } from "./state/constants.js";
import PlayersView from "./views/PlayersView.jsx";
import CharactersView from "./views/CharactersView.jsx";
import SkillsView from "./views/SkillsView.jsx";
import RulesView from "./views/RulesView.jsx";
import InventoryView from "./views/InventoryView.jsx";
import SheetView from "./views/SheetView.jsx";
import MapView from "./views/MapView.jsx";

const NEEDS_PLAYER = [VIEWS.CHARACTER, VIEWS.MAP];
const NEEDS_CHAR = [VIEWS.SHEET, VIEWS.INVENTORY, VIEWS.SKILLS];

function Placeholder({ view }) {
  return (
    <section id={`view-${view}`} className="view fade-in">
      <h2 style={{ textTransform: "capitalize" }}>{view}</h2>
      <p className="muted">Vista en migración a React — próximamente.</p>
    </section>
  );
}

export default function App() {
  const { state, patch, flash } = useApp();
  const settings = useSettings();
  const [navOpen, setNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [introHidden, setIntroHidden] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setIntroHidden(true), 1600);
    return () => clearTimeout(t);
  }, []);

  function goto(view) {
    if (NEEDS_CHAR.includes(view) && !state.currentCharacter) {
      flash("Elige un personaje primero.");
      view = state.currentPlayer ? VIEWS.CHARACTER : VIEWS.PLAYERS;
    }
    if (view === VIEWS.MAP && !state.currentPlayer) {
      flash("Elige una caravana primero.");
      view = VIEWS.PLAYERS;
    }
    patch({ activeView: view });
    setNavOpen(false);
  }

  function isLocked(view) {
    return (NEEDS_PLAYER.includes(view) && !state.currentPlayer)
      || (NEEDS_CHAR.includes(view) && !state.currentCharacter);
  }

  function renderView() {
    switch (state.activeView) {
      case VIEWS.PLAYERS: return <PlayersView goto={goto} />;
      case VIEWS.CHARACTER: return <CharactersView goto={goto} />;
      case VIEWS.SHEET: return <SheetView goto={goto} />;
      case VIEWS.INVENTORY: return <InventoryView />;
      case VIEWS.SKILLS: return <SkillsView />;
      case VIEWS.MAP: return <MapView />;
      case VIEWS.RULES: return <RulesView />;
      default: return <Placeholder view={state.activeView} />;
    }
  }

  return (
    <div id="app" className={`${settings.side === "right" ? "sidebar-right " : ""}${navOpen ? "nav-open" : ""}`.trim()}>
      <div id="intro-overlay" className={introHidden ? "intro--hidden" : ""}>
        <div className="intro__logo">Al Frente del Carro</div>
        <div className="intro__sub">desplegando el pergamino…</div>
      </div>

      <button id="nav-toggle" type="button" className="nav-toggle" title="Menú" aria-label="Menú" onClick={() => setNavOpen((o) => !o)}>☰</button>
      <button id="settings-fab" type="button" className={`settings-fab${settingsOpen ? " settings-fab--open" : ""}`} title="Ajustes" aria-label="Ajustes" onClick={() => setSettingsOpen((o) => !o)}>⚙️</button>
      <div id="nav-scrim" className="nav-scrim" onClick={() => setNavOpen(false)}></div>

      <aside id="sidebar">
        <div className="brand">Al Frente<br />del Carro</div>
        <nav id="main-nav">
          {NAV.map(({ view, ico, label }) => (
            <button
              key={view}
              className={`nav__btn${state.activeView === view ? " nav__btn--active" : ""}`}
              data-view={view}
              type="button"
              disabled={isLocked(view)}
              onClick={() => goto(view)}
            >
              <span className="nav__ico">{ico}</span>
              <span className="nav__label">{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar__foot">
          <button id="settings-btn" type="button" className="icon-btn" title="Ajustes" onClick={() => setSettingsOpen((o) => !o)}>
            <span className="nav__ico">⚙️</span><span className="nav__label">Ajustes</span>
          </button>
        </div>
      </aside>

      <div id="settings-panel" className={`settings-panel${settingsOpen ? "" : " is-hidden"}`}>
        <h3>Ajustes</h3>
        <label className="field"><span className="field__label">Tema</span>
          <select value={settings.theme} onChange={(e) => settings.setTheme(e.target.value)}>
            {Object.entries(THEMES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="field"><span className="field__label">Acento</span>
          <select value={settings.palette} onChange={(e) => settings.setPalette(e.target.value)}>
            {Object.keys(PALETTES).map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <button type="button" className="mini" onClick={settings.toggleSide}>Sidebar: izquierda ⇄ derecha</button>
      </div>

      <main>
        {renderView()}
      </main>

      {state.flash && <div className={`error-note${state.flash.kind === "error" ? "" : " error-note--ok"}`}>{state.flash.msg}</div>}
    </div>
  );
}
