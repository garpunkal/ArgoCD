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
| `deployment/local/cluster-issuer.yaml` | Local cert-manager `ClusterIssuer` for TLS certs on all Ingress hosts |
| `deployment/local/webhook-routes.yaml` | Traefik webhook routes for Argo CD and Kargo via ngrok |
| `deployment/common/helm/web-app/` | Shared Helm chart (`Deployment`, `Rollout`, `Service`, `Ingress+TLS`, `NetworkPolicy`, `ESO`) |
| `deployment/common/kargo/promote-site.yaml` | Shared Kargo `ClusterPromotionTask` used by all sites |
| `deployment/sites/<site>/` | Per-site `values*.yaml`, `argocd-applicationset.yaml`, `kargo-pipeline.yaml`, `analysis-template.yaml` |

## One-Command Bootstrap

From a fresh clone (with Docker Desktop running, plus `kind`, `helm`, and `kubectl`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1
```

This creates the 3-node `kind` cluster, installs all 7 platform controllers (`cert-manager`, `Argo CD`, `Argo Rollouts`, `Kargo`, `ESO`, `Stakater Reloader`, `Traefik`), applies `cluster-issuer.yaml` and `webhook-routes.yaml`, deploys all 5 sites (`garpunkal`, `wall-astro`, `videoposter`, `textreveal`, `mask-animation`) with Argo CD + Kargo, and creates the local `github-creds` Secrets if `gh` is logged in.

## High-Level Setup Order

1. Create the 3-node `kind` cluster using `deployment/local/kind-config.yaml`.
2. Install platform controllers via Helm (once per cluster): `cert-manager`, `Argo CD`, `Argo Rollouts`, `Kargo`, `External Secrets Operator`, `Stakater Reloader`, and `Traefik`.
3. Apply `deployment/local/cluster-issuer.yaml` and `deployment/local/webhook-routes.yaml`.
4. Copy `.env.local.example` to `.env.local` (gitignored) with your **Infisical Cloud** credentials (`scripts/start.ps1` creates `infisical-auth` in all 11 namespaces).
5. Create local-only `github-creds` Secrets in `garpunkal-web`, `wall-astro`, `videoposter`, `textreveal`, and `mask-animation` labeled `kargo.akuity.io/cred-type=git` (never commit tokens to Git).
6. Apply `deployment/common/kargo/promote-site.yaml` and `deployment/sites/*/*.yaml`.

> **Tip:** To deploy this stack to **real Azure / AKS** with Bicep, see [deployment/infra/README.md](../deployment/infra/README.md).
