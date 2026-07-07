# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Maintenance directives (keep these current, always)

- **[`FEATURES.md`](FEATURES.md) is the canonical feature list.** Whenever you add, remove, or change a user-facing feature in *any* frontend or in the backend API, update `FEATURES.md` in the same change — add/remove the row and flip its status/React-port checkbox. Never let it drift. It is also the parity checklist for the React port: a feature counts as ported only when verified against the live backend.
- **Every feature has a test.** In the same change, add/update its automated test in [`Tests/`](Tests/) (one `test()` per feature, Node built-in runner) — or, if it's a pure client-side visual/interaction feature that can't be automated, its row in [`Tests/MANUAL-TESTS.md`](Tests/MANUAL-TESTS.md). `FEATURES.md` ↔ `Tests/` stay in lockstep.
- When a request asks to "automate updating X each time", encode it as a directive here (Claude judges + applies it), not a shell hook — hooks can't reason about feature changes.

## What this is

"Al Frente del Carro" — a character-sheet web app for a tabletop RPG, served on a trusted local LAN (no auth, CORS wide open by design — do not expose ports 8080/8088 publicly). All game mechanics are ported from an Excel model (`AL FRENTE DEL CARRO.xlsx`, sheet "HOJA DE PERSONAJE"); every formula lives in one place: [`backend/Services/StatFormulaService.cs`](backend/Services/StatFormulaService.cs). See [`README.md`](README.md) for the full mechanics/derived-stat formula table and API route list — don't re-derive those from code if the README already states them.

## Commands

**Run the full stack (Docker, the normal way to run this app):**
```bash
docker compose up --build
```
- App: `http://localhost:8088` (nginx SPA + `/api` proxy to backend)
- API: `http://localhost:8080/api/health`
- Data persists in the `rpgdata` named volume; `docker compose down -v` wipes it.
- The `frontend` compose service builds `frontend-react/` (Vite build → nginx image). **Changes to `frontend-react/` require a rebuild** — nginx serves the built `dist/`, it does not hot-reload from disk: `docker compose build frontend && docker compose up -d frontend`.

**Web frontend dev (React + Vite, fast iteration without Docker):**
```bash
cd frontend-react && npm install && npm run dev   # http://localhost:5173, proxies /api -> :8080
```
Run the backend (Docker or `dotnet run`) alongside it. `npm run build` is the syntax/type gate before a Docker build — a failed Vite build is the "whole app stuck" guard the old `tools/check-js.py` provided for the vanilla frontend.

**Backend (.NET 8, standalone without Docker):**
```bash
cd backend && dotnet run        # http://localhost:8080
```
There is no .NET test project (`dotnet build` is the only backend check).

**Feature tests (`Tests/`) — one test per feature, Node built-in runner, zero deps:**
```bash
cd Tests && node --test         # backend must be running on :8080
```
API integration tests hitting the live backend (self-isolating: each file makes + deletes its own `TEST_*` caravan). Pure client-side visual/interaction features that can't be automated are listed in [`Tests/MANUAL-TESTS.md`](Tests/MANUAL-TESTS.md). Keep both paired with `FEATURES.md` when features change.

**Mobile (Expo/React Native) — lives in a git worktree, not at repo root:**
```bash
cd .claude/worktrees/expo-migration/mobile && npx expo start
```
No test runner is configured (`package.json` has no `test` script or Jest dependency, despite a couple of `*.test.ts` files existing under `src/`) — don't invent a test command that doesn't exist. Verification for this app is manual, in Expo Go, against the live backend.

## Architecture

### Frontends, one backend
The API (`backend/`, unchanged throughout) is consumed by:
- `frontend-react/` — **the live web client**: a React + Vite SPA, Docker-deployed via nginx. This is what `docker compose up` runs. It **replaced** the original vanilla JS SPA (`frontend/`, removed — recoverable in git history at commit `b2c2562`). The port reuses the old CSS **verbatim** (`css/theme.css` + `css/main.css` copied into `frontend-react/src/styles/`) by rendering the same class/id names, so the 6-theme × 5-palette design system carried over untouched.
- An Expo/React Native rewrite, **in progress in a git worktree** at `.claude/worktrees/expo-migration/mobile/` (branch `worktree-expo-migration`) — **not** at a repo-root `mobile/` directory. Plan: [`docs/superpowers/plans/2026-07-05-expo-migration.md`](docs/superpowers/plans/2026-07-05-expo-migration.md). When touching design tokens or shared domain logic, check whether both React clients need the same change — the web app's `src/state/constants.js` + `src/styles/` and the RN app's `src/domain/constants.ts` + `src/theme/tokens.ts` are parallel ports and can drift.

