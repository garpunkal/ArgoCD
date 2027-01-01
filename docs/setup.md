# Setup

How the local `kind` sandbox is structured and how to deploy the equivalent stack to **Azure / AKS**.

## Clone This Repo (with `site/` Submodule)

`site/` is a Git submodule pointing to [`garpunkal/garpunkal.dev`](https://github.com/garpunkal/garpunkal.dev):

```powershell
git clone --recurse-submodules https://github.com/garpunkal/KubernetesSandbox.git

# Pull the latest commit from garpunkal.dev
git submodule update --remote site
```

## Local Prerequisites

- [Docker Desktop](https://docs.docker.com/) (running)
- [`kind`](https://kind.sigs.k8s.io/)
- [`helm`](https://helm.sh/docs/)
- `kubectl` (bundled with Docker Desktop)
- [GitHub CLI (`gh`)](https://cli.github.com/) *(optional, used to populate `github-creds` for Kargo)*

## Local Manifests (`local/` & `kargo/`)

| File | Purpose |
|------|---------|
| `deployment/local/kind-config.yaml` | 3-node `kind` cluster (1 control-plane + 2 workers) |
| `deployment/local/argocd-values.yaml` | Local Argo CD Helm values (`timeout.reconciliation: "30s"`) |
| `deployment/local/vault.yaml` | Local dev HashiCorp Vault with `postStart` auto-seeder |
| `deployment/local/ingress-routes.yaml` | Traefik `Ingress` routes for `qa`/`uat`/`prod.localhost` |
| `deployment/kargo/kargo-pipeline.yaml` | Kargo `Project`, `ProjectConfig` (`qa` auto-promote), `Warehouse`, and `qa → uat → prod` `Stage`s |
| `deployment/kargo/analysis-template.yaml` | `http-smoke-test` `AnalysisTemplate` (Argo Rollouts) |
| `deployment/argocd/applicationset.yaml` | Generates `garpunkal-qa`, `garpunkal-uat`, and `garpunkal-prod` |
| `deployment/argocd/shared-api-app.yaml` | Manages `deployment/helm/shared-api` via Argo CD |

## One-Command Bootstrap

From a fresh clone (with Docker Desktop running, plus `kind`, `helm`, and `kubectl`):

```powershell
powershell -ExecutionPolicy Bypass -File .\local\setup.ps1
```

This creates the 3-node `kind` cluster, installs all 7 platform controllers (`cert-manager`, `Argo CD`, `Argo Rollouts`, `Kargo`, `ESO`, `Stakater Reloader`, `Traefik`), deploys auto-seeding dev Vault, applies `argocd/applicationset.yaml`, `argocd/shared-api-app.yaml`, `kargo/kargo-pipeline.yaml`, and `kargo/analysis-template.yaml`, and creates the local `github-creds` Secret if `gh` is logged in.

## High-Level Setup Order

1. Create the 3-node `kind` cluster using `local/kind-config.yaml`.
2. Install platform controllers via Helm (once per cluster):
   - **cert-manager** (prerequisite for Kargo)
   - **Argo CD** (with `local/argocd-values.yaml`)
   - **Kargo**
   - **External Secrets Operator (ESO)**
   - **Stakater Reloader**
   - **Traefik**
3. Deploy local dev Vault (`local/vault.yaml`), seed the 4 keys (`secret/garpunkal/{qa,uat,prod}` and `secret/shared/api`), and deploy `local/shared-api.yaml` + `local/ingress-routes.yaml`.
4. Create the local-only `github-creds` Secret in namespace `garpunkal-web` labeled `kargo.akuity.io/cred-type=git` (never commit tokens to Git).
5. Apply `argocd/applicationset.yaml` and `kargo/kargo-pipeline.yaml`.

> **Tip:** To deploy this stack to **real Azure / AKS** with Bicep, see [infra/README.md](../infra/README.md).
