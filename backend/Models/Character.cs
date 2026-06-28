/*
 * Character.cs
 * Core entity of the "Al Frente del Carro" RPG system.
 * Stores ONLY the raw, player-assigned inputs:
 *   - identity + progression (levels, XP, locura)
 *   - blood / race / faith
 *   - the 12 editable secondary stats (the 4 primaries are DERIVED, not
 *     stored — see StatFormulaService)
 * plus its child collections (inventory, equipment, weapons, skill nodes).
 * No derived/combat numbers live here; those are computed on read.
 */
namespace RpgSheet.Api.Models;

public class Character
{
    public int Id { get; set; }

    // Owner (FK).
    public int PlayerId { get; set; }
    public Player? Player { get; set; }

    // --- Identity ---
    public string Name { get; set; } = string.Empty;
    public string PaletteName { get; set; } = "default";
    // Protected = a real Player character: highlighted, cannot be deleted
    // (vs. generated enemies / scratch sheets which are freely removable).
    public bool IsProtected { get; set; }
    public string ImageData { get; set; } = string.Empty;   // base64 dataURL of portrait (optional)
    public string BackpackName { get; set; } = "Mochila";   // custom name of the character backpack

    // --- Dynamic vitals (current values, clamped to derived max on read) ---
    public double CurrentHp { get; set; } = -1;             // -1 = "full" sentinel (init to max)
    public double CurrentSangre { get; set; } = -1;         // -1 = "full" sentinel (init to max)

    // --- Token on the caravan's shared MAP. Position is a grid tile index
    // (-1 = not yet placed). Token image is an editable PNG; Locked freezes it. ---
    public int MapX { get; set; } = -1;
    public int MapY { get; set; } = -1;
    public string MapTokenImage { get; set; } = string.Empty;   // base64 dataURL PNG
    public bool MapLocked { get; set; }

    // --- Origin (lore selectors) ---
    public string Sangre { get; set; } = Models.Sangre.Zeta;
    public string Raza { get; set; } = Models.Raza.Oro;
    public string Fe { get; set; } = Models.Fe.Zefir;

    // --- Progression ---
    public int NivelFisico { get; set; } = 1;
    public int NivelEspiritu { get; set; } = 1;
    public double XpFisico { get; set; }            // current physical XP
    public double Locura { get; set; }              // grams of race metal carried (spirit XP)
    public double EspacioL { get; set; } = 1;       // bag space (L) — capacity input

    // --- 12 secondary stats (editable). Primaries are averages of triples. ---
    // Start at level 1 (was 5): a fresh character begins minimal and spends
    // the point budget upward. Max per stat is 15 (enforced client-side).
    // Destreza = avg(UnionCuerpoMente, Precision, Aprendizaje)
    public double UnionCuerpoMente { get; set; } = 1;
    public double Precision { get; set; } = 1;
    public double Aprendizaje { get; set; } = 1;
    // Atletismo = avg(Cardio, Fuerza, Explosividad)
    public double Cardio { get; set; } = 1;
    public double Fuerza { get; set; } = 1;
    public double Explosividad { get; set; } = 1;
    // Resistencia = avg(Robustez, Endereza, Recuperacion)
    public double Robustez { get; set; } = 1;
    public double Endereza { get; set; } = 1;
    public double Recuperacion { get; set; } = 1;
    // Mente = avg(Memoria, Percepcion, Personalidad)
    public double Memoria { get; set; } = 1;
    public double Percepcion { get; set; } = 1;
    public double Personalidad { get; set; } = 1;

    // --- Children ---
    public ICollection<InventoryItem> Inventory { get; set; } = new List<InventoryItem>();
    public ICollection<EquipmentPiece> Equipment { get; set; } = new List<EquipmentPiece>();
    public ICollection<Weapon> Weapons { get; set; } = new List<Weapon>();

    // Per-character skill picks (one option per level per tree). The node
    // definitions themselves are GLOBAL (SkillCatalogNode), shared by all
    // characters of the same race/blood/faith.
    public ICollection<CharacterSkillChoice> SkillChoices { get; set; } = new List<CharacterSkillChoice>();

    // Free-text prayers (Oraciones). Slot count is derived from NivelEspiritu.
    public ICollection<Oracion> Oraciones { get; set; } = new List<Oracion>();

    // Dashboard panel layout config (JSON). Persisted per character so each
    // character remembers how the user arranged the sheet panels.
    public string LayoutConfig { get; set; } = string.Empty;
}
