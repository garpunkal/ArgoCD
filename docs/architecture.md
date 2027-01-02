# Architecture & AKS Comparison

## End-to-End CI/CD & GitOps Flow

```mermaid
flowchart LR
    Dev["Developer"] -->|"1. git push"| Repo["GitHub Repo\n(KubernetesSandbox)"]
    Repo -->|"2. triggers CI"| CI["GitHub Actions\n(pure image builder)"]
    CI -->|"3. push v1.0.x"| Reg["GHCR / ACR"]
    CI -.->|"4. git tag v1.0.x"| Repo
    Reg -->|"5. Freight discovery"| Kargo["Kargo\n(qa auto, uat/prod manual)"]
    Kargo -->|"6. commit values-{env}.yaml"| Repo
    Kargo -->|"7. poke sync"| Argo["Argo CD\n(ApplicationSet)"]
    Repo -->|"8. pull Helm + values"| Argo
    Argo -->|"9. deploy & self-heal"| QA["garpunkal-qa\n(1 replica)"]
    Argo -->|"9. deploy & self-heal"| UAT["garpunkal-uat\n(2 replicas)"]
    Argo -->|"9. deploy & self-heal"| PROD["garpunkal-prod\n(4 replicas)"]
```

## Automated Secret Rotation Flow

```mermaid
sequenceDiagram
    participant SecProv as "Infisical Cloud / Azure Key Vault"
    participant ESO as "External Secrets Operator"
    participant Sec as "K8s Secret (garpunkal-secret)"
    participant Rel as "Stakater Reloader"
    participant Pods as "App Pods (qa / test / uat / prod)"

    SecProv->>SecProv: Key rotated (single env or shared)
    loop Every refreshInterval (10s demo / 1m-1h prod)
        ESO->>SecProv: Fetch latest secret value
    end
    ESO->>Sec: Update K8s Secret
    Rel-->>Sec: Detects Secret change
    Rel->>Pods: Trigger RollingUpdate (maxUnavailable: 0)
    Pods->>Pods: New pods start with rotated key & pass readiness probe
```

## Ingress & Cluster Traffic Topology

```mermaid
flowchart TB
    Browser["Browser"] --> Traefik["Traefik Ingress\n(localhost:8000)"]
    Traefik -->|"garpunkal-qa.localhost"| QA["Service: garpunkal-qa"]
    Traefik -->|"garpunkal-uat.localhost"| UAT["Service: garpunkal-uat"]
    Traefik -->|"garpunkal-prod.localhost"| PROD["Service: garpunkal-prod"]
    Traefik -->|"api.localhost"| API["Service: shared-api"]
    QA --> QAPods["1 Pod (garpunkal.dev)"]
    UAT --> UATPods["2 Pods (garpunkal.dev)"]
    PROD --> PRODPods["4 Pods (garpunkal.dev)"]
    API --> APIPods["2 Pods (shared key JSON)"]
```

---

## Why Argo CD & Kargo Over Azure DevOps Pipelines?

In real AKS teams, **you still use Azure DevOps (or GitHub Actions) for CI**, and **Argo CD + Kargo replace the CD / Release half**:

| Area | Azure DevOps Pipelines (Push) | Argo CD + Kargo (Pull / GitOps) |
|------|-------------------------------|----------------------------------|
| **Drift Detection** | Runs `helm upgrade` *once*; silent drift if someone edits the cluster manually | Watches Git continuously, flags **`OutOfSync`**, and **self-heals** automatically |
| **Cluster Security** | CI runner needs deploy / `cluster-admin` creds into every AKS cluster | Argo CD runs *inside* AKS and pulls from Git **read-only** |
| **Live Visibility** | Pass/fail text log at deploy time | Live tree of Pods, ReplicaSets, Secrets, Ingress, diffs, and health |
| **Promotions** | State lives inside ADO's release database | **Kargo** models `qa → uat → prod` visually and writes every promotion as a **Git commit** |
| **Speed / Queues** | Waits for ADO agent + auth + Helm run per environment | Kargo updates 1 line in Git; Argo CD (already in-cluster) rolls out almost instantly |
| **When to use** | Simple enough for 1 small cluster, 1–2 apps, tiny team | Pays off with multiple envs, multiple apps/clusters, and audit/compliance needs |

