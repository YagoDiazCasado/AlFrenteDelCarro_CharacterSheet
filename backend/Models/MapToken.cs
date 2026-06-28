/*
 * MapToken.cs
 * One character's token placement on ONE specific map. Coordinates are grid
 * tile indices (-1 = unplaced) and are bound uniquely to (MapId, CharacterId)
 * so moving a token on map A never affects map B. The token's picture is the
 * character's own icon (Character.MapTokenImage, falling back to the portrait).
 */
namespace RpgSheet.Api.Models;

public class MapToken
{
    public int Id { get; set; }

    public int MapId { get; set; }
    public Map? Map { get; set; }

    public int CharacterId { get; set; }
    public Character? Character { get; set; }

    public int X { get; set; } = -1;
    public int Y { get; set; } = -1;
    public bool Locked { get; set; }
}
