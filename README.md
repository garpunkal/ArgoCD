# KubernetesSandbox
## `garpunkal.dev` (`qa` / `uat` / `prod`)

Local AKS-style GitOps platform deploying **`garpunkal.dev`** across three environments (`qa`, `uat`, `prod`) with full CI/CD, progressive promotion, Ingress routing, and automated zero-downtime secret rotation.

> **Mental model in one line:** **CI builds → Kargo promotes → Argo CD deploys.**
> - **GitHub Actions (CI):** Builds the Astro site (`site/`) + multi-arch Docker image and pushes to **GHCR** — zero cluster credentials, zero Git commits.
> - **Kargo (Promotion / Release):** Watches **GHCR** for new images (GitHub webhook + `1m` polling fallback). Auto-promotes **`qa`**, keeps **`uat`** and **`prod`** manual — promoting updates `values-<env>.yaml` in Git and pokes Argo CD.
> - **Argo CD (Sync / Deployment):** Watches **Git** (GitHub webhook + `30s` polling fallback) and keeps Kubernetes matching the Helm chart + `values-<env>.yaml` continuously — rolling out pods, detecting drift, self-healing, and keeping rollback history (`revisionHistoryLimit: 3`).
> - **ESO + Stakater Reloader (Secrets):** Syncs keys from Vault (or **Azure Key Vault** on AKS) and automatically triggers zero-downtime rolling restarts when a key rotates.

---

## Master URL List

| Service | URL | Login / Notes |
|---------|-----|---------------|
| **QA (via Traefik)** | http://qa.localhost:8000 | 2 replicas (auto-promoted by Kargo) |
| **UAT (via Traefik)** | http://uat.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **PROD (via Traefik)** | http://prod.localhost:8000 | 2 replicas (manual promote in Kargo) |
| **Shared Key API (JSON)** | http://api.localhost:8000 | Reads the shared `secret/shared/api` key |
| **Argo CD UI** | https://localhost:8080 | `admin` / initial secret password |
| **Kargo UI** | http://localhost:8088 | `admin` / `admin` (`qa → uat → prod` pipeline) |
| **Traefik Dashboard** | http://localhost:9000/dashboard/ | HTTP Routers & Services |
| **GitHub Repo** | https://github.com/garpunkal/KubernetesSandbox | Site + Helm chart + `ApplicationSet` + CI |
| **GitHub Actions CI** | https://github.com/garpunkal/KubernetesSandbox/actions | Pure CI image builder (`v1.0.<run>` / `ab-1234-<run>`) |
| **GitHub Tags** | https://github.com/garpunkal/KubernetesSandbox/tags | 1-to-1 Git tag matching every image version |
| **GHCR Package** | https://github.com/users/garpunkal/packages/container/package/garpunkal-web | `ghcr.io/garpunkal/garpunkal-web` |

### Start All Local UIs (One Command)
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-uis.ps1
```
*(Prints all URLs + your Argo CD password, forwards Argo CD, Kargo, and Traefik, starts `ngrok` to tunnel webhooks, auto-updates both GitHub webhook URLs via `gh`, and stops everything cleanly on `Ctrl+C`.)*

---

## Local Setup (From Scratch)

**Prerequisites:** Docker Desktop, `kind`, `kubectl`, `helm` *(optional: `ngrok` + `gh` for live GitHub webhooks)*.

```powershell
# 1. Clone the repo
git clone https://github.com/garpunkal/KubernetesSandbox.git
cd KubernetesSandbox

# 2. Create the 3-node kind cluster, install controllers, seed Vault, and apply all manifests
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1

