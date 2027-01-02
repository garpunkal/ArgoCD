---
name: add-sandbox-site
description: Onboard a GitHub web repo into KubernetesSandbox (garpunkal/KubernetesSandbox) as a read-only Git submodule with CI (GHCR + Trivy), shared Helm chart, Argo CD ApplicationSet, Kargo pipeline, Infisical Cloud secrets, cert-manager TLS, NetworkPolicy, and GitHub webhook — with zero changes to the upstream repo.
---

# Add a Site to KubernetesSandbox

Use this skill whenever the user wants to add another website repo to `garpunkal/KubernetesSandbox` (`C:\git\github.com\garpunkal\KubernetesSandbox`).

## Core Rules
- **Never modify the upstream site repo.** Keep it as a read-only Git submodule under `sites/<name>/`.
- **Reuse shared templates:** `.github/workflows/_build-and-push-template.yml`, `deployment/common/helm/web-app/`, and `deployment/common/kargo/promote-site.yaml`.
- **Never commit secrets.** Copy `infisical-auth`, `github-creds`, and `kargo-github-webhook-secret` locally into the cluster only.
- **Always update `README.md` and `docs/running.md`** with the new site URLs.
- **Shell is Windows PowerShell 5.1** (no `&&`/`||`, use `;`).

## Procedure

### 1. Inspect the Upstream Repo
Check metadata and build config via `gh` (without cloning first):
- Visibility, default branch, description: `gh repo view <owner>/<repo> --json name,visibility,defaultBranchRef,description`
- Check root and `src/` for `package.json`, `astro.config.*`, `vite.config.*`, `render.yaml`, or `README.md`.
- Identify:
  - **Static site** (e.g., Astro static, Vite) → serve `dist/` with `httpd:alpine`.
  - **SSR Node.js app** (e.g., `@astrojs/node` standalone) → multi-stage `node:22-slim` runtime.
  - **Non-root `base:` path** (e.g., Vite GitHub Pages config) → pass `--base=/` at build time in the Dockerfile.
  - **Optional API keys** → add to Infisical Cloud (`dev`) and `externalSecret.data`.
  - **Health probe path** → `/` for static, or API endpoint (e.g. `/api/sources`) for SSR.

### 2. Add Submodule & Docker Wrapper
- `git submodule add https://github.com/<owner>/<repo>.git sites/<name>`
- Create `docker/<name>/Dockerfile` (always `context: .` when copying from `sites/<name>/` and `docker/<name>/`).
- Create `docker/<name>/Dockerfile.dockerignore` excluding `.git`, `node_modules`, `dist`, other sites, `deployment`, `docs`, `scripts`, `.github`, `*.md`.
- Add runtime env badge wrapper (never editing the upstream repo):
  - Static (`httpd:alpine`): `docker/<name>/entrypoint.sh` (strip CRLF with `sed -i 's/\r$//'`), exposing `/env-badge.js` and `/shared-key.json` (with `Access-Control-Allow-Origin: *`).
  - SSR (Node): `docker/<name>/badge-proxy.mjs` proxying internal port → public port, injecting `/env-badge.js` into `text/html` and serving `/shared-key.json`.

### 3. Add CI Workflow Calling the Shared Template
Create `.github/workflows/build-<name>.yml` calling `./.github/workflows/_build-and-push-template.yml`:
- `name: <name> (CI -> GHCR -> Kargo)`
- `paths:` `sites/<name>/**`, `docker/<name>/**`, `.github/workflows/build-<name>.yml`, `.github/workflows/_build-and-push-template.yml`
- `image_name: <name>`, `context: .`, `dockerfile: ./docker/<name>/Dockerfile`, `tag_prefix: <short>-` (keeps image/Git tags unique per site), `trivy_exit_code: "1"`.

### 4. Create `deployment/sites/<name>/`
Mirror `deployment/sites/videoposter/` (static) or `deployment/sites/wall-astro/` (SSR):
- `values.yaml` — `container`, `service`, `probes`, `resources`, `secretStore` (`projectSlug: kubernetes-sandbox-gk8-e`, `environmentSlug: dev`), `externalSecret` (`SHARED_KEY` + any site keys), `rollout.enabled: false`.
- `values-{qa,uat,prod}.yaml` — `envName`, `envColor` (`#f59e0b` / `#38bdf8` / `#10b981`), `replicaCount: 2`, `image.repository: ghcr.io/garpunkal/<name>`, `ingress.host: <name>-{qa,uat,prod}.localhost`, and `kargo.freight: ""` (auto-updated by `promote-site`).
- `argocd-applicationset.yaml` — multi-source `sources:` (`$values` ref + `deployment/common/helm/web-app`).
- `kargo-pipeline.yaml` — `Project`, `ProjectConfig` (`qa` auto-promote + `webhookReceivers` referencing `kargo-github-webhook-secret`), `Warehouse` (`allowTagsRegexes: ['^<short>-[a-z0-9][a-z0-9.-]{2,60}$']`), `qa → uat → prod` Stages referencing `ClusterPromotionTask/promote-site`.
- `analysis-template.yaml` — `http-smoke-test` with `ttlSecondsAfterFinished: 60`.
  *(No `networkpolicy.yaml` edit needed — it allows all namespaces labeled `kargo.akuity.io/project: "true"` automatically!)*

### 5. Update Scripts & Docs
- `scripts/start.ps1`: add `<name>-{qa,uat,prod}` to the `infisical-auth` loop and add URL printouts (webhooks are discovered dynamically by receiver path — no hardcoded IDs!).
- `scripts/setup-local.ps1`: add `<name>` to the site apply loop and `github-creds` namespace loop.
- `.github/dependabot.yml`: add `docker/<name>` entry.
- `README.md` & `docs/sites.md` & `docs/running.md`: add the new site URLs (`http://<name>-{qa,uat,prod}.localhost:8000`).

### 6. Validate, Apply, Webhook, and Push
1. Validate Helm render: `helm template <name>-qa deployment/common/helm/web-app -f deployment/sites/<name>/values.yaml -f deployment/sites/<name>/values-qa.yaml`
2. Apply `argocd-applicationset.yaml`, `kargo-pipeline.yaml`, and `analysis-template.yaml`.
3. Create local-only Secrets:
   - `github-creds` in `<name>` (labeled `kargo.akuity.io/cred-type=git`, token from `gh auth token`)
   - Copy `kargo-github-webhook-secret` from `garpunkal-web` into `<name>`
   - `infisical-auth` in `<name>-{qa,uat,prod}` (from gitignored `.env.local`)
4. Register GitHub webhook pointing to `https://<ngrok-host><receiver-path>` for events `package`, `push`, `workflow_run`, using the secret from `kargo-github-webhook-secret`. Record its hook ID in `scripts/start.ps1`.
5. Commit and push to `main` (without `[skip ci]`) so the first CI build triggers.
6. Remind the user to flip the new GHCR package from **Private → Public** (`https://github.com/users/<owner>/packages/container/package/<name>`) after the first build pushes.
