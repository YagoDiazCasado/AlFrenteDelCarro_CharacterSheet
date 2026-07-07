# Test Log — Al Frente del Carro

Chronological record of automated test runs. Newest run on top. Command:
`cd Tests && node --test` (backend must be live on :8080). See
[`MANUAL-TESTS.md`](MANUAL-TESTS.md) for the client-side features verified by
hand rather than here.

---

## v0.1.0 — "React Cutover"  ·  ✅ PASS (47/47)

| | |
|---|---|
| **Version** | `0.1.0` (`frontend-react/package.json`) · codename **React Cutover** |
| **Milestone** | React (Vite) rewrite complete + all 7 views verified; old vanilla `frontend/` retired; feature test suite added |
| **Date** | 2026-07-07 23:31 (+0200) |
| **Git** | `b2c2562` (branch `main`) — working tree ahead: `frontend-react/`, `Tests/`, docs |
| **Runner** | Node `v26.4.0` built-in `node:test` (zero deps) |
| **Backend** | `http://localhost:8080/api/health` → `{"status":"ok"}` |

### Summary
```
tests 47 · pass 47 · fail 0 · skipped 0 · todo 0
duration ≈ 1.62 s
```

| Suite | Pass / Total |
|-------|:---:|
| `constants.test.js` (pure unit) | 5 / 5 |
| `players.test.js` | 4 / 4 |
| `characters.test.js` | 7 / 7 |
| `sheet.test.js` | 10 / 10 |
| `inventory.test.js` | 8 / 8 |
| `skills.test.js` | 5 / 5 |
| `maps.test.js` | 6 / 6 |
| `rules.test.js` | 2 / 2 |
| **Total** | **47 / 47** |

### Per-test results

**constants.test.js**
- ✔ Per-stat dice tier (d4–d12) by level
- ✔ 6 visual themes exist
- ✔ 5 accent palettes exist, each with --accent + --accent-2
- ✔ Stat model: 4 primaries, each the mean of 3 secondaries (12 total)
- ✔ 8 read-only derived fields listed; stat cap is 15

**players.test.js**
- ✔ Create caravan (name)
- ✔ List caravans as cards
- ✔ Select active caravan → loads its characters
- ✔ Delete caravan cascades to its characters

**characters.test.js**
- ✔ Create character with origin (sangre/raza/fe) + palette
- ✔ List a caravan's characters
- ✔ Select character → full load includes derived block
- ✔ Delete character
- ✔ Clone character
- ✔ Protect character (lock against delete)
- ✔ Enemy generator: level + raza → auto-rolled enemy

**sheet.test.js**
- ✔ Levels: Nivel Físico + Nivel Espíritu persist
- ✔ Identity name edit persists
- ✔ Stats: 4 primaries are the mean of their 3 secondaries
- ✔ Derived stats: Peso / Sangre / HP formulas (Robustez=10)
- ✔ Derived: Daño base = (Fuerza+Precisión+Explosividad+Coordinación)/4
- ✔ Points budget: repartidos = Σ secondaries, faltantes = máx − repartidos
- ✔ XP/Locura goals + oracionesMax scale with level
- ✔ HP + Sangre bars: setVitals updates effective values
- ✔ Portrait image upload persists
- ✔ Per-character panel layout persists

**inventory.test.js**
- ✔ Inventory settings: Espacio (L) + backpack name
- ✔ Backpack add + summary carga reflects item weight
- ✔ Comodín vault ignores weight (infinite)
- ✔ Move item between backpack ⇄ comodín
- ✔ Armadura piece + equip toggle affects total armadura
- ✔ Weapon: danoReal = danoArma + danoBase
- ✔ Gear ⇄ container round-trip (stash weapon, re-equip from item)
- ✔ Edit + delete an inventory item

**skills.test.js**
- ✔ 3 trees share one level pool (one pick total per level)
- ✔ Pick A/B then deselect (undo last) frees the level
- ✔ Faith switch preserves prior picks (old key kept)
- ✔ DM catalog editor: upsert then delete a node
- ✔ Oraciones: add/list + máx from Nivel Espíritu

**maps.test.js**
- ✔ Multi-map CRUD (create / rename / delete) + tabs list
- ✔ Grid size (cols × rows)
- ✔ Background image (set)
- ✔ Character token + caravan token move & persist
- ✔ Token lock state persists
- ✔ Live sync data path: a fresh getMap reflects another client's move

**rules.test.js**
- ✔ Rules list endpoint returns entries (seeded on first run)
- ✔ Add / edit / delete a rule entry

### Notes
- Client-side visual/interaction features (drag/drop, pan/zoom, theme swaps,
  animations, localStorage, mobile drawer, `SchemaUpgrader`) are **not** in this
  count — verified by hand per [`MANUAL-TESTS.md`](MANUAL-TESTS.md).
- Suite is self-isolating: each file created and deleted its own `TEST_*`
  caravan; no residual test data.
