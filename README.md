# KubernetesSandbox

`garpunkal.dev` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform deploying **`garpunkal.dev`** across three environments (`qa`, `uat`, `prod`) with pure CI/CD, progressive promotion, Traefik Ingress, and automated zero-downtime secret rotation.

> **Mental model in one line:** **CI builds → Kargo promotes → Argo CD deploys.**
> - **GitHub Actions (CI):** Builds the `site/` submodule + multi-arch Docker image, scans with **Trivy**, pushes to **GHCR**, and tags the Git commit (`v1.0.<run>` / `ab-1234-<run>`).
> - **Kargo (Promotion / Release):** Watches **GHCR** for new images. Auto-promotes **`qa`**, runs an **`http-smoke-test` `AnalysisTemplate`**, and keeps **`uat`** / **`prod`** manual — promoting updates `values-<env>.yaml` in Git and pokes Argo CD.
> - **Argo CD (Sync / Deployment):** Watches **Git** (via webhooks, with `30s` polling fallback locally) and keeps Kubernetes matching `garpunkal-web` (`qa`/`uat`/`prod` — **`prod` uses Argo Rollouts canary!**) and `shared-api` continuously.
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
- **QA / UAT / PROD:** http://qa.localhost:8000 · http://uat.localhost:8000 · http://prod.localhost:8000
- **Argo CD:** https://localhost:8080 (`admin` / `admin`) · **Kargo:** http://localhost:8088 (`admin` / `admin`) · **Traefik:** http://localhost:9000/dashboard/

*(Local sandbox credentials only — use Microsoft Entra ID SSO on AKS.)*

---

## Repository Structure

```text
KubernetesSandbox/
├── .github/workflows/
│   └── build-and-deploy.yml       # Pure CI: builds site/ + multi-arch image + Trivy scan -> GHCR + Git tag
├── deployment/
│   ├── argocd/
│   │   ├── applicationset.yaml    # Generates garpunkal-qa, garpunkal-uat, garpunkal-prod
│   │   └── shared-api-app.yaml    # Manages shared-api via Argo CD
│   ├── helm/
│   │   ├── garpunkal-web/         # Shared Helm chart + values-{qa,uat,prod}.yaml (preStop + minReadySeconds)
│   │   └── shared-api/            # Companion API Helm chart (shared key JSON)
│   ├── kargo/
│   │   ├── kargo-pipeline.yaml    # Project, ProjectConfig (qa auto-promote), Warehouse, Stages + verification
│   │   └── analysis-template.yaml # HTTP smoke-test AnalysisTemplate (Argo Rollouts)
│   ├── infra/                     # Azure Bicep templates, AKS bootstrap script, Key Vault SecretStores
│   └── local/                     # Local kind config, Argo CD values, Vault auto-seeder, Traefik routes, setup.ps1
├── docker/                        # nginx:alpine Dockerfile, entrypoint.sh, editable message.txt
├── scripts/
│   ├── start.ps1                  # Starts all local UI & Traefik port-forwards
│   ├── rotate-secret.ps1          # Rotate qa, uat, prod, or all env secrets in local Vault
│   └── rotate-shared-key.ps1      # Rotate the single shared key across all 4 apps
├── docs/                          # Modular guides and UI screenshots
└── site/                          # Git submodule -> github.com/garpunkal/garpunkal.dev
```

---

## License

[MIT](LICENSE) © Gareth Wright