> **Rule of thumb:** Keep **Azure DevOps / GitHub Actions** purely to test, scan (e.g. Trivy), build, and push images to **ACR** (or GHCR). Let **Kargo + Argo CD** own promotions and deployments inside AKS.

---

## Adding Approvals to Kargo Promotions & Config Changes

- **Manual Promote gate (active):** `qa` auto-promotes via `ProjectConfig`; `uat` and `prod` wait for a click in Kargo.
- **RBAC per Stage:** With **Microsoft Entra ID** SSO, devs can promote `qa`/`uat` while only leads can promote `prod`.
- **PR-based approvals:** Lock `main` with branch protection + Required Reviewers (for replica/config edits), or use `git-open-pr` → `git-wait-for-pr` in Kargo's `promotionTemplate` for `prod`.
- **Verification gates:** Attach **Argo Rollouts `AnalysisTemplate`s** (smoke tests, health checks, or metric queries) so Freight can't be promoted until checks pass.
- **Sync Windows:** Restrict `prod` syncs to business hours (e.g. Mon–Thu 9–5) in Argo CD.

---

## How This Maps to Azure / AKS

| Local Sandbox | Real Azure / AKS |
|---------------|------------------|
| `kind` (3 nodes) | AKS cluster |
| `ghcr.io/garpunkal/garpunkal-web` | Azure Container Registry (ACR) |
| Infisical Cloud (free tier) | Azure Key Vault |
| `infisical-auth` Secret | Azure Workload Identity |
| `ExternalSecret` (`infisical`, `10s` demo) | `ExternalSecret` (`azurekv`, typically `1m`–`1h` in prod) |
| Stakater Reloader | Stakater Reloader *(same — optional for apps using Key Vault SDK directly)* |
| Traefik Ingress | Traefik / NGINX / App Gateway for Containers |
| Argo CD `ApplicationSet` + Kargo | Argo CD `ApplicationSet` + Kargo *(Entra ID SSO + group RBAC)* |

---

## Kargo Freight Retention & Garbage Collection

Freight cards in Kargo are **tiny metadata objects** — the actual Docker images live in **GHCR / ACR**, not inside Kargo.

Three controls manage retention:
1. **Kargo `garbage-collector` `CronJob`:** Runs hourly in the `kargo` namespace and automatically removes old unused Freight (default **`maxRetainedFreight: 20`** per Warehouse) and old Promotions. Anything currently running in `qa`, `uat`, or `prod` is never deleted.
2. **`Warehouse` `discoveryLimit`:** In `kargo/kargo-pipeline.yaml`, defaults to the **`20`** newest tags from GHCR/ACR (can be lowered to e.g. `5` or `10` for a shorter UI carousel).
3. **Container Registry Retention:** Actual image storage cleanup is configured in **GHCR / ACR** (e.g. an ACR retention policy or purge task deleting untagged or >30-day-old images).

---

## Canary Deployments with Argo Rollouts

Replacing a standard Kubernetes `Deployment` with an **[Argo Rollouts](https://argoproj.github.io/argo-rollouts/) `Rollout`** lets new versions receive a small slice of traffic first, verify health automatically, and roll back if errors spike:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: garpunkal-prod
spec:
  replicas: 4
  strategy:
    canary:
      steps:
        - setWeight: 25       # Send 25% of traffic to the new version
        - pause: { duration: 1m }
        - analysis:           # Run AnalysisTemplate (HTTP / Prometheus check)
            templates:
              - templateName: http-smoke-test
        - setWeight: 50
        - pause: {}           # Wait for manual promotion to 100%
```

- **Pairs with Traefik:** Traefik can split traffic smoothly across stable and canary Services.
- **Pairs with Kargo:** Kargo already uses Argo Rollouts **`AnalysisTemplate`s** (`kargo/analysis-template.yaml`) to run smoke tests on `qa` and `uat` before allowing promotion downstream.
- **Instant rollback:** If the analysis fails, Argo Rollouts automatically aborts the canary and sends 100% of traffic back to the stable ReplicaSet.
