# Al Frente del Carro — Expo/React Native Migration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the vanilla JS/HTML/CSS frontend (`frontend/`) with a native mobile app (`mobile/`) built on Expo/React Native, hitting the same unchanged ASP.NET Core API, with the organic-clay 3D motion language carried over and pushed further.

**Architecture:** Expo (managed workflow) + React Navigation (drawer, mirrors the current sidebar) + a small "clay" component kit (Pressable-based primitives with spring-press feedback, `expo-linear-gradient` fills, `react-native-svg` for the stat dials) + React Context for app state (replaces `store.js`'s mutable global) and theme (replaces `settings.js`). One screen per current view. Backend is untouched — CORS is already wide open (`Program.cs:22-25`, `AllowAnyOrigin`), so the app just points `API_BASE` at the host machine's LAN IP.

**Tech Stack:** Expo SDK (managed, TypeScript template), `@react-navigation/native` + `@react-navigation/drawer`, `react-native-gesture-handler`, `react-native-reanimated`, `react-native-svg`, `expo-linear-gradient`, `@react-native-async-storage/async-storage`. No Redux/MobX/etc. — Context + `useReducer` covers the state shape `store.js` already has (four top-level slices, no cross-cutting derived state on the client; all math is server-side in `StatFormulaService.cs`).

## Global Constraints

- Backend API contract is frozen — every `service.js` export (`frontend/js/service.js:23-87`) maps 1:1 to an RN `api/client.ts` function with the same path/method/body shape. No new endpoints.
- CORS needs no backend change (`backend/Program.cs:22-28` already allows any origin and binds `0.0.0.0:8080`). The only new config is the app's `API_BASE`, which must be the dev machine's LAN IP, not `localhost` (the phone/emulator is a different network peer).
- No test suite exists today (frontend or backend-facing-frontend). Don't invent a TDD ceremony the app never had — each task's "test" step is a manual Expo Go verification against the live backend, not a fabricated unit test for presentational components. Business logic (stat formulas) already lives in and stays in the backend.
- Keep `frontend/` untouched and the Docker stack running until Task 9 (cleanup) — it's the fallback if a screen isn't ported yet.
- Match the existing domain vocabulary exactly (Spanish labels, enum values) — these are user-facing and backend-validated strings, e.g. `SANGRE`, `RAZA`, `FE` in `frontend/js/store.js:24-26`.

---

## File Structure

```
mobile/                              — new Expo project, sibling to backend/ and frontend/
  App.tsx                            — ThemeProvider + AppStateProvider + NavigationContainer mount
  app.json                           — Expo config; `extra.apiBase` read at runtime
  src/
    api/client.ts                    — fetch wrapper + one function per service.js export
    theme/tokens.ts                  — theme objects (colors, radii, shadow presets) per THEMES key
    theme/ThemeContext.tsx           — active theme/palette/side, AsyncStorage-persisted
    domain/constants.ts              — VIEWS, SANGRE, RAZA, FE, STAT_GROUPS, PALETTES, THEMES, diceForLevel(), BAR_STEP — ported verbatim from store.js
    domain/types.ts                  — TS interfaces (Player, Character, InventoryItem, MapDto, ...) inferred from service.js payload shapes
    state/AppStateContext.tsx        — currentPlayer/currentCharacter/players/characters/catalog/maps, replaces store.js `state`
    state/layoutState.ts             — panel order for the Sheet screen, replaces layout-engine.js (pure data, no DOM)
    components/clay/ClayButton.tsx
    components/clay/ClayCard.tsx
    components/clay/ClayPanel.tsx
    components/clay/ClayDot.tsx
    components/clay/ClayBar.tsx
    components/clay/ClayDial.tsx
    components/clay/ClayModal.tsx
    navigation/RootNavigator.tsx      — Drawer navigator, disabled-item logic mirrors app.js:21-30
    screens/PlayersScreen.tsx
    screens/CharactersScreen.tsx
    screens/SheetScreen.tsx
    screens/InventoryScreen.tsx
    screens/SkillsScreen.tsx
    screens/MapScreen.tsx
    screens/RulesScreen.tsx
    screens/SettingsSheet.tsx
```

Each screen is one file with one responsibility, same split as the current `views/*.js` — that boundary already works, keep it.

---

### Task 1: Scaffold the Expo project + theme tokens

**Files:**
- Create: `mobile/` (via `create-expo-app`)
- Create: `mobile/src/theme/tokens.ts`
- Create: `mobile/src/theme/ThemeContext.tsx`
- Create: `mobile/app.json` (edit generated file)

**Interfaces:**
- Produces: `ThemeProvider`, `useTheme()` returning `{ theme, palette, side, setTheme, setPalette, setSide, tokens }` where `tokens` is the resolved token object for the active theme+palette — every later screen/component consumes `useTheme().tokens`.

- [ ] **Step 1: Create the project**

```bash
npx create-expo-app@latest mobile --template blank-typescript
cd mobile
npx expo install react-native-gesture-handler react-native-reanimated react-native-svg expo-linear-gradient @react-native-async-storage/async-storage @react-navigation/native @react-navigation/drawer react-native-screens react-native-safe-area-context
```

- [ ] **Step 2: Enable the Reanimated babel plugin**

`mobile/babel.config.js`:
```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-reanimated/plugin'], // must be listed last
  };
};
```

- [ ] **Step 3: Set the API base in app config**

`mobile/app.json` — add under `expo`:
```json
"extra": { "apiBase": "http://192.168.1.100:8080/api" }
```
Replace `192.168.1.100` with the dev machine's actual LAN IP (`ipconfig` on Windows, look for the IPv4 on the active adapter). This must be a LAN IP reachable from the phone/emulator, not `localhost`.

- [ ] **Step 4: Port the theme tokens**

`mobile/src/theme/tokens.ts` — port every hex value straight from `frontend/css/theme.css:34-169` (six themes: `notebook`, `clean`, `clean-frio`, `clean-tierra`, `clean-noche`, `clean-alto`) plus the five palettes from `frontend/js/store.js:290-296`:

```ts
export const THEMES = {
  notebook:      { label: 'Cuaderno (tinta)',  bg: '#ece0c4', bg2: '#ddd0a8', panel: '#f4ebd8', panel2: '#e8d8b6', ink: '#2a2018', danger: '#9c2b1c' },
  clean:         { label: 'Papel Limpio',      bg: '#faf6ef', bg2: '#f0e8d8', panel: '#ffffff', panel2: '#f5f0e8', ink: '#1a1008', danger: '#d42020' },
  'clean-frio':  { label: 'Papel · Índigo',    bg: '#f3f7fb', bg2: '#e6edf6', panel: '#ffffff', panel2: '#edf2f9', ink: '#1a2640', danger: '#c0392b' },
  'clean-tierra':{ label: 'Papel · Bosque',    bg: '#f0ebe0', bg2: '#e2d9c8', panel: '#faf6ee', panel2: '#ece5d6', ink: '#1e1607', danger: '#c0392b' },
  'clean-noche': { label: 'Papel · Noche',     bg: '#131720', bg2: '#0d1018', panel: '#1e2432', panel2: '#182030', ink: '#dde2ec', danger: '#e07070' },
  'clean-alto':  { label: 'Papel · Contraste', bg: '#f6f6f6', bg2: '#ebebeb', panel: '#ffffff', panel2: '#f2f2f2', ink: '#060606', danger: '#b50000' },
} as const;

export const PALETTES = {
  default: { accent: '#8a3324', accent2: '#a8842c' },
  sangre:  { accent: '#9c2316', accent2: '#b5662b' },
  bosque:  { accent: '#3f6b32', accent2: '#8a7a2c' },
  real:    { accent: '#284a86', accent2: '#b08a2c' },
  cristal: { accent: '#22d3ee', accent2: '#a855f7' },
} as const;

// Clay 3D shadow presets (React Native has no CSS box-shadow; iOS uses
// shadowColor/Offset/Opacity/Radius, Android uses `elevation`).
export const CLAY_SHADOW = {
  raised: { shadowColor: '#2a2018', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.16, shadowRadius: 10, elevation: 4 },
  float:  { shadowColor: '#2a2018', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.22, shadowRadius: 20, elevation: 10 },
} as const;

export const BLOB_RADIUS = { r1: 22, r2: 18, r3: 999 } as const; // RN border radius is a single number per corner, not the CSS 8-value elliptical syntax — pick the two most-used corner pairs instead of trying to replicate the CSS shorthand exactly.
```

- [ ] **Step 5: Theme context with AsyncStorage persistence**

`mobile/src/theme/ThemeContext.tsx` — mirrors `frontend/js/settings.js:57-79` exactly (same three keys, same read/write shape, same default fallback):

```tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { THEMES, PALETTES } from './tokens';

type ThemeKey = keyof typeof THEMES;
type PaletteKey = keyof typeof PALETTES;
const KEYS = { theme: 'afc.theme', palette: 'afc.palette', side: 'afc.side' };

const ThemeCtx = createContext<null | {
  theme: ThemeKey; palette: PaletteKey; side: 'left' | 'right';
  setTheme: (t: ThemeKey) => void; setPalette: (p: PaletteKey) => void; setSide: (s: 'left' | 'right') => void;
  tokens: typeof THEMES[ThemeKey] & { accent: string; accent2: string };
}>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeKey>('notebook');
  const [palette, setPaletteState] = useState<PaletteKey>('default');
  const [side, setSideState] = useState<'left' | 'right'>('left');

  useEffect(() => {
    (async () => {
      const [t, p, s] = await Promise.all([
        AsyncStorage.getItem(KEYS.theme), AsyncStorage.getItem(KEYS.palette), AsyncStorage.getItem(KEYS.side),
      ]);
      if (t && t in THEMES) setThemeState(t as ThemeKey);
      if (p && p in PALETTES) setPaletteState(p as PaletteKey);
      if (s === 'left' || s === 'right') setSideState(s);
    })();
  }, []);

  const setTheme = (t: ThemeKey) => { setThemeState(t); AsyncStorage.setItem(KEYS.theme, t); };
  const setPalette = (p: PaletteKey) => { setPaletteState(p); AsyncStorage.setItem(KEYS.palette, p); };
  const setSide = (s: 'left' | 'right') => { setSideState(s); AsyncStorage.setItem(KEYS.side, s); };

  const tokens = { ...THEMES[theme], ...PALETTES[palette] };
  return <ThemeCtx.Provider value={{ theme, palette, side, setTheme, setPalette, setSide, tokens }}>{children}</ThemeCtx.Provider>;
}
export const useTheme = () => { const c = useContext(ThemeCtx); if (!c) throw new Error('useTheme outside ThemeProvider'); return c; };
```

- [ ] **Step 6: Verify it runs**

```bash
cd mobile && npx expo start
```
Expected: QR code prints, app loads the default blank screen in Expo Go with no red-screen errors. Confirms the native modules (reanimated/gesture-handler/svg) linked correctly.

- [ ] **Step 7: Commit**

```bash
git add mobile/
git commit -m "feat(mobile): scaffold Expo project with theme tokens"
```

---

### Task 2: API client + domain constants + app state

**Files:**
- Create: `mobile/src/api/client.ts`
- Create: `mobile/src/domain/constants.ts`
- Create: `mobile/src/domain/types.ts`
- Create: `mobile/src/state/AppStateContext.tsx`

**Interfaces:**
- Consumes: `Constants.expoConfig.extra.apiBase` from Task 1's `app.json`.
- Produces: every function name in `frontend/js/service.js:23-87` (e.g. `getPlayers`, `createCharacter`, `chooseSkill`) as a named export with the same signature. Produces `useAppState()` returning `{ currentPlayer, currentCharacter, players, characters, catalog, maps, currentMapId, currentMap, dispatch }`.

- [ ] **Step 1: Port the API client verbatim**

`mobile/src/api/client.ts` — copy every export from `frontend/js/service.js:23-87` unchanged (same paths, methods, bodies), only the `request()` helper's base URL source changes:

```ts
import Constants from 'expo-constants';
const API_BASE = Constants.expoConfig?.extra?.apiBase as string;

async function request(path: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}) {
  const opts: RequestInit = { method, headers: { 'Content-Type': 'application/json' } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${API_BASE}${path}`, opts);
  if (!res.ok) { const text = await res.text().catch(() => ''); throw new Error(`${res.status} ${res.statusText}: ${text}`); }
  if (res.status === 204) return null;
  return res.json();
}
// ... then every export from service.js:23-87, unchanged bodies.
```

- [ ] **Step 2: Port domain constants verbatim**

`mobile/src/domain/constants.ts` — copy `VIEWS`, `SANGRE`, `RAZA`, `FE`, `TREE_CATEGORIES`, `BODY_SLOTS`, `WEAPON_SLOTS`, `CONTAINERS`, `MAX_TREE_LEVEL`, `MAX_STAT_LEVEL`, `diceForLevel()`, `BAR_STEP`, `TREE_KEY_FIELD`, `STAT_GROUPS`, `SECONDARY_KEYS`, `STAT_INFO`, `PRIMARY_INFO`, `DERIVED_INFO`, `DERIVED_FIELDS` from `frontend/js/store.js:13-131` verbatim — this is pure data/logic, zero DOM dependency, drops in as-is. Skip `IDS` and `CLASSES` (`store.js:135-286`) — those are DOM id/class maps with no RN equivalent.

- [ ] **Step 3: App state context**

`mobile/src/state/AppStateContext.tsx` — replace `store.js`'s mutable `state` object (`frontend/js/store.js:299-312`) with a `useReducer`-backed context of the same shape: `{ currentPlayer, currentCharacter, players, characters, activeView, catalog, maps, currentMapId, currentMap }`. Actions: `SET_PLAYER`, `SET_CHARACTER`, `SET_PLAYERS`, `SET_CHARACTERS`, `SET_CATALOG`, `SET_MAPS`, `SET_CURRENT_MAP` — one action per field-group the current views mutate directly (see `players-view.js:59-65`, `character-view.js:128-135` for exactly which fields get set together).

- [ ] **Step 4: Commit**

```bash
git add mobile/src/api mobile/src/domain mobile/src/state
git commit -m "feat(mobile): API client, domain constants, app state context"
```

---

### Task 3: Clay component kit

**Files:**
- Create: `mobile/src/components/clay/ClayButton.tsx`
- Create: `mobile/src/components/clay/ClayCard.tsx`
- Create: `mobile/src/components/clay/ClayPanel.tsx`
- Create: `mobile/src/components/clay/ClayDot.tsx`
- Create: `mobile/src/components/clay/ClayBar.tsx`

**Interfaces:**
- Consumes: `useTheme().tokens` (Task 1), `CLAY_SHADOW`/`BLOB_RADIUS` (Task 1).
- Produces: `<ClayButton label onPress disabled?>`, `<ClayCard onPress selected? children>`, `<ClayPanel title children>`, `<ClayDot on onPress disabled?>`, `<ClayBar value max clickable? onPress?>` — every later screen builds on these five instead of raw `View`/`Pressable`, matching how every current view builds on `dom-utils.js` helpers instead of raw DOM calls.

- [ ] **Step 1: ClayButton — the squish interaction from `main.css:209-231`**

```tsx
import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../theme/ThemeContext';
import { CLAY_SHADOW } from '../../theme/tokens';

