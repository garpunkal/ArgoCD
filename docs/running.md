# Running Locally

## Start All UIs (One Command)

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-uis.ps1
```

Prints all URLs + your Argo CD initial admin password, forwards **Argo CD**, **Kargo**, and **Traefik**, and stops all port-forwards cleanly on `Ctrl+C`.

## Master URL List

| Service | URL | Login / Notes |
|---------|-----|---------------|
| **QA (via Traefik)** | http://qa.localhost:8000 | Auto-promoted by Kargo |
| **UAT (via Traefik)** | http://uat.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **PROD (via Traefik)** | http://prod.localhost:8000 | 4 replicas (manual promote in Kargo) |
| **Shared Key API (JSON)** | http://api.localhost:8000 | Reads the shared `secret/shared/api` key |
| **Argo CD UI** | https://localhost:8080 | `admin` / `admin` *(local sandbox only)* |
| **Kargo UI** | http://localhost:8088 | `admin` / `admin` (`qa → uat → prod` pipeline) |
| **Traefik Dashboard** | http://localhost:9000/dashboard/ | HTTP Routers & Services |
| **GitHub Repo** | https://github.com/garpunkal/KubernetesSandbox | Site + Helm chart + `ApplicationSet` + CI |
| **GitHub Actions CI** | https://github.com/garpunkal/KubernetesSandbox/actions | Pure CI image builder (`v1.0.<run>` / `ab-1234-<run>`) |
| **GitHub Tags** | https://github.com/garpunkal/KubernetesSandbox/tags | 1-to-1 Git tag matching every image version |
| **GHCR Package** | https://github.com/users/garpunkal/packages/container/package/garpunkal-web | `ghcr.io/garpunkal/garpunkal-web` |

## Rotating Secrets

Rotate a single environment's secret (or `all`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env qa -Value "new-qa-key-99"
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env all
```

Rotate the single shared key across **all 4 apps** (`shared-api`, `qa`, `uat`, `prod`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1 -Value "demo-live-999"
```

## After Restarting Docker Desktop

Local dev HashiCorp Vault runs **in memory**, so restarting Docker wipes its seeded keys (`ExternalSecret`s show `SecretSyncedError` until re-seeded). Re-run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env all
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1
```

*(Real **Azure Key Vault** persists permanently.)*

## Fetching the Initial Argo CD Password

```powershell
$b64 = kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}"
[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($b64))
```
