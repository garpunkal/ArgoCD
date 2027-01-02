# One-command full bootstrap for the local KubernetesSandbox cluster from a fresh clone.
# Initializes submodules (sites + argocd-pipelines-extension), creates the 3-node kind cluster,
# installs all platform controllers via Helm (including the custom Argo CD Pipelines extension),
# configures webhook routes, and deploys all 5 sites with Argo CD + Kargo + Infisical Cloud (ESO).
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$deployRoot = Join-Path $repoRoot "deployment"
$clusterName = "argocd-sandbox"

Write-Host "Checking Docker daemon..." -ForegroundColor Cyan
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker Desktop is not running. Start Docker Desktop and re-run."
    exit 1
}

foreach ($tool in @("git", "kind", "helm", "kubectl")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        Write-Error "$tool CLI is not installed (or not in PATH)."
        exit 1
    }
}

# 0. Ensure Git submodules (sites/* and argocd-pipelines-extension) are initialized
Write-Host "Initializing Git submodules..." -ForegroundColor Cyan
git -C $repoRoot submodule update --init --recursive
if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to initialize Git submodules."
    exit 1
}

# 1. Create kind cluster (idempotent)
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$existing = (kind get clusters 2>&1) | Where-Object { $_ -is [string] -and $_ -notmatch "No kind clusters found" }
$ErrorActionPreference = $prevEAP

if ($existing -contains $clusterName) {
    Write-Host "kind cluster '$clusterName' already exists. Reusing it." -ForegroundColor Yellow
} else {
    Write-Host "Creating 3-node kind cluster '$clusterName'..." -ForegroundColor Cyan
    kind create cluster --config (Join-Path $deployRoot "local\kind-config.yaml")
}

# 2. Add Helm repos
Write-Host "Adding Helm repositories..." -ForegroundColor Cyan
helm repo add jetstack https://charts.jetstack.io --force-update
helm repo add argo https://argoproj.github.io/argo-helm --force-update
helm repo add external-secrets https://charts.external-secrets.io --force-update
helm repo add stakater https://stakater.github.io/stakater-charts --force-update
helm repo add traefik https://traefik.github.io/charts --force-update
helm repo update

# 3. Install platform controllers
Write-Host "1/7 Installing cert-manager..." -ForegroundColor Cyan
helm upgrade --install cert-manager jetstack/cert-manager `
    --namespace cert-manager --create-namespace `
    --set crds.enabled=true --wait --timeout 5m

# Generate local bcrypt hash for admin/admin (shared by Argo CD and Kargo)
Write-Host "Generating local admin/admin bcrypt hash..." -ForegroundColor Cyan
$line = docker run --rm httpd:alpine htpasswd -bnBC 10 u admin
$hash = ($line -split ':')[1].Trim() -replace '^\$2y\$', '$2a$'

Write-Host "2/7 Installing Argo CD + custom Pipelines extension (local admin/admin)..." -ForegroundColor Cyan
kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -
$extPath = Join-Path $deployRoot "local\argocd-extensions\pipelines\dist\extension.js"
if (-not (Test-Path $extPath)) {
    Write-Error "Extension not found at $extPath (check argocd-pipelines-extension submodule)."
    exit 1
}
kubectl create configmap argocd-env-matrix-extension -n argocd `
    --from-file="extension.js=$extPath" `
    --dry-run=client -o yaml | kubectl apply -f -
