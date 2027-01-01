# KubernetesSandbox — `garpunkal.dev` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform deploying **`garpunkal.dev`** across three environments (`qa`, `uat`, `prod`) with pure CI/CD, progressive promotion, Traefik Ingress, and automated zero-downtime secret rotation.

> **Mental model in one line:** **CI builds → Kargo promotes → Argo CD deploys.**
> - **GitHub Actions (CI):** Builds the Astro site (`site/`) + multi-arch Docker image, pushes to **GHCR**, and tags the Git commit (`v1.0.<run>` / `ab-1234-<run>`).
> - **Kargo (Promotion / Release):** Watches **GHCR** for new images. Auto-promotes **`qa`**, keeps **`uat`** and **`prod`** manual — promoting updates `values-<env>.yaml` in Git and pokes Argo CD.
> - **Argo CD (Sync / Deployment):** Watches **Git** (via webhooks for instant sync, with `30s` polling fallback locally) and keeps Kubernetes matching the Helm chart + `values-<env>.yaml` continuously.
> - **ESO + Stakater Reloader (Secrets):** Syncs keys from Vault (or **Azure Key Vault** on AKS) and triggers zero-downtime rolling restarts when a key rotates.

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
| **[Architecture & AKS Comparison](docs/architecture.md)** | Diagrams, Argo CD & Kargo vs. ADO, approvals, Freight retention, and AKS mapping |
| **[Tools & Links](docs/links.md)** | Official documentation links for every tool used |
| **[Azure Bicep (`infra/`)](infra/README.md)** | Bicep templates for AKS, ACR, 4 Key Vaults, Workload Identity, and Helm bootstrap |

---

## Quick Start

```powershell
# Ensure dev Vault auto-seeder is applied & start Argo CD, Kargo, and Traefik port-forwards
powershell -ExecutionPolicy Bypass -File .\scripts\start-uis.ps1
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
│   └── build-and-deploy.yml       # Pure CI: builds site/ + multi-arch image -> GHCR + Git tag
├── argocd/
│   └── applicationset.yaml        # Generates garpunkal-qa, garpunkal-uat, garpunkal-prod
├── kargo/
│   └── kargo-pipeline.yaml        # Kargo Project, ProjectConfig (qa auto-promote), Warehouse, Stages
├── local/
│   ├── kind-config.yaml           # 3-node kind cluster config (1 control-plane + 2 workers)
│   ├── argocd-values.yaml         # Local Argo CD Helm values (timeout.reconciliation: 30s)
│   ├── ingress-routes.yaml        # Traefik Ingress routes for qa/uat/prod.localhost
│   ├── shared-api.yaml            # Companion API sharing secret/shared/api (api.localhost)
│   └── vault.yaml                 # Local dev HashiCorp Vault (in-memory stand-in for Azure Key Vault)
├── helm/garpunkal-web/            # Shared Helm chart + values-{qa,uat,prod}.yaml
├── infra/                         # Azure Bicep templates, AKS bootstrap script, Key Vault SecretStores
├── docker/                        # nginx:alpine Dockerfile, entrypoint.sh, editable message.txt
├── scripts/
│   ├── start-uis.ps1              # Starts all local UI & Traefik port-forwards
│   ├── rotate-secret.ps1          # Rotate qa, uat, prod, or all env secrets in local Vault
│   └── rotate-shared-key.ps1      # Rotate the single shared key across all 4 apps
├── docs/                          # Modular guides and UI screenshots
└── site/                          # Git submodule -> github.com/garpunkal/garpunkal.dev
```

---

## License

[MIT](LICENSE) © Gareth Wright
