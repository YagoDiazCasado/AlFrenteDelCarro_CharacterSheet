/*
 * Enums.cs
 * Domain vocabularies for the "Al Frente del Carro" RPG system:
 * blood type (Sangre), race (Raza), faith/god (Fe) and the skill-tree
 * categories. Stored as strings in the DB for forward-compatibility
 * (the DM may add lore entries without a migration). Constants here are
 * the canonical option lists the front-end populates its selectors from.
 */
namespace RpgSheet.Api.Models;

public static class Sangre
{
    public const string Omega = "Omega";   // guerreros
    public const string Alfa = "Alfa";     // lideres
    public const string Beta = "Beta";     // cobardes
    public const string Gamma = "Gamma";   // genios
    public const string Delta = "Delta";   // ratas
    public const string Zeta = "Zeta";     // olvidados
    public static readonly string[] All = { Omega, Alfa, Beta, Gamma, Delta, Zeta };
}

public static class Raza
{
    public const string Oro = "Oro";
    public const string Plata = "Plata";
    public const string Hierro = "Hierro";
    public static readonly string[] All = { Oro, Plata, Hierro };
}

public static class Fe
{
    public const string Holathay = "Holathay";
    public const string Silbante = "Silbante";
    public const string Vornak = "Vornak";
    public const string Morthia = "Morthia";
    public const string Zefir = "Zefir";
    public const string Yldra = "Yldra";
    public static readonly string[] All = { Holathay, Silbante, Vornak, Morthia, Zefir, Yldra };
}

public static class TreeCategory
{
    public const string Raza = "Raza";     // only passives
    public const string Sangre = "Sangre";
    public const string Fe = "Fe";         // culto
    public static readonly string[] All = { Raza, Sangre, Fe };
}
