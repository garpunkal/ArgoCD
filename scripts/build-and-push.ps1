# Copies the built garpunkal.dev dist/ site into docker/dist, builds the image,
# and pushes it to the local kind container registry (localhost:5001).
param(
    [string]$Tag = "v1",
    [string]$SourceDist = "C:\git\github.com\garpunkal\garpunkal.dev\dist"
)
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$dockerDir = Join-Path $repoRoot "docker"
$dockerDist = Join-Path $dockerDir "dist"
$image = "localhost:5001/garpunkal-web:$Tag"

if (-not (Test-Path (Join-Path $SourceDist "index.html"))) {
    Write-Error "Built site not found at $SourceDist. Run 'npm run build' in garpunkal.dev first."
    exit 1
}

Write-Host "Syncing built site from $SourceDist..." -ForegroundColor Cyan
if (Test-Path $dockerDist) { Remove-Item -Recurse -Force $dockerDist }
Copy-Item -Recurse -Force $SourceDist $dockerDist

Write-Host "Building $image..." -ForegroundColor Cyan
docker build -t $image $dockerDir
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Pushing $image..." -ForegroundColor Cyan
docker push $image
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Done! Pushed $image to local registry." -ForegroundColor Green
