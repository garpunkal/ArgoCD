# ArgoCD Sandbox — `garpunkal.dev` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform deploying **`garpunkal.dev`** with:
- **Argo CD `ApplicationSet`** (`argocd/applicationset.yaml`) managing `qa`, `uat`, and `prod`
- **Helm** (`helm/garpunkal-web/`) with per-environment value files (`values-qa.yaml`, `values-uat.yaml`, `values-prod.yaml`) and `revisionHistoryLimit: 3`
- **GitHub Actions CI → GHCR** (`.github/workflows/build-and-deploy.yml`) building multi-arch (`linux/amd64,linux/arm64`) Docker images and auto-bumping `values-qa.yaml` **only after the push succeeds**
- **External Secrets Operator (ESO) + HashiCorp Vault (dev)** syncing per-env secrets & a shared key (`secret/shared/api`) every `10s`
- **Stakater Reloader** automatically performing zero-downtime rolling restarts (`maxUnavailable: 0`) when secrets rotate
- **Traefik Ingress** (`qa.localhost:8000`, `uat.localhost:8000`, `prod.localhost:8000`, `api.localhost:8000`)
- **Prometheus + Grafana** scraping nodes, pods, and Traefik metrics

> **Mental model in one line:** **CI builds → Kargo promotes → Argo CD deploys.**
> - **GitHub Actions (CI):** Builds the multi-arch Docker image and pushes it to **GHCR** (or ACR).
> - **Kargo (Promotion / Release):** Watches for new images (Freight) and controls *when* each environment gets them (`qa → uat → prod`) — promoting updates `values-<env>.yaml` in Git and pokes Argo CD.
> - **Argo CD (Sync / Deployment):** Watches **Git** (Helm, Kustomize, or plain YAML) and keeps **Kubernetes matching Git continuously** — rolling out pods, detecting drift, self-healing, and keeping rollback history.

---

## Master URL List

| Service | URL | Login / Notes |
|---------|-----|---------------|
| **QA (via Traefik)** | http://qa.localhost:8000 | Auto-deployed by GitHub Actions CI → GHCR |
| **UAT (via Traefik)** | http://uat.localhost:8000 | 2 replicas (promoted via Kargo) |
| **PROD (via Traefik)** | http://prod.localhost:8000 | 4 replicas (promoted via Kargo) |
| **Shared Key API (JSON)** | http://api.localhost:8000 | Reads the same `secret/shared/api` key |
| **Argo CD UI** | https://localhost:8080 | `admin` / initial secret password |
| **Kargo UI** | http://localhost:8088 | `admin` / `admin` *(visual `qa → uat → prod` promotions)* |
| **Traefik Dashboard** | http://localhost:9000/dashboard/ | HTTP Routers & Services |
| **GitHub Repo** | https://github.com/garpunkal/ArgoCD | Helm chart + `ApplicationSet` + CI |
| **GitHub Actions CI** | https://github.com/garpunkal/ArgoCD/actions | Multi-arch Docker builds |
| **GHCR Package** | https://github.com/users/garpunkal/packages/container/package/garpunkal-web | `ghcr.io/garpunkal/garpunkal-web` |

---

## Screenshots

### Argo CD (`garpunkal-prod` Resource Tree)
![Argo CD prod tree view](docs/screenshots/argocd-prod.png)

### Kargo (`garpunkal-web` Promotion Pipeline)
![Kargo pipeline view](docs/screenshots/kargo-pipeline.png)

---

## 5-Minute Live Demo Script

### 1. Show the Apps (via Traefik)
Open:
- **QA:** http://qa.localhost:8000
- **UAT:** http://uat.localhost:8000
- **PROD:** http://prod.localhost:8000
- **Shared API:** http://api.localhost:8000

Point out the floating **info badge** (bottom-right) on each site:
- Environment pill + image tag + namespace
- **Image:** full `repository:tag`
- **Node & Pod (IP):** proves load balancing across worker nodes
- **Started:** UTC pod start time (changes on rollout!)
- **Env Secret:** unique per environment (`qa`, `uat`, `prod`)
- **Shared Key (web / api):** live comparison against `http://api.localhost:8000` with green **`(MATCH)`**

### 2. Show GitOps (Argo CD)
Open **https://localhost:8080** and show:
- All 3 apps generated from one **`ApplicationSet`** (`garpunkal-qa`, `garpunkal-uat`, `garpunkal-prod`)
- **`Synced` / `Healthy`** status and live resource graph
- ReplicaSet rollback history capped at **`revisionHistoryLimit: 3`**
- *Bonus drift demo:* run `kubectl scale deployment garpunkal-prod -n garpunkal-prod --replicas=6` and watch Argo CD automatically self-heal it back to `4`!

