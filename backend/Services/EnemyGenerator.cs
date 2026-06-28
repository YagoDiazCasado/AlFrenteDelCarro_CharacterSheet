/*
 * EnemyGenerator.cs
 * Builds a randomized enemy Character from just a Level + Race. Everything
 * else (the 12 stats, skill-tree picks, weapons, armor, basic loot, blood &
 * faith) is rolled with logical scaling so the enemy is level-appropriate:
 *   - stats spend the same point budget a real character would (Level+59),
 *     spread randomly across the 12 secondaries (each capped 1..15);
 *   - weapon damage and armor defense scale up with Level;
 *   - one random skill pick per level up to the rolled Spirit level.
 * Pure construction — no DB/I/O. The caller adds + saves it.
 */
using RpgSheet.Api.Models;

namespace RpgSheet.Api.Services;

public static class EnemyGenerator
{
    private static readonly string[] Adj = { "Sombrío", "Rabioso", "Carroñero", "Errante", "Maldito", "Famélico", "Brutal", "Esquivo" };
    private static readonly string[] Noun = { "Bandido", "Mercenario", "Acechador", "Saqueador", "Renegado", "Bestia", "Espectro", "Salteador" };
    private static readonly string[] Loot = { "Cantimplora", "Cuerda", "Antorcha", "Vendas", "Ración seca", "Pedernal", "Ganzúa", "Hueso tallado" };
    private static readonly string[] WeaponNames = { "Hacha mellada", "Daga oxidada", "Garrote", "Lanza tosca", "Espada rota", "Maza claveteada" };
    private static readonly string[] ArmorNames = { "Cuero gastado", "Placa abollada", "Malla rota", "Tela harapienta", "Coraza de hueso" };

    public static Character Generate(int playerId, int level, string raza)
    {
        var rng = Random.Shared;
        level = Math.Clamp(level, 1, 30);
        var validRaza = Raza.All.Contains(raza) ? raza : Raza.Oro;
        int espiritu = Math.Clamp((level + 1) / 2 + rng.Next(0, 2), 1, level);

        var c = new Character
        {
            PlayerId = playerId,
            Name = $"{Adj[rng.Next(Adj.Length)]} {Noun[rng.Next(Noun.Length)]} (N{level})",
            IsProtected = false,
            PaletteName = "sangre",
            Raza = validRaza,
            Sangre = Sangre.All[rng.Next(Sangre.All.Length)],
            Fe = Fe.All[rng.Next(Fe.All.Length)],
            NivelFisico = level,
            NivelEspiritu = espiritu,
        };

        // Spend the point budget (Level+59) over the 12 secondaries, each 1..15.
        var stats = new int[12];
        for (int i = 0; i < 12; i++) stats[i] = 1;
        int remaining = Math.Min(Math.Max(0, level + 59 - 12), 12 * 15 - 12);
        while (remaining > 0)
        {
            int i = rng.Next(12);
            if (stats[i] < 15) { stats[i]++; remaining--; }
        }
        c.UnionCuerpoMente = stats[0]; c.Precision = stats[1]; c.Aprendizaje = stats[2];
        c.Cardio = stats[3]; c.Fuerza = stats[4]; c.Explosividad = stats[5];
        c.Robustez = stats[6]; c.Endereza = stats[7]; c.Recuperacion = stats[8];
        c.Memoria = stats[9]; c.Percepcion = stats[10]; c.Personalidad = stats[11];

        // Weapons (1-2); damage scales with level.
        var wslots = new[] { WeaponSlot.Principal, WeaponSlot.Secundaria };
        int weaponCount = rng.Next(1, 3);
        for (int i = 0; i < weaponCount; i++)
            c.Weapons.Add(new Weapon { Slot = wslots[i], Name = Pick(rng, WeaponNames), DanoArma = rng.Next(2, 3 + level) });

        // Armor (2-4 random body slots); defense scales with level.
        foreach (var slot in BodySlot.All.OrderBy(_ => rng.Next()).Take(rng.Next(2, 5)))
            c.Equipment.Add(new EquipmentPiece
            {
                Slot = slot, Name = Pick(rng, ArmorNames),
                Peso = Math.Round(rng.NextDouble() * 3 + 0.5, 1),
                Armadura = rng.Next(1, level / 2 + 2), Equipped = true,
            });

        // Basic loot (2-4 items) into the backpack.
        foreach (var name in Loot.OrderBy(_ => rng.Next()).Take(rng.Next(2, 5)))
            c.Inventory.Add(new InventoryItem { Name = name, Cantidad = rng.Next(1, 4), Peso = Math.Round(rng.NextDouble() * 1.5, 1), Container = Container.Backpack });

        // One random skill pick per level, up to the rolled Spirit level.
        for (int lvl = 1; lvl <= Math.Min(espiritu, 15); lvl++)
        {
            var cat = Pick(rng, TreeCategory.All);
            string key = cat == TreeCategory.Raza ? c.Raza : cat == TreeCategory.Sangre ? c.Sangre : c.Fe;
            c.SkillChoices.Add(new CharacterSkillChoice { Category = cat, Key = key, Level = lvl, Option = rng.Next(2) == 0 ? "A" : "B" });
        }

        return c;
    }

    private static string Pick(Random rng, string[] pool) => pool[rng.Next(pool.Length)];
}
