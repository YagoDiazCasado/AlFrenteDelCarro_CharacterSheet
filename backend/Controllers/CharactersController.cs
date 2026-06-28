/*
 * CharactersController.cs
 * REST surface for the full "Al Frente del Carro" character sheet: raw
 * inputs, dynamic vitals (HP/Sangre), portrait image, multi-container
 * inventory (backpack + Comodin vault), equipment, weapons, per-character
 * skill picks and prayers. Every response goes through CharacterMapper so
 * the derived block is always included. No game math here — that is
 * StatFormulaService. Base route: /api/characters
 */
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RpgSheet.Api.Data;
using RpgSheet.Api.Dtos;
using RpgSheet.Api.Models;
using RpgSheet.Api.Services;

namespace RpgSheet.Api.Controllers;

[ApiController]
[Route("api/characters")]
public class CharactersController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly StatFormulaService _formulas;

    public CharactersController(AppDbContext db, StatFormulaService formulas)
    {
        _db = db;
        _formulas = formulas;
    }

    // GET /api/characters/options — reference data for selectors.
    [HttpGet("options")]
    public ActionResult GetOptions() => Ok(new
    {
        sangre = Sangre.All,
        raza = Raza.All,
        fe = Fe.All,
        treeCategories = TreeCategory.All,
        bodySlots = BodySlot.All,
        weaponSlots = WeaponSlot.All,
        containers = Container.All,
        maxTreeLevel = 15,
    });

    // ---- Character ----

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CharacterDto>> Get(int id)
    {
        var c = await Load(id);
        return c is null ? NotFound() : Ok(Map(c));
    }

    [HttpPost]
    public async Task<ActionResult<CharacterDto>> Create(CreateCharacterDto dto)
    {
        if (!await _db.Players.AnyAsync(p => p.Id == dto.PlayerId))
            return BadRequest("Player does not exist.");
        if (string.IsNullOrWhiteSpace(dto.Name)) return BadRequest("Name required.");

        var c = new Character
        {
            PlayerId = dto.PlayerId,
            Name = dto.Name.Trim(),
            Sangre = Defaulted(dto.Sangre, Models.Sangre.Zeta),
            Raza = Defaulted(dto.Raza, Models.Raza.Oro),
            Fe = Defaulted(dto.Fe, Models.Fe.Zefir),
            PaletteName = Defaulted(dto.PaletteName, "default"),
        };
        _db.Characters.Add(c);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = c.Id }, Map(c));
    }

    // POST /api/players/{playerId}/generate-enemy — random level-scaled enemy.
    [HttpPost("/api/players/{playerId:int}/generate-enemy")]
    public async Task<ActionResult<CharacterDto>> GenerateEnemy(int playerId, GenerateEnemyDto dto)
    {
        if (!await _db.Players.AnyAsync(p => p.Id == playerId))
            return BadRequest("Player does not exist.");
        var c = EnemyGenerator.Generate(playerId, dto.Level, dto.Raza);
        _db.Characters.Add(c);
        await _db.SaveChangesAsync();
        var full = await Load(c.Id);
        return CreatedAtAction(nameof(Get), new { id = c.Id }, Map(full!));
    }

    // PUT /api/characters/{id} — Hoja "Guardar": stats + levels + origin.
    [HttpPut("{id:int}")]
    public async Task<ActionResult<CharacterDto>> Update(int id, UpdateCharacterDto d)
    {
        var c = await Load(id);
        if (c is null) return NotFound();

        c.Name = string.IsNullOrWhiteSpace(d.Name) ? c.Name : d.Name.Trim();
        c.PaletteName = Defaulted(d.PaletteName, c.PaletteName);
        c.Sangre = Defaulted(d.Sangre, c.Sangre);
        c.Raza = Defaulted(d.Raza, c.Raza);
        c.Fe = Defaulted(d.Fe, c.Fe);

        c.NivelFisico = Math.Max(1, d.NivelFisico);
        c.NivelEspiritu = Math.Max(1, d.NivelEspiritu);
        c.XpFisico = d.XpFisico;
        c.Locura = d.Locura;

        c.UnionCuerpoMente = d.UnionCuerpoMente;
        c.Precision = d.Precision;
        c.Aprendizaje = d.Aprendizaje;
        c.Cardio = d.Cardio;
        c.Fuerza = d.Fuerza;
        c.Explosividad = d.Explosividad;
        c.Robustez = d.Robustez;
        c.Endereza = d.Endereza;
        c.Recuperacion = d.Recuperacion;
        c.Memoria = d.Memoria;
        c.Percepcion = d.Percepcion;
        c.Personalidad = d.Personalidad;

        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var c = await _db.Characters.FindAsync(id);
        if (c is null) return NotFound();
        if (c.IsProtected) return BadRequest("Personaje protegido: desactiva la protección antes de borrar.");
        _db.Characters.Remove(c);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // PUT /api/characters/{id}/protect — mark/unmark as a protected Player.
    [HttpPut("{id:int}/protect")]
    public async Task<ActionResult<CharacterDto>> SetProtected(int id, ProtectDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        c.IsProtected = dto.Protected;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // POST /api/characters/{id}/clone — deep-copy a character + all its children.
    [HttpPost("{id:int}/clone")]
    public async Task<ActionResult<CharacterDto>> Clone(int id)
    {
        var c = await Load(id);
        if (c is null) return NotFound();

        var copy = new Character
        {
            PlayerId = c.PlayerId,
            Name = $"{c.Name} (copia)",
            PaletteName = c.PaletteName,
            IsProtected = false,                 // clones start unprotected
            ImageData = c.ImageData,
            BackpackName = c.BackpackName,
            MapTokenImage = c.MapTokenImage,
            CurrentHp = c.CurrentHp, CurrentSangre = c.CurrentSangre,
            Sangre = c.Sangre, Raza = c.Raza, Fe = c.Fe,
            NivelFisico = c.NivelFisico, NivelEspiritu = c.NivelEspiritu,
            XpFisico = c.XpFisico, Locura = c.Locura, EspacioL = c.EspacioL,
            LayoutConfig = c.LayoutConfig,
            UnionCuerpoMente = c.UnionCuerpoMente, Precision = c.Precision, Aprendizaje = c.Aprendizaje,
            Cardio = c.Cardio, Fuerza = c.Fuerza, Explosividad = c.Explosividad,
            Robustez = c.Robustez, Endereza = c.Endereza, Recuperacion = c.Recuperacion,
            Memoria = c.Memoria, Percepcion = c.Percepcion, Personalidad = c.Personalidad,
            Inventory = c.Inventory.Select(i => new InventoryItem { Name = i.Name, Description = i.Description, Cantidad = i.Cantidad, Peso = i.Peso, Container = i.Container, Kind = i.Kind, Slot = i.Slot, Armadura = i.Armadura, DanoArma = i.DanoArma }).ToList(),
            Equipment = c.Equipment.Select(e => new EquipmentPiece { Slot = e.Slot, Name = e.Name, Description = e.Description, Peso = e.Peso, Armadura = e.Armadura, Equipped = e.Equipped }).ToList(),
            Weapons = c.Weapons.Select(w => new Weapon { Slot = w.Slot, Name = w.Name, Description = w.Description, DanoArma = w.DanoArma }).ToList(),
            SkillChoices = c.SkillChoices.Select(s => new CharacterSkillChoice { Category = s.Category, Key = s.Key, Level = s.Level, Option = s.Option }).ToList(),
            Oraciones = c.Oraciones.Select(o => new Oracion { Name = o.Name, Efecto = o.Efecto }).ToList(),
        };
        _db.Characters.Add(copy);
        await _db.SaveChangesAsync();
        var full = await Load(copy.Id);
        return CreatedAtAction(nameof(Get), new { id = copy.Id }, Map(full!));
    }

    // PUT /api/characters/{id}/vitals — dynamic HP/Sangre (clamped on read).
    [HttpPut("{id:int}/vitals")]
    public async Task<ActionResult<CharacterDto>> SetVitals(int id, VitalsDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        c.CurrentHp = dto.CurrentHp;
        c.CurrentSangre = dto.CurrentSangre;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // PUT /api/characters/{id}/image — portrait base64 dataURL (or "" to clear).
    [HttpPut("{id:int}/image")]
    public async Task<ActionResult<CharacterDto>> SetImage(int id, ImageDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        c.ImageData = dto.ImageData ?? string.Empty;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // PUT /api/characters/{id}/map-token-image — set/clear this character's map
    // icon (used as its token picture on every map). Returns the character.
    [HttpPut("{id:int}/map-token-image")]
    public async Task<ActionResult<CharacterDto>> SetMapTokenImage(int id, MapTokenImageDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        c.MapTokenImage = dto.TokenImage ?? string.Empty;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // PUT /api/characters/{id}/layout — save dashboard panel layout JSON.
    [HttpPut("{id:int}/layout")]
    public async Task<ActionResult<CharacterDto>> SetLayout(int id, SetLayoutDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        c.LayoutConfig = dto.Json ?? string.Empty;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // PUT /api/characters/{id}/inventory-settings — L + backpack name (Inventory view only).
    [HttpPut("{id:int}/inventory-settings")]
    public async Task<ActionResult<CharacterDto>> SetInventorySettings(int id, InventorySettingsDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        c.EspacioL = dto.EspacioL;
        c.BackpackName = string.IsNullOrWhiteSpace(dto.BackpackName) ? c.BackpackName : dto.BackpackName.Trim();
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // ---- Inventory ----

    [HttpPost("{id:int}/inventory")]
    public async Task<ActionResult<CharacterDto>> AddInventory(int id, UpsertInventoryItemDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        if (string.IsNullOrWhiteSpace(dto.Name)) return BadRequest("Name required.");
        c.Inventory.Add(new InventoryItem
        {
            CharacterId = id,
            Name = dto.Name.Trim(),
            Description = dto.Description ?? string.Empty,
            Cantidad = dto.Cantidad,
            Peso = dto.Peso,
            Container = Container.All.Contains(dto.Container) ? dto.Container! : Container.Backpack,
            Kind = dto.Kind ?? "item",
            Slot = dto.Slot ?? string.Empty,
            Armadura = dto.Armadura ?? 0,
            DanoArma = dto.DanoArma ?? 0,
        });
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // PUT /api/characters/{id}/inventory/{itemId} — edit name/desc/qty/weight inline.
    [HttpPut("{id:int}/inventory/{itemId:int}")]
    public async Task<ActionResult<CharacterDto>> UpdateInventory(int id, int itemId, UpdateInventoryItemDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        var item = c.Inventory.FirstOrDefault(i => i.Id == itemId);
        if (item is null) return NotFound();
        item.Name = string.IsNullOrWhiteSpace(dto.Name) ? item.Name : dto.Name.Trim();
        item.Description = dto.Description ?? string.Empty;
        item.Cantidad = dto.Cantidad;
        item.Peso = dto.Peso;
        // Preserve gear attributes if the caller sends them (else keep existing,
        // so a normal name/qty/weight edit never wipes a stashed weapon/armor).
        if (dto.Kind is not null) item.Kind = dto.Kind;
        if (dto.Slot is not null) item.Slot = dto.Slot;
        if (dto.Armadura is not null) item.Armadura = dto.Armadura.Value;
        if (dto.DanoArma is not null) item.DanoArma = dto.DanoArma.Value;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // PUT /api/characters/{id}/inventory/{itemId}/move — change container (drag&drop).
    [HttpPut("{id:int}/inventory/{itemId:int}/move")]
    public async Task<ActionResult<CharacterDto>> MoveInventory(int id, int itemId, MoveInventoryItemDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        var item = c.Inventory.FirstOrDefault(i => i.Id == itemId);
        if (item is null) return NotFound();
        if (!Container.All.Contains(dto.Container)) return BadRequest("Invalid container.");
        item.Container = dto.Container;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    [HttpDelete("{id:int}/inventory/{itemId:int}")]
    public Task<ActionResult<CharacterDto>> DeleteInventory(int id, int itemId) =>
        RemoveChild(id, _db.InventoryItems, i => i.Id == itemId && i.CharacterId == id);

    // ---- Equipment ----

    [HttpPut("{id:int}/equipment")]
    public async Task<ActionResult<CharacterDto>> UpsertEquipment(int id, UpsertEquipmentPieceDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        if (string.IsNullOrWhiteSpace(dto.Slot)) return BadRequest("Slot required.");

        var piece = c.Equipment.FirstOrDefault(e => e.Slot.Equals(dto.Slot, StringComparison.OrdinalIgnoreCase));
        if (piece is null)
        {
            piece = new EquipmentPiece { CharacterId = id, Slot = dto.Slot };
            c.Equipment.Add(piece);
        }
        piece.Name = dto.Name ?? string.Empty;
        piece.Description = dto.Description ?? string.Empty;
        piece.Peso = dto.Peso;
        piece.Armadura = dto.Armadura;
        piece.Equipped = true;              // adding/replacing a slot equips it
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // PUT /api/characters/{id}/equipment/{pieceId}/toggle — equip / unequip.
    // Unequipped = 0 defense, weight stays in inventory.
    [HttpPut("{id:int}/equipment/{pieceId:int}/toggle")]
    public async Task<ActionResult<CharacterDto>> ToggleEquipment(int id, int pieceId)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        var piece = c.Equipment.FirstOrDefault(e => e.Id == pieceId);
        if (piece is null) return NotFound();
        piece.Equipped = !piece.Equipped;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    [HttpDelete("{id:int}/equipment/{pieceId:int}")]
    public Task<ActionResult<CharacterDto>> DeleteEquipment(int id, int pieceId) =>
        RemoveChild(id, _db.EquipmentPieces, e => e.Id == pieceId && e.CharacterId == id);

    // ---- Weapons ----

    [HttpPut("{id:int}/weapons")]
    public async Task<ActionResult<CharacterDto>> UpsertWeapon(int id, UpsertWeaponDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        if (string.IsNullOrWhiteSpace(dto.Slot)) return BadRequest("Slot required.");

        var w = c.Weapons.FirstOrDefault(x => x.Slot.Equals(dto.Slot, StringComparison.OrdinalIgnoreCase));
        if (w is null)
        {
            w = new Weapon { CharacterId = id, Slot = dto.Slot };
            c.Weapons.Add(w);
        }
        w.Name = dto.Name ?? string.Empty;
        w.Description = dto.Description ?? string.Empty;
        w.DanoArma = dto.DanoArma;
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    [HttpDelete("{id:int}/weapons/{weaponId:int}")]
    public Task<ActionResult<CharacterDto>> DeleteWeapon(int id, int weaponId) =>
        RemoveChild(id, _db.Weapons, w => w.Id == weaponId && w.CharacterId == id);

    // ---- Skill choices (picks against the GLOBAL catalog) ----

    // POST /api/characters/{id}/skill-choice — pick the next open level in a tree.
    [HttpPost("{id:int}/skill-choice")]
    public async Task<ActionResult<CharacterDto>> ChooseSkill(int id, ChooseSkillDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        if (!TreeCategory.All.Contains(dto.Category)) return BadRequest("Invalid category.");
        var option = dto.Option == "B" ? "B" : "A";

        // Trees share a single per-level slot (mutually exclusive): each spirit
        // level grants ONE pick total, in exactly one of the 3 trees. The other
        // trees are locked at that level. Next level = total picks + 1.
        int slots = Math.Min(c.NivelEspiritu, 15);
        int nextLevel = c.SkillChoices.Count + 1;
        if (nextLevel > slots)
            return BadRequest("No hay slot disponible: sube Nivel Espíritu.");
        if (c.SkillChoices.Any(s => s.Level == nextLevel))
            return BadRequest($"Nivel {nextLevel} ya elegido en otro árbol.");

        c.SkillChoices.Add(new CharacterSkillChoice
        {
            CharacterId = id,
            Category = dto.Category,
            Key = KeyFor(c, dto.Category),
            Level = nextLevel,
            Option = option,
        });
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // DELETE /api/characters/{id}/skill-choice/last — undo the highest-level pick
    // across all trees (one slot per level, so this is unambiguous).
    [HttpDelete("{id:int}/skill-choice/last")]
    public async Task<ActionResult<CharacterDto>> UndoSkill(int id)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        var last = c.SkillChoices.OrderByDescending(s => s.Level).FirstOrDefault();
        if (last is null) return NotFound();
        _db.SkillChoices.Remove(last);
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    // ---- Prayers (Oraciones) ----

    [HttpPost("{id:int}/oraciones")]
    public async Task<ActionResult<CharacterDto>> AddOracion(int id, UpsertOracionDto dto)
    {
        var c = await Load(id);
        if (c is null) return NotFound();
        if (string.IsNullOrWhiteSpace(dto.Name)) return BadRequest("Name required.");
        c.Oraciones.Add(new Oracion { CharacterId = id, Name = dto.Name.Trim(), Efecto = dto.Efecto ?? string.Empty });
        await _db.SaveChangesAsync();
        return Ok(Map(c));
    }

    [HttpDelete("{id:int}/oraciones/{oracionId:int}")]
    public Task<ActionResult<CharacterDto>> DeleteOracion(int id, int oracionId) =>
        RemoveChild(id, _db.Oraciones, o => o.Id == oracionId && o.CharacterId == id);

    // ---- helpers ----

    private Task<Character?> Load(int id) => _db.Characters
        .Include(c => c.Inventory)
        .Include(c => c.Equipment)
        .Include(c => c.Weapons)
        .Include(c => c.SkillChoices)
        .Include(c => c.Oraciones)
        .FirstOrDefaultAsync(c => c.Id == id);

    private CharacterDto Map(Character c) => CharacterMapper.ToDto(c, _formulas);

    private static string KeyFor(Character c, string category) => category switch
    {
        TreeCategory.Raza => c.Raza,
        TreeCategory.Sangre => c.Sangre,
        TreeCategory.Fe => c.Fe,
        _ => string.Empty,
    };

    private static string Defaulted(string? value, string fallback) =>
        string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();

    private async Task<ActionResult<CharacterDto>> RemoveChild<T>(
        int charId, DbSet<T> set, System.Linq.Expressions.Expression<Func<T, bool>> match) where T : class
    {
        var entity = await set.FirstOrDefaultAsync(match);
        if (entity is null) return NotFound();
        set.Remove(entity);
        await _db.SaveChangesAsync();
        var c = await Load(charId);
        return c is null ? NotFound() : Ok(Map(c));
    }
}
