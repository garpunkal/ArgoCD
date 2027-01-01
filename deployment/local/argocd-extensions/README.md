# Argo CD Custom UI Extensions & Theme (`feat/argocd-env-matrix-extension`)

This branch adds a **zero-build-step React extension bundle**, the official **Argo Rollouts UI extension**, and a cohesive **`garpunkal.dev/colours`** dark theme on top of Argo CD — with zero extra pods or backend services.

## What's Included

### 1. Environments Page (Left Sidebar → `Environments`, `/env-matrix`)
Auto-discovers all sites × **`QA` → `UAT` → `PROD`** directly from Argo CD's authenticated `/api/v1/applications` API (auto-refreshes every `10s`):
- **Pipeline cards:** each site renders as a horizontal 3-stage deployment plan (`1 QA` → `2 UAT` → `3 PROD`) with green solid connectors when promoted and dashed amber connectors when a downstream stage is behind.
- **Filter bar & inline metrics:** search pipelines, filter by **`All`** / **`Issues`**, and view live healthy/synced counts.
- **Light / Dark / Black mode switcher:** persisted in `localStorage`, built directly from `garpunkal.dev`'s `app.css` palette (`#077da0` ocean, `#111827` mirage, `#e3b440` tulip, `#1f3245` elephant, `#4b5563` vampire, and true `#000000` black).
- **Clear links:** clicking a site title opens its filtered Argo CD Applications view (`/applications?search=<appPrefix>`); **`Kargo ↗`** deep-links to `http://localhost:8088/project/<site>`; each stage card has underlined **`Inspect`** and **`Open ↗`** links, plus a **1-click `Promote` button** on stages behind upstream (routed through Argo CD's authenticated proxy to least-privilege `kargo-promoter`, which creates the Kargo `Promotion` CRD and opens the live promotion URL).

### 2. `Secrets Status` Tab (on every `ExternalSecret`)
Shows the live **Infisical Cloud** sync state without ever exposing secret values:
- `SecretStore`, target K8s Secret, refresh interval, last synced time, status message, and synced key names (`SHARED_KEY`, `WALLHAVEN_API_KEY`, `PIXABAY_API_KEY`).

### 3. `Release & Security` Tab (on every `Application`)
Shows the running image, version tag, Trivy blocking status (`CRITICAL`/`HIGH` fixed CVEs), and clickable links to:
- **Open Live Site ↗**
- **GHCR Package ↗**
- **Git Tag ↗**
- **CI / Trivy Scans ↗**
- **Kargo UI ↗**

### 4. Official Argo Rollouts Extension (`v0.4.5`)
Installed via `server.extensions.extensionList` in [argocd-values.yaml](../argocd-values.yaml) — adds the visual canary/traffic-split tab whenever `rollout.enabled: true` is turned on.

### 5. `garpunkal.dev/colours` Theme & Status-Colored Card Borders
Configured in `configs.styles` inside [argocd-values.yaml](../argocd-values.yaml):
- Background `#0a1017` · Surfaces `#131f2b` / `#172736` · Borders `#263e54`
- Primary Teal `#077da0` · Gold `#e3b440` · Healthy Green `#10b981`
- Standard Application cards show a **`5px` status-colored left border** (`Degraded` red → `OutOfSync` gold → `Progressing` teal → `Healthy` green).

### 6. Matching Image Tag Prefix for `garpunkal.dev`
Added `tag_prefix: gp-` to [build-garpunkal-dev.yml](../../../.github/workflows/build-garpunkal-dev.yml) and updated Kargo's `allowTagsRegexes` to `'^(gp-)?v?[a-z0-9][a-z0-9.-]{2,60}$'` so all 4 sites use consistent prefixes (`gp-`, `wall-`, `vp-`, `tr-`).

## Files Changed on This Branch
- `deployment/local/argocd-extensions/env-matrix/extension.js` — zero-build React extension (`EnvMatrixPage`, `SecretsStatusTab`, `ReleaseSecurityTab`)
- `deployment/local/argocd-extensions/README.md` — this summary
- `deployment/local/argocd-values.yaml` — mounts extension at `/tmp/extensions/extension-env-matrix.js`, enables `rollout-extension` `v0.4.5`, applies `configs.styles`
- `.github/workflows/build-garpunkal-dev.yml` & `deployment/sites/garpunkal/kargo-pipeline.yaml` — `gp-` tag prefix

## Applying / Updating Locally

```powershell
# 1. Update the ConfigMap from extension.js
kubectl create configmap argocd-env-matrix-extension -n argocd `
  --from-file=extension.js=deployment/local/argocd-extensions/env-matrix/extension.js `
  --dry-run=client -o yaml | kubectl apply -f -

# 2. Apply Helm values (theme + extension mount + rollout-extension)
helm upgrade argocd argo/argo-cd --namespace argocd -f deployment/local/argocd-values.yaml --wait --timeout 2m

# 3. (If updating extension.js only) Restart argocd-server so /extensions.js reloads in memory
kubectl rollout restart deploy/argocd-server -n argocd
```

> **Note:** Restarting `argocd-server` drops any active `kubectl port-forward` on `8080` — re-run `.\scripts\start.ps1` if needed.
