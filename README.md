# KubernetesSandbox

`garpunkal.dev` · `wall-astro` · `videoposter` · `textreveal` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform hosting **4 websites (12 app instances)** from read-only Git submodules — with shared CI/CD templates, webhook-driven Kargo promotions, Traefik Ingress + cert-manager TLS, `NetworkPolicy`, **Infisical Cloud + ESO**, and custom **Argo CD** UI extensions.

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
Copy-Item .env.local.example .env.local                          # Add Infisical Cloud keys (gitignored)
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1  # Fresh clone bootstrap (once)
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1        # Port-forwards, ngrok, secrets & 5 webhooks
```

- **Argo CD:** https://localhost:8080 (`admin` / `admin`) · **Kargo:** http://localhost:8088 (`admin` / `admin`) · **Traefik:** http://localhost:9000/dashboard/

---

## Documentation

| Guide | What's Inside |
|-------|---------------|
| **[Hosted Sites & Webhooks](docs/sites.md)** | All 4 sites, URLs, tag prefixes, stacks, and GitHub webhook IDs |
| **[Security & Secrets](docs/security.md)** | Trivy CVE gating, Infisical Cloud + ESO flow, cert-manager TLS, `NetworkPolicy`, Dependabot |
| **[Argo CD Custom UI & Pipelines](deployment/local/argocd-extensions/README.md)** | Kargo-style Pipelines view (`/env-matrix`), native `Light` / `Dark` switcher, `Secrets Status` & `Release & Security` tabs, Rollouts ext |
| **[Adding a New Site](docs/adding-a-site.md)** | Manual guide + [`add-sandbox-site`](.agents/skills/add-sandbox-site/SKILL.md) skill |
| **[Setup](docs/setup.md)** | Prerequisites, local manifests, and cluster setup order |
| **[Running Locally](docs/running.md)** | Launcher, Master URL List, secret rotation, and Docker restart tips |
| **[5-Minute Live Demo](docs/demo.md)** | Step-by-step demo script and UI screenshots |
| **[Architecture & AKS Comparison](docs/architecture.md)** | Diagrams, ADO comparison, approvals, Freight retention, and AKS mapping |
| **[Tools & Links](docs/links.md)** | Official documentation links for every tool used |
| **[Azure Bicep (`deployment/infra/`)](deployment/infra/README.md)** | Bicep templates for AKS, ACR, Key Vaults, Workload Identity, and Helm bootstrap |

---

## Repository Structure

```text
KubernetesSandbox/
├── .agents/skills/add-sandbox-site/  # Reusable agent skill to onboard new repos
├── .github/                          # dependabot.yml + shared CI template & 4 site workflows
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
