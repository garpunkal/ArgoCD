using './main.bicep'

param location = 'uksouth'
param prefix = 'garpunkal'
param nodeVmSize = 'Standard_D2s_v5'
param workerNodeCount = 2
param environments = [
  'qa'
  'uat'
  'prod'
]