# 3. Start Argo CD, Kargo, Traefik, apps, and optional ngrok webhook tunnel
powershell -ExecutionPolicy Bypass -File .\scripts\start-uis.ps1
```

> **Forking this repo?** Update the repo/image references (`garpunkal/KubernetesSandbox` and `ghcr.io/garpunkal/garpunkal-web`) in `deployment/argocd/applicationset.yaml`, `deployment/kargo/kargo-pipeline.yaml`, `deployment/helm/garpunkal-web/values-*.yaml`, `.github/workflows/build-and-deploy.yml`, and the webhook IDs in `scripts/start-uis.ps1` (if using webhooks). You'll also need a Kargo Git push credential `Secret` in namespace `garpunkal-web` so Kargo can commit promotions back to your fork.
>
> **Note:** Local dev Kargo's password hash in `setup-local.ps1` is a placeholder — pass `-KargoAdminPasswordHash "<bcrypt-hash>"` to set your own login password (generate with `htpasswd -nbBC 10 "" "admin" | cut -d: -f2`).

> **Note after restarting Docker Desktop:** Local dev HashiCorp Vault runs **in memory**, so restarting Docker wipes its seeded keys (`ExternalSecret`s show `SecretSyncedError` until re-seeded). Re-run `.\scripts\rotate-secret.ps1 -Env all` and `.\scripts\rotate-shared-key.ps1` to restore them. *(Real **Azure Key Vault** persists permanently.)*

---

## Screenshots

### Argo CD (`garpunkal-prod` Resource Tree)
![Argo CD prod tree view](docs/screenshots/argocd-prod-v2.png)

### Kargo (`garpunkal-web` Promotion Pipeline)
![Kargo pipeline view](docs/screenshots/kargo-pipeline-v2.png)

---

## Repository Structure

```text
KubernetesSandbox/
├── .github/workflows/
│   └── build-and-deploy.yml       # Pure CI: builds site/ + multi-arch Docker image -> GHCR
├── deployment/
│   ├── argocd/
│   │   └── applicationset.yaml    # Generates garpunkal-qa, garpunkal-uat, garpunkal-prod
│   ├── helm/garpunkal-web/
│   │   ├── Chart.yaml
│   │   ├── values.yaml            # Shared defaults (revisionHistoryLimit: 3, ESO 10s demo interval)
│   │   ├── values-qa.yaml         # QA overrides (amber, 2 replicas, secret/garpunkal/qa)
│   │   ├── values-uat.yaml        # UAT overrides (blue, 2 replicas, secret/garpunkal/uat)
│   │   ├── values-prod.yaml       # PROD overrides (green, 2 replicas, secret/garpunkal/prod)
│   │   └── templates/             # Deployment, Service, SecretStore, ExternalSecret, Vault token
│   ├── infra/
│   │   ├── main.bicep             # Azure Bicep: AKS (Workload Identity), ACR, 4 Key Vaults, RBAC
│   │   ├── main.bicepparam        # Default parameters (uksouth, 2 worker nodes)
│   │   ├── bootstrap-cluster.ps1  # Installs cert-manager, Argo CD, Kargo, ESO, Reloader, Traefik
│   │   ├── azurekv-secretstores.yaml  # Drop-in Azure Key Vault ClusterSecretStores (Workload Identity)
│   │   └── README.md              # Azure deployment walkthrough
│   ├── kargo/
│   │   └── kargo-pipeline.yaml    # Kargo Project, ProjectConfig (qa auto-promote + webhook), Warehouse, Stages
│   └── local/
│       ├── kind-config.yaml       # 3-node kind cluster config (1 control-plane + 2 workers)
│       ├── argocd-values.yaml     # Local Argo CD Helm values (timeout.reconciliation: 30s)
│       ├── ingress-routes.yaml    # Traefik Ingress routes for qa/uat/prod.localhost
│       ├── shared-api.yaml        # Companion API sharing secret/shared/api (api.localhost)
│       ├── vault.yaml             # Local dev HashiCorp Vault (in-memory stand-in for Azure Key Vault)
│       └── webhook-routes.yaml    # Traefik IngressRoutes for Argo CD & Kargo webhooks (via ngrok)
├── docker/
│   ├── Dockerfile                 # Serves built site via nginx:alpine
│   ├── entrypoint.sh              # Injects runtime info badge (env, tag, image, node, pod, secrets)
│   └── message.txt                # Optional banner text shown on the info badge
├── scripts/
│   ├── setup-local.ps1            # Bootstraps kind, controllers, Vault (seeded), and all manifests
│   ├── start-uis.ps1              # Starts UI port-forwards, ngrok tunnel, and updates GitHub webhook URLs
│   ├── rotate-secret.ps1          # Rotate qa, uat, prod, or all env secrets in local Vault
│   └── rotate-shared-key.ps1      # Rotate the single shared key across all 4 apps
├── docs/screenshots/              # Argo CD & Kargo UI screenshots (*-v2.png)
└── site/                          # Astro source for garpunkal.dev
```

---

## 5-Minute Live Demo Script

### 1. Show the Running Apps (via Traefik)
Open **QA** (`http://qa.localhost:8000`), **UAT** (`http://uat.localhost:8000`), **PROD** (`http://prod.localhost:8000`), and **Shared API** (`http://api.localhost:8000`).

