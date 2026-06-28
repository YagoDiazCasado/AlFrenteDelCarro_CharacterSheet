/*
 * RulesController.cs
 * CRUD for the GLOBAL Rules tab entries (campaign-wide reference text).
 * Not tied to a character. Base route: /api/rules
 */
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RpgSheet.Api.Data;
using RpgSheet.Api.Dtos;
using RpgSheet.Api.Models;

namespace RpgSheet.Api.Controllers;

[ApiController]
[Route("api/rules")]
public class RulesController : ControllerBase
{
    private readonly AppDbContext _db;
    public RulesController(AppDbContext db) => _db = db;

    // GET /api/rules
    [HttpGet]
    public async Task<ActionResult<IEnumerable<RuleEntryDto>>> GetAll()
    {
        var rules = await _db.RuleEntries.OrderBy(r => r.Sort).ThenBy(r => r.Id)
            .Select(r => new RuleEntryDto(r.Id, r.Title, r.Content, r.Sort))
            .ToListAsync();
        return Ok(rules);
    }

    // POST /api/rules
    [HttpPost]
    public async Task<ActionResult<RuleEntryDto>> Create(UpsertRuleDto dto)
    {
        var sort = (await _db.RuleEntries.AnyAsync()) ? await _db.RuleEntries.MaxAsync(r => r.Sort) + 1 : 0;
        var r = new RuleEntry { Title = dto.Title?.Trim() ?? "", Content = dto.Content ?? "", Sort = sort };
        _db.RuleEntries.Add(r);
        await _db.SaveChangesAsync();
        return Ok(new RuleEntryDto(r.Id, r.Title, r.Content, r.Sort));
    }

    // PUT /api/rules/{id}
    [HttpPut("{id:int}")]
    public async Task<ActionResult<RuleEntryDto>> Update(int id, UpsertRuleDto dto)
    {
        var r = await _db.RuleEntries.FindAsync(id);
        if (r is null) return NotFound();
        r.Title = dto.Title?.Trim() ?? "";
        r.Content = dto.Content ?? "";
        await _db.SaveChangesAsync();
        return Ok(new RuleEntryDto(r.Id, r.Title, r.Content, r.Sort));
    }

    // DELETE /api/rules/{id}
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var r = await _db.RuleEntries.FindAsync(id);
        if (r is null) return NotFound();
        _db.RuleEntries.Remove(r);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
