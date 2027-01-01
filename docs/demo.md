# 5-Minute Live Demo Script

## Screenshots

### Argo CD (`garpunkal-prod` Resource Tree)
![Argo CD prod tree view](screenshots/argocd-prod-v2.png)

### Kargo (`garpunkal-web` Promotion Pipeline)
![Kargo pipeline view](screenshots/kargo-pipeline-v2.png)

---

## Walkthrough

### 1. Show the Running Apps (via Traefik)
Open **QA** (`http://garpunkal-qa.localhost:8000`), **UAT** (`http://garpunkal-uat.localhost:8000`), **PROD** (`http://garpunkal-prod.localhost:8000`), and **Shared API** (`http://api.localhost:8000`).

Point out the floating **info badge** (bottom-right):
- Environment pill, image tag, and namespace
- **Image:** full `repository:tag`
- **Node & Pod (IP):** proves load balancing across worker nodes
- **Started:** UTC pod start time (updates on rollout/rotation)
- **Env Secret:** unique per environment (`qa`, `uat`, `prod`)
- **Shared Key (web / api):** live comparison against `http://api.localhost:8000` with green **`(MATCH)`**

### 2. Show CI → Kargo → Argo CD End-to-End
1. Edit `docker/message.txt` (or bump the `site/` submodule with `git submodule update --remote site`) and push to `main`.
2. **GitHub Actions** checks out the `site/` submodule, runs `npm ci && npx astro build`, builds the multi-arch image (`linux/amd64,linux/arm64`) with OCI commit metadata labels, runs a **Trivy** vulnerability scan, pushes **`ghcr.io/garpunkal/garpunkal-web:v1.0.<run>`** (or `ab-1234-<run>`), and creates a matching **Git tag** at `https://github.com/garpunkal/KubernetesSandbox/tags`.
3. **Kargo** (`http://localhost:8088`) discovers the new image as Freight, **auto-promotes `qa`**, runs the **`http-smoke-test` `AnalysisTemplate`** (`kubectl get analysisrun -n garpunkal-web`), and marks it **Verified**.
4. Click **Promote** on **`uat`**, then **`prod`** in Kargo — zero rebuild, exact same image digest!

### 3. Show GitOps & Drift Healing (Argo CD)
Open **https://localhost:8080** to show the resource tree, **`Synced` / `Healthy`** status, and ReplicaSet rollback history (`revisionHistoryLimit: 3`).

- *Drift demo:* run `kubectl scale deployment garpunkal-prod -n garpunkal-prod --replicas=6` and watch Argo CD automatically revert it back to `4`.

### 4. Demo Zero-Downtime Secret Rotation (All 4 Apps)
Keep a browser tab open and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1 -Value "demo-live-999"
```

Within ~10s, **ESO** updates the Kubernetes `Secret` in all 4 namespaces and **Stakater Reloader** triggers rolling restarts (`maxUnavailable: 0`) across `shared-api`, `garpunkal-qa`, `garpunkal-uat`, and `garpunkal-prod`. The badge flips **`(SYNCING)` → `(MATCH)`** with zero dropped requests through Traefik.

To rotate a single environment's secret instead:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env qa -Value "new-qa-key-99"
```

### 5. Show Ingress Routing (Traefik)
Open **http://localhost:9000/dashboard/#/http/routers** to show live host-based routing for `qa.localhost`, `uat.localhost`, `prod.localhost`, and `api.localhost`.
