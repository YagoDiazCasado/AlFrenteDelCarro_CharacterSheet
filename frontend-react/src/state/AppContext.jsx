/*
 * AppContext.jsx — shared runtime state, ported from store.js `state`.
 * One generic `patch` action shallow-merges into state (mirrors the old
 * mutable global that views just assigned fields on). `flash` shows a
 * transient toast, replacing dom-utils.flashError.
 */
import { createContext, useCallback, useContext, useReducer, useRef } from "react";
import { VIEWS } from "./constants.js";

const initial = {
  currentPlayer: null,
  currentCharacter: null, // full CharacterDto incl. .derived
  players: [],
  characters: [],
  activeView: VIEWS.PLAYERS,
  catalog: { Raza: null, Sangre: null, Fe: null },
  maps: [],
  currentMapId: null,
  currentMap: null,
  flash: null, // { msg, kind }
};

function reducer(state, action) {
  if (action.type === "patch") return { ...state, ...action.patch };
  return state;
}

const AppCtx = createContext(null);

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const flashTimer = useRef(null);

  const patch = useCallback((p) => dispatch({ type: "patch", patch: p }), []);

  const flash = useCallback((msg, kind = "error") => {
    dispatch({ type: "patch", patch: { flash: { msg, kind } } });
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(
      () => dispatch({ type: "patch", patch: { flash: null } }),
      3200
    );
  }, []);

  return <AppCtx.Provider value={{ state, patch, flash }}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
