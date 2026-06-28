/*
 * CharacterMapper.cs
 * Single place that turns a Character entity (+ its computed derived
 * snapshot) into the CharacterDto wire shape, including effective vitals
 * (current HP/Sangre clamped to their derived max). Keeps controllers thin
 * and guarantees Players/Characters endpoints emit identical shapes.
 */
using RpgSheet.Api.Models;
using RpgSheet.Api.Services;

namespace RpgSheet.Api.Dtos;

public static class CharacterMapper
{
    public static CharacterDto ToDto(Character c, StatFormulaService formulas)
    {
        var d = formulas.Compute(c);

        return new CharacterDto(
            c.Id, c.PlayerId, c.Name, c.PaletteName, c.IsProtected,
            c.ImageData, c.BackpackName,
            c.Sangre, c.Raza, c.Fe,
            c.NivelFisico, c.NivelEspiritu,
            c.XpFisico, c.Locura, c.EspacioL,
            c.CurrentHp, c.CurrentSangre,
            c.UnionCuerpoMente, c.Precision, c.Aprendizaje,
            c.Cardio, c.Fuerza, c.Explosividad,
            c.Robustez, c.Endereza, c.Recuperacion,
            c.Memoria, c.Percepcion, c.Personalidad,
            c.Inventory.Select(i => new InventoryItemDto(i.Id, i.Name, i.Description, i.Cantidad, i.Peso, i.Container, i.Kind, i.Slot, i.Armadura, i.DanoArma)),
            c.Equipment.Select(e => new EquipmentPieceDto(e.Id, e.Slot, e.Name, e.Description, e.Peso, e.Armadura, e.Equipped)),
            Weapons(c, formulas),
            c.SkillChoices.OrderBy(s => s.Category).ThenBy(s => s.Level)
                .Select(s => new SkillChoiceDto(s.Category, s.Key, s.Level, s.Option)),
            c.Oraciones.Select(o => new OracionDto(o.Id, o.Name, o.Efecto)),
            new DerivedDto(
                d.Destreza, d.Atletismo, d.Resistencia, d.Mente,
                d.PesoKg, d.Hp, d.AbsoluteMaxHp, d.SangreDisponible, d.DanoBase,
                d.IniciativaBase, d.Velocidad, d.AccionesPorTurno, d.Armadura,
                d.PuntosMax, d.Repartidos, d.Faltantes,
                d.GoalXpFisico, d.FaltaXpFisico,
                d.GoalLocura, d.FaltaLocura,
                d.OracionesMax, d.PesoInventario, d.CargaMax,
                d.EffectiveHp, d.EffectiveSangre),
            c.LayoutConfig ?? string.Empty);
    }

    // Weapons for the wire. If the character has none equipped, fall back to
    // unarmed defaults (real damage = base damage + fist/kick weapon damage).
    // Defaults are virtual (Id = 0, not persisted).
    private static IEnumerable<WeaponDto> Weapons(Character c, StatFormulaService formulas)
    {
        if (c.Weapons.Any())
            return c.Weapons.Select(w => new WeaponDto(w.Id, w.Slot, w.Name, w.Description, w.DanoArma, formulas.DanoReal(c, w)));

        double baseDmg = formulas.DanoBase(c);
        return new[]
        {
            new WeaponDto(0, WeaponSlot.Principal, "Puños", "Ataque desarmado por defecto.", 2, 2 + baseDmg),
            new WeaponDto(0, WeaponSlot.Secundaria, "Patadas", "Ataque desarmado por defecto.", 3, 3 + baseDmg),
        };
    }
}