export function ClayButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { tokens } = useTheme();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[style, CLAY_SHADOW.raised, styles.wrap]}>
      <Pressable
        disabled={disabled}
        onPressIn={() => { scale.value = withSpring(0.97); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        onPress={onPress}
        style={{ opacity: disabled ? 0.4 : 1 }}
      >
        <LinearGradient colors={[tokens.accent, tokens.accent2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.grad}>
          <Text style={styles.label}>{label}</Text>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  wrap: { borderRadius: 18, overflow: 'hidden' },
  grad: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 18 },
  label: { color: '#f7e6c8', fontSize: 16, letterSpacing: 0.3, textAlign: 'center', fontWeight: '600' },
});
```

- [ ] **Step 2: ClayCard, ClayPanel, ClayDot, ClayBar — same pattern**

Same spring-press + `CLAY_SHADOW` + theme-token-driven color approach as Step 1, ported from:
- `ClayCard` ← `main.css` `.card`/`.card--selected` (gradient bg, `translateY` lift on press-in instead of CSS `:hover`)
- `ClayPanel` ← `main.css` `.dash-panel` (just a themed container + title row, no drag handle yet — dragging is Task 6)
- `ClayDot` ← `main.css` `.dot`/`.dot--on` (11px circle, radial-gradient-lit fill when on, `Pressable` toggles)
- `ClayBar` ← `main.css` `.bar`/`.bar__fill` (recessed track `View`, animated-width filled `View` with `LinearGradient`, `Animated.View` width transition via `withTiming`)

- [ ] **Step 2: Manual verification**

Add a temporary `mobile/App.tsx` screen rendering one of each component with dummy props. Run in Expo Go, confirm: press-in scales down with a spring, release springs back, colors follow the active theme token, no layout shift on press (RN rule: never animate width/height for a "press" effect, only `transform`/`opacity` — same constraint call as `main.css`'s own `transform`-only hover rules).

- [ ] **Step 3: Commit**

```bash
git add mobile/src/components/clay
git commit -m "feat(mobile): clay component kit (button, card, panel, dot, bar)"
```

---

### Task 4: Navigation shell + Players + Characters screens

**Files:**
- Create: `mobile/src/navigation/RootNavigator.tsx`
- Create: `mobile/src/screens/PlayersScreen.tsx`
- Create: `mobile/src/screens/CharactersScreen.tsx`
- Modify: `mobile/App.tsx`

**Interfaces:**
- Consumes: `useAppState()` (Task 2), `useTheme()` (Task 1), `ClayButton`/`ClayCard` (Task 3), `getPlayers`/`createPlayer`/`deletePlayer`/`getPlayerCharacters`/`createCharacter`/`cloneCharacter`/`setProtect`/`deleteCharacter`/`generateEnemy`/`getCharacter` (Task 2).
- Produces: the drawer route names (`Players`, `Characters`, `Sheet`, `Inventory`, `Skills`, `Map`, `Rules`) every later screen registers under.

- [ ] **Step 1: Drawer navigator with disabled-item logic**

`mobile/src/navigation/RootNavigator.tsx` — one `Drawer.Screen` per view. Port the lock logic from `app.js:21-30` verbatim: `Characters`/`Map` disabled without `currentPlayer`, `Sheet`/`Inventory`/`Skills` disabled without `currentCharacter`. Use `drawerItemStyle: { opacity: locked ? 0.4 : 1 }` + `swipeEnabled: false` per locked item (RN drawers don't support a `disabled` prop on individual items — gate navigation instead by intercepting `beforeRemove` or simply not rendering the destination's content and showing a `flashError`-style toast redirect, mirroring `goto()`'s redirect logic in `app.js:32-55`).

- [ ] **Step 2: PlayersScreen**

Port `frontend/js/views/players-view.js:31-66` logic 1:1: `FlatList` of `ClayCard`s labeled `${p.name} · ${p.characterCount} hojas`, delete button per card (RN has no `confirm()` — use `Alert.alert` with a destructive-style confirm button, same "no undo" copy as `players-view.js:47`), a `TextInput` + `ClayButton` form at the top mirroring the `#player-form` submit handler (`players-view.js:18-28`).

