# Starts all local port-forwards for the Argo CD + Kargo + Traefik sandbox.
# Press Ctrl+C to stop all of them cleanly.
$ErrorActionPreference = "Continue"
$repoRoot = Split-Path -Parent $PSScriptRoot

# Ensure Docker / Kubernetes cluster is reachable before starting anything
Write-Host "Checking Kubernetes cluster connectivity..." -ForegroundColor Cyan
$null = kubectl cluster-info --request-timeout=5s 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Cannot reach Kubernetes cluster. Make sure Docker Desktop is running and the kind cluster is up." -ForegroundColor Red
    exit 1
}

# Ensure local dev Vault has the postStart auto-seeder applied (prevents degraded cluster after Docker restarts)
$vaultManifest = Join-Path $repoRoot "deployment\local\vault.yaml"
if (Test-Path $vaultManifest) {
    Write-Host "Ensuring local dev Vault auto-seeder is applied..." -ForegroundColor Cyan
    kubectl apply -f $vaultManifest | Out-Null
}

# Re-seed optional real API keys from gitignored .env.local into live Vault (never committed to Git)
$envLocal = Join-Path $repoRoot ".env.local"
if (Test-Path $envLocal) {
    kubectl rollout status deployment/vault -n vault --timeout=60s | Out-Null
    $vaultPod = kubectl get pods -n vault -l app=vault -o jsonpath="{.items[0].metadata.name}" 2>$null
    if ($vaultPod) {
        $vars = @{}
        Get-Content $envLocal | ForEach-Object {
            $line = $_.Trim()
            if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
                $parts = $line.Split("=", 2)
                $k = $parts[0].Trim()
                $v = $parts[1].Trim()
                if ($v) { $vars[$k] = $v }
            }
        }

        $wallArgs = @()
        if ($vars.ContainsKey("WALLHAVEN_API_KEY")) { $wallArgs += "wallhaven_api_key=`"$($vars['WALLHAVEN_API_KEY'])`"" }
        if ($vars.ContainsKey("PIXABAY_API_KEY"))   { $wallArgs += "pixabay_api_key=`"$($vars['PIXABAY_API_KEY'])`"" }

        $hasOverrides = ($wallArgs.Count -gt 0) -or $vars.ContainsKey("QA_APP_SECRET") -or $vars.ContainsKey("UAT_APP_SECRET") -or $vars.ContainsKey("PROD_APP_SECRET") -or $vars.ContainsKey("SHARED_API_KEY")
        if ($hasOverrides) {
            Write-Host "Applying local secrets from .env.local into Vault (values hidden)..." -ForegroundColor Cyan
        }

        if ($wallArgs.Count -gt 0) {
            $joined = $wallArgs -join " "
            foreach ($envName in @("qa", "uat", "prod")) {
                kubectl exec -n vault $vaultPod -- sh -c "export VAULT_TOKEN=`"`$VAULT_DEV_ROOT_TOKEN_ID`"; vault kv patch secret/wall-astro/$envName $joined >/dev/null" 2>$null
            }
        }
        if ($vars.ContainsKey("QA_APP_SECRET")) {
            kubectl exec -n vault $vaultPod -- sh -c "export VAULT_TOKEN=`"`$VAULT_DEV_ROOT_TOKEN_ID`"; vault kv patch secret/garpunkal/qa app_secret=`"$($vars['QA_APP_SECRET'])`" >/dev/null" 2>$null
        }
        if ($vars.ContainsKey("UAT_APP_SECRET")) {
            kubectl exec -n vault $vaultPod -- sh -c "export VAULT_TOKEN=`"`$VAULT_DEV_ROOT_TOKEN_ID`"; vault kv patch secret/garpunkal/uat app_secret=`"$($vars['UAT_APP_SECRET'])`" >/dev/null" 2>$null
        }
        if ($vars.ContainsKey("PROD_APP_SECRET")) {
            kubectl exec -n vault $vaultPod -- sh -c "export VAULT_TOKEN=`"`$VAULT_DEV_ROOT_TOKEN_ID`"; vault kv patch secret/garpunkal/prod app_secret=`"$($vars['PROD_APP_SECRET'])`" >/dev/null" 2>$null
        }
        if ($vars.ContainsKey("SHARED_API_KEY")) {
            kubectl exec -n vault $vaultPod -- sh -c "export VAULT_TOKEN=`"`$VAULT_DEV_ROOT_TOKEN_ID`"; vault kv patch secret/shared/api shared_key=`"$($vars['SHARED_API_KEY'])`" >/dev/null" 2>$null
        }
    }
}

# Wait for core deployments to be ready (especially right after Docker Desktop starts)
Write-Host "Waiting for Argo CD, Kargo, and Traefik to be ready..." -ForegroundColor Cyan
kubectl rollout status deployment/argocd-server -n argocd --timeout=90s | Out-Null
kubectl rollout status deployment/kargo-api -n kargo --timeout=90s | Out-Null
kubectl rollout status deployment/traefik -n traefik --timeout=90s | Out-Null

