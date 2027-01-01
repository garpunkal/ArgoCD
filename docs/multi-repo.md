# Multi-Repo Split (Big Picture)

Right now `KubernetesSandbox` keeps all 5 sites together in one repo for easy local learning. If `garpunkal.dev`, `wall-astro`, `videoposter`, `textreveal`, and `mask-animation` later move to **their own Helm templates and deployment configs**, here is the cleanest real-world split.

```mermaid
flowchart TB
    subgraph Platform["garpunkal/platform-gitops (Ops / Platform)"]
        Chart["Shared Helm Chart<br/>oci://ghcr.io/garpunkal/charts/web-app"]
        Infra["AKS Bicep · Traefik · cert-manager · ESO"]
        Core["Argo CD AppProjects · Kargo ClusterPromotionTask"]
    end

    subgraph Apps["Individual App Repos (Devs)"]
        A1["garpunkal.dev<br/>src · Dockerfile · CI · helm/ or values-*.yaml"]
        A2["wall-astro<br/>src · Dockerfile · CI · helm/ or values-*.yaml"]
        A3["videoposter<br/>src · Dockerfile · CI · helm/ or values-*.yaml"]
    end

    Platform -->|"Argo CD + Kargo watch"| Apps
```

## What Lives Where

### 1. Individual App Repos (`garpunkal.dev`, `wall-astro`, `videoposter`, …)
- Application source code and `Dockerfile`
- CI workflow (build → Trivy CVE gate → push to GHCR → Git tag)
- Either an **app-specific Helm chart** (`helm/`) *or* just **`values-{qa,test,uat,prod}.yaml`** referencing a shared, version-pinned OCI chart
- **Never** contains cluster-wide add-ons, Traefik, cert-manager, RBAC, or other apps' configs

### 2. One Platform Repo (what `KubernetesSandbox` evolves into)
- Shared base Helm chart published as an **OCI Helm chart** in GHCR (e.g. `oci://ghcr.io/garpunkal/charts/web-app:1.x.x`) so apps upgrade on their own schedule
- Cluster add-ons (`argocd`, `kargo`, `traefik`, `cert-manager`, `external-secrets`, `reloader`)
- Shared Kargo `ClusterPromotionTask` (`promote-site`)
- One Argo CD **`AppProject`** per app/team (restricting `sourceRepos` and target namespaces)
- Cloud infrastructure (`deployment/infra/` Azure Bicep / Terraform)

---

## Where Should `values-{env}.yaml` Live?

| Approach | How It Works | Best For |
|----------|--------------|----------|
| **Inside each app repo** (`deploy/values-*.yaml`) | Kargo commits tag bumps back to that app repo (with `[skip ci]` or on a `deploy` branch) | Small teams, full service self-containment |
| **Separate `gitops-envs` repo** (`apps/<site>/values-*.yaml`) | App repos are **build-only**; Kargo only has write access to the env repo | Stronger security, PR-based `prod` approvals, easy cross-site diffs |

---

## What Already Works Multi-Repo in `KubernetesSandbox`
- **Argo CD `ApplicationSet`s:** each defines its own `repoURL`.
- **Kargo `promote-site`:** already takes `vars.gitRepo` per site.
- **Kargo `github-creds`:** scoped per Kargo Project namespace (each repo can use its own credentials).
- **Pipelines dashboard (`extension.js`):** auto-discovers every app from `/api/v1/applications` regardless of repo.
- **Shared cluster stack:** Helm chart, Traefik, cert-manager, `NetworkPolicy`, and Infisical/ESO are all repo-agnostic.

### 3 Small Spots to Generalize When Splitting Out
1. **`extension.js`:** derive the Git repo URL from `app.spec.sources[0].repoURL` and the GHCR owner/package from the image string (`ghcr.io/<owner>/<pkg>`) instead of hardcoded `REPO_URL` / `GHCR_PKG_BASE`.
2. **`scripts/start.ps1`:** loop over a list of repos when syncing ngrok webhook URLs instead of only `garpunkal/KubernetesSandbox`.
3. **Argo CD webhook:** add one `/api/webhook` per GitOps repo (Kargo webhooks are already isolated per Project).
