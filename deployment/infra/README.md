# Azure Infrastructure (Bicep)

Provisions the real **Azure / AKS** equivalent of the local `kind` sandbox:

| Resource | Purpose |
|----------|---------|
| **AKS** (`1` system + `2` worker nodes) | OIDC Issuer & **Azure Workload Identity** enabled |
| **ACR** (Basic, `adminUserEnabled: false`) | Private container registry with `AcrPull` RBAC assigned to AKS |
| **Key Vault × 4** (`qa`, `uat`, `prod`, `shared`) | RBAC-enabled Key Vaults replacing local **Infisical Cloud** secrets on AKS |
| **Managed Identity + Federated Credential** | Lets **ESO** read all 4 Key Vaults with **zero static secrets** |

## Files
- `main.bicep` — core Azure resources and RBAC assignments
- `main.bicepparam` — default parameters (`uksouth`, `Standard_D2s_v5`, 2 worker nodes)
- `bootstrap-cluster.ps1` — installs `cert-manager`, `Argo CD`, `Kargo`, `ESO` (Workload Identity), `Stakater Reloader`, and `Traefik` via Helm
- `azurekv-secretstores.yaml` — drop-in `ClusterSecretStore` manifests replacing local **Infisical Cloud** `SecretStore`

## Deploy

```powershell
# 1. Create resource group
az group create --name rg-garpunkal-gitops --location uksouth

# 2. Deploy Bicep
az deployment group create `
  --resource-group rg-garpunkal-gitops `
  --template-file deployment/infra/main.bicep `
  --parameters deployment/infra/main.bicepparam

# 3. Bootstrap platform controllers via Helm (pass outputs from step 2)
.\deployment\infra\bootstrap-cluster.ps1 `
  -ResourceGroup rg-garpunkal-gitops `
  -AksName "<aksName>" `
  -EsoClientId "<esoIdentityClientId>" `
  -KargoAdminPasswordHash "<bcrypt-hash>"

# 4. Update vaultUrl placeholders in azurekv-secretstores.yaml and apply
kubectl apply -f deployment/infra/azurekv-secretstores.yaml
```

> **Tip:** Before running `az deployment group create`, preview every change with `--what-if`.
