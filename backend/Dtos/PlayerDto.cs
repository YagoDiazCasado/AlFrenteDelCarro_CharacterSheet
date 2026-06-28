/*
 * PlayerDto.cs
 * Data transfer objects for the Players API.
 * Decouple the wire contract from EF entities (no nav-property cycles,
 * controlled input surface). Mapping happens in the controller.
 */
namespace RpgSheet.Api.Dtos;

// Incoming payload when creating a player.
public record CreatePlayerDto(string Name);

// Outgoing representation of a player.
public record PlayerDto(int Id, string Name, DateTime CreatedAt, int CharacterCount);

// ---- Multi-map (a caravan owns many distinct maps) ----
// Lightweight row for the map list/selector.
public record MapSummaryDto(int Id, string Name, int Cols, int Rows, bool HasImage);
// One character's token on a specific map (grid tile index; -1 = unplaced).
public record MapTokenDto(int CharacterId, string Name, int X, int Y, string IconImage, bool Locked);
// Full state of ONE map: background + grid + caravan token + character tokens.
public record MapFullDto(int Id, int PlayerId, string Name, string ImageData, int Cols, int Rows,
    string CaravanTokenImage, int CaravanX, int CaravanY, bool CaravanLocked, IEnumerable<MapTokenDto> Tokens);
// Write shapes.
public record CreateMapDto(string Name, int Cols, int Rows);
public record UpdateMapDto(string Name, string? ImageData, int Cols, int Rows, string? CaravanTokenImage);
public record TokenMoveDto(int X, int Y, bool Locked);            // move/lock a token (char or caravan)
public record MapTokenImageDto(string TokenImage);               // a character's icon (Character.MapTokenImage)
