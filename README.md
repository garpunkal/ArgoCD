# KubernetesSandbox

`garpunkal.dev` + `wall-astro` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform deploying two separate websites — **`garpunkal.dev`** (static Astro) and **`wall-astro`** (Astro 7 SSR Node.js) — across three environments (`qa`, `uat`, `prod`) with pure CI/CD, progressive promotion, Traefik Ingress, and automated zero-downtime secret rotation.

> **Mental model in one line:** **CI builds → Kargo promotes → Argo CD deploys.**
> - **GitHub Actions (CI):** Separate workflows build the `sites/garpunkal/` and `sites/wall-astro/` submodules into multi-arch Docker images, scan with **Trivy**, push to **GHCR**, and tag the Git commit (`v1.0.<run>` for `garpunkal.dev`, `wall-v1.0.<run>` for `wall-astro`).
> - **Kargo (Promotion / Release):** Separate Kargo projects watch **GHCR** for new images. Auto-promote **`qa`**, run an **`http-smoke-test` `AnalysisTemplate`**, and keep **`uat`** / **`prod`** manual — promoting updates `values-<env>.yaml` in Git and pokes Argo CD.
> - **Argo CD (Sync / Deployment):** Watches **Git** (via webhooks, with `30s` polling fallback locally) and keeps Kubernetes matching `garpunkal-web` (`qa`/`uat`/`prod`) and `wall-astro` (`qa`/`uat`/`prod`) continuously.
> - **ESO + Stakater Reloader (Secrets):** Syncs persistent secrets from **Infisical Cloud** (free tier; **Azure Key Vault** on AKS) and triggers zero-downtime rolling restarts (`preStop` + `minReadySeconds`).
> - **Security:** Trivy blocks `CRITICAL`/`HIGH` CVEs in CI, **cert-manager** issues TLS certs for every Ingress (`https://*:8443`), **`NetworkPolicy`** enforces default-deny traffic, and GitHub **Secret Scanning + Push Protection + Dependabot** are enabled.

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
| **[Adding a New Site](docs/adding-a-site.md)** | Step-by-step guide to onboard another website using the shared templates |
| **[Azure Bicep (`infra/`)](infra/README.md)** | Bicep templates for AKS, ACR, 4 Key Vaults, Workload Identity, and Helm bootstrap |

---

## Quick Start

```powershell
# Ensure dev Vault auto-seeder is applied & start Argo CD, Kargo, and Traefik port-forwards
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Key URLs:
- **`garpunkal.dev` (QA / UAT / PROD):** http://garpunkal-qa.localhost:8000 · http://garpunkal-uat.localhost:8000 · http://garpunkal-prod.localhost:8000 *(HTTPS via cert-manager on `:8443`)*
- **`wall-astro` (QA / UAT / PROD):** http://wall-qa.localhost:8000 · http://wall-uat.localhost:8000 · http://wall-prod.localhost:8000 *(HTTPS via cert-manager on `:8443`)*
- **`videoposter` (QA / UAT / PROD):** http://videoposter-qa.localhost:8000 · http://videoposter-uat.localhost:8000 · http://videoposter-prod.localhost:8000 *(HTTPS via cert-manager on `:8443`)*
- **Argo CD:** https://localhost:8080 (`admin` / `admin`) · **Kargo:** http://localhost:8088 (`admin` / `admin`) · **Traefik:** http://localhost:9000/dashboard/
- **Secrets (Infisical Cloud + ESO):**
  1. `SecretStore/infisical` connects to **Infisical Cloud** using the local-only `infisical-auth` Secret (created from gitignored [.env.local.example](.env.local.example) → `.env.local` by `scripts/start.ps1`).
  2. `ExternalSecret` pulls the keys every `10s` into the pod's Kubernetes `Secret` (`garpunkal-secret` / `wall-astro-secret`) in place.
  3. **Stakater Reloader** detects changes and triggers a zero-downtime rolling restart. Rotate `SHARED_KEY` across all 6 apps with `.\scripts\rotate-shared-key.ps1 -Value "demo-live-999"`.

*(Local sandbox credentials only — use Microsoft Entra ID SSO on AKS.)*

---

## Repository Structure

```text
KubernetesSandbox/
├── .github/workflows/
│   ├── _build-and-push-template.yml  # Reusable CI template (submodule checkout, build, multi-arch GHCR, Trivy, tag)
│   ├── build-garpunkal-dev.yml       # garpunkal.dev -> calls reusable template (v1.0.x tag)
│   └── build-wall-astro.yml          # wall-astro -> calls reusable template (wall-v1.0.x tag)
├── deployment/
│   ├── common/                       # Shared templates used by all sites
│   │   ├── helm/
│   │   │   └── web-app/              # Single shared Helm chart (Deployment, Rollout, Service, Ingress+TLS, NetworkPolicy, ESO)
│   │   └── kargo/
│   │       └── promote-site.yaml     # Shared Kargo ClusterPromotionTask (git-clone -> yaml-update -> push -> argocd-update)
│   ├── sites/                        # Site-specific values, Argo CD ApplicationSet, and Kargo pipeline
│   │   ├── garpunkal/                # values{,-qa,-uat,-prod}.yaml, argocd-applicationset.yaml, kargo-pipeline.yaml
│   │   └── wall-astro/               # values{,-qa,-uat,-prod}.yaml, argocd-applicationset.yaml, kargo-pipeline.yaml
│   ├── infra/                        # Azure Bicep templates, AKS bootstrap script, Key Vault SecretStores
│   └── local/                        # Local kind config, Argo CD values, cert-manager ClusterIssuer, webhook routes
├── docker/
│   ├── garpunkal/                    # nginx:alpine Dockerfile, entrypoint.sh, message.txt
│   └── wall-astro/                   # Multi-stage node:22-slim Dockerfile + badge-proxy.mjs
├── scripts/
│   ├── setup-local.ps1               # One-command full local kind bootstrap
│   ├── start.ps1                     # Starts all local UI & Traefik port-forwards + hidden ngrok tunnel
│   └── rotate-shared-key.ps1         # Rotate the single shared key across both sites
├── docs/                             # Modular guides and UI screenshots
└── sites/                            # Read-only Git submodules
    ├── garpunkal/                    # -> github.com/garpunkal/garpunkal.dev
    └── wall-astro/                   # -> github.com/garpunkal/wall-astro
```

---

## License

[MIT](LICENSE) © Gareth Wright
