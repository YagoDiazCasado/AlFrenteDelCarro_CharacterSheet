/*
 * CharacterSkillChoice.cs
 * One pick a character made in a skill tree: at (Category, Level) they chose
 * Option A or B. `Key` records which race/blood/faith value was active when
 * chosen — this preserves faith history: when the player switches faith, old
 * Fe picks keep their old Key and are shown as history, while new picks use
 * the new faith Key and continue from the next free level.
 *
 * Invariant: at most one choice per (CharacterId, Category, Level). The
 * number of choosable levels per tree = NivelEspiritu (each spirit level
 * unlocks the next slot across all 3 trees), capped at 15.
 */
namespace RpgSheet.Api.Models;

public class CharacterSkillChoice
{
    public int Id { get; set; }
    public int CharacterId { get; set; }
    public Character? Character { get; set; }

    public string Category { get; set; } = TreeCategory.Sangre; // Raza|Sangre|Fe
    public string Key { get; set; } = string.Empty;             // value active when chosen
    public int Level { get; set; } = 1;                         // 1..15
    public string Option { get; set; } = "A";                   // "A" | "B"
}
