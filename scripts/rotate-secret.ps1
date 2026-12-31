# Rotates the secret for qa, uat, prod, or all environments in local dev Vault.
param(
    [ValidateSet("qa", "uat", "prod", "all")]
    [string]$Env = "qa",
    [string]$Value = "rotated-$(Get-Date -Format 'HHmmss')"
)
$ErrorActionPreference = "Stop"

$envs = if ($Env -eq "all") { @("qa", "uat", "prod") } else { @($Env) }

foreach ($e in $envs) {
    $secretVal = if ($Env -eq "all") { "$e-$Value" } else { $Value }
    Write-Host "Rotating secret/garpunkal/$e -> $secretVal" -ForegroundColor Cyan
    kubectl exec -n vault deploy/vault -- env VAULT_ADDR=http://127.0.0.1:8200 VAULT_TOKEN=demo-root-token `
        vault kv put "secret/garpunkal/$e" app_secret="$secretVal"
}

Write-Host ""
Write-Host "Within ~10s, ESO updates the K8s Secret and Stakater Reloader triggers a rolling restart!" -ForegroundColor Yellow
