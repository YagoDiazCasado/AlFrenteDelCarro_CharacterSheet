/*
 * Program.cs
 * Application entry point / host composition for the RPG Sheet API.
 * Responsibilities: wire EF Core (SQLite), register services, open CORS
 * for LAN clients, bind to 0.0.0.0:8080, auto-create the DB on startup,
 * and expose a health endpoint. No business logic.
 */
using Microsoft.EntityFrameworkCore;
using RpgSheet.Api.Data;
using RpgSheet.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// SQLite connection string (overridable via env ConnectionStrings__Default).
var conn = builder.Configuration.GetConnectionString("Default")
           ?? "Data Source=/data/rpg.db";

builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlite(conn));
builder.Services.AddScoped<StatFormulaService>();
builder.Services.AddControllers();

// Open CORS — intended for a trusted local LAN only.
const string CorsPolicy = "lan-open";
builder.Services.AddCors(o => o.AddPolicy(CorsPolicy, p =>
    p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

// Bind to all interfaces so other LAN devices can reach the API.
builder.WebHost.UseUrls("http://0.0.0.0:8080");

var app = builder.Build();

// Ensure schema exists. EnsureCreated keeps the skeleton migration-free;
// switch to db.Database.Migrate() once real EF migrations are added.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
    RpgSheet.Api.Data.SchemaUpgrader.Upgrade(db);   // add new columns to pre-existing DBs
    RpgSheet.Api.Data.RuleSeeder.Seed(db);          // default battle rules (once)
}

app.UseCors(CorsPolicy);
app.MapControllers();

// Liveness probe.
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", at = DateTime.UtcNow }));

app.Run();