### 3. Show CI/CD (GitHub Actions → GHCR → Argo CD)
Open **https://github.com/garpunkal/ArgoCD/actions** and show:
- Pushing to `docker/**` builds a **multi-arch image** (`linux/amd64,linux/arm64`)
- Pushes to **`ghcr.io/garpunkal/garpunkal-web:sha-<short>`**
- **Only after the push succeeds**, the bot commits `image.tag` to `helm/garpunkal-web/values-qa.yaml` (with `[skip ci]`)
- Argo CD detects the commit and rolls out **QA only** (UAT & PROD stay untouched until promoted!)

### 4. Demo Live Zero-Downtime Secret Rotation (All 4 Apps)
Keep a browser tab open on QA/UAT/PROD and run:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1 -Value "demo-live-999"
```
Watch:
- Within ~10s, **ESO** updates the Kubernetes `Secret` in all 4 namespaces
- **Stakater Reloader** automatically triggers rolling restarts across `shared-api`, `garpunkal-qa`, `garpunkal-uat`, and `garpunkal-prod`
- The badge briefly flips to **`(SYNCING)`**, then back to green **`(MATCH)`** on **`demo-live-999`** with new pod names & timestamps — **zero dropped requests through Traefik!**

To rotate just one environment's secret instead:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env qa -Value "new-qa-key-99"
```

### 5. Show Observability (Traefik + Prometheus + Grafana)
- **Traefik Dashboard:** http://localhost:9000/dashboard/ → **HTTP Routers** (`qa.localhost`, `uat.localhost`, `prod.localhost`, `api.localhost`)
- **Grafana:** http://localhost:3000 (`admin` / `admin`) → **Dashboards** → **Kubernetes / Compute Resources / Namespace (Pods)** — show the rollout blip in CPU/RAM/pod count!
- **Prometheus:** http://localhost:9090 → **Status → Targets** (show `traefik` and all cluster targets **`UP`**)

---

## How This Maps to Azure / AKS

| Local Sandbox | Real Azure / AKS |
|---------------|------------------|
| `kind` (3 nodes) | AKS cluster |
| `ghcr.io/garpunkal/garpunkal-web` | Azure Container Registry (ACR) |
| HashiCorp Vault (dev) | Azure Key Vault |
| `vault-token` Secret | Azure Workload Identity |
| `ExternalSecret` (`vault`) | `ExternalSecret` (`azurekv`) |
| Stakater Reloader | Stakater Reloader *(same!)* |
| Traefik Ingress | Traefik / NGINX / App Gateway for Containers |
| Prometheus + Grafana | Azure Monitor / Managed Prometheus & Grafana |
| Argo CD `ApplicationSet` | Argo CD `ApplicationSet` *(same!)* |

---

## Why Argo CD & Kargo Over Azure DevOps Pipelines?

In real AKS teams, **you still use Azure DevOps (or GitHub Actions) for CI**, and **Argo CD + Kargo replace the CD / Release half**:

| Area | Azure DevOps Pipelines (Push) | Argo CD + Kargo (Pull / GitOps) |
|------|-------------------------------|----------------------------------|
| **Drift Detection** | Runs `helm upgrade` *once*; silent drift if someone edits the cluster manually | Watches Git continuously, flags **`OutOfSync`**, and **self-heals** automatically |
| **Cluster Security** | CI runner needs deploy/`cluster-admin` creds into every AKS cluster | Argo CD runs *inside* AKS and pulls from Git **read-only** |
| **Live Visibility** | Pass/fail text log at deploy time | Live tree of Pods, ReplicaSets, Secrets, Ingress, diffs, and health |
| **Promotions** | State lives inside ADO's release database | **Kargo** models `qa → uat → prod` visually and writes every promotion as a **Git commit** |
| **When to use** | Fine for 1 small cluster, 1–2 apps, tiny team | Pays off with multiple envs (`qa`/`uat`/`prod`), multiple apps/clusters, and audit/compliance needs |

> **Rule of thumb:** Keep **Azure DevOps** to build & push images to **ACR**, and let **Argo CD + Kargo** handle deploying, drift-healing, and promoting across AKS.

---

## Adding Approvals to Kargo Promotions

Kargo supports 4 approval patterns (which can be combined):

1. **Manual Promote gate (default):** Nothing promotes until a human clicks **Promote** in Kargo. Typical pattern: set `autoPromotionEnabled: true` on `qa` only, and keep `uat` and `prod` manual.
2. **RBAC per Stage (who can approve `prod`):** With SSO/OIDC (e.g. **Microsoft Entra ID**), developers can promote `qa`/`uat`, while only tech leads / release managers get RBAC permission to promote `prod`.
3. **PR-based approvals (audit trail):** Use `git-open-pr` → `git-wait-for-pr` in Kargo's `promotionTemplate` instead of pushing directly to `main`. Promoting `prod` opens a **GitHub Pull Request**, waits for Required Reviewers to approve & merge, and Argo CD rolls it out.
4. **Verification gates (automated checks):** Attach **Argo Rollouts `AnalysisTemplate`s** (smoke tests, HTTP health checks, or **Prometheus** error-rate queries) so Freight can't be promoted to `prod` until the previous stage passes verification.
