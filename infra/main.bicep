targetScope = 'resourceGroup'

@description('Azure region for all resources')
param location string = resourceGroup().location

@description('Short prefix used to build globally unique resource names (lowercase, alphanumeric)')
@minLength(3)
@maxLength(12)
param prefix string = 'garpunkal'

@description('Environments that each get their own Azure Key Vault')
param environments array = [
  'qa'
  'uat'
  'prod'
]

@description('VM size for AKS nodes')
param nodeVmSize string = 'Standard_D2s_v5'

@description('Number of worker nodes in the user pool (mirrors local 2-worker kind setup)')
@minValue(1)
@maxValue(10)
param workerNodeCount int = 2

@description('Kubernetes version (leave empty for AKS default)')
param kubernetesVersion string = ''

var uniqueSuffix = substring(uniqueString(resourceGroup().id), 0, 5)
var acrName = '${prefix}acr${uniqueSuffix}'
var aksName = '${prefix}-aks'
var esoIdentityName = '${prefix}-eso-identity'
var sharedKvName = '${prefix}-kv-shared-${uniqueSuffix}'

var tags = {
  project: 'argocd-gitops'
  managedBy: 'bicep'
}

// ---------------------------------------------------------------------------
// 1. Azure Container Registry (ACR) — replaces local kind-registry / GHCR
// ---------------------------------------------------------------------------
resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: acrName
  location: location
  tags: tags
  sku: {
    name: 'Basic'
  }
  properties: {
    adminUserEnabled: false
  }
}

// ---------------------------------------------------------------------------
// 2. AKS Cluster (OIDC Issuer + Workload Identity enabled)
// ---------------------------------------------------------------------------
resource aks 'Microsoft.ContainerService/managedClusters@2024-09-01' = {
  name: aksName
  location: location
  tags: tags
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    kubernetesVersion: !empty(kubernetesVersion) ? kubernetesVersion : null
    dnsPrefix: '${prefix}-aks'
    oidcIssuerProfile: {
      enabled: true
    }
    securityProfile: {
      workloadIdentity: {
        enabled: true
      }
    }
    networkProfile: {
      networkPlugin: 'azure'
      loadBalancerSku: 'standard'
    }
    agentPoolProfiles: [
      {
        name: 'system'
        count: 1
        vmSize: nodeVmSize
        osType: 'Linux'
        mode: 'System'
      }
      {
        name: 'workers'
        count: workerNodeCount
        vmSize: nodeVmSize
        osType: 'Linux'
        mode: 'User'
      }
    ]
  }
}

// Grant AKS kubelet identity AcrPull (no imagePullSecrets needed!)
var acrPullRoleId = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '7f951dda-4ed3-4680-a7ca-43fe172d538d'
)

resource aksAcrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, aks.id, acrPullRoleId)
  scope: acr
  properties: {
    roleDefinitionId: acrPullRoleId
    principalId: aks.properties.identityProfile.kubeletidentity.objectId
    principalType: 'ServicePrincipal'
  }
}

// ---------------------------------------------------------------------------
// 3. Azure Key Vaults — one per environment + one shared vault
// ---------------------------------------------------------------------------
resource envKeyVaults 'Microsoft.KeyVault/vaults@2023-07-01' = [for env in environments: {
  name: '${prefix}-kv-${env}-${uniqueSuffix}'
  location: location
  tags: union(tags, { environment: env })
  properties: {
    tenantId: subscription().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
  }
}]

resource sharedKeyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: sharedKvName
  location: location
  tags: union(tags, { scope: 'shared' })
  properties: {
    tenantId: subscription().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
  }
}

// ---------------------------------------------------------------------------
// 4. Managed Identity + Workload Identity Federation for External Secrets Operator
// ---------------------------------------------------------------------------
resource esoIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: esoIdentityName
  location: location
  tags: tags
}

resource esoFederatedCred 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: esoIdentity
  name: 'eso-federated-credential'
  properties: {
    issuer: aks.properties.oidcIssuerProfile.issuerURL
    subject: 'system:serviceaccount:external-secrets:external-secrets'
    audiences: [
      'api://AzureADTokenExchange'
    ]
  }
}

// Grant ESO "Key Vault Secrets User" on every environment Key Vault + shared Key Vault
var kvSecretsUserRoleId = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '4633458b-17de-408a-b874-0445c86b69e6'
)

resource esoEnvKvRoles 'Microsoft.Authorization/roleAssignments@2022-04-01' = [for (env, i) in environments: {
  name: guid(envKeyVaults[i].id, esoIdentity.id, kvSecretsUserRoleId)
  scope: envKeyVaults[i]
  properties: {
    roleDefinitionId: kvSecretsUserRoleId
    principalId: esoIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}]

resource esoSharedKvRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(sharedKeyVault.id, esoIdentity.id, kvSecretsUserRoleId)
  scope: sharedKeyVault
  properties: {
    roleDefinitionId: kvSecretsUserRoleId
    principalId: esoIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}]

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------
output aksName string = aks.name
output oidcIssuerUrl string = aks.properties.oidcIssuerProfile.issuerURL
output acrName string = acr.name
output acrLoginServer string = acr.properties.loginServer
output esoIdentityClientId string = esoIdentity.properties.clientId
output sharedKeyVaultUri string = sharedKeyVault.properties.vaultUri
output envKeyVaultUris array = [for (env, i) in environments: {
  env: env
  name: envKeyVaults[i].name
  vaultUri: envKeyVaults[i].properties.vaultUri
}]