### Backend: derive-on-read, never store computed stats
A `Character` stores only **raw inputs** — origin (`sangre`/`raza`/`fe`), progression (nivel físico/espíritu, XP, locura, espacio), and the 12 editable secondary stats. The 4 primary stats and every combat/body value (HP, armadura, iniciativa, daño, etc.) are computed on every read by `StatFormulaService` and never persisted — there is no stored/derived-value sync problem by construction. Every character API response embeds a `derived` block with these computed values; if a number looks wrong, check the formula in `StatFormulaService.cs`, not the stored model. `Program.cs` uses `EnsureCreated()` (no EF migrations) plus a manual `SchemaUpgrader.Upgrade(db)` step for adding columns to pre-existing SQLite files — if you add a `Character`/`InventoryItem`/etc. field, it needs both a model change and a `SchemaUpgrader` entry, not just a migration.

### Web frontend: `frontend-react/` module layout
React 18 + Vite, no router lib (view switching is `activeView` state in `App.jsx`, mirroring the old state-driven SPA). Where to make a change:

| Path | Responsibility |
|------|----------------|
| `src/state/constants.js` | Domain constants (`VIEWS`, `PALETTES`, `THEMES`, `STAT_GROUPS`, `DERIVED_FIELDS`, …). Port of the old `store.js`. No DOM, no fetch. |
| `src/api/client.js` | `fetch` wrappers to the API, 1:1 port of the old `service.js`. |
| `src/api/catalog.js` | `fetchCatalog(character)` — the 3 skill trees for a character's keys. |
| `src/state/AppContext.jsx` | Shared runtime state via `useReducer` + a single generic `patch` action, plus `flash` toast. `useApp()` hook. |
| `src/state/useSettings.js` | Theme / accent palette / sidebar side — applied to `<html>` + persisted to localStorage. |
| `src/state/layout.js` | Pure Sheet-dashboard panel-order data (load/serialize/move). |
| `src/App.jsx` | Shell: sidebar nav, view router, nav lock, intro, settings panel, flash. |
| `src/views/*.jsx` | One component per view (Players/Characters/Sheet/Inventory/Skills/Map/Rules). |
| `src/ui/*.jsx` | Shared widgets: `CardList`, `Bar`, `StatWidgets`. |
| `src/styles/` | `theme.css` + `main.css` copied **verbatim** from the old frontend — do not fork the design system; edit these and (if relevant) the RN app's tokens together. |

The app supports 6 visual themes (`<html data-theme>`) crossed with 5 accent palettes (`PALETTES` in `constants.js`, applied by `useSettings`) — orthogonal, not one flat skin list. JSX deliberately emits the **same class/id names** as the old markup so the ported CSS applies unchanged; keep it that way when adding UI. Two deliberate simplifications from the port (marked with `ponytail:` comments): panel reorder uses native HTML5 DnD + persistence but no FLIP ghost animation; tooltips use native `title` instead of a custom cursor-following element.

### Mobile app conventions (in the worktree)
`src/theme/tokens.ts` + `ThemeContext.tsx` mirror the web's theme/palette system (same hex values, AsyncStorage instead of the web's persistence). `src/components/clay/` is the shared component kit every screen builds on (`ClayButton`/`ClayCard`/`ClayPanel`/`ClayDot`/`ClayBar`) — new screens should compose these rather than raw `View`/`Pressable`, mirroring how the web app builds on `dom-utils.js` helpers instead of raw DOM calls. State replaces `store.js`'s mutable global with a `useReducer`-backed `AppStateContext`; `src/api/client.ts` ports every `service.js` export 1:1 to the same paths/methods.
