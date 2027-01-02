# KubernetesSandbox

`garpunkal.dev` · `wall-astro` · `videoposter` · `textreveal` · `mask-animation` (`qa` / `test` / `uat` / `prod`)

Local AKS-style GitOps platform hosting **5 websites (11 app instances)** from read-only Git submodules — with shared CI/CD templates, webhook-driven Kargo promotions, Traefik Ingress + cert-manager TLS, `NetworkPolicy`, **Infisical Cloud + ESO**, and a custom **Argo CD Pipelines Dashboard**.

> **CI builds → Kargo promotes → Argo CD deploys.**

```mermaid
flowchart LR
    Dev["Developer"] -->|"git push"| Git["GitHub Repo"]
    Git -->|"sites/* or docker/*"| CI["GitHub Actions (shared template + Trivy)"]
    CI -->|"multi-arch image"| GHCR["GHCR / ACR"]
    CI -.->|"git tag"| Git
    GHCR -->|"webhook -> Freight"| Kargo["Kargo (ClusterPromotionTask)"]
    Kargo -->|"update values-{env}.yaml"| Git
    Git -->|"webhook -> sync"| Argo["Argo CD (shared Helm chart)"]
    Inf["Infisical Cloud / Key Vault"] -->|"ESO (10s)"| K8s["K8s (qa / uat / prod + TLS + NetworkPolicy)"]
    Argo --> K8s
```

---

## Quick Start

```powershell
git clone --recurse-submodules https://github.com/garpunkal/KubernetesSandbox.git
cd KubernetesSandbox
Copy-Item .env.local.example .env.local                          # Add Infisical Cloud keys (gitignored)
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1  # Fresh clone bootstrap (once; also inits submodules & extension ConfigMap)
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1        # Port-forwards, ngrok, secrets & webhooks
```

- **Argo CD:** https://localhost:8080 (`admin` / `admin`) · **Kargo:** http://localhost:8088 (`admin` / `admin`) · **Traefik:** http://localhost:9000/dashboard/

---

## Documentation

| Guide | What's Inside |
|-------|---------------|
| **[Setup](docs/setup.md)** | Prerequisites, local manifests, and cluster setup order |
| **[Running Locally](docs/running.md)** | Launcher, Master URL List, secret rotation, and Docker restart tips |
| **[Hosted Sites & Webhooks](docs/sites.md)** | All 5 sites, URLs, tag prefixes, stacks, and GitHub webhook IDs |
| **[Architecture & AKS Comparison](docs/architecture.md)** | Diagrams, ADO comparison, approvals, Freight retention, and AKS mapping |
| **[Security & Secrets](docs/security.md)** | Trivy CVE gating, Infisical Cloud + ESO flow, cert-manager TLS, `NetworkPolicy`, Dependabot |
| **[Custom Argo CD Pipelines Dashboard](docs/pipelines-dashboard.md)** | Kargo-style Pipelines view (`/env-matrix`), `Health` / `Sync` / `Operation` tables, Light/Dark switcher, `Secrets Status` & `Release & Security` tabs, and screenshots |
| **[Argo CD Extension Setup](deployment/local/argocd-extensions/README.md)** | Submodule pinning (`v2.0.0`), ConfigMap updates, Helm values & Rollouts ext |
| **[Adding a New Site](docs/adding-a-site.md)** | Manual guide + [`add-sandbox-site`](.agents/skills/add-sandbox-site/SKILL.md) skill |
| **[5-Minute Live Demo](docs/demo.md)** | Step-by-step demo script and UI screenshots |
| **[Multi-Repo Split](docs/multi-repo.md)** | Scaling beyond one repo: App Repos vs Platform Repo, OCI charts, and where `values-*.yaml` live |
| **[Azure Bicep (`deployment/infra/`)](deployment/infra/README.md)** | Bicep templates for AKS, ACR, Key Vaults, Workload Identity, and Helm bootstrap |
| **[Tools & Links](docs/links.md)** | Official documentation links for every tool used |

---

## Repository Structure

```text
KubernetesSandbox/
├── .agents/skills/add-sandbox-site/  # Reusable agent skill to onboard new repos
├── .github/                          # dependabot.yml + shared CI template & 5 site workflows
├── deployment/
│   ├── common/                       # Shared Helm chart (web-app) + Kargo ClusterPromotionTask
│   ├── sites/                        # Per-site values, ApplicationSet, Kargo pipeline & smoke test
│   ├── infra/                        # Azure Bicep templates & AKS bootstrap
│   └── local/                        # kind, Argo CD values & UI extensions, cert-manager, webhook routes
├── docker/                           # Per-site Dockerfiles & runtime env-badge wrappers
├── scripts/                          # setup-local.ps1, start.ps1, status.ps1, rotate-shared-key.ps1
├── docs/                             # Modular guides and UI screenshots
└── sites/                            # Read-only Git submodules (zero upstream changes)
```

---

## License

[MIT](LICENSE) © Gareth Wright
