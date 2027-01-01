# KubernetesSandbox

`garpunkal.dev` · `wall-astro` · `videoposter` · `textreveal` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform hosting **four separate websites** from read-only Git submodules — with shared CI/CD templates, webhook-driven Kargo promotions, Traefik Ingress with cert-manager TLS, `NetworkPolicy`, and persistent secrets via **Infisical Cloud + External Secrets Operator**.

> **Mental model in one line:** **CI builds → Kargo promotes → Argo CD deploys.**
> - **GitHub Actions (CI):** Per-site workflows call one shared template (`_build-and-push-template.yml`) to build multi-arch Docker images (`linux/amd64,linux/arm64`), scan with **Trivy** (`CRITICAL`/`HIGH` CVEs **block** CI), push to **GHCR**, and tag the Git commit.
> - **Kargo (Promotion / Release):** Separate Kargo projects watch **GHCR** via instant **GitHub webhooks**. Auto-promote **`qa`**, run an **`http-smoke-test` `AnalysisTemplate`**, and keep **`uat`** / **`prod`** manual — promoting uses the shared **`ClusterPromotionTask/promote-site`** to update `values-<env>.yaml` in Git and poke Argo CD.
> - **Argo CD (Sync / Deployment):** Watches **Git** (via webhook, with `30s` polling fallback) and deploys every site from one shared Helm chart (`deployment/common/helm/web-app/`).
> - **Infisical Cloud + ESO + Reloader (Secrets):**
>   1. `SecretStore/infisical` connects to **Infisical Cloud** (free tier; **Azure Key Vault** on AKS) using the local-only `infisical-auth` Secret created from gitignored `.env.local`.
>   2. `ExternalSecret` pulls secrets every `10s` into the pod's Kubernetes `Secret` in place (`SHARED_KEY` shared across all 3 sites, plus `WALLHAVEN_API_KEY` / `PIXABAY_API_KEY` on `wall-astro`).
>   3. **Stakater Reloader** detects changes and triggers zero-downtime rolling restarts (`preStop: sleep 3` + `minReadySeconds: 5`).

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

## Hosted Sites & UIs

| Site / Service | QA | UAT | PROD | Notes |
|----------------|----|-----|------|-------|
| **`garpunkal.dev`** | http://garpunkal-qa.localhost:8000 | http://garpunkal-uat.localhost:8000 | http://garpunkal-prod.localhost:8000 | Static Astro (`nginx:alpine`), 2 replicas/env |
| **`wall-astro`** | http://wall-qa.localhost:8000 | http://wall-uat.localhost:8000 | http://wall-prod.localhost:8000 | Astro 7 SSR (`node:22-slim`), 2 replicas/env |
| **`videoposter`** | http://videoposter-qa.localhost:8000 | http://videoposter-uat.localhost:8000 | http://videoposter-prod.localhost:8000 | Static Vite (`nginx:alpine`), 2 replicas/env |
| **`textreveal`** | http://textreveal-qa.localhost:8000 | http://textreveal-uat.localhost:8000 | http://textreveal-prod.localhost:8000 | Static Vite (`nginx:alpine`), 2 replicas/env |
| **Argo CD UI** | https://localhost:8080 | — | — | `admin` / `admin` *(local sandbox only)* |
| **Kargo UI** | http://localhost:8088 | — | — | `admin` / `admin` *(local sandbox only)* |
| **Traefik Dashboard** | http://localhost:9000/dashboard/ | — | — | HTTP/HTTPS routers (`:8000` / `:8443`) |

*(All site Ingresses also receive automatic **cert-manager** TLS certs served on `https://<host>:8443`. Use Microsoft Entra ID SSO on AKS.)*

---

## Quick Start

```powershell
# 1. (First time only) Copy .env.local.example -> .env.local and add your Infisical Cloud keys
Copy-Item .env.local.example .env.local

# 2. (Fresh clone only) Bootstrap 3-node kind cluster + all 7 Helm controllers + all 4 sites
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1

# 3. Start port-forwards (Argo CD, Kargo, Traefik 8000/8443/9000), hidden ngrok tunnel,
#    refresh infisical-auth Secrets, and update all 5 GitHub webhooks
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1

# 4. Rotate SHARED_KEY in Infisical Cloud across all 12 app instances (zero downtime)
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1 -Value "demo-live-999"
```

---

## Security Highlights

