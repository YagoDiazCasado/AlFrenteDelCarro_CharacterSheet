/*
 * Oracion.cs
 * A prayer (boost of a god) the character knows. Descriptive only:
 * text + effect. How many a character may hold is derived from spirit
 * level (OracionesMax = round(NivelEspiritu * 1.3)); enforcement is the
 * front-end's job — the model just stores entries.
 */
namespace RpgSheet.Api.Models;

public class Oracion
{
    public int Id { get; set; }
    public int CharacterId { get; set; }
    public Character? Character { get; set; }

    public string Name { get; set; } = string.Empty;
    public string Efecto { get; set; } = string.Empty;
}
