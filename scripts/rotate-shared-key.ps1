# Rotates the SINGLE shared key in Vault (secret/shared/api).
# ESO + Stakater Reloader automatically roll out shared-api, qa, uat, AND prod!
param(
    [string]$Value = "shared-$(Get-Date -Format 'HHmmss')"
)
$ErrorActionPreference = "Stop"

Write-Host "Rotating secret/shared/api -> $Value" -ForegroundColor Cyan
kubectl exec -n vault deploy/vault -- env VAULT_ADDR=http://127.0.0.1:8200 VAULT_TOKEN=demo-root-token `
    vault kv put secret/shared/api shared_key="$Value"

Write-Host ""
Write-Host "Within ~10s, ESO updates the secret in all 4 namespaces and Reloader" -ForegroundColor Yellow
Write-Host "triggers zero-downtime rolling restarts for:" -ForegroundColor Yellow
Write-Host "  - shared-api"
Write-Host "  - garpunkal-qa"
Write-Host "  - garpunkal-uat"
Write-Host "  - garpunkal-prod"
