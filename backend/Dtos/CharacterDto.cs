/*
 * CharacterDto.cs
 * Wire contracts for the "Al Frente del Carro" character sheet and its
 * children. Response carries raw inputs + the computed `derived` block
 * (incl. effective/current vitals) so the front-end never reimplements
 * math. Skill picks are returned as lightweight choices; the global node
 * definitions are fetched separately from the skills catalog.
 */
namespace RpgSheet.Api.Dtos;

// ---- Children: response shapes ----
public record InventoryItemDto(int Id, string Name, string Description, double Cantidad, double Peso, string Container,
    string Kind, string Slot, double Armadura, double DanoArma);
public record EquipmentPieceDto(int Id, string Slot, string Name, string Description, double Peso, double Armadura, bool Equipped);
public record WeaponDto(int Id, string Slot, string Name, string Description, double DanoArma, double DanoReal);
public record SkillChoiceDto(string Category, string Key, int Level, string Option);
public record OracionDto(int Id, string Name, string Efecto);

// ---- Children: write shapes ----
public record UpsertInventoryItemDto(string Name, string? Description, double Cantidad, double Peso, string? Container,
    string? Kind = null, string? Slot = null, double? Armadura = null, double? DanoArma = null);
public record UpdateInventoryItemDto(string Name, string? Description, double Cantidad, double Peso,
    string? Kind = null, string? Slot = null, double? Armadura = null, double? DanoArma = null);
public record MoveInventoryItemDto(string Container);
public record UpsertEquipmentPieceDto(string Slot, string Name, string? Description, double Peso, double Armadura);
public record UpsertWeaponDto(string Slot, string Name, string? Description, double DanoArma);
public record UpsertOracionDto(string Name, string Efecto);

// Skill choice: pick the next open level in a tree (server uses current key).
public record ChooseSkillDto(string Category, string Option);

// ---- Character create / update ----
public record CreateCharacterDto(int PlayerId, string Name, string Sangre, string Raza, string Fe, string PaletteName);

// Hoja "Guardar": stats + levels + origin. NOTE: EspacioL/BackpackName/Image
// are intentionally NOT here — those are edited in their own views/endpoints.
public record UpdateCharacterDto(
    string Name, string PaletteName,
    string Sangre, string Raza, string Fe,
    int NivelFisico, int NivelEspiritu,
    double XpFisico, double Locura,
    double UnionCuerpoMente, double Precision, double Aprendizaje,
    double Cardio, double Fuerza, double Explosividad,
    double Robustez, double Endereza, double Recuperacion,
    double Memoria, double Percepcion, double Personalidad);

// Dedicated, high-frequency or view-scoped updates.
public record ProtectDto(bool Protected);
public record GenerateEnemyDto(int Level, string Raza);
public record VitalsDto(double CurrentHp, double CurrentSangre);
public record ImageDto(string ImageData);
public record InventorySettingsDto(double EspacioL, string BackpackName);

// ---- Derived block (computed; read-only) ----
public record DerivedDto(
    double Destreza, double Atletismo, double Resistencia, double Mente,
    double PesoKg, int Hp, double AbsoluteMaxHp, double SangreDisponible, double DanoBase,
    double IniciativaBase, int Velocidad, double AccionesPorTurno, double Armadura,
    int PuntosMax, double Repartidos, double Faltantes,
    double GoalXpFisico, double FaltaXpFisico,
    double GoalLocura, double FaltaLocura,
    int OracionesMax, double PesoInventario, double CargaMax,
    double EffectiveHp, double EffectiveSangre);

// Dashboard panel layout config save.
public record SetLayoutDto(string Json);

// ---- Full character response ----
public record CharacterDto(
    int Id, int PlayerId, string Name, string PaletteName, bool IsProtected,
    string ImageData, string BackpackName,
    string Sangre, string Raza, string Fe,
    int NivelFisico, int NivelEspiritu,
    double XpFisico, double Locura, double EspacioL,
    double CurrentHp, double CurrentSangre,
    double UnionCuerpoMente, double Precision, double Aprendizaje,
    double Cardio, double Fuerza, double Explosividad,
    double Robustez, double Endereza, double Recuperacion,
    double Memoria, double Percepcion, double Personalidad,
    IEnumerable<InventoryItemDto> Inventory,
    IEnumerable<EquipmentPieceDto> Equipment,
    IEnumerable<WeaponDto> Weapons,
    IEnumerable<SkillChoiceDto> SkillChoices,
    IEnumerable<OracionDto> Oraciones,
    DerivedDto Derived,
    string LayoutConfig);

// ---- Global skill catalog ----
public record SkillCatalogDto(int Id, string Category, string Key, int Level, string Option, string Name, string Description);
public record UpsertSkillCatalogDto(string Category, string Key, int Level, string Option, string Name, string Description);
