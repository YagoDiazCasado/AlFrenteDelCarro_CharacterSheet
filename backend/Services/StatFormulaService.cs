/*
 * StatFormulaService.cs
 * THE GAME MATH — single source of truth, ported 1:1 from the Excel model
 * "AL FRENTE DEL CARRO" (sheet "HOJA DE PERSONAJE"). Given a Character's
 * raw inputs it computes the 4 primary stats and every derived combat/body
 * value. Pure functions, no DB, no I/O. If a formula changes, change it
 * ONLY here.
 *
 * Cell references below map to the original spreadsheet for traceability.
 */
using RpgSheet.Api.Models;

namespace RpgSheet.Api.Services;

// Immutable snapshot of everything computed from a character.
public record CharacterDerived(
    // Primary stats (averages of their secondary triples).
    double Destreza, double Atletismo, double Resistencia, double Mente,
    // Body / combat. Hp = CURRENT dynamic max (scales with blood); AbsoluteMaxHp
    // = ceiling at full blood. EffectiveHp/EffectiveSangre = current values.
    double PesoKg, int Hp, double AbsoluteMaxHp, double SangreDisponible, double DanoBase,
    double IniciativaBase, int Velocidad, double AccionesPorTurno,
    double Armadura,
    double EffectiveHp, double EffectiveSangre,
    // Point budget.
    int PuntosMax, double Repartidos, double Faltantes,
    // Progression goals.
    double GoalXpFisico, double FaltaXpFisico,
    double GoalLocura, double FaltaLocura,
    int OracionesMax,
    // Carrying.
    double PesoInventario, double CargaMax);

public class StatFormulaService
{
    // --- Primary stats: each is the mean of its 3 secondaries (C9/C11/C13/C15) ---
    public double Destreza(Character c) => (c.UnionCuerpoMente + c.Precision + c.Aprendizaje) / 3.0;
    public double Atletismo(Character c) => (c.Cardio + c.Fuerza + c.Explosividad) / 3.0;
    public double Resistencia(Character c) => (c.Robustez + c.Endereza + c.Recuperacion) / 3.0;
    public double Mente(Character c) => (c.Memoria + c.Percepcion + c.Personalidad) / 3.0;

    // Body weight (F2): Robustez*1.7 + 50.
    public double PesoKg(Character c) => c.Robustez * 1.7 + 50.0;

    // Real damage of a weapon (Q = P + DañoBase).
    public double DanoReal(Character c, Weapon w) => w.DanoArma + DanoBase(c);

    // Base damage (P8): (Fuerza + Precision + Explosividad + UnionCuerpoMente)/4.
    public double DanoBase(Character c) => (c.Fuerza + c.Precision + c.Explosividad + c.UnionCuerpoMente) / 4.0;

    // Compute the whole derived snapshot for a character.
    public CharacterDerived Compute(Character c)
    {
        double peso = PesoKg(c);                                   // F2
        double atletismo = Atletismo(c);                           // C11
        double resistencia = Resistencia(c);                       // C13
        double mente = Mente(c);                                   // C15

        double sangreDisp = peso * 0.7;                            // P7 (blood capacity)
        // Blood is the limiter for HP now. Current blood (clamped) drives the
        // CURRENT max HP, scaling from 0 up to the absolute ceiling at full blood.
        double effSangre = c.CurrentSangre < 0 ? sangreDisp : Math.Clamp(c.CurrentSangre, 0, sangreDisp);
        double bloodRatio = sangreDisp > 0 ? effSangre / sangreDisp : 0;
        double absoluteMaxHp = peso * 0.7 * 0.8;                   // old P2 = ceiling at full blood
        int hp = (int)Math.Round(absoluteMaxHp * bloodRatio, MidpointRounding.AwayFromZero); // dynamic max HP
        double effHp = c.CurrentHp < 0 ? hp : Math.Clamp(c.CurrentHp, 0, hp);
        double danoBase = DanoBase(c);                             // P8
        double iniciativa = (c.Percepcion + c.Personalidad + c.Explosividad) / 3.0; // P4
        int velocidad = (int)Math.Round((atletismo - c.Robustez / 2.0) + 5.0, MidpointRounding.AwayFromZero); // P5
        double acciones = Math.Ceiling((atletismo + mente - resistencia) / 2.0); // P6, ½ rate (accumulate 50% slower), round UP

        double armadura = c.Equipment.Where(e => e.Equipped).Sum(e => e.Armadura); // P3 = Σ equipped only

        int puntosMax = c.NivelFisico + 59;                       // D17 (lvl 1 → 60 starting points)
        double repartidos = c.UnionCuerpoMente + c.Precision + c.Aprendizaje
                          + c.Cardio + c.Fuerza + c.Explosividad
                          + c.Robustez + c.Endereza + c.Recuperacion
                          + c.Memoria + c.Percepcion + c.Personalidad; // G17
        double faltantes = puntosMax - repartidos;                // I17

        double goalXp = c.NivelFisico * 5.5;                      // E4
        double goalLocura = c.NivelEspiritu * 3.5;                // E5
        int oracionesMax = (int)Math.Round(c.NivelEspiritu * 1.3, MidpointRounding.AwayFromZero); // M18

        // Carried weight: BACKPACK inventory lines + equipped gear weights.
        // The "Comodin" (wildcard vault) is infinite and excluded.
        double pesoInv = c.Inventory.Where(i => i.Container != Container.Comodin)
                                    .Sum(i => i.Cantidad * i.Peso)
                       + c.Equipment.Sum(e => e.Peso);
        // Carrying capacity (denominator of U2): MIN(EspacioL, (Robustez+Cardio+Fuerza)/3).
        double cargaMax = Math.Min(c.EspacioL, (c.Robustez + c.Cardio + c.Fuerza) / 3.0);

        return new CharacterDerived(
            Destreza(c), atletismo, resistencia, mente,
            peso, hp, absoluteMaxHp, sangreDisp, danoBase,
            iniciativa, velocidad, acciones, armadura,
            effHp, effSangre,
            puntosMax, repartidos, faltantes,
            goalXp, goalXp - c.XpFisico,
            goalLocura, goalLocura - c.Locura,
            oracionesMax,
            pesoInv, cargaMax);
    }
}