helm upgrade --install argocd argo/argo-cd `
    --namespace argocd --create-namespace `
    -f (Join-Path $deployRoot "local\argocd-values.yaml") `
    --wait --timeout 5m
$argoAdminPatch = "$env:TEMP\argocd-admin-patch.json"
$mtime = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
@{
    stringData = @{
        "admin.password"      = $hash
        "admin.passwordMtime" = $mtime
    }
} | ConvertTo-Json -Depth 3 | Set-Content $argoAdminPatch -Encoding ascii
kubectl -n argocd patch secret argocd-secret --type merge --patch-file $argoAdminPatch | Out-Null
Remove-Item $argoAdminPatch -Force -ErrorAction SilentlyContinue
kubectl -n argocd delete secret argocd-initial-admin-secret --ignore-not-found | Out-Null

Write-Host "3/7 Installing Argo Rollouts (for Kargo AnalysisTemplate verification)..." -ForegroundColor Cyan
helm upgrade --install argo-rollouts argo/argo-rollouts `
    --namespace argo-rollouts --create-namespace `
    --wait --timeout 4m

Write-Host "4/7 Installing Kargo (local admin/admin)..." -ForegroundColor Cyan
$signingKey = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
$kargoVals = "$env:TEMP\kargo-local-values.yaml"
@"
api:
  adminAccount:
    enabled: true
    passwordHash: '$hash'
    tokenSigningKey: '$signingKey'
  tls:
    enabled: false
"@ | Set-Content $kargoVals
helm upgrade --install kargo oci://ghcr.io/akuity/kargo-charts/kargo `
    --namespace kargo --create-namespace `
    -f $kargoVals --wait --timeout 5m
Remove-Item $kargoVals -Force -ErrorAction SilentlyContinue

Write-Host "5/7 Installing External Secrets Operator..." -ForegroundColor Cyan
helm upgrade --install external-secrets external-secrets/external-secrets `
    --namespace external-secrets --create-namespace `
    --wait --timeout 4m

Write-Host "6/7 Installing Stakater Reloader..." -ForegroundColor Cyan
helm upgrade --install reloader stakater/reloader `
    --namespace reloader --create-namespace `
    --wait --timeout 3m

Write-Host "7/7 Installing Traefik Ingress..." -ForegroundColor Cyan
helm upgrade --install traefik traefik/traefik `
    --namespace traefik --create-namespace `
    --set "api.dashboard=true" `
    --set "api.insecure=true" `
    --set "ports.traefik.expose.default=true" `
    --set "service.spec.type=ClusterIP" `
    --wait --timeout 4m

# 4. Deploy cert-manager local CA & Traefik webhook routes
Write-Host "Deploying cert-manager ClusterIssuer & webhook routes..." -ForegroundColor Cyan
kubectl apply -f (Join-Path $deployRoot "local\cluster-issuer.yaml")
kubectl apply -f (Join-Path $deployRoot "local\webhook-routes.yaml")

# 5. Apply Argo CD ApplicationSets & Kargo pipelines for all sites
kubectl apply -f (Join-Path $deployRoot "common\kargo\promote-site.yaml")
foreach ($site in @("garpunkal", "wall-astro", "videoposter", "textreveal", "mask-animation")) {
    Write-Host "Applying Argo CD + Kargo manifests for $site..." -ForegroundColor Cyan
    kubectl apply -f (Join-Path $deployRoot "sites\$site\argocd-applicationset.yaml")
    kubectl apply -f (Join-Path $deployRoot "sites\$site\kargo-pipeline.yaml")
    kubectl apply -f (Join-Path $deployRoot "sites\$site\analysis-template.yaml")
}

# 6. Create local-only github-creds Secrets for Kargo if gh CLI is logged in
if (Get-Command gh -ErrorAction SilentlyContinue) {
    $token = (gh auth token 2>$null)
    if ($token) {
        foreach ($ns in @("garpunkal-web", "wall-astro", "videoposter", "textreveal", "mask-animation")) {
            Write-Host "Configuring Kargo github-creds in '$ns' from gh CLI..." -ForegroundColor Cyan
            kubectl create secret generic github-creds -n $ns `
                --from-literal="repoURL=https://github.com/garpunkal/KubernetesSandbox.git" `
                --from-literal="username=garpunkal" `
                --from-literal="password=$token" `
                --dry-run=client -o yaml |
                kubectl label --local -f - "kargo.akuity.io/cred-type=git" -o yaml |
                kubectl apply -f -
        }
    }
}

# 7. Create Kargo GitHub webhook HMAC Secrets from gitignored .env.local (if configured)
$envLocal = Join-Path $repoRoot ".env.local"
$kargoWebhookSecret = $null
if (Test-Path $envLocal) {
    Get-Content $envLocal | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.StartsWith("KARGO_GITHUB_WEBHOOK_SECRET=")) {
            $kargoWebhookSecret = ($line.Split("=", 2)[1]).Trim()
        }
    }
}
if ($kargoWebhookSecret) {
    foreach ($ns in @("garpunkal-web", "wall-astro", "videoposter", "textreveal", "mask-animation")) {
        Write-Host "Configuring Kargo kargo-github-webhook-secret in '$ns' from .env.local..." -ForegroundColor Cyan
        kubectl create secret generic kargo-github-webhook-secret -n $ns `
            --from-literal="secret=$kargoWebhookSecret" `
            --dry-run=client -o yaml | kubectl apply -f -
    }
} else {
    Write-Host "  (KARGO_GITHUB_WEBHOOK_SECRET not set in .env.local; skipping Kargo webhook Secret creation)" -ForegroundColor DarkYellow
}

Write-Host ""
Write-Host "=========================================================" -ForegroundColor Green
Write-Host " KubernetesSandbox is bootstrapped!" -ForegroundColor Green
Write-Host " Next: .\scripts\start.ps1" -ForegroundColor Cyan
Write-Host "=========================================================" -ForegroundColor Green
