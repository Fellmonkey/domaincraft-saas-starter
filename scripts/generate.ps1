# Generate one stack combination from the canonical domain.yaml, then
# overlay the hand-written layer for that combination.
#
#   ./scripts/generate.ps1 [-Backend csharp] [-Frontend react|admin|none]
#                          [-Domaincraft <binary>] [-OutputRoot <dir>]
#
# Backend axis:  csharp (ASP.NET Core + EF Core), go (net/http + pgx).
# Frontend axis: react (typed client + hooks library), admin (alpine admin
# panel generated alongside the backend), none (API only).
param(
    [string]$Backend = "csharp",
    [string]$Frontend = "react",
    [string]$Domaincraft = "domaincraft",
    [string]$OutputRoot = "out"
)

$ErrorActionPreference = "Stop"
# domaincraft writes progress to stderr (▸/✓ lines); on Windows PowerShell
# 5.1 native stderr becomes ErrorRecords and would abort the script under
# Stop. Invoke-Domaincraft runs the binary with Continue and returns its
# exit code for explicit checks.
function Invoke-Domaincraft {
    param([string[]]$ArgList)
    $prevEAP = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & $Domaincraft @ArgList 2>&1 | Out-Host
    $code = $LASTEXITCODE
    $ErrorActionPreference = $prevEAP
    return $code
}
$root = Split-Path -Parent $PSScriptRoot
$domain = Join-Path $root "domain.yaml"

if ($Backend -notin @("csharp", "go")) {
    throw "unknown backend '$Backend' (supported: csharp, go)"
}
$backendBridge = if ($Backend -eq "go") { "go-rest" } else { "csharp-rest" }
if ($Frontend -notin @("react", "admin", "none")) {
    throw "unknown frontend '$Frontend' (supported: react, admin, none)"
}

if ((Invoke-Domaincraft @("validate", "--domain", $domain)) -ne 0) { throw "validation failed" }

$backendOut = Join-Path $OutputRoot "backend"
$genArgs = @("generate", "--domain", $domain, "--bridge", $backendBridge, "--output", $backendOut, "--non-interactive")
if ($Frontend -eq "admin" -and $Backend -eq "csharp") { $genArgs += "--admin", "admin-alpine" }
if ((Invoke-Domaincraft $genArgs) -ne 0) { throw "backend generation failed" }

if ($Frontend -eq "admin" -and $Backend -eq "go") {
    if ((Invoke-Domaincraft @("generate", "--domain", $domain, "--bridge", "admin-alpine", "--output", (Join-Path $OutputRoot "admin"), "--non-interactive")) -ne 0) { throw "admin generation failed" }
}

if ($Frontend -eq "react") {
    $frontendOut = Join-Path $OutputRoot "frontend"
    if ((Invoke-Domaincraft @("generate", "--domain", $domain, "--bridge", "react-rest", "--output", $frontendOut, "--non-interactive")) -ne 0) { throw "frontend generation failed" }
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
if ($Backend -eq "csharp") {
    Write-Host "Run the backend with: docker compose -f $backendOut/docker-compose.yml -f $backendOut/docker-compose.override.yml up -d --build"
} else {
    Write-Host "Run the backend with: docker compose -f $backendOut/docker-compose.yml up -d --build"
}
