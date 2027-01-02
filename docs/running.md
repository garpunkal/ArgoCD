# Running Locally

## Start All UIs (One Command)

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Checks that Docker/Kubernetes is reachable, creates the `infisical-auth` Secret from gitignored `.env.local` (for **Infisical Cloud + ESO**), prints all URLs, forwards **Argo CD**, **Kargo**, and **Traefik**, starts **ngrok** hidden in the background (so it won't clear your terminal, and reuses an existing tunnel if one is already running on port `8000`), updates the GitHub webhooks, and stops the processes it started cleanly on `Ctrl+C`.

## Master URL List

| Service | URL | Login / Notes |
|---------|-----|---------------|
| **garpunkal QA** | http://garpunkal-qa.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **garpunkal UAT** | http://garpunkal-uat.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **garpunkal PROD** | http://garpunkal-prod.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **wall-astro QA** | http://wall-qa.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **wall-astro TEST** | http://wall-test.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **wall-astro UAT** | http://wall-uat.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **wall-astro PROD** | http://wall-prod.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **videoposter QA** | http://videoposter-qa.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **videoposter PROD** | http://videoposter-prod.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **textreveal PROD** | http://textreveal-prod.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **mask-animation PROD** | http://mask-animation-prod.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **Argo CD UI** | https://localhost:8080 | `admin` / `admin` *(local sandbox only)* |
| **Kargo UI** | http://localhost:8088 | `admin` / `admin` (`qa → uat → prod` pipeline) |
| **Traefik Dashboard** | http://localhost:9000/dashboard/ | HTTP Routers & Services |
| **GitHub Repo** | https://github.com/garpunkal/KubernetesSandbox | Site + Helm chart + `ApplicationSet` + CI |
| **GitHub Actions CI** | https://github.com/garpunkal/KubernetesSandbox/actions | Pure CI image builder (`v1.0.<run>` / `ab-1234-<run>`) |
| **GitHub Tags** | https://github.com/garpunkal/KubernetesSandbox/tags | 1-to-1 Git tag matching every image version |
| **GHCR Package** | https://github.com/users/garpunkal/packages/container/package/garpunkal-web | `ghcr.io/garpunkal/garpunkal-web` |

## Check Promotion Status (CLI)

Compare deployed image tags across `QA`, `TEST`, `UAT`, and `PROD` for all sites at a glance:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\status.ps1
```

## Rotating Secrets (Infisical Cloud)

Secrets are stored persistently in **Infisical Cloud** (single `dev` environment shared across all sandbox envs) and synced into all 11 namespaces every `10s` by **External Secrets Operator**.

Rotate `SHARED_KEY` across **all 11 apps** (`garpunkal`, `wall-astro`, `videoposter`, `textreveal`, `mask-animation`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1 -Value "demo-live-999"
```

## After Restarting Docker Desktop

Copy [.env.local.example](../.env.local.example) to `.env.local` (gitignored) with your `INFISICAL_PROJECT_SLUG`, `INFISICAL_CLIENT_ID`, and `INFISICAL_CLIENT_SECRET`. When you run `scripts/start.ps1`, it refreshes the `infisical-auth` Secret in all 11 namespaces automatically — secrets persist in **Infisical Cloud** across every restart!

## Fetching the Initial Argo CD Password

```powershell
$b64 = kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}"
[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($b64))
```
