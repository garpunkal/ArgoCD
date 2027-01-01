# Rotates the SINGLE shared key in Vault (secret/shared/api).
# ESO + Stakater Reloader automatically roll out garpunkal-{qa,uat,prod} AND wall-astro-{qa,uat,prod}!
param(
    [string]$Value = "shared-$(Get-Date -Format 'HHmmss')"
)
$ErrorActionPreference = "Stop"

Write-Host "Rotating secret/shared/api -> $Value" -ForegroundColor Cyan
kubectl exec -n vault deploy/vault -- env VAULT_ADDR=http://127.0.0.1:8200 VAULT_TOKEN=demo-root-token `
    vault kv put secret/shared/api shared_key="$Value"

Write-Host ""
Write-Host "Within ~10s, ESO updates the secret in all 6 namespaces and Reloader" -ForegroundColor Yellow
Write-Host "triggers zero-downtime rolling restarts for:" -ForegroundColor Yellow
Write-Host "  - garpunkal-{qa,uat,prod}"
Write-Host "  - wall-astro-{qa,uat,prod}"
