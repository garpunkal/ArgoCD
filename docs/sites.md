# Hosted Sites & Webhooks

All 5 sites live as **read-only Git submodules** under `sites/` (zero changes to upstream repos) and share one CI template, one Helm chart, and one Kargo `ClusterPromotionTask`.

## Sites & URLs

| Site | Submodule | Tag Prefix | Docker Stack | QA | TEST | UAT | PROD |
|------|-----------|------------|--------------|----|------|-----|------|
| **`garpunkal.dev`** | `sites/garpunkal` | `gp-` | Static Astro → `nginx:alpine` | http://garpunkal-qa.localhost:8000 | — | http://garpunkal-uat.localhost:8000 | http://garpunkal-prod.localhost:8000 |
| **`wall-astro`** | `sites/wall-astro` | `wall-` | Astro 7 SSR → `node:26-slim` *(non-root)* | http://wall-qa.localhost:8000 | http://wall-test.localhost:8000 | http://wall-uat.localhost:8000 | http://wall-prod.localhost:8000 |
| **`videoposter`** | `sites/videoposter` | `vp-` | Static Vite (`--base=/`) → `nginx:alpine` | http://videoposter-qa.localhost:8000 | — | — | http://videoposter-prod.localhost:8000 |
| **`textreveal`** | `sites/textreveal` | `tr-` | Static Vite (`--base=/`) → `nginx:alpine` | — | — | — | http://textreveal-prod.localhost:8000 |
| **`mask-animation`** | `sites/mask-animation` | `ma-` | Single HTML → `nginx:alpine` | — | — | — | http://mask-animation-prod.localhost:8000 |

- Every environment runs **2 replicas** with `RollingUpdate` (`maxUnavailable: 0`, `maxSurge: 1`).
- Every site Ingress also has an automatic **cert-manager** TLS cert served on **`https://<host>:8443`**.
- Runtime env badges (`/env-badge.js`) and `/shared-key.json` are injected purely at the Docker layer.

## GitHub Webhooks (dynamically matched & synced by `scripts/start.ps1`)

`scripts/start.ps1` discovers every Kargo `ProjectConfig` webhook path automatically and matches it against GitHub's configured webhooks (no hardcoded hook IDs).

| Target | GitHub Hook ID | Purpose |
|--------|----------------|---------|
| **Argo CD** | `732635081` | Instant Git sync on `push` |
| **Kargo `garpunkal-web`** | `732635082` | Instant Freight discovery from GHCR |
| **Kargo `wall-astro`** | `732734112` | Instant Freight discovery from GHCR |
| **Kargo `videoposter`** | `732734966` | Instant Freight discovery from GHCR |
| **Kargo `textreveal`** | `732737017` | Instant Freight discovery from GHCR |
| **Kargo `mask-animation`** | `732757539` | Instant Freight discovery from GHCR |

## Adding Another Site

Use the **[`add-sandbox-site`](../.agents/skills/add-sandbox-site/SKILL.md)** agent skill or follow **[docs/adding-a-site.md](adding-a-site.md)**.
