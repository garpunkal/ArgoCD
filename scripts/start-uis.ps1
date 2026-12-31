# Starts all local port-forwards for the Argo CD + Kargo + Traefik sandbox.
# Press Ctrl+C to stop all of them cleanly.
$ErrorActionPreference = "Continue"

Write-Host "Starting port-forwards..." -ForegroundColor Cyan
Write-Host "  Argo CD           : https://localhost:8080" -ForegroundColor Green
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

Write-Host "All port-forwards running. Press Ctrl+C to stop." -ForegroundColor Cyan
try {
    Wait-Process -Id $procs.Id
} finally {
    foreach ($p in $procs) {
        if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
    }
    Write-Host "Stopped all port-forwards." -ForegroundColor DarkGray
}
