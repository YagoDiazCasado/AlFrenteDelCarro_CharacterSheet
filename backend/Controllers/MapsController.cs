/*
 * MapsController.cs
 * REST surface for the multi-map system. A caravan (Player) owns many maps;
 * each map is a grid over a background image with a caravan token plus one
 * token per character. Token coordinates are stored per (map, character) so
 * they are bound uniquely to a specific map instance.
 *   /api/players/{playerId}/maps   list + create
 *   /api/maps/{id}                 read / update / delete
 *   /api/maps/{id}/token/{charId}  move-lock a character token
 *   /api/maps/{id}/caravan-token   move-lock the caravan token
 */
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RpgSheet.Api.Data;
using RpgSheet.Api.Dtos;
using RpgSheet.Api.Models;

namespace RpgSheet.Api.Controllers;

[ApiController]
public class MapsController : ControllerBase
{
    private readonly AppDbContext _db;
    public MapsController(AppDbContext db) => _db = db;

    // GET /api/players/{playerId}/maps — all maps of the caravan.
    [HttpGet("/api/players/{playerId:int}/maps")]
    public async Task<ActionResult<IEnumerable<MapSummaryDto>>> List(int playerId)
    {
        if (!await _db.Players.AnyAsync(p => p.Id == playerId)) return NotFound();
        var maps = await _db.Maps.Where(m => m.PlayerId == playerId).OrderBy(m => m.Id)
            .Select(m => new MapSummaryDto(m.Id, m.Name, m.Cols, m.Rows, m.ImageData != ""))
            .ToListAsync();
        return Ok(maps);
    }

    // POST /api/players/{playerId}/maps — create a new map.
    [HttpPost("/api/players/{playerId:int}/maps")]
    public async Task<ActionResult<MapFullDto>> Create(int playerId, CreateMapDto dto)
    {
        if (!await _db.Players.AnyAsync(p => p.Id == playerId)) return NotFound();
        var map = new Map
        {
            PlayerId = playerId,
            Name = string.IsNullOrWhiteSpace(dto.Name) ? "Mapa" : dto.Name.Trim(),
            Cols = Math.Clamp(dto.Cols <= 0 ? 12 : dto.Cols, 1, 60),
            Rows = Math.Clamp(dto.Rows <= 0 ? 8 : dto.Rows, 1, 60),
        };
        _db.Maps.Add(map);
        await _db.SaveChangesAsync();
        return Ok(await FullDto(map.Id));
    }

    // GET /api/maps/{id} — full state of one map.
    [HttpGet("/api/maps/{id:int}")]
    public async Task<ActionResult<MapFullDto>> Get(int id)
    {
        var dto = await FullDto(id);
        return dto is null ? NotFound() : Ok(dto);
    }

    // PUT /api/maps/{id} — name + background + grid + caravan token image.
    [HttpPut("/api/maps/{id:int}")]
    public async Task<ActionResult<MapFullDto>> Update(int id, UpdateMapDto dto)
    {
        var map = await _db.Maps.Include(m => m.Tokens).FirstOrDefaultAsync(m => m.Id == id);
        if (map is null) return NotFound();
        if (!string.IsNullOrWhiteSpace(dto.Name)) map.Name = dto.Name.Trim();
        if (dto.ImageData is not null) map.ImageData = dto.ImageData;
        if (dto.CaravanTokenImage is not null) map.CaravanTokenImage = dto.CaravanTokenImage;
        map.Cols = Math.Clamp(dto.Cols, 1, 60);
        map.Rows = Math.Clamp(dto.Rows, 1, 60);
        // Keep placed tokens inside the (possibly shrunk) grid.
        foreach (var t in map.Tokens)
        {
            if (t.X >= map.Cols) t.X = map.Cols - 1;
            if (t.Y >= map.Rows) t.Y = map.Rows - 1;
        }
        if (map.CaravanX >= map.Cols) map.CaravanX = map.Cols - 1;
        if (map.CaravanY >= map.Rows) map.CaravanY = map.Rows - 1;
        await _db.SaveChangesAsync();
        return Ok(await FullDto(id));
    }

    // DELETE /api/maps/{id}
    [HttpDelete("/api/maps/{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var map = await _db.Maps.FindAsync(id);
        if (map is null) return NotFound();
        _db.Maps.Remove(map);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // PUT /api/maps/{id}/token/{characterId} — move/lock a character token.
    [HttpPut("/api/maps/{id:int}/token/{characterId:int}")]
    public async Task<ActionResult<MapFullDto>> MoveToken(int id, int characterId, TokenMoveDto dto)
    {
        var map = await _db.Maps.FirstOrDefaultAsync(m => m.Id == id);
        if (map is null) return NotFound();
        if (!await _db.Characters.AnyAsync(c => c.Id == characterId && c.PlayerId == map.PlayerId))
            return BadRequest("Character not in this caravan.");

        var tok = await _db.MapTokens.FirstOrDefaultAsync(t => t.MapId == id && t.CharacterId == characterId);
        if (tok is null)
        {
            tok = new MapToken { MapId = id, CharacterId = characterId };
            _db.MapTokens.Add(tok);
        }
        tok.X = Clamp(dto.X, map.Cols);
        tok.Y = Clamp(dto.Y, map.Rows);
        tok.Locked = dto.Locked;
        await _db.SaveChangesAsync();
        return Ok(await FullDto(id));
    }

    // PUT /api/maps/{id}/caravan-token — move/lock the caravan token.
    [HttpPut("/api/maps/{id:int}/caravan-token")]
    public async Task<ActionResult<MapFullDto>> MoveCaravan(int id, TokenMoveDto dto)
    {
        var map = await _db.Maps.FirstOrDefaultAsync(m => m.Id == id);
        if (map is null) return NotFound();
        map.CaravanX = Clamp(dto.X, map.Cols);
        map.CaravanY = Clamp(dto.Y, map.Rows);
        map.CaravanLocked = dto.Locked;
        await _db.SaveChangesAsync();
        return Ok(await FullDto(id));
    }

    private static int Clamp(int v, int size) => v < 0 ? -1 : Math.Min(v, size - 1);

    // Build the full map DTO: caravan token + one entry per character of the
    // caravan (placed or not), resolving each character's icon image.
    private async Task<MapFullDto?> FullDto(int id)
    {
        var map = await _db.Maps.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id);
        if (map is null) return null;
        var chars = await _db.Characters.AsNoTracking()
            .Where(c => c.PlayerId == map.PlayerId).OrderBy(c => c.Id).ToListAsync();
        var toks = await _db.MapTokens.AsNoTracking().Where(t => t.MapId == id).ToListAsync();

        var tokens = chars.Select(c =>
        {
            var t = toks.FirstOrDefault(x => x.CharacterId == c.Id);
            var icon = string.IsNullOrEmpty(c.MapTokenImage) ? c.ImageData : c.MapTokenImage;
            return new MapTokenDto(c.Id, c.Name, t?.X ?? -1, t?.Y ?? -1, icon, t?.Locked ?? false);
        });

        return new MapFullDto(map.Id, map.PlayerId, map.Name, map.ImageData, map.Cols, map.Rows,
            map.CaravanTokenImage, map.CaravanX, map.CaravanY, map.CaravanLocked, tokens);
    }
}