- **Trivy CVE gating:** `_build-and-push-template.yml` fails CI (`exit-code: "1"`) on fixable `CRITICAL`/`HIGH` vulnerabilities (`nginx:alpine` images run `apk upgrade --no-cache` at build time).
- **TLS everywhere:** `deployment/local/cluster-issuer.yaml` runs a local `cert-manager` CA (`local-ca-issuer`) issuing TLS certs for every Ingress host (swap for Let's Encrypt on AKS).
- **Kubernetes `NetworkPolicy`:** Default-deny ingress/egress in the shared Helm chart (enforced strictly on AKS with Azure CNI/Calico/Cilium).
- **GitHub protections:** **Secret Scanning**, **Push Protection**, and weekly **Dependabot** PRs (`github-actions`, `docker/garpunkal`, `docker/wall-astro`) are enabled.
- **Zero secrets in Git:** `.env.local` is gitignored; `infisical-auth`, `github-creds`, and `kargo-github-webhook-secret` exist only in the cluster.
- **Adding a site safely:** Upstream site repos remain read-only Git submodules — env badges and `/shared-key.json` are injected purely at the Docker layer.

---

## Adding Another Site (Agent Skill)

This repo includes the reusable **[`add-sandbox-site`](.agents/skills/add-sandbox-site/SKILL.md)** skill. To onboard another GitHub repo using the exact same shared templates, webhooks, Infisical Cloud secrets, TLS, and `NetworkPolicy`, ask:

```text
add https://github.com/<owner>/<repo> using add-sandbox-site
```

Prefer doing it manually? Follow **[docs/adding-a-site.md](docs/adding-a-site.md)**.

---

## Argo CD Custom UI & Theme

Themed with the [`garpunkal.dev/colours`](https://garpunkal.dev/colours) palette and extended with zero-build React plugins (see [deployment/local/argocd-extensions/README.md](deployment/local/argocd-extensions/README.md)):
- **Environments Matrix (`/env-matrix`):** sidebar page showing all sites × `QA`/`UAT`/`PROD` with search/filter, live `SHARED_KEY` check, one-click Sync (with `PROD` confirmation), and `:8000` links.
- **`Secrets Status` tab** on every `ExternalSecret` (Infisical Cloud sync state & key names, values hidden).
- **`Release & Security` tab** on every `Application` (running image, tag, Trivy status, GHCR/Git/CI/Kargo links).
- **Official Argo Rollouts extension (`v0.4.5`)** + **status-colored left borders** on Application cards.

---

## Documentation

| Guide | What's Inside |
|-------|---------------|
| **[Adding a New Site](docs/adding-a-site.md)** | Step-by-step manual guide using the shared templates |
| **[Setup](docs/setup.md)** | Prerequisites, local manifests, and cluster setup order |
| **[Running Locally](docs/running.md)** | One-command launcher, Master URL List, Infisical secret rotation, and Docker restart tips |
| **[5-Minute Live Demo](docs/demo.md)** | Step-by-step demo script and UI screenshots |
| **[Architecture & AKS Comparison](docs/architecture.md)** | Diagrams, ADO comparison, approvals, Freight retention, canary rollouts, and AKS mapping |
| **[Tools & Links](docs/links.md)** | Official documentation links for every tool used |
| **[Azure Bicep (`deployment/infra/`)](deployment/infra/README.md)** | Bicep templates for AKS, ACR, Key Vaults, Workload Identity, and Helm bootstrap |

---

## Repository Structure

```text
KubernetesSandbox/
├── .agents/skills/add-sandbox-site/  # Reusable skill for onboarding new site repos
├── .github/
│   ├── dependabot.yml                # Weekly updates for Actions & Docker base images
│   └── workflows/
│       ├── _build-and-push-template.yml  # Reusable CI template (build, multi-arch GHCR, Trivy, tag)
│       ├── build-garpunkal-dev.yml       # garpunkal.dev -> calls template (gp-v1.0.x)
│       ├── build-wall-astro.yml          # wall-astro -> calls template (wall-v1.0.x)
│       ├── build-videoposter.yml         # videoposter -> calls template (vp-v1.0.x)
│       └── build-textreveal.yml          # textreveal -> calls template (tr-v1.0.x)
├── deployment/
│   ├── common/                       # Shared templates used by all sites
│   │   ├── helm/web-app/             # Shared Helm chart (Deployment, Rollout, Service, Ingress+TLS, NetworkPolicy, ESO)
│   │   └── kargo/promote-site.yaml   # Shared Kargo ClusterPromotionTask
│   ├── sites/                        # Per-site values, Argo CD ApplicationSet, Kargo pipeline & smoke test
│   │   ├── garpunkal/
│   │   ├── wall-astro/
│   │   ├── videoposter/
│   │   └── textreveal/
│   ├── infra/                        # Azure Bicep templates, AKS bootstrap script, Key Vault SecretStores
│   └── local/                        # kind config, Argo CD values & UI extensions, cert-manager ClusterIssuer, webhook routes
│       └── argocd-extensions/        # Environments Matrix + Secrets Status + Release & Security tabs
├── docker/                           # Per-site Dockerfiles & runtime env-badge wrappers
│   ├── garpunkal/                    # nginx:alpine Dockerfile, entrypoint.sh, message.txt
│   ├── wall-astro/                   # node:22-slim multi-stage Dockerfile + badge-proxy.mjs
│   ├── videoposter/                  # Vite -> nginx:alpine Dockerfile + entrypoint.sh
│   └── textreveal/                   # Vite -> nginx:alpine Dockerfile + entrypoint.sh
├── scripts/
│   ├── setup-local.ps1               # One-command full local kind bootstrap
│   ├── start.ps1                     # Port-forwards, hidden ngrok tunnel, infisical-auth & 5 webhook syncs
│   └── rotate-shared-key.ps1         # Rotate SHARED_KEY in Infisical Cloud across all 12 app instances
├── docs/                             # Modular guides and UI screenshots
└── sites/                            # Read-only Git submodules (zero upstream changes)
    ├── garpunkal/                    # -> github.com/garpunkal/garpunkal.dev
    ├── wall-astro/                   # -> github.com/garpunkal/wall-astro
    ├── videoposter/                  # -> github.com/garpunkal/VideoPoster
    └── textreveal/                   # -> github.com/garpunkal/TextReveal
```

---

## License

[MIT](LICENSE) © Gareth Wright