- [ ] **Step 3: CharactersScreen**

Port `frontend/js/views/character-view.js:82-136` logic 1:1: `FlatList` of `ClayCard`s with the clone/protect/delete action row (`character-view.js:94-100`), the create-character form with 4 pickers (sangre/raza/fe/palette — RN `Picker` from `@react-native-picker/picker`, install if not already pulled by Expo), the enemy-generator mini-form, and the search bar with `TextInput` `onChangeText` filtering the list client-side (port the highlight-on-single-match behavior from `character-view.js:23-39` as a temporary `borderColor` flash via `Animated.timing` instead of the CSS `.card--found` keyframe).

- [ ] **Step 4: Wire root navigation + verify**

`App.tsx`: `ThemeProvider > AppStateProvider > NavigationContainer > RootNavigator`. Run in Expo Go against the live backend (`docker compose up -d backend`, already running per this project's `docker-compose.yml`). Manually verify: create a player, see it listed, tap in, create a character, see it listed, delete flows show the confirm alert, disabled drawer items un-lock as state fills in.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/navigation mobile/src/screens/PlayersScreen.tsx mobile/src/screens/CharactersScreen.tsx mobile/App.tsx
git commit -m "feat(mobile): navigation shell, Players and Characters screens"
```

---

### Task 5: Sheet screen (stats, dials, bars, portrait)

**Files:**
- Create: `mobile/src/screens/SheetScreen.tsx`
- Create: `mobile/src/components/clay/ClayDial.tsx`
- Modify: `mobile/src/state/layoutState.ts` (panel order only — no drag yet, see Task 6)

**Interfaces:**
- Consumes: `state.currentCharacter.derived` fields per `DERIVED_FIELDS` (Task 2), `STAT_GROUPS`/`diceForLevel` (Task 2), `setVitals`/`setImage` (Task 2), `ClayBar`/`ClayDot` (Task 3).
- Produces: nothing new consumed elsewhere — this is a leaf screen.

- [ ] **Step 1: ClayDial — circular stat ring via `react-native-svg`**

Port `main.css:653-663`'s `.dial` (SVG circle, `stroke-dasharray`/`stroke-dashoffset` arc) using `react-native-svg`'s `<Circle>`:
```tsx
const circumference = 2 * Math.PI * radius;
const offset = circumference * (1 - value / max);
// <Circle ... strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" />
```
Animate `strokeDashoffset` with `Animated.Value` via `react-native-svg`'s `AnimatedProps` (or `react-native-reanimated`'s `useAnimatedProps` on an `Animated.createAnimatedComponent(Circle)`), matching the 600ms ease-out transition in `main.css:658`.

- [ ] **Step 2: Sheet layout — identity, bars, vitals, stats, gear**

Single scrollable column (`ScrollView`) reproducing the 4 dash panels from `index.html:113-190` in a fixed default order (`identity → bars → vitals → stats → gear`, matching `layout-engine.js:15-18`'s `DEFAULTS`) — drag-reordering itself is deferred to Task 6, ship the static order first so the screen is usable. Portrait: `expo-image-picker` for the dropzone equivalent, `setImage(id, base64)` on pick.

- [ ] **Step 3: Manual verification**

Load a character with existing stats, confirm every derived field (`HP máx`, `Sangre máx`, `Armadura`, `Iniciativa`, `Velocidad`, `Acciones/Turno`, `Daño base`, `Peso`) renders the same numbers the web app showed for the same character, confirm dot-rows toggle and persist via the vitals/character API, confirm portrait picker uploads and displays.

- [ ] **Step 4: Commit**

```bash
git add mobile/src/screens/SheetScreen.tsx mobile/src/components/clay/ClayDial.tsx
git commit -m "feat(mobile): Sheet screen with stat dials and derived fields"
```

---

### Task 6: Drag-reorderable dashboard panels

**Files:**
- Modify: `mobile/src/screens/SheetScreen.tsx`
- Create: `mobile/src/state/layoutState.ts` (full drag-persist logic)

**Interfaces:**
- Consumes: `setLayout(id, json)` (Task 2), `PANEL_IDS`/`DEFAULTS` ported from `layout-engine.js:13-18`.
- Produces: nothing new — this finishes Task 5's screen.

- [ ] **Step 1: Reorderable list**

Use `react-native-draggable-flatlist` (a maintained wrapper around `react-native-gesture-handler` + `reanimated` built exactly for this — do not hand-roll the swap/push FLIP math from `drag-manager.js:1-336` in RN; that 336-line file exists only because HTML has no native long-press-drag-reorder primitive, RN's gesture system plus this library covers it in a fraction of the code). Long-press the panel header (mirrors `drag-handle` in `main.css:464-484`) to pick up, drag to reorder, `onDragEnd` gives the new order array.

- [ ] **Step 2: Persist on drop, debounced**

Port the 800ms debounce from `drag-manager.js:300-308` verbatim: `onDragEnd` → update `layoutState` → `setTimeout(() => setLayout(currentCharacter.id, JSON.stringify(layout)), 800)`, clearing the previous timer on each new drop, same as `scheduleSave()`.

- [ ] **Step 3: Load saved layout on screen mount**

Port `layout-engine.js:27-35`'s `load()` validation verbatim: parse the character's saved `layoutConfig`, fall back to `DEFAULTS` if the panel set doesn't match `PANEL_IDS` exactly.

- [ ] **Step 4: Commit**

```bash
npx expo install react-native-draggable-flatlist
git add mobile/src/screens/SheetScreen.tsx mobile/src/state/layoutState.ts
git commit -m "feat(mobile): drag-reorderable dashboard panels"
```

---

### Task 7: Inventory, Skills, Rules screens

**Files:**
- Create: `mobile/src/screens/InventoryScreen.tsx`
- Create: `mobile/src/screens/SkillsScreen.tsx`
- Create: `mobile/src/screens/RulesScreen.tsx`

**Interfaces:**
- Consumes: `addInventory`/`updateInventory`/`moveInventory`/`deleteInventory`/`upsertEquipment`/`toggleEquipment`/`upsertWeapon` (Task 2), `getCatalog`/`chooseSkill`/`undoSkill`/`addOracion` (Task 2), `getRules`/`addRule`/`updateRule`/`deleteRule` (Task 2), `ClayCard`/`ClayModal` (Task 3, `ClayModal` built in this task).

- [ ] **Step 1: RulesScreen (simplest — do this one first)**

Straight CRUD list, port `frontend/js/views/rules-view.js` 1:1: `FlatList` + add form + inline edit/delete per row. No drag, no modal, no drop targets.

- [ ] **Step 2: InventoryScreen — move by menu, not drag**

The web app moves items between Mochila/Comodín/equip slots via HTML5 drag-and-drop (`inventory-view.js` + the `.dropzone-list`/`.gear-drop` CSS hooks). On a touchscreen, drag-to-a-distant-drop-zone is a bad interaction (no hover state to preview the target, thumb occludes the drop zone). Replace it with: long-press an item card → `ClayModal` action sheet listing every valid destination (Mochila / Comodín / each empty gear slot) → tap to call `moveInventory`/`upsertEquipment`. This is a deliberate UX simplification for touch, not a missing feature — flag it to the user after this task instead of silently matching drag-and-drop 1:1.

- [ ] **Step 3: SkillsScreen — tooltip becomes tap, not hover**

Port the 3-tree grid from `skills-view.js`. The web app's hover tooltip (`main.css:942-954`) has no touch equivalent — replace with tap-to-open a small `ClayModal`/popover showing the same name+description, dismiss on tap-outside. Keep the fork/branch visual grouping (2 options per level) as a 2-column grid inside each tree column.

- [ ] **Step 4: Commit**

```bash
git add mobile/src/screens/InventoryScreen.tsx mobile/src/screens/SkillsScreen.tsx mobile/src/screens/RulesScreen.tsx mobile/src/components/clay/ClayModal.tsx
git commit -m "feat(mobile): Inventory, Skills, Rules screens"
```

---

### Task 8: Map screen (pan/zoom battle map)

**Files:**
- Create: `mobile/src/screens/MapScreen.tsx`

**Interfaces:**
- Consumes: `getMaps`/`createMap`/`getMap`/`updateMap`/`deleteMap`/`moveMapToken`/`moveCaravanToken`/`setCharIcon` (Task 2).

- [ ] **Step 1: Pan/zoom canvas**

Use `react-native-gesture-handler`'s `PinchGestureHandler` + `PanGestureHandler` composed via `Gesture.Simultaneous`, driving an `Animated.View`'s `scale`/`translateX`/`translateY` through `reanimated` shared values — this replaces the web app's custom wheel/touch pan-zoom math for `.map-stage`/`.map-canvas` (`main.css:1001-1017`) with the standard RN gesture-handler composition pattern instead of reimplementing pointer math by hand.

- [ ] **Step 2: Tokens**

Draggable circular tokens (`PanGestureHandler` per token, same `moveMapToken`/`moveCaravanToken` calls on release as the web app's map-view.js). Background image via the map's stored `backgroundImage`, grid overlay via `react-native-svg` `<Line>` elements at `cols`/`rows` spacing.

- [ ] **Step 3: Manual verification**

Pinch to zoom, pan, drag a token, confirm position persists after leaving and re-entering the screen (i.e. the backend call landed).

- [ ] **Step 4: Commit**

```bash
git add mobile/src/screens/MapScreen.tsx
git commit -m "feat(mobile): Map screen with pan/zoom and draggable tokens"
```

---

### Task 9: Cleanup — retire the web frontend

**Files:**
- Delete: `frontend/`
- Modify: `docker-compose.yml`

**Interfaces:** none — terminal task.

- [ ] **Step 1: Confirm parity**

Every screen from Tasks 4-8 has been manually verified against the live backend. Do not delete `frontend/` until this is true — it's the working fallback until then.

- [ ] **Step 2: Remove the web frontend and its compose service**

```bash
git rm -r frontend/
```
Edit `docker-compose.yml`: remove the `frontend` service block entirely (keep `backend`). Remove the now-orphaned `movilapp-frontend` image: `docker compose down frontend --rmi local` (or manually `docker rmi movilapp-frontend` after `docker compose up -d` confirms only `backend` is defined).

- [ ] **Step 3: Commit**

```bash
git add docker-compose.yml
git commit -m "chore: retire vanilla-JS frontend, mobile app is the only client now"
```

---

## Self-Review Notes

- **Spec coverage:** every current view (players, character, sheet, inventory, skills, map, rules) has a task; every `service.js` export is ported in Task 2; theme/palette/sidebar-side settings carry over in Task 1; the drag-dashboard behavior carries over in Task 6; the custom drag-and-drop inventory interaction is deliberately replaced (Task 7) rather than ported, because HTML drag-and-drop has no touch-native equivalent — called out explicitly rather than silently downgraded.
- **Calibration note (ponytail):** Tasks 1-4 carry full code because they're next up and establish patterns every later task reuses. Tasks 5-8 give exact files/interfaces/library choices/verification steps but not full JSX — a full line-by-line RN rewrite of every widget, written speculatively before Expo ever renders it, would mean writing the entire app twice. Each task's implementer reads the real `frontend/` source (view file + relevant CSS block, both cited by path/line above) at execution time, same as any engineer porting a screen.
- **No fabricated test suite:** the original app has none; "tests" here are the manual Expo-Go-against-live-backend steps already in each task, not invented unit tests for presentational RN components.
