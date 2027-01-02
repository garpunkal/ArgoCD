# Adding a New Site to the Cluster

Everything in `KubernetesSandbox` is organized around **shared templates** (`deployment/common/` + `.github/workflows/_build-and-push-template.yml`) and **per-site folders** (`sites/<name>/` + `deployment/sites/<name>/`), so onboarding a new website takes only a few files and zero changes to the upstream site repo.

```text
sites/<name>/                        # Read-only Git submodule (upstream site repo)
docker/<name>/                       # Dockerfile (+ optional runtime proxy/entrypoint)
.github/workflows/build-<name>.yml   # Calls _build-and-push-template.yml
deployment/sites/<name>/
├── values.yaml                      # Site defaults layered onto deployment/common/helm/web-app
├── values-qa.yaml                   # QA overrides (host, replicas, image tag, envColor, kargo.freight)
├── values-uat.yaml                  # UAT overrides
├── values-prod.yaml                 # PROD overrides
├── argocd-applicationset.yaml       # Generates <name>-{qa,uat,prod} Argo CD apps
├── kargo-pipeline.yaml              # Kargo Project, Warehouse, qa/uat/prod Stages
└── analysis-template.yaml           # Smoke-test AnalysisTemplate for Kargo verification
```

---

## Quick Way: Use the `add-sandbox-site` Skill

This repo ships with a reusable agent skill at **[`.agents/skills/add-sandbox-site/SKILL.md`](../.agents/skills/add-sandbox-site/SKILL.md)** that automates the entire onboarding flow from a single prompt:

```text
add https://github.com/<owner>/<repo> using add-sandbox-site
```

**What the skill does for you automatically:**
1. Inspects the upstream repo via `gh` (static HTML, Vite, Astro, or SSR Node.js) with **zero changes to the upstream repo**.
2. Adds it as a read-only Git submodule under `sites/<name>/`.
3. Generates `docker/<name>/` (`Dockerfile`, `Dockerfile.dockerignore`, and runtime `/env-badge.js` + `/shared-key.json` wrapper).
4. Creates `.github/workflows/build-<name>.yml` calling `_build-and-push-template.yml` (`trivy_exit_code: "1"` blocking + unique `tag_prefix`).
5. Scaffolds `deployment/sites/<name>/` (Helm values with `kargo.freight`, `ApplicationSet`, Kargo pipeline with webhook receiver, smoke-test `AnalysisTemplate`).
6. Updates `scripts/start.ps1`, `scripts/setup-local.ps1`, `.github/dependabot.yml`, `docs/sites.md`, and `docs/running.md`.
7. Validates Helm templates, applies manifests to the cluster, creates local-only Secrets (`github-creds`, `kargo-github-webhook-secret`, `infisical-auth`), registers the GitHub webhook, and pushes to `main`.

> **Only manual step left:** after the first CI build pushes the image, flip the new GHCR package from **Private → Public**:
> `https://github.com/users/<owner>/packages/container/package/<name>`

---

## Manual Walkthrough

## 1. Add the Site Repo as a Submodule

```powershell
git submodule add https://github.com/<owner>/<repo>.git sites/<name>
```

Keep the upstream site repo untouched — any sandbox-specific additions (like the runtime env badge) live in `docker/<name>/`.

---

## 2. Add a Dockerfile under `docker/<name>/`

- **Static site (e.g. `garpunkal.dev`):** serve `dist/` with `nginx:alpine` (see `docker/garpunkal/Dockerfile`).
- **SSR / Node.js site (e.g. `wall-astro`):** use a multi-stage `node:26-slim` Dockerfile running as non-root `USER node` + `Dockerfile.dockerignore` (see `docker/wall-astro/`).
- Optional: wrap the server with a tiny proxy (like `docker/wall-astro/badge-proxy.mjs`) to inject `/env-badge.js` and `/shared-key.json` without editing the site repo.

---

## 3. Add a CI Workflow Calling the Shared Template

