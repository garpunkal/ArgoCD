# Architecture & AKS Comparison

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
