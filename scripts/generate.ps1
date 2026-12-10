# Generate one stack combination from the canonical domain.yaml, then
# overlay the hand-written layer for that combination.
#
#   ./scripts/generate.ps1 [-Backend csharp] [-Frontend react|admin|none]
#                          [-Domaincraft <binary>] [-OutputRoot <dir>]
#
# Backend axis:  csharp (ASP.NET Core + EF Core) — more axes land with bridges.
# Frontend axis: react (typed client + hooks library), admin (alpine admin
# panel generated alongside the backend), none (API only).
param(
    [string]$Backend = "csharp",
    [string]$Frontend = "react",
    [string]$Domaincraft = "domaincraft",
    [string]$OutputRoot = "out"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$domain = Join-Path $root "domain.yaml"

if ($Backend -ne "csharp") {
    throw "unknown backend '$Backend' (supported: csharp; planned axes arrive with their bridges)"
}
if ($Frontend -notin @("react", "admin", "none")) {
    throw "unknown frontend '$Frontend' (supported: react, admin, none)"
}

& $Domaincraft validate --domain $domain
if ($LASTEXITCODE -ne 0) { throw "validation failed" }

$backendOut = Join-Path $OutputRoot "backend"
$genArgs = @("generate", "--domain", $domain, "--bridge", "csharp-rest", "--output", $backendOut, "--non-interactive")
if ($Frontend -eq "admin") { $genArgs += "--admin", "admin-alpine" }
& $Domaincraft @genArgs
if ($LASTEXITCODE -ne 0) { throw "backend generation failed" }

if ($Frontend -eq "react") {
    $frontendOut = Join-Path $OutputRoot "frontend"
    & $Domaincraft generate --domain $domain --bridge react-rest --output $frontendOut --non-interactive
    if ($LASTEXITCODE -ne 0) { throw "frontend generation failed" }
}

function Overlay-Hand([string]$handDir, [string]$targetDir) {
    if (-not (Test-Path $handDir)) { return }
    if (-not (Test-Path $targetDir)) { return }
    Get-ChildItem -Path $handDir -Recurse -File |
        Where-Object { $_.Name -notin @("README.md", ".gitkeep") } |
        ForEach-Object {
            $rel = $_.FullName.Substring($handDir.Length).TrimStart('\', '/')
            $dest = Join-Path $targetDir $rel
            New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
            Copy-Item $_.FullName $dest -Force
            Write-Host "overlay: $rel"
        }
}

Overlay-Hand (Join-Path $root "hand/backend/$Backend") $backendOut
if ($Frontend -eq "react") {
    Overlay-Hand (Join-Path $root "hand/frontend/$Frontend") (Join-Path $OutputRoot "frontend")
}

Write-Host "Generated backend=$Backend frontend=$Frontend into $OutputRoot"
Write-Host "Run the backend with: docker compose -f $backendOut/docker-compose.yml -f $backendOut/docker-compose.override.yml up -d --build"