Point out the floating **info badge** (bottom-right):
- Environment pill, image tag, and namespace
- **Image:** full `repository:tag`
- **Node & Pod (IP):** proves load balancing across worker nodes
- **Started:** UTC pod start time (updates on rollout/rotation)
- **Env Secret:** unique per environment (`qa`, `uat`, `prod`)
- **Shared Key (web / api):** live comparison against `http://api.localhost:8000` with green **`(MATCH)`**

### 2. Show CI → Kargo → Argo CD End-to-End
1. Edit a file in `site/` (or `docker/message.txt`) and push to `main`.
2. **GitHub Actions** runs `npm ci && npx astro build`, builds the multi-arch image (`linux/amd64,linux/arm64`) with OCI commit metadata labels, pushes **`ghcr.io/garpunkal/garpunkal-web:v1.0.<run>`** (or `ab-1234-<run>` if your commit includes a ticket ID), and creates a matching **Git tag** at `https://github.com/garpunkal/KubernetesSandbox/tags`.
3. **Kargo** (`http://localhost:8088`) discovers the new image as Freight and **auto-promotes `qa`** (updating `values-qa.yaml` in Git and poking Argo CD).
4. Click **Promote** on **`uat`**, then **`prod`** in Kargo — zero rebuild, exact same image digest!

### 3. Show GitOps & Drift Healing (Argo CD)
Open **https://localhost:8080** to show the resource tree, **`Synced` / `Healthy`** status, and ReplicaSet rollback history (`revisionHistoryLimit: 3`).
- *Drift demo:* run `kubectl scale deployment garpunkal-prod -n garpunkal-prod --replicas=6` and watch Argo CD automatically revert it back to `2`.

### 4. Demo Zero-Downtime Secret Rotation (All 4 Apps)
Keep a browser tab open and run:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1 -Value "demo-live-999"
```
Within ~10s, **ESO** updates the Kubernetes `Secret` in all 4 namespaces and **Stakater Reloader** triggers rolling restarts (`maxUnavailable: 0`, `preStop: sleep 5`) across `shared-api`, `garpunkal-qa`, `garpunkal-uat`, and `garpunkal-prod`. The badge flips **`(SYNCING)` → `(MATCH)`** with zero dropped requests through Traefik.

To rotate a single environment's secret instead:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env qa -Value "new-qa-key-99"
```

### 5. Show Ingress Routing (Traefik)
Open **http://localhost:9000/dashboard/#/http/routers** to show live host-based routing for `qa.localhost`, `uat.localhost`, `prod.localhost`, and `api.localhost`.

---

## Why Argo CD & Kargo Over Azure DevOps Pipelines?

In real AKS teams, **you still use Azure DevOps (or GitHub Actions) for CI**, and **Argo CD + Kargo replace the CD / Release half**:

| Area | Azure DevOps Pipelines (Push) | Argo CD + Kargo (Pull / GitOps) |
|------|-------------------------------|----------------------------------|
| **Drift Detection** | Runs `helm upgrade` *once*; silent drift if someone edits the cluster manually | Watches Git continuously, flags **`OutOfSync`**, and **self-heals** automatically |
| **Cluster Security** | CI runner needs deploy / `cluster-admin` creds into every AKS cluster | Argo CD runs *inside* AKS and pulls from Git **read-only** |
| **Live Visibility** | Pass/fail text log at deploy time | Live tree of Pods, ReplicaSets, Secrets, Ingress, diffs, and health |
| **Promotions** | State lives inside ADO's release database | **Kargo** models `qa → uat → prod` visually and writes every promotion as a **Git commit** |
| **Speed / Queues** | Waits for ADO agent + auth + Helm run per environment | Kargo updates 1 line in Git; Argo CD (already in-cluster) rolls out almost instantly |
| **When to use** | Simple enough for 1 small cluster, 1–2 apps, tiny team | Pays off with multiple envs, multiple apps/clusters, and audit/compliance needs |

