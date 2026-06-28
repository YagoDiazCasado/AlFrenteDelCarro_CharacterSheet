/*
 * EquipmentPiece.cs
 * An armor piece in a fixed body slot (Cabeza, Brazos, Manos, Pecho,
 * Pecho2, Piernas, Botas, Extra1, Extra2). Its Peso ALWAYS counts toward
 * carried weight; its Armadura counts toward defense only while Equipped.
 * Unequipped pieces stay in the list (0 defense, weight remains).
 */
namespace RpgSheet.Api.Models;

public static class BodySlot
{
    public static readonly string[] All =
        { "Cabeza", "Brazos", "Manos", "Pecho", "Pecho2", "Piernas", "Botas", "Extra1", "Extra2" };
}

public class EquipmentPiece
{
    public int Id { get; set; }
    public int CharacterId { get; set; }
    public Character? Character { get; set; }

    public string Slot { get; set; } = string.Empty;   // one of BodySlot.All
    public string Name { get; set; } = string.Empty;   // e.g. "Camiseta"
    public string Description { get; set; } = string.Empty;
    public double Peso { get; set; }                    // kg (always counts)
    public double Armadura { get; set; }                // defense (only if Equipped)
    public bool Equipped { get; set; } = true;          // toggled in Inventory view
}