Write-Host "Starting port-forwards..." -ForegroundColor Cyan
Write-Host "  Argo CD           : https://localhost:8080  (admin / admin)" -ForegroundColor Green
Write-Host "  Kargo             : http://localhost:8088  (admin / admin)" -ForegroundColor Green
Write-Host "  Traefik Dashboard : http://localhost:9000/dashboard/" -ForegroundColor Green
Write-Host "  garpunkal QA      : http://garpunkal-qa.localhost:8000" -ForegroundColor Yellow
Write-Host "  garpunkal UAT     : http://garpunkal-uat.localhost:8000" -ForegroundColor Yellow
Write-Host "  garpunkal PROD    : http://garpunkal-prod.localhost:8000" -ForegroundColor Yellow
Write-Host "  Shared API        : http://api.localhost:8000" -ForegroundColor Yellow
Write-Host "  wall-astro QA     : http://wall-qa.localhost:8000" -ForegroundColor Yellow
Write-Host "  wall-astro UAT    : http://wall-uat.localhost:8000" -ForegroundColor Yellow
Write-Host "  wall-astro PROD   : http://wall-prod.localhost:8000" -ForegroundColor Yellow
Write-Host ""

function Test-PortInUse($port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

$procs = @()
if (-not (Test-PortInUse 8080)) {
    $procs += Start-Process -PassThru -NoNewWindow kubectl -ArgumentList "port-forward", "svc/argocd-server", "-n", "argocd", "8080:443"
} else {
    Write-Host "  (port 8080 already listening, skipping Argo CD port-forward)" -ForegroundColor DarkGray
}
if (-not (Test-PortInUse 8088)) {
    $procs += Start-Process -PassThru -NoNewWindow kubectl -ArgumentList "port-forward", "svc/kargo-api", "-n", "kargo", "8088:80"
} else {
    Write-Host "  (port 8088 already listening, skipping Kargo port-forward)" -ForegroundColor DarkGray
}
if (-not (Test-PortInUse 8000) -and -not (Test-PortInUse 9000)) {
    $procs += Start-Process -PassThru -NoNewWindow kubectl -ArgumentList "port-forward", "svc/traefik", "-n", "traefik", "8000:80", "9000:8080"
} else {
    Write-Host "  (port 8000/9000 already listening, skipping Traefik port-forward)" -ForegroundColor DarkGray
}

if (Get-Command ngrok -ErrorAction SilentlyContinue) {
    $ngrokUrl = $null
    try {
        $existing = (Invoke-RestMethod -Uri "http://127.0.0.1:4040/api/tunnels" -TimeoutSec 2).tunnels
        $ngrokUrl = ($existing | Where-Object { $_.proto -eq "https" -and $_.config.addr -match "8000" } | Select-Object -First 1).public_url
    } catch {
        # ngrok is not already running
    }

    if (-not $ngrokUrl) {
        # Run hidden so ngrok's TUI does not clear this console window
        $procs += Start-Process -PassThru -WindowStyle Hidden ngrok -ArgumentList "http", "8000", "--log=false"
        for ($i = 0; $i -lt 10; $i++) {
            Start-Sleep -Seconds 1
            try {
                $tunnels = (Invoke-RestMethod -Uri "http://127.0.0.1:4040/api/tunnels" -TimeoutSec 2).tunnels
                $ngrokUrl = ($tunnels | Where-Object { $_.proto -eq "https" } | Select-Object -First 1).public_url
                if ($ngrokUrl) { break }
            } catch { }
        }
    } else {
        Write-Host "  Webhook Tunnel    : reusing existing ngrok tunnel" -ForegroundColor DarkGray
    }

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
    } else {
        Write-Host "  Webhook Tunnel    : (ngrok started, check http://127.0.0.1:4040)" -ForegroundColor DarkYellow
    }
}

if ($procs.Count -eq 0) {
    Write-Host "All services and tunnel are already running." -ForegroundColor Green
    exit 0
}

Write-Host "All port-forwards running. Press Ctrl+C to stop." -ForegroundColor Cyan
try {
    $activeIds = @($procs | Where-Object { $_ -and -not $_.HasExited } | ForEach-Object { $_.Id })
    if ($activeIds.Count -lt $procs.Count) {
        $exited = $procs | Where-Object { $_ -and $_.HasExited }
        foreach ($p in $exited) {
            Write-Host "  WARNING: $($p.ProcessName) (PID $($p.Id)) exited early (code $($p.ExitCode))." -ForegroundColor DarkYellow
        }
    }
    if ($activeIds.Count -gt 0) {
        Wait-Process -Id $activeIds -ErrorAction SilentlyContinue
    }
} finally {
    foreach ($p in $procs) {
        if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
    }
    Write-Host "Stopped all port-forwards and tunnel." -ForegroundColor DarkGray
}
