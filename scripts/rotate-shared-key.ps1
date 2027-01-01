# Rotates SHARED_KEY in Infisical Cloud across dev (qa), staging (uat), and prod.
# Reads credentials from gitignored .env.local (never committed to Git).
# Within ~10s, ESO updates all 6 namespaces and Stakater Reloader rolls every pod!
param(
    [string]$Value = "shared-$(Get-Date -Format 'HHmmss')"
)
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$envLocal = Join-Path $repoRoot ".env.local"
if (-not (Test-Path $envLocal)) {
    throw "Missing .env.local (copy from .env.local.example and add Infisical credentials)."
}

$vars = @{}
Get-Content $envLocal | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
        $parts = $line.Split("=", 2)
        $vars[$parts[0].Trim()] = $parts[1].Trim()
    }
}

$hostApi = if ($vars["INFISICAL_HOST_API"]) { $vars["INFISICAL_HOST_API"] } else { "https://app.infisical.com/api" }
$slug = $vars["INFISICAL_PROJECT_SLUG"]
$clientId = $vars["INFISICAL_CLIENT_ID"]
$clientSecret = $vars["INFISICAL_CLIENT_SECRET"]

if (-not $slug -or -not $clientId -or -not $clientSecret) {
    throw "Missing INFISICAL_PROJECT_SLUG, INFISICAL_CLIENT_ID, or INFISICAL_CLIENT_SECRET in .env.local."
}

$login = Invoke-RestMethod -Method Post -Uri "$hostApi/v1/auth/universal-auth/login" `
    -ContentType "application/json" `
    -Body (@{ clientId = $clientId; clientSecret = $clientSecret } | ConvertTo-Json)

$headers = @{ Authorization = "Bearer $($login.accessToken)" }

Write-Host "Rotating SHARED_KEY in Infisical ($slug) -> $Value" -ForegroundColor Cyan
foreach ($envSlug in @("dev", "staging", "prod")) {
    $body = @{
        workspaceSlug = $slug
        environment   = $envSlug
        secretPath    = "/"
        secretValue   = $Value
    } | ConvertTo-Json
    Invoke-RestMethod -Method Patch -Uri "$hostApi/v3/secrets/raw/SHARED_KEY" `
        -Headers $headers -ContentType "application/json" -Body $body | Out-Null
    Write-Host "  Updated $envSlug" -ForegroundColor Green
}

Write-Host ""
Write-Host "Within ~10s, ESO updates all 6 namespaces and Reloader" -ForegroundColor Yellow
Write-Host "triggers zero-downtime rolling restarts for:" -ForegroundColor Yellow
Write-Host "  - garpunkal-{qa,uat,prod}"
Write-Host "  - wall-astro-{qa,uat,prod}"
