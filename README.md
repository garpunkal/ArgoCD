# ArgoCD Sandbox — `garpunkal.dev` (`qa` / `uat` / `prod`)

Local AKS-style GitOps sandbox deploying **`garpunkal.dev`** via:
- **Argo CD `ApplicationSet`** (`argocd/applicationset.yaml`) watching this GitHub repo
- **Helm** (`helm/garpunkal-web/`) with per-environment value files (`values-qa.yaml`, `values-uat.yaml`, `values-prod.yaml`)
- **Docker** (`docker/`) pushed to a local container registry (`localhost:5001/garpunkal-web:v1`)
- **External Secrets Operator (ESO) + HashiCorp Vault (dev)** syncing per-env secrets every `10s`
- **Stakater Reloader** automatically performing zero-downtime rolling restarts when a secret rotates

## Environments

| Environment | Argo CD App | Namespace | Replicas | Local Port |
|-------------|-------------|-----------|----------|------------|
| `qa` | `garpunkal-qa` | `garpunkal-qa` | 1 | `http://localhost:9001` |
| `uat` | `garpunkal-uat` | `garpunkal-uat` | 2 | `http://localhost:9002` |
| `prod` | `garpunkal-prod` | `garpunkal-prod` | 3 | `http://localhost:9003` |

Each page injects a floating badge showing its **Environment**, **Pod Name**, **Start Time (UTC)**, and **live secret** from Vault.

## Try GitOps Sync
1. Edit `replicaCount` in `helm/garpunkal-web/values-qa.yaml` (e.g. `1` → `2`).
2. `git add . && git commit -m "scale qa to 2" && git push`
3. Watch Argo CD (**https://localhost:8080**) detect the commit and automatically scale `garpunkal-qa`!

## Try Live Secret Rotation (like Azure Key Vault)
Rotate one environment or all three at once:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env qa -Value "new-qa-key-99"
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-secret.ps1 -Env all
```
Within ~10 seconds ESO updates the Kubernetes `Secret` and Reloader triggers a zero-downtime rolling restart (`maxUnavailable: 0`). Refresh your browser tab to see the new pod name, timestamp, and rotated secret!

## Build & Push a New Docker Image
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-and-push.ps1 -Tag v2
```
Then update `image.tag` in `helm/garpunkal-web/values.yaml` (or just one env like `values-qa.yaml`!), commit, and push.

## How This Maps to Azure / AKS
| Local Sandbox | Real Azure / AKS |
|---------------|------------------|
| `kind` (3 nodes) | AKS cluster |
| `kind-registry` (`localhost:5001`) | Azure Container Registry (ACR) |
| HashiCorp Vault (dev) | Azure Key Vault |
| `vault-token` Secret | Azure Workload Identity |
| `ExternalSecret` (`vault`) | `ExternalSecret` (`azurekv`) |
| Stakater Reloader | Stakater Reloader (same!) |
| Argo CD `ApplicationSet` | Argo CD `ApplicationSet` (same!) |
