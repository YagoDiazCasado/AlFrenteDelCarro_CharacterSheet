/*
 * Map.cs
 * A distinct battle map owned by a caravan (Player). A caravan can own many
 * maps (multi-map CRUD). Each map is a grid (Cols×Rows) overlaid on a
 * background image, plus a single "caravan" token (custom image + its own
 * tile position). Per-character tokens live in MapToken so their coordinates
 * are bound uniquely to THIS map instance.
 */
namespace RpgSheet.Api.Models;

public class Map
{
    public int Id { get; set; }

    public int PlayerId { get; set; }
    public Player? Player { get; set; }

    public string Name { get; set; } = "Mapa";
    public string ImageData { get; set; } = string.Empty;   // base64 dataURL background
    public int Cols { get; set; } = 12;
    public int Rows { get; set; } = 8;

    // The caravan's own token (one per map): custom image + tile position.
    public string CaravanTokenImage { get; set; } = string.Empty;
    public int CaravanX { get; set; } = -1;   // -1 = unplaced
    public int CaravanY { get; set; } = -1;
    public bool CaravanLocked { get; set; }

    public ICollection<MapToken> Tokens { get; set; } = new List<MapToken>();
}
