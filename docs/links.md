# Tools & Documentation Links

Curated references for every repo, tool, and Azure equivalent actually used in **KubernetesSandbox**.

## Project Repositories

### Extensions & Platform
- **[argocd-pipelines-extension](https://github.com/garpunkal/argocd-pipelines-extension)** (`v2.2.0`) — standalone Vite + Tailwind CSS v4 Argo CD UI extension submoduled into this repo
- **[KubernetesSandbox](https://github.com/garpunkal/KubernetesSandbox)** — this platform repo (Helm, Argo CD, Kargo, CI/CD, Bicep, docs)

### Hosted Sites (Read-Only Submodules)
- **[garpunkal.dev](https://github.com/garpunkal/garpunkal.dev)** — static Astro portfolio (`gp-`)
- **[wall-astro](https://github.com/garpunkal/wall-astro)** — Astro 7 SSR on `node:26-slim` non-root (`wall-`)
- **[VideoPoster](https://github.com/garpunkal/VideoPoster)** — static Vite app (`vp-`)
- **[TextReveal](https://github.com/garpunkal/TextReveal)** — static Vite app (`tr-`)
- **[mask-animation](https://github.com/garpunkal/mask-animation)** — single-page HTML app (`ma-`)

---

## Core GitOps & Local Cluster
- **[Kubernetes](https://kubernetes.io/docs/)** — workloads, namespaces, Ingress, and `NetworkPolicy`
- **[kind](https://kind.sigs.k8s.io/)** — 3-node local Kubernetes cluster running in Docker
- **[Docker](https://docs.docker.com/)** — multi-stage builds for static & SSR site images
- **[Helm](https://helm.sh/docs/)** — shared `web-app` chart parameterized by per-site `values-*.yaml`
- **[Argo CD](https://argo-cd.readthedocs.io/)** — GitOps controller syncing all 11 app instances
  - **[Argo CD UI Extensions](https://argo-cd.readthedocs.io/en/stable/developer-guide/extensions/ui-extensions/)** — powers the custom `Pipelines`, `Secrets Status`, and `Release & Security` views
- **[Argo Rollouts](https://argo-rollouts.readthedocs.io/)** — canary rollouts & Kargo `AnalysisTemplate` verification
- **[Kargo](https://docs.kargo.io/)** — stage promotion (`qa` / `test` / `uat` / `prod`) and freight tracking
  - **[Promotion Tasks](https://docs.kargo.io/user-guide/how-to-guides/promotion-tasks/)** — powers shared `ClusterPromotionTask/promote-site`
- **[Traefik](https://doc.traefik.io/traefik/)** — local Ingress controller (`:8000` HTTP / `:8443` HTTPS / `:9000` dashboard)
- **[cert-manager](https://cert-manager.io/docs/)** — local CA and automated TLS certificates for every host
- **[ngrok](https://ngrok.com/docs)** — tunnels GitHub webhooks to Argo CD & Kargo locally

## Secrets & Supply-Chain Security
- **[Infisical Cloud](https://infisical.com/docs)** — secret store (`SHARED_KEY`, `WALLHAVEN_API_KEY`, `PIXABAY_API_KEY`)
- **[External Secrets Operator (ESO)](https://external-secrets.io/latest/)** — syncs Infisical secrets into K8s `Secret`s (`10s` refresh)
- **[Stakater Reloader](https://github.com/stakater/Reloader)** — triggers zero-downtime rolling updates when Secrets change
- **[Trivy](https://trivy.dev/)** — blocking `CRITICAL` / `HIGH` CVE scan on every container build

## CI/CD & App Stacks
- **[GitHub Actions](https://docs.github.com/en/actions)** — shared `_build-and-push-template.yml`, per-site builds, and `validate-manifests.yml`
- **[GitHub Container Registry (GHCR)](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)** — hosts multi-arch site images (`ghcr.io/garpunkal/*`)
- **[Dependabot](https://docs.github.com/en/code-security/dependabot)** — automated PRs for Docker base images & GitHub Actions
- **[Git Submodules](https://git-scm.com/book/en/v2/Git-Tools-Submodules)** — keeps `sites/*` and `argocd-pipelines-extension` decoupled
- **[Astro](https://docs.astro.build/)** — framework for `garpunkal.dev` and `wall-astro`
- **[Vite](https://vite.dev/)** — bundler for `VideoPoster` and `TextReveal`

## Azure / AKS Equivalents (`deployment/infra/`)
- **[Azure Bicep](https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/)** — IaC templates in `deployment/infra/main.bicep`
- **[Azure Kubernetes Service (AKS)](https://learn.microsoft.com/en-us/azure/aks/)** — managed production equivalent of `kind`
- **[Azure Container Registry (ACR)](https://learn.microsoft.com/en-us/azure/container-registry/)** — private equivalent of GHCR
- **[Azure Key Vault](https://learn.microsoft.com/en-us/azure/key-vault/)** — production equivalent of Infisical Cloud (`qa`, `uat`, `prod`, `shared`)
- **[Azure Workload Identity](https://learn.microsoft.com/en-us/azure/aks/workload-identity-overview)** — lets ESO read Key Vault with zero static secrets
- **[Microsoft Entra ID](https://learn.microsoft.com/en-us/entra/identity/)** — federated identity and RBAC
