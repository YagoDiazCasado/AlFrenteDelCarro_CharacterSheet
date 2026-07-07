# FEATURES — Al Frente del Carro

Canonical, always-current list of **every feature in the program**. A feature is
only "done" when it works against the live backend. Keep it in sync (see the
maintenance directive in [CLAUDE.md](CLAUDE.md)).

**React port: complete.** The live web client is now `frontend-react/` (React + Vite,
served by nginx). The two columns below are kept as a record: the first is the
original vanilla frontend (retired — recoverable in git history at `b2c2562`); the
second is the shipping React port, each row verified against the live backend.

Legend per row: `[x] `[x]`` = present in vanilla · ported+verified in React.

| Original (vanilla) | React port (shipping) |
|--------|-----------|
| `[x]` was live in `frontend/` | `[x]` ported & verified vs backend |

## Caravanas (Players)
- [x] `[x]` Create caravan (name)
- [x] `[x]` List caravans as cards
- [x] `[x]` Select active caravan (unlocks Characters + Map)
- [x] `[x]` Delete caravan (cascades to its characters/maps)

## Personajes (Characters)
- [x] `[x]` Create character: name + sangre + raza + fe + accent palette
- [x] `[x]` List a caravan's characters as cards
- [x] `[x]` Live text search / filter characters
- [x] `[x]` Select active character (unlocks Hoja / Inventario / Habilidades)
- [x] `[x]` Delete character
- [x] `[x]` Clone character
- [x] `[x]` Protect character (lock against edits/delete)
- [x] `[x]` Enemy generator: level + raza → auto-rolled enemy (stats, weapons, armor, loot, skills, blood/faith)

## Hoja (Sheet dashboard)
- [x] `[x]` Drag-and-drop reorderable panels, 2-column layout _(React: native DnD + persist; FLIP ghost animation skipped)_
- [x] `[x]` Per-character panel order persistence
- [x] `[x]` Collapse / expand each panel
- [x] `[x]` Identity panel: name, portrait image dropzone (upload/drag image)
- [x] `[x]` Levels: Nivel Físico + Nivel Espíritu
- [x] `[x]` XP bar (clickable +/-), level-up when full
- [x] `[x]` Locura bar (clickable +/-), "ungirse" when full
- [x] `[x]` HP bar (clickable +/-)
- [x] `[x]` Sangre bar (clickable +/-)
- [x] `[x]` Stats: 4 primaries (avg of 3 secondaries) + 12 editable secondaries
- [x] `[x]` Per-stat dice tier (d4–d12) by level
- [x] `[x]` Stat + primary + derived tooltips (formula explanations) _(React: native title tooltip)_
- [x] `[x]` Derived stats block (read-only): HP, Sangre, Armadura, Iniciativa, Velocidad, Acciones/Turno, Daño base, Peso
- [x] `[x]` Points budget banner (spent / max)
- [x] `[x]` Weight/carga button + jump to Inventario

## Inventario y Equipo
- [x] `[x]` Inventory settings: Espacio (L) + backpack name
- [x] `[x]` Summary/points banner (carga vs max)
- [x] `[x]` Backpack list (weight-limited) with add-item modal
- [x] `[x]` Comodín vault (infinite weight)
- [x] `[x]` Drag items between backpack ⇄ comodín
- [x] `[x]` Armadura pieces: body slots, description, weight, armor value, equip toggle
- [x] `[x]` Weapons: slot (principal/secundaria), description, weapon damage
- [x] `[x]` Drag weapons/armor into the comodín vault and back
- [x] `[x]` Edit / delete any inventory / equipment / weapon entry

## Habilidades (Skills)
- [x] `[x]` 3 trees (Raza / Sangre / Fe) sharing one Nivel Espíritu level pool
- [x] `[x]` Levels 1–15, options A/B per level, sibling deselect on pick
- [x] `[x]` Faith switch preserves prior picks, continues from last chosen level
- [x] `[x]` DM catalog editor (name/description per node, per tree/level/option)
- [x] `[x]` Oraciones (prayers): add/list, max count from Nivel Espíritu

## Mapas (per caravan)
- [x] `[x]` Multi-map CRUD (create / rename / delete) with tabs
- [x] `[x]` Grid size (cols × rows)
- [x] `[x]` Background image (upload / clear)
- [x] `[x]` Character tokens + custom image tokens, draggable on the grid
- [x] `[x]` Token lock state
- [x] `[x]` Live sync: 1s polling re-renders when tokens change (multiplayer)
- [x] `[x]` Pan the stage (+ Ctrl/⌘-wheel zoom)

## Reglas (Rules)
- [x] `[x]` Seeded rule entries
- [x] `[x]` Add / edit / delete entries (title + content)

## Chrome & Ajustes
- [x] `[x]` 6 visual themes (`data-theme`)
- [x] `[x]` 5 accent palettes (orthogonal to theme)
- [x] `[x]` Sidebar left ⇄ right toggle
- [x] `[x]` Mobile drawer nav + settings FAB
- [x] `[x]` Settings persistence (localStorage: theme/palette/side)
- [x] `[x]` Nav locking (views disabled until player/character selected)
- [x] `[x]` Intro animation

## System (backend, consumed by any frontend)
- [x] Derive-on-read stats — raw inputs stored, all combat/body values computed by `StatFormulaService`
- [x] REST API: health, options, players, characters (+derived), inventory, equipment, weapons, skills, oraciones, maps, rules, enemy gen
- [x] SQLite persistence + `SchemaUpgrader` column adds (no EF migrations)
