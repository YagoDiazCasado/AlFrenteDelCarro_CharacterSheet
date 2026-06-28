/*
 * SkillCatalogNode.cs
 * GLOBAL skill-tree node, shared by every character of the same key.
 * A node is identified by (Category, Key, Level, Option):
 *   - Category: "Raza" | "Sangre" | "Fe"
 *   - Key: the specific value, e.g. Raza→"Oro", Sangre→"Omega", Fe→"Vornak"
 *   - Level: 1..15
 *   - Option: "A" | "B"
 * The DM defines these once (Name + Description); all characters with that
 * race/blood/faith see the same tree. Characters only store their pick per
 * level (CharacterSkillChoice).
 */
namespace RpgSheet.Api.Models;

public class SkillCatalogNode
{
    public int Id { get; set; }

    public string Category { get; set; } = TreeCategory.Sangre; // Raza|Sangre|Fe
    public string Key { get; set; } = string.Empty;             // race/blood/faith value
    public int Level { get; set; } = 1;                         // 1..15
    public string Option { get; set; } = "A";                   // "A" | "B"

    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}
