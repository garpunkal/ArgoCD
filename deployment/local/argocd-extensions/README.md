# Argo CD Custom UI Extensions & Theme

This folder mounts the standalone Vite + Tailwind CSS v4 React extension submoduled from **[garpunkal/argocd-pipelines-extension](https://github.com/garpunkal/argocd-pipelines-extension)** (currently pinned to **[`v2.2.0`](https://github.com/garpunkal/argocd-pipelines-extension/releases/tag/v2.2.0)**), the official **Argo Rollouts UI extension**, and a native **`Light` / `Dark`** sidebar switcher on top of Argo CD — with zero extra pods or backend services.

## What's Included

### 1. Pipelines Page (Left Sidebar → `Pipelines`, `/env-matrix`)
Auto-discovers all sites × configured stages (**`qa` / `test` / `uat` / `prod`**) directly from Argo CD's authenticated `/api/v1/applications` API (auto-refreshes every `10s`):
- **Pipeline cards:** each site renders as a horizontal row of uniform **`290px`** Kargo-style stage pods (`qa` green with auto-promoted SVG bolt, `test` blue, `uat` purple, `prod` rose) with solid green connectors when promoted and dashed amber connectors when a downstream stage is behind.
- **Filter bar, view toggle & inline metrics:** search pipelines, filter by **`All`** / **`Issues`**, toggle between **`Pipeline`** (stage cards) and three aligned tabular views — **`Health`**, **`Sync`**, and **`Operation`** (`Site | QA | TEST | UAT | PROD`, persisted in `localStorage`, matching Argo CD's exact status legends) — and view live healthy/synced counts.
- **Light / Dark mode switcher:** persisted in `localStorage` at the top of the left sidebar, syncing Argo CD's built-in `view_preferences.theme` (`light` / `dark`) with the **Pipelines** page.
- **Header icons & links:** clicking a site title opens its filtered Argo CD Applications view (`/applications?search=<appPrefix>`); **`Kargo ↗`** deep-links to `http://localhost:8088/project/<site>`; each stage pod header has a **Promote truck** icon (deep-linking to `http://localhost:8088/project/<site>/promote/freight/<hash>/stage/<env>` via the `kargo.akuity.io/freight` annotation), **Globe** (live site), **Resource Tree** (Argo CD app), plus live **progress spinner** and red **`! Error` / `! Degraded`** badges. Pod bodies show `Sync ●` / `Healthy ♥`, a clickable GHCR version tag pill with **`-N`** drift badge, and a relative **`Deployed <time> ago`** footer.

### 2. `Secrets Status` Tab (on every `ExternalSecret`)
Shows the live **Infisical Cloud** sync state without ever exposing secret values:
- `SecretStore`, target K8s Secret, refresh interval, last synced time, status message, and synced key names (e.g. `SHARED_KEY`, `WALLHAVEN_API_KEY`, `PIXABAY_API_KEY`).

### 3. `Release & Security` Tab (on every `Application`)
Shows `Health Status` and `Sync Status` (using Argo CD's exact Health Status legend colors), running image, version tag, Trivy blocking status (`CRITICAL`/`HIGH` fixed CVEs), and clickable links to:
- **Open Live Site ↗**
- **GHCR Package ↗**
- **Git Tag ↗**
- **CI / Trivy Scans ↗**
- **Kargo UI ↗**

### 4. Official Argo Rollouts Extension (`v0.4.5`)
Installed via `server.extensions.extensionList` in [argocd-values.yaml](../argocd-values.yaml) — adds the visual canary/traffic-split tab whenever `rollout.enabled: true` is turned on.

### 5. Status-Colored Card Borders & Native `Light` / `Dark` Switcher
Configured in `configs.styles` inside [argocd-values.yaml](../argocd-values.yaml):
- Standard Application cards show a **`5px` status-colored left border** (`Degraded` red → `OutOfSync` gold → `Progressing` teal → `Healthy` green).
- Custom dark/light surface overrides were intentionally removed in favor of Argo CD's native built-in **`Light`** / **`Dark`** theme driven by the sidebar switcher.

### 6. Matching Image Tag Prefixes
All 5 sites use consistent prefixes (`gp-`, `wall-`, `vp-`, `tr-`, `ma-`) so image and Git tags stay unique per site.

## Applying / Updating Locally

```powershell
# 1. Update the ConfigMap from dist/extension.js
kubectl create configmap argocd-env-matrix-extension -n argocd `
  --from-file=extension.js=deployment/local/argocd-extensions/env-matrix/dist/extension.js `
  --dry-run=client -o yaml | kubectl apply -f -

# 2. Apply Helm values (theme + extension mount + rollout-extension)
helm upgrade argocd argo/argo-cd --namespace argocd -f deployment/local/argocd-values.yaml --wait --timeout 2m

# 3. (If updating extension.js only) Restart argocd-server so /extensions.js reloads in memory
kubectl rollout restart deploy/argocd-server -n argocd
```

> **Note:** Restarting `argocd-server` drops any active `kubectl port-forward` on `8080` — re-run `.\scripts\start.ps1` if needed.