> **Rule of thumb:** Keep **Azure DevOps / GitHub Actions** purely to test, scan (e.g. Trivy), build, and push images to **ACR** (or GHCR). Let **Kargo + Argo CD** own promotions and deployments inside AKS.

---

## Adding Approvals to Kargo Promotions & Config Changes

- **Manual Promote gate (active):** `qa` auto-promotes via `ProjectConfig`; `uat` and `prod` wait for a click in Kargo.
- **RBAC per Stage:** With **Microsoft Entra ID** SSO, devs can promote `qa`/`uat` while only leads can promote `prod`.
- **PR-based approvals:** Lock `main` with branch protection + Required Reviewers (for replica/config edits), or use `git-open-pr` → `git-wait-for-pr` in Kargo's `promotionTemplate` for `prod`.
- **Verification gates:** Attach **Argo Rollouts `AnalysisTemplate`s** (smoke tests, health checks, or metric queries) so Freight can't be promoted until checks pass.
- **Sync Windows:** Restrict `prod` syncs to business hours (e.g. Mon–Thu 9–5) in Argo CD.

---

## How This Maps to Azure / AKS

| Local Sandbox | Real Azure / AKS |
|---------------|------------------|
| `kind` (3 nodes) | AKS cluster |
| `ghcr.io/garpunkal/garpunkal-web` | Azure Container Registry (ACR) |
| HashiCorp Vault (dev) | Azure Key Vault |
| `vault-token` Secret | Azure Workload Identity |
| `ExternalSecret` (`vault`, `10s` demo) | `ExternalSecret` (`azurekv`, typically `1m`–`1h` in prod) |
| Stakater Reloader | Stakater Reloader *(same — optional for apps using Key Vault SDK directly)* |
| Traefik Ingress | Traefik / NGINX / App Gateway for Containers |
| Argo CD `ApplicationSet` + Kargo | Argo CD `ApplicationSet` + Kargo *(Entra ID SSO + group RBAC)* |

---

## Tools & Documentation Links

### Core GitOps & Cluster
- **Kubernetes:** https://kubernetes.io/docs/
- **kind (local K8s in Docker):** https://kind.sigs.k8s.io/
- **Docker:** https://docs.docker.com/
- **Helm:** https://helm.sh/docs/
- **Argo CD:** https://argo-cd.readthedocs.io/
- **Kargo:** https://docs.kargo.io/
- **cert-manager:** https://cert-manager.io/docs/
- **Traefik:** https://doc.traefik.io/traefik/

### Secrets & Rotation
- **External Secrets Operator (ESO):** https://external-secrets.io/latest/
- **Stakater Reloader:** https://github.com/stakater/Reloader
- **HashiCorp Vault:** https://developer.hashicorp.com/vault/docs

### CI/CD & App
- **GitHub Actions:** https://docs.github.com/en/actions
- **GitHub Container Registry (GHCR):** https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
- **Astro (`garpunkal.dev`):** https://docs.astro.build/
- **Trivy (container scanning):** https://trivy.dev/

### Azure / AKS Equivalents
- **Azure Bicep:** https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/
- **Azure Kubernetes Service (AKS):** https://learn.microsoft.com/en-us/azure/aks/
- **Azure Container Registry (ACR):** https://learn.microsoft.com/en-us/azure/container-registry/
- **Azure Key Vault:** https://learn.microsoft.com/en-us/azure/key-vault/
- **Azure Workload Identity:** https://learn.microsoft.com/en-us/azure/aks/workload-identity-overview
- **Microsoft Entra ID:** https://learn.microsoft.com/en-us/entra/identity/
