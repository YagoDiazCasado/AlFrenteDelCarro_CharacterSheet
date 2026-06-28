# Al Frente del Carro — Hoja de Personaje (LAN)

Interactive character-sheet web app for the "Al Frente del Carro" tabletop
RPG, served on a local network. PS5-style UI, themeable palettes, live
derived stats, inventory/equipment, and per-origin skill trees.

System ported from the Excel model `AL FRENTE DEL CARRO.xlsx`
(sheet "HOJA DE PERSONAJE"). All combat/body formulas live in one place:
[`backend/Services/StatFormulaService.cs`](backend/Services/StatFormulaService.cs).

> 🚀 **¿Solo quieres arrancarlo?** Sigue [`INICIO.md`](INICIO.md) — tutorial
> paso a paso (Docker y modo manual) en español.

## Stack
- **Frontend:** HTML5 + CSS3 (themeable via CSS vars) + Vanilla JS (ES modules), served by nginx.
- **Backend:** C# .NET 8 REST API (controllers + EF Core).
- **DB:** SQLite (file on a Docker named volume).
- **Deploy:** Docker Compose.

## Architecture
```
frontend (nginx :8088)  --/api proxy-->  backend (.NET :8080)  --EF Core-->  SQLite (/data/rpg.db on volume)
```

### Frontend module rules (strict separation)
| File | Responsibility |
|------|----------------|
| `js/store.js` | Single source of truth: `API_BASE`, `IDS`, `CLASSES`, `VIEWS`, `PALETTES`, `state`. No DOM, no fetch. |
| `js/service.js` | Fetch wrappers to the API only. No DOM. |
| `js/dom-utils.js` | DOM mutation + animations only. No fetch. |
| `js/views/*.js` | One controller per `<section>`; orchestrates service → state → dom-utils. |
| `js/app.js` | Bootstrap + router + intro trigger. |

Every source file starts with a block comment stating its purpose.

## Run
```bash
docker compose up --build
```
- App:  `http://localhost:8088`  (or `http://<host-LAN-IP>:8088` from another device)
- API:  `http://localhost:8080/api/health`

Data persists in the `rpgdata` volume across rebuilds. Remove with
`docker compose down -v`.

## Data model
- **Player** 1—* **Character**. A Character owns **InventoryItem**,
  **EquipmentPiece**, **Weapon**, **SkillNode** and **Oracion** collections.
- A Character stores only **raw inputs**: origin (sangre/raza/fe),
  progression (nivel físico/espíritu, XP, locura, espacio) and the **12
  editable secondary stats**. The 4 primaries and all combat/body values
  are **derived on read** (never stored).
- Cascade deletes: removing a player/character removes its children.

## Mechanics (ported formulas)
4 primaries = mean of their 3 secondaries (Destreza, Atletismo, Resistencia,
Mente). Key derived values (exact Excel ports — see `StatFormulaService`):

| Value | Formula |
|-------|---------|
| Peso (kg) | `Robustez*1.7 + 50` |
| HP | `round(Peso*0.7*0.8)` |
| Sangre disp. | `Peso*0.7` |
| Daño base | `(Fuerza+Precisión+Explosividad+Unión)/4` |
| Daño real arma | `DañoArma + DañoBase` |
| Iniciativa | `(Percepción+Personalidad+Explosividad)/3` |
| Velocidad | `round((Atletismo - Robustez/2) + 5)` |
| Acciones/turno | `Atletismo + Mente - Resistencia` |
| Armadura | `Σ piezas equipadas` |
| Puntos máx | `NivelFísico + 69` |
| Goal XP físico | `NivelFísico * 5.5` |
| Goal locura | `NivelEspíritu * 3.5` |
| Oraciones máx | `round(NivelEspíritu * 1.3)` |
| Carga máx | `min(EspacioL, (Robustez+Cardio+Fuerza)/3)` |

- **Skill trees**: 3 árboles (Raza/Sangre/Fe) sharing one level pool;
  levels 1–15, options A/B per level. Selecting one node deselects its
  sibling (the other option is lost). Editable structure — names/descriptions
  filled from the UI.
- **Palettes** in `js/store.js` (`PALETTES`), applied by
  `dom-utils.applyPalette()`. Add an entry to add a theme.

## API
| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | liveness |
| GET | `/api/characters/options` | selector vocabularies |
| GET/POST | `/api/players` · `GET/DELETE /api/players/{id}` | players |
| GET | `/api/players/{id}/characters` | player's characters (full) |
| GET/POST | `/api/characters` · `PUT/DELETE /api/characters/{id}` | character + raw inputs |
| POST/DELETE | `/api/characters/{id}/inventory[/{itemId}]` | backpack |
| PUT/DELETE | `/api/characters/{id}/equipment[/{pieceId}]` | armor slots |
| PUT/DELETE | `/api/characters/{id}/weapons[/{weaponId}]` | weapons |
| POST/PUT/DELETE | `/api/characters/{id}/skills[/{nodeId}]` | skill tree nodes |
| POST/DELETE | `/api/characters/{id}/oraciones[/{oracionId}]` | prayers |

Every character response embeds a `derived` block with all computed values.

## Security
CORS is fully open and the DB is unauthenticated — intended for a **trusted
local LAN only**. Do not expose port 8088/8080 to the public internet.
