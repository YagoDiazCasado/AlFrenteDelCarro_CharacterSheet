/*
 * Player.cs
 * Domain entity: a real person at the table who owns characters.
 * Pure data shape only — no logic, no persistence concerns.
 */
namespace RpgSheet.Api.Models;

public class Player
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // --- Shared caravan MAP (one battle map per caravan, seen by all its
    // characters). Background image + adjustable grid dimensions. Each
    // character's token position lives on the Character (MapX/MapY). ---
    public string MapImageData { get; set; } = string.Empty;   // base64 dataURL background
    public int MapCols { get; set; } = 12;                      // grid columns
    public int MapRows { get; set; } = 8;                       // grid rows

    // One player (caravan) owns many characters (sheets).
    public ICollection<Character> Characters { get; set; } = new List<Character>();
}
