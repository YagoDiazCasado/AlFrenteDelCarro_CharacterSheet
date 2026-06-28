/*
 * InventoryItem.cs
 * A line in a character's storage: name, quantity and unit weight, plus the
 * Container it lives in. Carried weight = Σ(Cantidad * Peso) over items in
 * the BACKPACK container only — the "Comodin" (wildcard vault) is infinite
 * and excluded from weight (see StatFormulaService). Items move between
 * containers via drag & drop (just changes Container).
 */
namespace RpgSheet.Api.Models;

public static class Container
{
    public const string Backpack = "Mochila";  // counts toward carried weight
    public const string Comodin = "Comodin";    // infinite vault, weight ignored
    public static readonly string[] All = { Backpack, Comodin };
}

public class InventoryItem
{
    public int Id { get; set; }
    public int CharacterId { get; set; }
    public Character? Character { get; set; }

    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public double Cantidad { get; set; } = 1;  // quantity (editable inline)
    public double Peso { get; set; }            // unit weight (kg)
    public string Container { get; set; } = Models.Container.Backpack;

    // --- Gear attributes preserved across storage transitions ---
    // When a weapon/armor is stashed into a container it keeps its unique
    // values so it can be restored losslessly to a slot later.
    public string Kind { get; set; } = "item";  // item | weapon | armor
    public string Slot { get; set; } = string.Empty;   // original body/weapon slot
    public double Armadura { get; set; }               // armor: defense value
    public double DanoArma { get; set; }               // weapon: base damage
}
