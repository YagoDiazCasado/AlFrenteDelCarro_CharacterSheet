# Manual test checklist — features not covered by automated tests

The automated suite (`node --test`) exercises every **backend data path** — all
CRUD, derived-stat formulas, inventory/skills/map persistence. What it can't
cover is **pure client-side behaviour**: pointer gestures (drag/drop, pan,
zoom), hover tooltips, CSS theme/palette swaps, animations, and localStorage —
these need a browser + a DOM-automation stack (Playwright/Cypress) that this
project deliberately doesn't carry (verification convention is manual, in the
browser, against the live backend).

For many of these the **underlying data operation is automated** and only the
*gesture* is manual — noted per row as _(data path: automated)_.

Run the app first: `docker compose up --build` → http://localhost:8088 (or
`cd frontend-react && npm run dev` → http://localhost:5173 with the backend up).

## Personajes
| Feature | Why manual | Steps |
|---|---|---|
| Live search / filter | client-side list filtering | Type in "Buscar personaje…"; list narrows to matches as you type. |

## Hoja (Sheet)
| Feature | Why manual | Steps |
|---|---|---|
| Drag-reorder panels _(data path: automated)_ | HTML5 DnD gesture | Drag a panel by its handle into the other column/position; reload → order persists. |
| Collapse / expand panel | click toggle + CSS transition | Click the ▾ on a panel header; body folds/unfolds. |
| Stat / derived tooltips | native `title` on hover | Hover a stat dot or derived node; formula tooltip appears. |
| Bar click-to-edit _(data path: automated)_ | modal open on click | Click a bar fill; enter a value; save → bar updates. |
| Portrait drag-drop + lightbox _(upload: automated)_ | file drag + overlay | Drag an image onto the portrait box; click the image → enlarges. |
| Weight button → Inventario | in-app navigation | Click the ⚖ chip; the Inventario view opens. |

## Inventario
| Feature | Why manual | Steps |
|---|---|---|
| Drag items backpack ⇄ comodín _(move: automated)_ | drag gesture | Drag an item card onto the other panel; it moves. |
| Drag weapon/armor into comodín & back _(round-trip: automated)_ | drag gesture | Drag an armor/weapon card onto Comodín; drag the item back onto the Armas/Armadura panel. |
| Add-item popup modals | open/close UI | Click a panel's `+`; modal opens; Esc / ✕ / scrim closes it. |
| Collapsible panels | click header | Click a panel header; it folds. |

## Habilidades
| Feature | Why manual | Steps |
|---|---|---|
| Node hover tooltip | native `title` | Hover an A/B node; name + description tooltip appears. |
| Tree panel collapse | click header | Click a tree header; the tree folds. |
| A/B visual states _(pick logic: automated)_ | CSS state classes | Verify chosen = highlighted, sibling = faded, other trees' level = locked. |

## Mapas
| Feature | Why manual | Steps |
|---|---|---|
| Token drag + snap _(position: automated)_ | pointer drag | Drag a token; it snaps to the nearest tile on release. |
| Stage pan + zoom | pointer / wheel | Drag empty stage to pan; Ctrl/⌘ + wheel or the ＋/－ buttons to zoom. |
| Background drag-drop _(set: automated)_ | file drop | Drop an image onto the stage; it becomes the background. |
| Live sync visual refresh _(data path: automated)_ | 1s poll timing | Open the same map in two browsers; move a token in one → the other updates within ~1s. |

## Chrome & Ajustes (all client-side)
| Feature | Why manual | Steps |
|---|---|---|
| 6 visual themes _(existence: automated)_ | CSS `data-theme` swap | Ajustes → Tema; each of the 6 restyles the whole app. |
| 5 accent palettes _(existence: automated)_ | CSS var swap | Ajustes → Acento; accent color changes. |
| Sidebar left ⇄ right | layout toggle | Ajustes → toggle; sidebar moves side. |
| Mobile drawer + settings FAB | responsive UI | Narrow the window; ☰ opens the nav drawer, ⚙️ opens settings. |
| Settings persistence | localStorage | Change theme/palette/side; reload → choices survive. |
| Nav locking | disabled-state logic | With no caravan/character selected, the gated nav buttons are disabled. |
| Intro animation | timed overlay | On load, the "desplegando el pergamino…" overlay fades after ~1.6s. |

## System
| Feature | Why manual | Steps |
|---|---|---|
| `SchemaUpgrader` column adds | needs a pre-existing old SQLite file | Start the backend against a `rpg.db` created by an earlier schema; confirm new columns are added and startup succeeds (no data loss). |
