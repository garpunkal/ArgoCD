# KubernetesSandbox

`garpunkal.dev` + `wall-astro` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform deploying two separate websites — **`garpunkal.dev`** (static Astro) and **`wall-astro`** (Astro 7 SSR Node.js) — across three environments (`qa`, `uat`, `prod`) with pure CI/CD, progressive promotion, Traefik Ingress, and automated zero-downtime secret rotation.

> **Mental model in one line:** **CI builds → Kargo promotes → Argo CD deploys.**
> - **GitHub Actions (CI):** Separate workflows build the `site/` and `wall-astro/` submodules into multi-arch Docker images, scan with **Trivy**, push to **GHCR**, and tag the Git commit (`v1.0.<run>` for `garpunkal.dev`, `wall-v1.0.<run>` for `wall-astro`).
> - **Kargo (Promotion / Release):** Separate Kargo projects watch **GHCR** for new images. Auto-promote **`qa`**, run an **`http-smoke-test` `AnalysisTemplate`**, and keep **`uat`** / **`prod`** manual — promoting updates `values-<env>.yaml` in Git and pokes Argo CD.
> - **Argo CD (Sync / Deployment):** Watches **Git** (via webhooks, with `30s` polling fallback locally) and keeps Kubernetes matching `garpunkal-web` (`qa`/`uat`/`prod` — **`prod` uses Argo Rollouts canary!**), `wall-astro` (`qa`/`uat`/`prod`), and `shared-api` continuously.
> - **ESO + Stakater Reloader (Secrets):** Syncs keys from auto-seeding dev Vault (or **Azure Key Vault** on AKS) and triggers zero-downtime rolling restarts (`preStop` + `minReadySeconds`).

```mermaid
flowchart LR
    Dev["Developer"] -->|"git push"| Git["GitHub Repo"]
    Git -->|"site/ or docker/"| CI["GitHub Actions CI"]
    CI -->|"multi-arch image"| GHCR["GHCR / ACR"]
    CI -.->|"git tag v1.0.x"| Git
    GHCR -->|"discover Freight"| Kargo["Kargo"]
    Kargo -->|"update values-{env}.yaml"| Git
    Git -->|"pull every 30s"| Argo["Argo CD"]
    Argo -->|"sync Helm charts"| K8s["K8s (qa / uat / prod)"]
```

---

## Documentation

| Guide | What's Inside |
|-------|---------------|
| **[Setup](docs/setup.md)** | Prerequisites, local manifests, and cluster setup order |
| **[Running Locally](docs/running.md)** | One-command launcher, Master URL List, secret rotation, and Docker restart tips |
| **[5-Minute Live Demo](docs/demo.md)** | Step-by-step demo script and UI screenshots |
| **[Architecture & AKS Comparison](docs/architecture.md)** | Diagrams, ADO comparison, approvals, Freight retention, **Argo Rollouts canary**, and AKS mapping |
| **[Tools & Links](docs/links.md)** | Official documentation links for every tool used |
| **[Azure Bicep (`infra/`)](infra/README.md)** | Bicep templates for AKS, ACR, 4 Key Vaults, Workload Identity, and Helm bootstrap |

---

## Quick Start

```powershell
# Ensure dev Vault auto-seeder is applied & start Argo CD, Kargo, and Traefik port-forwards
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Key URLs:
- **`garpunkal.dev` (QA / UAT / PROD):** http://qa.localhost:8000 · http://uat.localhost:8000 · http://prod.localhost:8000
- **`wall-astro` (QA / UAT / PROD):** http://wall-qa.localhost:8000 · http://wall-uat.localhost:8000 · http://wall-prod.localhost:8000
- **Argo CD:** https://localhost:8080 (`admin` / `admin`) · **Kargo:** http://localhost:8088 (`admin` / `admin`) · **Traefik:** http://localhost:9000/dashboard/

*(Local sandbox credentials only — use Microsoft Entra ID SSO on AKS.)*

---

## Repository Structure

```text
KubernetesSandbox/
├── .github/workflows/
│   ├── _build-and-push-template.yml  # Reusable CI template (submodule checkout, build, multi-arch GHCR, Trivy, tag)
│   ├── build-and-deploy.yml          # garpunkal.dev -> calls reusable template (v1.0.x tag)
│   └── build-wall-astro.yml          # wall-astro -> calls reusable template (wall-v1.0.x tag)
├── deployment/
│   ├── argocd/
│   │   ├── applicationset.yaml       # Generates garpunkal-qa, garpunkal-uat, garpunkal-prod
│   │   ├── wall-astro-applicationset.yaml # Generates wall-astro-qa, wall-astro-uat, wall-astro-prod
│   │   └── shared-api-app.yaml       # Manages shared-api via Argo CD
│   ├── helm/
│   │   ├── garpunkal-web/            # Shared Helm chart + values-{qa,uat,prod}.yaml (preStop + minReadySeconds)
│   │   ├── wall-astro/               # Separate Helm chart for wall-astro SSR + Traefik Ingress
│   │   └── shared-api/               # Companion API Helm chart (shared key JSON)
│   ├── kargo/
│   │   ├── kargo-pipeline.yaml       # garpunkal-web Project, Warehouse, Stages + verification
│   │   ├── analysis-template.yaml    # HTTP smoke-test AnalysisTemplate (Argo Rollouts)
│   │   ├── wall-astro-pipeline.yaml  # Separate wall-astro Project, Warehouse, Stages + verification
│   │   └── wall-astro-analysis-template.yaml # /api/sources smoke-test AnalysisTemplate
│   ├── infra/                        # Azure Bicep templates, AKS bootstrap script, Key Vault SecretStores
│   └── local/                        # Local kind config, Argo CD values, Vault auto-seeder, Traefik routes, setup.ps1
├── docker/
│   ├── Dockerfile                    # nginx:alpine Dockerfile for garpunkal.dev
│   └── wall-astro/                   # Multi-stage node:22-slim Dockerfile for wall-astro SSR
├── scripts/
│   ├── start.ps1                     # Starts all local UI & Traefik port-forwards + hidden ngrok tunnel
│   ├── rotate-secret.ps1             # Rotate qa, uat, prod, or all env secrets in local Vault
│   └── rotate-shared-key.ps1         # Rotate the single shared key across all 4 apps
├── docs/                             # Modular guides and UI screenshots
├── site/                             # Git submodule -> github.com/garpunkal/garpunkal.dev
└── wall-astro/                       # Git submodule -> github.com/garpunkal/wall-astro (read-only)
```

---

## License

[MIT](LICENSE) © Gareth Wright
