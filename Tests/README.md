# Tests

Automated tests for **Al Frente del Carro** — one test per feature in
[`../FEATURES.md`](../FEATURES.md). Backend-driven features are covered by API
integration tests; pure client-side visual/interaction features that can't be
automated here are documented in [`MANUAL-TESTS.md`](MANUAL-TESTS.md).

## Stack
Node's **built-in** test runner (`node:test`) + global `fetch` — **zero
dependencies, no install**. Pure-logic tests import the app's real constants
directly.

## Prerequisites
The backend must be running (the tests hit the live API):
```bash
docker compose up -d --build backend     # http://localhost:8080
```
Override the target with `API_BASE` (e.g. pointing at the nginx proxy):
```bash
API_BASE=http://localhost:8088/api node --test
```

## Run
```bash
cd Tests
node --test
```
All 47 tests should pass. The suite is **self-isolating**: each file creates its
own `TEST_*` caravan and deletes it afterward (cascade removes its children), so
runs never touch or leave behind real data.

## Layout
| File | Covers |
|------|--------|
| `constants.test.js` | Dice tiers, 6 themes / 5 palettes, stat model (pure unit, no backend) |
| `players.test.js` | Caravanas: create / list / select / cascade delete |
| `characters.test.js` | Personajes: create / list / select / delete / clone / protect / enemy-gen |
| `sheet.test.js` | Hoja: derived formulas, primaries, vitals, levels, points, portrait, layout |
| `inventory.test.js` | Inventario: settings, add, move, equip/toggle, weapons, gear round-trip, edit/delete |
| `skills.test.js` | Habilidades: shared pool, pick/undo, faith history, catalog editor, prayers |
| `maps.test.js` | Mapas: multi-map CRUD, grid, background, token move/lock, poll data path |
| `rules.test.js` | Reglas: list (seeded), add / edit / delete |
| `helpers.js` | Shared fetch wrapper + fixtures (not a test file) |

## Keeping it current
Per the maintenance directive in [`../CLAUDE.md`](../CLAUDE.md): when a feature
is added/changed, add or update its test here (or its row in `MANUAL-TESTS.md`)
in the same change, alongside the `FEATURES.md` update.
