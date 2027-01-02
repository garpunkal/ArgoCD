# Custom Argo CD Pipelines Dashboard

A Vite + Tailwind CSS v4 (preflight-free, `dp:`-prefixed) React extension ([dist/extension.js](../deployment/local/argocd-extensions/env-matrix/dist/extension.js) — submoduled from [garpunkal/argocd-pipelines-extension](https://github.com/garpunkal/argocd-pipelines-extension) @ [`v2.2.0`](https://github.com/garpunkal/argocd-pipelines-extension/releases/tag/v2.2.0)) mounted directly into Argo CD with **zero extra pods or tokens**, pinned at the top of the left sidebar as **`Pipelines`** (`/env-matrix`).

## Features

- **Kargo-style stage pods (uniform `290px`, full-width left-aligned):**
  - Color-coded headers: `qa` green *(auto-promoted SVG bolt)*, `test` blue, `uat` purple, `prod` rose.
  - Header quick icons: **Promote truck** (deep-links straight to `http://localhost:8088/project/<site>/promote/freight/<hash>/stage/<env>` using the `kargo.akuity.io/freight` annotation written by `promote-site`), **Globe** (opens live site `http://<host>:8000/`), and **Resource Tree** (opens the Argo CD app view).
  - Live **progress spinner** (`Progressing` / `OutOfSync`) and red **`! Error` / `! Degraded`** header badges with hover details.
  - Centered `Sync ●` / `Healthy ♥` status row, version tag pill with **`-N`** drift badge, and relative **`Deployed <time> ago`** footer.
- **GitHub-style workstream diff:** compact **`+N` `-N`** badges under each pipeline title whenever stages run different build numbers.
- **Dynamic variable-stage pipelines:** renders only the configured stages per site (`garpunkal-web`: 3, `wall-astro`: 4 with `test`, `videoposter`: 2, `textreveal`: 1, `mask-animation`: 1).
- **Native `☀ Light` / `◐ Dark` switcher:** positioned first in the left sidebar — syncs Argo CD's built-in `view_preferences.theme` with the **Pipelines** dashboard (zero fragile CSS hacks).
- **View toggle (`Pipeline` | `Health` | `Sync` | `Operation`):** switch between the full stage-pod cards and three aligned tabular views (`Site | QA | TEST | UAT | PROD`) using Argo CD's exact Health, Sync, and Operation status legends (`healthy`, `progressing`, `suspended`, `degraded`, `missing`, `synced`, `outofsync`, `syncing`, `sync ok`, `sync error`, `sync failed`).
- **Extra tabs:** **`Secrets Status`** on every `ExternalSecret` (Infisical sync status, values hidden), **`Release & Security`** on every `Application`, plus the official **Argo Rollouts** extension (`v0.4.5`).

## Screenshots

### Pipeline View (Stage Pods)

| Dark | Light |
|------|-------|
| ![Pipelines — Dark](screenshots/pipelines-cards-dark.png) | ![Pipelines — Light](screenshots/pipelines-cards-light.png) |

### Health / Sync / Operation Views (Tabular Status Pods)

| Dark | Light |
|------|-------|
| ![Pipelines Health Table — Dark](screenshots/pipelines-compact-dark.png) | ![Pipelines Health Table — Light](screenshots/pipelines-compact-light.png) |

### Extra Tabs & Sidebar Theme Switcher

| Secrets Status (`ExternalSecret`) | Release & Security (`Application`) |
|-----------------------------------|------------------------------------|
| ![Secrets Status Tab](screenshots/argocd-secrets-status.png) | ![Release & Security Tab](screenshots/argocd-release-security.png) |

**Sidebar `☀ Light` / `◐ Dark` switcher** (pinned above **`Pipelines`**):

![Sidebar Theme Switcher](screenshots/argocd-theme-toggle.png)

## Updating & Local Installation

See [deployment/local/argocd-extensions/README.md](../deployment/local/argocd-extensions/README.md) for ConfigMap update and Helm instructions, or visit the standalone extension repo at [garpunkal/argocd-pipelines-extension](https://github.com/garpunkal/argocd-pipelines-extension).
