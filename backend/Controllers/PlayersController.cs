/*
 * PlayersController.cs
 * REST endpoints for Players (CRUD-lite) and listing a player's
 * characters. Maps EF entities <-> DTOs. No game math here.
 * Routes: /api/players ...
 */
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RpgSheet.Api.Data;
using RpgSheet.Api.Dtos;
using RpgSheet.Api.Models;
using RpgSheet.Api.Services;

namespace RpgSheet.Api.Controllers;

[ApiController]
[Route("api/players")]
public class PlayersController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly StatFormulaService _formulas;
    public PlayersController(AppDbContext db, StatFormulaService formulas)
    {
        _db = db;
        _formulas = formulas;
    }

    // GET /api/players
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PlayerDto>>> GetAll()
    {
        var players = await _db.Players
            .Select(p => new PlayerDto(p.Id, p.Name, p.CreatedAt, p.Characters.Count))
            .ToListAsync();
        return Ok(players);
    }

    // GET /api/players/{id}
    [HttpGet("{id:int}")]
    public async Task<ActionResult<PlayerDto>> Get(int id)
    {
        var p = await _db.Players.Include(x => x.Characters)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (p is null) return NotFound();
        return Ok(new PlayerDto(p.Id, p.Name, p.CreatedAt, p.Characters.Count));
    }

    // POST /api/players
    [HttpPost]
    public async Task<ActionResult<PlayerDto>> Create(CreatePlayerDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name)) return BadRequest("Name required.");
        var p = new Player { Name = dto.Name.Trim() };
        _db.Players.Add(p);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = p.Id },
            new PlayerDto(p.Id, p.Name, p.CreatedAt, 0));
    }

    // DELETE /api/players/{id}  (cascades to characters)
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var p = await _db.Players.FindAsync(id);
        if (p is null) return NotFound();
        _db.Players.Remove(p);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // GET /api/players/{id}/characters
    [HttpGet("{id:int}/characters")]
    public async Task<ActionResult<IEnumerable<CharacterDto>>> GetCharacters(int id)
    {
        if (!await _db.Players.AnyAsync(p => p.Id == id)) return NotFound();

        var chars = await _db.Characters
            .Where(c => c.PlayerId == id)
            .Include(c => c.Inventory)
            .Include(c => c.Equipment)
            .Include(c => c.Weapons)
            .Include(c => c.SkillChoices)
            .Include(c => c.Oraciones)
            .ToListAsync();

        return Ok(chars.Select(c => CharacterMapper.ToDto(c, _formulas)));
    }
}
