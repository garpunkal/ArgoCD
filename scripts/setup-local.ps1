# Bootstraps the full local GitOps sandbox on kind from scratch:
# kind (3 nodes) -> cert-manager, Argo CD, Kargo, ESO, Reloader, Traefik,
# local Vault (seeded), shared-api, Ingress routes, ApplicationSet, and Kargo pipeline.
param(
    [string]$ClusterName = "argocd-sandbox",
    [string]$KargoAdminPasswordHash = '$2a$10$wX5k2M2b4n7u8r3y0t1v2e4r5t6y7u8i9o0p1a2s3d4f5g6h7j8k9'
)
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot

foreach ($tool in @("docker", "kind", "kubectl", "helm")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "Required tool '$tool' is not installed or not in PATH."
    }
}

Write-Host "1/9 Ensuring kind cluster '$ClusterName'..." -ForegroundColor Cyan
$existingClusters = kind get clusters 2>$null
if ($existingClusters -notcontains $ClusterName) {
    kind create cluster --name $ClusterName --config (Join-Path $repoRoot "deployment\local\kind-config.yaml")
} else {
    Write-Host "  Cluster '$ClusterName' already exists — skipping creation." -ForegroundColor DarkGray
}
kubectl cluster-info --context "kind-$ClusterName" | Out-Null

Write-Host "2/9 Adding Helm repositories..." -ForegroundColor Cyan
helm repo add jetstack https://charts.jetstack.io --force-update
helm repo add argo https://argoproj.github.io/argo-helm --force-update
helm repo add external-secrets https://charts.external-secrets.io --force-update
helm repo add stakater https://stakater.github.io/stakater-charts --force-update
helm repo add traefik https://traefik.github.io/charts --force-update
helm repo update

Write-Host "3/9 Installing cert-manager..." -ForegroundColor Cyan
helm upgrade --install cert-manager jetstack/cert-manager `
    --namespace cert-manager --create-namespace `
    --set crds.enabled=true --wait --timeout 5m

Write-Host "4/9 Installing Argo CD..." -ForegroundColor Cyan
helm upgrade --install argocd argo/argo-cd `
    --namespace argocd --create-namespace `
    -f (Join-Path $repoRoot "deployment\local\argocd-values.yaml") `
    --wait --timeout 5m

Write-Host "5/9 Installing Kargo..." -ForegroundColor Cyan
$tokenKey = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
helm upgrade --install kargo oci://ghcr.io/akuity/kargo-charts/kargo `
    --namespace kargo --create-namespace `
    --set "api.adminAccount.enabled=true" `
    --set "api.adminAccount.passwordHash=$KargoAdminPasswordHash" `
    --set "api.adminAccount.tokenSigningKey=$tokenKey" `
    --wait --timeout 5m

Write-Host "6/9 Installing External Secrets Operator..." -ForegroundColor Cyan
helm upgrade --install external-secrets external-secrets/external-secrets `
    --namespace external-secrets --create-namespace `
    --wait --timeout 5m

Write-Host "7/9 Installing Stakater Reloader & Traefik..." -ForegroundColor Cyan
helm upgrade --install reloader stakater/reloader `
    --namespace reloader --create-namespace `
    --wait --timeout 5m
helm upgrade --install traefik traefik/traefik `
    --namespace traefik --create-namespace `
    --wait --timeout 5m

Write-Host "8/9 Deploying & seeding local Vault..." -ForegroundColor Cyan
kubectl apply -f (Join-Path $repoRoot "deployment\local\vault.yaml")
kubectl rollout status deploy/vault -n vault --timeout=120s
& (Join-Path $repoRoot "scripts\rotate-secret.ps1") -Env all
& (Join-Path $repoRoot "scripts\rotate-shared-key.ps1")

Write-Host "9/9 Applying app manifests, Ingress, ApplicationSet, and Kargo pipeline..." -ForegroundColor Cyan
kubectl apply -f (Join-Path $repoRoot "deployment\local\shared-api.yaml")
kubectl apply -f (Join-Path $repoRoot "deployment\local\ingress-routes.yaml")
kubectl apply -f (Join-Path $repoRoot "deployment\argocd\applicationset.yaml")
kubectl apply -f (Join-Path $repoRoot "deployment\kargo\kargo-pipeline.yaml")

# Ensure webhook secret exists so Kargo ProjectConfig stays Ready (replace with real secret if enabling webhooks)
$existingWebhookSecret = kubectl get secret kargo-github-webhook-secret -n garpunkal-web --ignore-not-found -o name
if (-not $existingWebhookSecret) {
    $randSecret = -join ((48..57) + (97..102) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
    kubectl create secret generic kargo-github-webhook-secret -n garpunkal-web --from-literal=secret="$randSecret" | Out-Null
}

Write-Host ""
Write-Host "Local GitOps sandbox is ready!" -ForegroundColor Green
Write-Host "Next:" -ForegroundColor Yellow
Write-Host "  1. Start UIs & tunnel:  powershell -ExecutionPolicy Bypass -File .\scripts\start-uis.ps1"
Write-Host "  2. (Forks) Add Kargo Git push credentials in namespace 'garpunkal-web' so Kargo can commit promotions."
Write-Host "  3. (Optional webhooks) Apply deployment\local\webhook-routes.yaml and set matching GitHub webhook secret."
