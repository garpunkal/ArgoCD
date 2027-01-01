# Starts all local port-forwards for the Argo CD + Kargo + Traefik sandbox.
# Press Ctrl+C to stop all of them cleanly.
$ErrorActionPreference = "Continue"
$repoRoot = Split-Path -Parent $PSScriptRoot

# Ensure local dev Vault has the postStart auto-seeder applied (prevents degraded cluster after Docker restarts)
$vaultManifest = Join-Path $repoRoot "deployment\local\vault.yaml"
if (Test-Path $vaultManifest) {
    Write-Host "Ensuring local dev Vault auto-seeder is applied..." -ForegroundColor Cyan
    kubectl apply -f $vaultManifest | Out-Null
}

Write-Host "Starting port-forwards..." -ForegroundColor Cyan
Write-Host "  Argo CD           : https://localhost:8080  (admin / admin)" -ForegroundColor Green
Write-Host "  Kargo             : http://localhost:8088  (admin / admin)" -ForegroundColor Green
Write-Host "  Traefik Dashboard : http://localhost:9000/dashboard/" -ForegroundColor Green
Write-Host "  QA                : http://qa.localhost:8000" -ForegroundColor Yellow
Write-Host "  UAT               : http://uat.localhost:8000" -ForegroundColor Yellow
Write-Host "  PROD              : http://prod.localhost:8000" -ForegroundColor Yellow
Write-Host "  Shared API        : http://api.localhost:8000" -ForegroundColor Yellow
Write-Host ""

$pwB64 = kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" 2>$null
if ($pwB64) {
    $pw = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($pwB64))
    Write-Host "  Argo CD Login     : admin / $pw" -ForegroundColor DarkCyan
    Write-Host ""
}

$procs = @(
    Start-Process -PassThru -NoNewWindow kubectl -ArgumentList "port-forward", "svc/argocd-server", "-n", "argocd", "8080:443"
    Start-Process -PassThru -NoNewWindow kubectl -ArgumentList "port-forward", "svc/kargo-api", "-n", "kargo", "8088:80"
    Start-Process -PassThru -NoNewWindow kubectl -ArgumentList "port-forward", "svc/traefik", "-n", "traefik", "8000:80", "9000:8080"
)

if (Get-Command ngrok -ErrorAction SilentlyContinue) {
    $procs += Start-Process -PassThru -NoNewWindow ngrok -ArgumentList "http", "8000", "--log=false"
    Start-Sleep -Seconds 3
    try {
        $tunnels = (Invoke-RestMethod -Uri "http://127.0.0.1:4040/api/tunnels" -TimeoutSec 5).tunnels
        $ngrokUrl = ($tunnels | Where-Object { $_.proto -eq "https" } | Select-Object -First 1).public_url
        if ($ngrokUrl) {
            Write-Host "  Webhook Tunnel    : $ngrokUrl" -ForegroundColor Magenta
            if (Get-Command gh -ErrorAction SilentlyContinue) {
                $argoUrl = "$ngrokUrl/api/webhook"
                gh api -X PATCH repos/garpunkal/KubernetesSandbox/hooks/732635081/config -f url="$argoUrl" --silent 2>$null
                Write-Host "  Argo CD Webhook   : $argoUrl (updated)" -ForegroundColor DarkMagenta

                $kargoPath = kubectl get projectconfig garpunkal-web -n garpunkal-web -o jsonpath="{.status.webhookReceivers[0].path}" 2>$null
                if ($kargoPath) {
                    $kargoUrl = "$ngrokUrl$kargoPath"
                    gh api -X PATCH repos/garpunkal/KubernetesSandbox/hooks/732635082/config -f url="$kargoUrl" --silent 2>$null
                    Write-Host "  Kargo Webhook     : $kargoUrl (updated)" -ForegroundColor DarkMagenta
                }
            }
            Write-Host ""
        }
    } catch {
        Write-Host "  Webhook Tunnel    : (ngrok started, check http://127.0.0.1:4040)" -ForegroundColor DarkYellow
    }
}

Write-Host "All port-forwards running. Press Ctrl+C to stop." -ForegroundColor Cyan
try {
    Wait-Process -Id $procs.Id
} finally {
    foreach ($p in $procs) {
        if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
    }
    Write-Host "Stopped all port-forwards and tunnel." -ForegroundColor DarkGray
}
