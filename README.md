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

## Custom Argo CD Pipelines Dashboard

A zero-build-step React extension ([extension.js](deployment/local/argocd-extensions/env-matrix/extension.js) — submoduled from [garpunkal/argocd-pipelines-extension](https://github.com/garpunkal/argocd-pipelines-extension) @ [`v1.0.0`](https://github.com/garpunkal/argocd-pipelines-extension/releases/tag/v1.0.0)) mounted directly into Argo CD with **zero extra pods or tokens**, pinned at the top of the left sidebar as **`Pipelines`** (`/env-matrix`):

- **Kargo-style stage pods (uniform `290px`, full-width left-aligned):**
  - Color-coded headers: `qa` green *(auto-promoted SVG bolt)*, `test` blue, `uat` purple, `prod` rose.
  - Header quick icons: **Promote truck** (deep-links straight to `http://localhost:8088/project/<site>/promote/freight/<hash>/stage/<env>` using the `kargo.akuity.io/freight` annotation written by `promote-site`), **Globe** (opens live site `http://<host>:8000/`), and **Resource Tree** (opens the Argo CD app view).
  - Live **progress spinner** (`Progressing` / `OutOfSync`) and red **`! Error` / `! Degraded`** header badges with hover details.
  - Centered `Sync ●` / `Healthy ♥` status row, version tag pill with **`-N`** drift badge, and relative **`Deployed <time> ago`** footer.
- **GitHub-style workstream diff:** compact **`+N` `-N`** badges under each pipeline title whenever stages run different build numbers.
- **Dynamic variable-stage pipelines:** renders only the configured stages per site (`garpunkal-web`: 3, `wall-astro`: 4 with `test`, `videoposter`: 2, `textreveal`: 1, `mask-animation`: 1).
- **Native `☀ Light` / `◐ Dark` switcher:** positioned first in the left sidebar — syncs Argo CD's built-in `view_preferences.theme` with the **Pipelines** dashboard (zero fragile CSS hacks).
- **View toggle (`Pipeline` | `Health` | `Sync` | `Operation`):** switch between the full stage-pod cards and three aligned tabular views (`Site | QA | TEST | UAT | PROD`) using Argo CD's exact Health, Sync, and Operation status legends (`healthy`, `progressing`, `suspended`, `degraded`, `missing`, `synced`, `outofsync`, `syncing`, `sync ok`, `sync error`, `sync failed`).
- **Extra tabs:** **`Secrets Status`** on every `ExternalSecret` (Infisical sync status, values hidden), **`Release & Security`** on every `Application`, plus the official **Argo Rollouts** extension (`v0.4.5`).

### Pipeline View (Stage Pods)

| Dark | Light |
|------|-------|
| ![Pipelines — Dark](docs/screenshots/pipelines-cards-dark.png) | ![Pipelines — Light](docs/screenshots/pipelines-cards-light.png) |

### Health / Sync / Operation Views (Tabular Status Pods)

| Dark | Light |
|------|-------|
| ![Pipelines Health Table — Dark](docs/screenshots/pipelines-compact-dark.png) | ![Pipelines Health Table — Light](docs/screenshots/pipelines-compact-light.png) |

### Extra Tabs & Sidebar Theme Switcher

| Secrets Status (`ExternalSecret`) | Release & Security (`Application`) |
|-----------------------------------|------------------------------------|
| ![Secrets Status Tab](docs/screenshots/argocd-secrets-status.png) | ![Release & Security Tab](docs/screenshots/argocd-release-security.png) |

**Sidebar `☀ Light` / `◐ Dark` switcher** (pinned above **`Pipelines`**):

![Sidebar Theme Switcher](docs/screenshots/argocd-theme-toggle.png)

See [deployment/local/argocd-extensions/README.md](deployment/local/argocd-extensions/README.md) for update instructions.

---

## Documentation

| Guide | What's Inside |
|-------|---------------|
| **[Hosted Sites & Webhooks](docs/sites.md)** | All 5 sites, URLs, tag prefixes, stacks, and GitHub webhook IDs |
| **[Security & Secrets](docs/security.md)** | Trivy CVE gating, Infisical Cloud + ESO flow, cert-manager TLS, `NetworkPolicy`, Dependabot |
| **[Argo CD Custom UI & Pipelines](deployment/local/argocd-extensions/README.md)** | Kargo-style Pipelines view (`/env-matrix`), native `Light` / `Dark` switcher, `Secrets Status` & `Release & Security` tabs, Rollouts ext |
| **[Adding a New Site](docs/adding-a-site.md)** | Manual guide + [`add-sandbox-site`](.agents/skills/add-sandbox-site/SKILL.md) skill |
| **[Setup](docs/setup.md)** | Prerequisites, local manifests, and cluster setup order |
| **[Running Locally](docs/running.md)** | Launcher, Master URL List, secret rotation, and Docker restart tips |
| **[5-Minute Live Demo](docs/demo.md)** | Step-by-step demo script and UI screenshots |
| **[Architecture & AKS Comparison](docs/architecture.md)** | Diagrams, ADO comparison, approvals, Freight retention, and AKS mapping |
| **[Multi-Repo Split](docs/multi-repo.md)** | Scaling beyond one repo: App Repos vs Platform Repo, OCI charts, and where `values-*.yaml` live |
| **[Tools & Links](docs/links.md)** | Official documentation links for every tool used |
| **[Azure Bicep (`deployment/infra/`)](deployment/infra/README.md)** | Bicep templates for AKS, ACR, Key Vaults, Workload Identity, and Helm bootstrap |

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
