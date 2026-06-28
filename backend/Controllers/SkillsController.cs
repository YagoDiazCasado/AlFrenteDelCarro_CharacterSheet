/*
 * SkillsController.cs
 * GLOBAL skill-tree catalog. Nodes are shared by every character of the
 * same key (race/blood/faith value), so they live here, not under a
 * character. The DM defines a tree once; characters only store their picks
 * (see CharactersController skill-choice endpoints).
 * Base route: /api/skills
 */
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RpgSheet.Api.Data;
using RpgSheet.Api.Dtos;
using RpgSheet.Api.Models;

namespace RpgSheet.Api.Controllers;

[ApiController]
[Route("api/skills")]
public class SkillsController : ControllerBase
{
    private readonly AppDbContext _db;
    public SkillsController(AppDbContext db) => _db = db;

    // GET /api/skills/catalog?category=Fe&key=Vornak — a tree's nodes.
    // Omit key to get the whole category.
    [HttpGet("catalog")]
    public async Task<ActionResult<IEnumerable<SkillCatalogDto>>> GetCatalog(
        [FromQuery] string? category, [FromQuery] string? key)
    {
        var q = _db.SkillCatalogNodes.AsQueryable();
        if (!string.IsNullOrWhiteSpace(category)) q = q.Where(n => n.Category == category);
        if (!string.IsNullOrWhiteSpace(key)) q = q.Where(n => n.Key == key);

        var nodes = await q.OrderBy(n => n.Category).ThenBy(n => n.Key)
            .ThenBy(n => n.Level).ThenBy(n => n.Option)
            .Select(n => new SkillCatalogDto(n.Id, n.Category, n.Key, n.Level, n.Option, n.Name, n.Description))
            .ToListAsync();
        return Ok(nodes);
    }

    // POST /api/skills/catalog — upsert a node by (category, key, level, option).
    [HttpPost("catalog")]
    public async Task<ActionResult<SkillCatalogDto>> Upsert(UpsertSkillCatalogDto dto)
    {
        if (!TreeCategory.All.Contains(dto.Category)) return BadRequest("Invalid category.");
        if (string.IsNullOrWhiteSpace(dto.Key)) return BadRequest("Key required.");
        var level = Math.Clamp(dto.Level, 1, 15);
        var option = dto.Option == "B" ? "B" : "A";

        var node = await _db.SkillCatalogNodes.FirstOrDefaultAsync(n =>
            n.Category == dto.Category && n.Key == dto.Key && n.Level == level && n.Option == option);
        if (node is null)
        {
            node = new SkillCatalogNode { Category = dto.Category, Key = dto.Key.Trim(), Level = level, Option = option };
            _db.SkillCatalogNodes.Add(node);
        }
        node.Name = dto.Name ?? string.Empty;
        node.Description = dto.Description ?? string.Empty;
        await _db.SaveChangesAsync();
        return Ok(new SkillCatalogDto(node.Id, node.Category, node.Key, node.Level, node.Option, node.Name, node.Description));
    }

    // DELETE /api/skills/catalog/{id}
    [HttpDelete("catalog/{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var node = await _db.SkillCatalogNodes.FindAsync(id);
        if (node is null) return NotFound();
        _db.SkillCatalogNodes.Remove(node);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
