# Running Locally

## Start All UIs (One Command)

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Checks that Docker/Kubernetes is reachable, applies the local dev Vault auto-seeder, prints all URLs, forwards **Argo CD**, **Kargo**, and **Traefik**, starts **ngrok** hidden in the background (so it won't clear your terminal, and reuses an existing tunnel if one is already running on port `8000`), updates the GitHub webhooks, and stops the processes it started cleanly on `Ctrl+C`.

## Master URL List

| Service | URL | Login / Notes |
|---------|-----|---------------|
| **garpunkal QA** | http://garpunkal-qa.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **garpunkal UAT** | http://garpunkal-uat.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **garpunkal PROD** | http://garpunkal-prod.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **Shared Key API (JSON)** | http://api.localhost:8000 | 2 replicas (reads the shared `secret/shared/api` key) |
| **wall-astro QA** | http://wall-qa.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **wall-astro UAT** | http://wall-uat.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **wall-astro PROD** | http://wall-prod.localhost:8000 | 2 replicas (manual promote in Kargo) |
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

Local dev HashiCorp Vault includes a `postStart` auto-seeder in [local/vault.yaml](../local/vault.yaml), so it **automatically restores** default keys (`qa`, `uat`, `prod`, and `shared/api`) after every restart — no manual re-seeding needed!

*(If you rotated keys before restarting, they reset back to their `-v1` defaults. Real **Azure Key Vault** persists rotated values permanently.)*

### Persisting Real API Keys Locally (`.env.local`)

Copy [.env.local.example](../.env.local.example) to `.env.local` (gitignored) and add any `wall-astro` or `garpunkal.dev` keys (`WALLHAVEN_API_KEY`, `PIXABAY_API_KEY`, `QA_APP_SECRET`, `UAT_APP_SECRET`, `PROD_APP_SECRET`, `SHARED_API_KEY`). Every time you run `scripts/start.ps1`, it automatically patches any non-empty values into live Vault without ever committing them to Git.

## Fetching the Initial Argo CD Password

```powershell
$b64 = kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}"
[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($b64))
```
