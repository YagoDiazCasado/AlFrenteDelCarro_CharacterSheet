/*
 * Weapon.cs
 * An equipped weapon (Principal or Secundaria). Stores its base weapon
 * damage (DanoArma); real damage = DanoArma + DanoBase is derived per
 * character in StatFormulaService (sheet: Q = P + DañoBase).
 */
namespace RpgSheet.Api.Models;

public static class WeaponSlot
{
    public const string Principal = "Principal";
    public const string Secundaria = "Secundaria";
    public static readonly string[] All = { Principal, Secundaria };
}

public class Weapon
{
    public int Id { get; set; }
    public int CharacterId { get; set; }
    public Character? Character { get; set; }

    public string Slot { get; set; } = WeaponSlot.Principal;
    public string Name { get; set; } = string.Empty;   // e.g. "puños"
    public string Description { get; set; } = string.Empty;
    public double DanoArma { get; set; }               // base weapon damage
}
