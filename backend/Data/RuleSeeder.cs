/*
 * RuleSeeder.cs
 * Seeds the default battle rules into the Rules tab on first run (only when
 * the table is empty). These are reference TEXT entries — the DM/players can
 * edit, add or remove them from the UI afterwards.
 */
using RpgSheet.Api.Models;

namespace RpgSheet.Api.Data;

public static class RuleSeeder
{
    public static void Seed(AppDbContext db)
    {
        if (db.RuleEntries.Any()) return;   // already seeded / user-managed

        var defaults = new (string Title, string Content)[]
        {
            ("Iniciativa",
             "El orden de turno se decide con 1d20 + estadística de Iniciativa. Mayor resultado actúa primero."),
            ("Penalización por Locura",
             "Se resta el valor de Locura a TODAS las tiradas finales. Se aplica por separado a la tirada de precisión (d20) y al daño final."),
            ("Flujo de daño",
             "Para impactar: tira 1d20 (éxito de golpe). Para el daño infligido: 1d10 + daño real del arma."),
            ("Mitigación por armadura",
             "El valor de Armadura absorbe el daño entrante PRIMERO; sólo el resto reduce el HP."),
            ("Estado: Sangrado",
             "Los ataques de sangrado reducen el valor de Sangre por turno, NO el HP directamente. (Bajar Sangre baja el HP máximo.)"),
            ("XP de combate",
             "Asistencia (daño >= 1/3 del HP máx) = 5 XP. Esencial (daño >= 2/3 del HP máx) = 10 XP. Último golpe = 5 XP. Muerte en solitario completa = 20 XP."),
            ("Movimiento",
             "Celdas máximas de movimiento = estadística de Velocidad + 1d4."),
        };

        for (int i = 0; i < defaults.Length; i++)
            db.RuleEntries.Add(new RuleEntry { Title = defaults[i].Title, Content = defaults[i].Content, Sort = i });

        db.SaveChanges();
    }
}
