# Security & Secrets

## Supply Chain & CI
- **Trivy CVE gating:** `_build-and-push-template.yml` scans every pushed image with `exit-code: "1"` (`ignore-unfixed: true`, `CRITICAL,HIGH`).
- **Patched base images:** `nginx:alpine` Dockerfiles run `RUN apk upgrade --no-cache` at build time.
- **GitHub protections:** **Secret Scanning**, **Push Protection**, and weekly **Dependabot** PRs (`github-actions` + all 5 `docker/*` directories) are enabled.
- **Non-root runtime:** `wall-astro` runs as non-root `USER node` (`runAsNonRoot: true`, `runAsUser: 1000`); all 5 sites enforce `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]`.

## Secrets Management (Infisical Cloud + ESO)
1. **`SecretStore/infisical`** connects to **Infisical Cloud** (free tier; **Azure Key Vault** on AKS) using the local-only `infisical-auth` Secret created from gitignored `.env.local` by `scripts/start.ps1`.
2. **`ExternalSecret`** pulls secrets from Infisical's `dev` environment every `10s` into each pod's Kubernetes `Secret` in place (`SHARED_KEY` across all 11 app instances, plus `WALLHAVEN_API_KEY` / `PIXABAY_API_KEY` on `wall-astro`).
3. **Stakater Reloader** detects changes and triggers zero-downtime rolling restarts (`preStop: sleep 3` + `minReadySeconds: 5`).

Rotate `SHARED_KEY` across all 11 apps:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\rotate-shared-key.ps1 -Value "demo-live-999"
```

## Cluster & Network Hardening
- **TLS everywhere:** `deployment/local/cluster-issuer.yaml` runs a local `cert-manager` CA (`local-ca-issuer`) issuing TLS certs for every Ingress host (swap for Let's Encrypt on AKS).
- **Kubernetes `NetworkPolicy`:** Default-deny ingress/egress in `deployment/common/helm/web-app/templates/networkpolicy.yaml` (allows Traefik, same namespace, Kargo smoke-test namespaces, DNS `53`, and external HTTPS `443`).
  - *Note: Default `kind` CNI (`kindnet`) accepts `NetworkPolicy` without enforcing; AKS with Azure CNI/Calico/Cilium enforces strictly.*
- **Zero secrets in Git:** `.env.local` is gitignored; `infisical-auth`, `github-creds`, and `kargo-github-webhook-secret` exist only in the cluster.
