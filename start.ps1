# ---------------------------------------------------------------------------
# start.ps1
# One-command safe launch: validate the frontend JS, then (if clean) build
# and start the Docker stack. Aborts before touching Docker if the JS check
# fails, so a syntax error never reaches a running container.
#
#   .\start.ps1            # check + docker compose up --build
#   .\start.ps1 -Detach    # ... -d (background)
#   .\start.ps1 -CheckOnly # only run the JS check, do not start Docker
# ---------------------------------------------------------------------------
param(
    [switch]$Detach,
    [switch]$CheckOnly
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "==> Comprobando sintaxis del frontend JS..." -ForegroundColor Cyan
python "$root\tools\check-js.py"
if ($LASTEXITCODE -ne 0) {
    Write-Host "X  Hay errores de sintaxis. Arreglalos antes de levantar Docker." -ForegroundColor Red
    exit 1
}

if ($CheckOnly) {
    Write-Host "OK (solo comprobacion)." -ForegroundColor Green
    exit 0
}

Write-Host "==> Levantando Docker (build)..." -ForegroundColor Cyan
if ($Detach) {
    docker compose up -d --build
    Write-Host "OK  App en http://localhost:8088 (segundo plano)." -ForegroundColor Green
} else {
    docker compose up --build
}
