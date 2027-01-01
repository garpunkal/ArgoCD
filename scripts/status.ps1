# Shows the deployed image tag for every site across QA, UAT, and PROD
# directly from deployment/sites/*/values-*.yaml, highlighting any site
# where UAT or PROD is behind QA.

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$sitesDir = Join-Path $repoRoot "deployment\sites"

function Get-ImageTag {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return "-" }
    $content = Get-Content -Path $Path -Raw
    if ($content -match '(?m)^\s*tag:\s*["'']?([^"''\r\n]+)["'']?') {
        return $matches[1].Trim()
    }
    return "-"
}

$rows = Get-ChildItem -Path $sitesDir -Directory | Sort-Object Name | ForEach-Object {
    $site = $_.Name
    $qa   = Get-ImageTag (Join-Path $_.FullName "values-qa.yaml")
    $test = Get-ImageTag (Join-Path $_.FullName "values-test.yaml")
    $uat  = Get-ImageTag (Join-Path $_.FullName "values-uat.yaml")
    $prod = Get-ImageTag (Join-Path $_.FullName "values-prod.yaml")

    $behind = @()
    if ($qa -ne "-" -and $test -ne "-" -and $test -ne $qa) { $behind += "test" }
    if ($qa -ne "-" -and $uat -ne "-" -and $uat -ne $qa) { $behind += "uat" }
    if ($qa -ne "-" -and $prod -ne "-" -and $prod -ne $qa) { $behind += "prod" }

    $status = if ($behind.Count -gt 0) { "Behind QA ($($behind -join ', '))" } else { "Up to date" }

    [PSCustomObject]@{
        Site   = $site
        QA     = $qa
        TEST   = $test
        UAT    = $uat
        PROD   = $prod
        Status = $status
    }
}

$rows | Format-Table -AutoSize
