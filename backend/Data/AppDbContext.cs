/*
 * AppDbContext.cs
 * EF Core context — gateway between domain entities and SQLite.
 * Declares DbSets and cascade rules. All children of a Character are
 * removed with it. No business logic; mapping configuration only.
 */
using Microsoft.EntityFrameworkCore;
using RpgSheet.Api.Models;

namespace RpgSheet.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Player> Players => Set<Player>();
    public DbSet<Character> Characters => Set<Character>();
    public DbSet<InventoryItem> InventoryItems => Set<InventoryItem>();
    public DbSet<EquipmentPiece> EquipmentPieces => Set<EquipmentPiece>();
    public DbSet<Weapon> Weapons => Set<Weapon>();
    public DbSet<SkillCatalogNode> SkillCatalogNodes => Set<SkillCatalogNode>();   // global
    public DbSet<CharacterSkillChoice> SkillChoices => Set<CharacterSkillChoice>();
    public DbSet<Oracion> Oraciones => Set<Oracion>();
    public DbSet<RuleEntry> RuleEntries => Set<RuleEntry>();      // global rules
    public DbSet<Map> Maps => Set<Map>();                         // multi-map per caravan
    public DbSet<MapToken> MapTokens => Set<MapToken>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        // Player 1—* Character.
        b.Entity<Character>()
            .HasOne(c => c.Player).WithMany(p => p.Characters)
            .HasForeignKey(c => c.PlayerId)
            .OnDelete(DeleteBehavior.Cascade);

        // Character 1—* each child collection, all cascade.
        b.Entity<InventoryItem>()
            .HasOne(x => x.Character).WithMany(c => c.Inventory)
            .HasForeignKey(x => x.CharacterId).OnDelete(DeleteBehavior.Cascade);

        b.Entity<EquipmentPiece>()
            .HasOne(x => x.Character).WithMany(c => c.Equipment)
            .HasForeignKey(x => x.CharacterId).OnDelete(DeleteBehavior.Cascade);

        b.Entity<Weapon>()
            .HasOne(x => x.Character).WithMany(c => c.Weapons)
            .HasForeignKey(x => x.CharacterId).OnDelete(DeleteBehavior.Cascade);

        b.Entity<CharacterSkillChoice>()
            .HasOne(x => x.Character).WithMany(c => c.SkillChoices)
            .HasForeignKey(x => x.CharacterId).OnDelete(DeleteBehavior.Cascade);
        // One pick per (character, tree, level).
        b.Entity<CharacterSkillChoice>()
            .HasIndex(x => new { x.CharacterId, x.Category, x.Level }).IsUnique();

        // Global catalog: one node per (category, key, level, option).
        b.Entity<SkillCatalogNode>()
            .HasIndex(x => new { x.Category, x.Key, x.Level, x.Option }).IsUnique();

        b.Entity<Oracion>()
            .HasOne(x => x.Character).WithMany(c => c.Oraciones)
            .HasForeignKey(x => x.CharacterId).OnDelete(DeleteBehavior.Cascade);

        // Caravan (Player) 1—* Map; Map 1—* MapToken; deleting a character also
        // removes its tokens. One token row per (map, character).
        b.Entity<Map>()
            .HasOne(m => m.Player).WithMany()
            .HasForeignKey(m => m.PlayerId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<MapToken>()
            .HasOne(t => t.Map).WithMany(m => m.Tokens)
            .HasForeignKey(t => t.MapId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<MapToken>()
            .HasOne(t => t.Character).WithMany()
            .HasForeignKey(t => t.CharacterId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<MapToken>()
            .HasIndex(t => new { t.MapId, t.CharacterId }).IsUnique();
    }
}