Create `.github/workflows/build-<name>.yml` calling `_build-and-push-template.yml`:

```yaml
name: <name> (CI -> GHCR -> Kargo)

on:
  push:
    branches: [main]
    paths:
      - "sites/<name>/**"
      - "docker/<name>/**"
      - ".github/workflows/build-<name>.yml"
      - ".github/workflows/_build-and-push-template.yml"
  workflow_dispatch:

permissions:
  contents: write
  packages: write

jobs:
  build-and-push:
    uses: ./.github/workflows/_build-and-push-template.yml
    with:
      image_name: <name>
      context: .
      dockerfile: ./docker/<name>/Dockerfile
      tag_prefix: <name>-          # keeps Git/image tags unique per site
      # build_static_dir: sites/<name>  # uncomment for static Astro builds
      trivy_exit_code: "1"
```

After the first push creates the GHCR package, flip it from **Private → Public** (one-time step):
`https://github.com/users/<owner>/packages/container/package/<name>`

---

## 4. Create `deployment/sites/<name>/`

Copy `deployment/sites/wall-astro/` (for SSR) or `deployment/sites/garpunkal/` (for static) and replace the site name:

1. **`values.yaml`** — container name/port, probe path, `extraEnv`, `secretStore` (`projectSlug` / `environmentSlug`), `externalSecret.data` (including `SHARED_KEY`), and `rollout.enabled: false` (set `true` on `values-prod.yaml` to turn on Argo Rollouts canary).
2. **`values-{qa,uat,prod}.yaml`** — set:
   - `envName`, `envColor` (`#10b981` QA / `#3b82f6` TEST / `#9333ea` UAT / `#f43f5e` PROD)
   - `replicaCount: 2`
   - `ingress.host: <name>-{qa,uat,prod}.localhost`
   - `image.repository: ghcr.io/<owner>/<name>`
   - `kargo.freight: ""` *(auto-updated by Kargo's `promote-site` task)*
3. **`argocd-applicationset.yaml`** — multi-source `ApplicationSet` combining `deployment/common/helm/web-app` with `$values/deployment/sites/<name>/values{,-{{.env}}}.yaml`.
4. **`kargo-pipeline.yaml`** & **`analysis-template.yaml`** — separate Kargo `Project`, `ProjectConfig` (`qa` auto-promote), `Warehouse` (image-only regex matching `^<name>-...$`), and `qa → uat → prod` Stages pointing `yaml-update` to `./src/deployment/sites/<name>/values-${{ vars.env }}.yaml`.

---

## 5. Secrets (Infisical Cloud)

1. Add any new secret keys in **Infisical Cloud** (`dev`, `staging`, `prod`).
2. List them under `externalSecret.data` in `deployment/sites/<name>/values.yaml` (and set `secretStore.projectSlug` / `environmentSlug`).
3. Add the new namespaces (`<name>-{qa,uat,prod}`) to the `infisical-auth` loop in `scripts/start.ps1`.

---

## 6. Apply to the Cluster & Update Docs

```powershell
kubectl apply -f deployment/sites/<name>/argocd-applicationset.yaml
kubectl apply -f deployment/sites/<name>/kargo-pipeline.yaml
kubectl apply -f deployment/sites/<name>/analysis-template.yaml

# Local-only Git credentials so Kargo can push promotion commits
$tok = gh auth token
kubectl -n <name> create secret generic github-creds `
  --from-literal=repoURL="https://github.com/<owner>/KubernetesSandbox.git" `
  --from-literal=username="<owner>" `
  --from-literal=password="$tok" `
  --dry-run=client -o yaml |
  kubectl label --local -f - kargo.akuity.io/cred-type=git -o yaml |
  kubectl apply -f -
```

Finally:
- Add the new URLs (`http://<name>-{qa,uat,prod}.localhost:8000`) to `scripts/start.ps1`, `README.md`, and `docs/running.md`.
- Verify in **Argo CD** (`https://localhost:8080`), **Kargo** (`http://localhost:8088`), and your browser!
