/*
 * SchemaUpgrader.cs
 * Lightweight, idempotent column adder for the SQLite DB. The app uses
 * EnsureCreated() (no EF migrations), which creates the schema once but
 * NEVER alters an existing table. So when new columns are introduced (e.g.
 * the shared MAP fields on Player/Character), a pre-existing database on the
 * Docker volume would be missing them. This runs after EnsureCreated and adds
 * any missing columns via ALTER TABLE — preserving all existing data. On a
 * fresh DB the columns already exist, so every check is a no-op.
 */
using System.Data;
using Microsoft.EntityFrameworkCore;

namespace RpgSheet.Api.Data;

public static class SchemaUpgrader
{
    public static void Upgrade(AppDbContext db)
    {
        // Shared caravan map (Player) + per-character token (Character).
        EnsureColumn(db, "Players", "MapImageData", "TEXT NOT NULL DEFAULT ''");
        EnsureColumn(db, "Players", "MapCols", "INTEGER NOT NULL DEFAULT 12");
        EnsureColumn(db, "Players", "MapRows", "INTEGER NOT NULL DEFAULT 8");
        EnsureColumn(db, "Characters", "MapX", "INTEGER NOT NULL DEFAULT -1");
        EnsureColumn(db, "Characters", "MapY", "INTEGER NOT NULL DEFAULT -1");
        EnsureColumn(db, "Characters", "MapTokenImage", "TEXT NOT NULL DEFAULT ''");
        EnsureColumn(db, "Characters", "MapLocked", "INTEGER NOT NULL DEFAULT 0");
        // Protected flag (real player vs. disposable enemy/scratch sheet).
        EnsureColumn(db, "Characters", "IsProtected", "INTEGER NOT NULL DEFAULT 0");
        // Dashboard panel layout config (JSON per character).
        EnsureColumn(db, "Characters", "LayoutConfig", "TEXT NOT NULL DEFAULT ''");

        // Inventory items preserve gear attributes across storage transitions.
        EnsureColumn(db, "InventoryItems", "Kind", "TEXT NOT NULL DEFAULT 'item'");
        EnsureColumn(db, "InventoryItems", "Slot", "TEXT NOT NULL DEFAULT ''");
        EnsureColumn(db, "InventoryItems", "Armadura", "REAL NOT NULL DEFAULT 0");
        EnsureColumn(db, "InventoryItems", "DanoArma", "REAL NOT NULL DEFAULT 0");

        // Multi-map tables. EnsureCreated() never adds NEW tables to an existing
        // DB either, so create them here (IF NOT EXISTS = no-op on fresh DBs).
        db.Database.ExecuteSqlRaw(@"CREATE TABLE IF NOT EXISTS ""Maps"" (
  ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_Maps"" PRIMARY KEY AUTOINCREMENT,
  ""PlayerId"" INTEGER NOT NULL,
  ""Name"" TEXT NOT NULL DEFAULT '',
  ""ImageData"" TEXT NOT NULL DEFAULT '',
  ""Cols"" INTEGER NOT NULL DEFAULT 12,
  ""Rows"" INTEGER NOT NULL DEFAULT 8,
  ""CaravanTokenImage"" TEXT NOT NULL DEFAULT '',
  ""CaravanX"" INTEGER NOT NULL DEFAULT -1,
  ""CaravanY"" INTEGER NOT NULL DEFAULT -1,
  ""CaravanLocked"" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT ""FK_Maps_Players_PlayerId"" FOREIGN KEY (""PlayerId"") REFERENCES ""Players"" (""Id"") ON DELETE CASCADE
);");
        db.Database.ExecuteSqlRaw(@"CREATE TABLE IF NOT EXISTS ""MapTokens"" (
  ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_MapTokens"" PRIMARY KEY AUTOINCREMENT,
  ""MapId"" INTEGER NOT NULL,
  ""CharacterId"" INTEGER NOT NULL,
  ""X"" INTEGER NOT NULL DEFAULT -1,
  ""Y"" INTEGER NOT NULL DEFAULT -1,
  ""Locked"" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT ""FK_MapTokens_Maps_MapId"" FOREIGN KEY (""MapId"") REFERENCES ""Maps"" (""Id"") ON DELETE CASCADE,
  CONSTRAINT ""FK_MapTokens_Characters_CharacterId"" FOREIGN KEY (""CharacterId"") REFERENCES ""Characters"" (""Id"") ON DELETE CASCADE
);");
        db.Database.ExecuteSqlRaw(@"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_MapTokens_MapId_CharacterId"" ON ""MapTokens"" (""MapId"", ""CharacterId"");");
    }

    private static void EnsureColumn(AppDbContext db, string table, string column, string decl)
    {
        if (HasColumn(db, table, column)) return;
        // Names/declarations are compile-time constants here (no user input).
        // Build by concatenation (not interpolation) to avoid the EF1002 hint.
        var sql = "ALTER TABLE \"" + table + "\" ADD COLUMN \"" + column + "\" " + decl + ";";
        db.Database.ExecuteSqlRaw(sql);
    }

    private static bool HasColumn(AppDbContext db, string table, string column)
    {
        var conn = db.Database.GetDbConnection();
        var wasClosed = conn.State != ConnectionState.Open;
        if (wasClosed) conn.Open();
        try
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = $"PRAGMA table_info(\"{table}\");";
            using var r = cmd.ExecuteReader();
            while (r.Read())
                if (string.Equals(r.GetString(1), column, StringComparison.OrdinalIgnoreCase))
                    return true;
            return false;
        }
        finally { if (wasClosed) conn.Close(); }
    }
}
