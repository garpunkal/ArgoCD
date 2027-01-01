# Bootstraps the full GitOps platform onto a freshly provisioned AKS cluster.
# Installs: cert-manager, Argo CD, Kargo, External Secrets Operator (with Workload Identity),
# Stakater Reloader, and Traefik — matching our local kind sandbox.
param(
    [Parameter(Mandatory = $true)]
    [string]$ResourceGroup,

    [Parameter(Mandatory = $true)]
    [string]$AksName,

    [Parameter(Mandatory = $true)]
    [string]$EsoClientId,

    [Parameter(Mandatory = $true)]
    [string]$KargoAdminPasswordHash,

    [string]$KargoTokenSigningKey = ""
)
$ErrorActionPreference = "Stop"

if (-not $KargoTokenSigningKey) {
    $KargoTokenSigningKey = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
}

Write-Host "Fetching AKS credentials for $AksName..." -ForegroundColor Cyan
az aks get-credentials --resource-group $ResourceGroup --name $AksName --overwrite-existing

Write-Host "Adding Helm repositories..." -ForegroundColor Cyan
helm repo add jetstack https://charts.jetstack.io --force-update
helm repo add argo https://argoproj.github.io/argo-helm --force-update
helm repo add external-secrets https://charts.external-secrets.io --force-update
helm repo add stakater https://stakater.github.io/stakater-charts --force-update
helm repo add traefik https://traefik.github.io/charts --force-update
helm repo update

Write-Host "1/6 Installing cert-manager..." -ForegroundColor Cyan
helm upgrade --install cert-manager jetstack/cert-manager `
    --namespace cert-manager --create-namespace `
    --set crds.enabled=true --wait --timeout 5m

Write-Host "2/6 Installing Argo CD..." -ForegroundColor Cyan
helm upgrade --install argocd argo/argo-cd `
    --namespace argocd --create-namespace `
    --wait --timeout 5m

Write-Host "3/6 Installing Kargo..." -ForegroundColor Cyan
helm upgrade --install kargo oci://ghcr.io/akuity/kargo-charts/kargo `
    --namespace kargo --create-namespace `
    --set "api.adminAccount.enabled=true" `
    --set "api.adminAccount.passwordHash=$KargoAdminPasswordHash" `
    --set "api.adminAccount.tokenSigningKey=$KargoTokenSigningKey" `
    --wait --timeout 5m

Write-Host "4/6 Installing External Secrets Operator (Azure Workload Identity)..." -ForegroundColor Cyan
helm upgrade --install external-secrets external-secrets/external-secrets `
    --namespace external-secrets --create-namespace `
    --set "serviceAccount.annotations.azure\.workload\.identity/client-id=$EsoClientId" `
    --set "podLabels.azure\.workload\.identity/use=true" `
    --wait --timeout 5m

Write-Host "5/6 Installing Stakater Reloader..." -ForegroundColor Cyan
helm upgrade --install reloader stakater/reloader `
    --namespace reloader --create-namespace `
    --wait --timeout 5m

Write-Host "6/6 Installing Traefik Ingress..." -ForegroundColor Cyan
helm upgrade --install traefik traefik/traefik `
    --namespace traefik --create-namespace `
    --wait --timeout 5m

Write-Host "Applying Argo CD ApplicationSet..." -ForegroundColor Cyan
$deploymentRoot = Split-Path -Parent $PSScriptRoot
kubectl apply -f (Join-Path $deploymentRoot "argocd\applicationset.yaml")

Write-Host ""
Write-Host "AKS GitOps platform bootstrapped!" -ForegroundColor Green
Write-Host "Next: fill in vault URLs in deployment/infra/azurekv-secretstores.yaml and run: kubectl apply -f deployment/infra/azurekv-secretstores.yaml" -ForegroundColor Yellow
