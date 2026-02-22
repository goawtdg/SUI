# Build ClawGuard plugin in repo and copy to OpenClaw extension directory.
# Use this when "openclaw plugins install" fails (e.g. spawn EINVAL) or when
# "npm install" in the extension folder fails with git SSH (e.g. libsignal-node).
# No npm install is run in the extension folder; node_modules come from the repo.

$ErrorActionPreference = "Stop"
$repoRoot = (Get-Item $PSScriptRoot).Parent.FullName
$extDir = Join-Path $env:USERPROFILE ".openclaw\extensions\clawguard"
$sdkDir = Join-Path $repoRoot "packages\clawguard-sdk"
$pluginDir = Join-Path $repoRoot "packages\clawguard-plugin"

Write-Host "ClawGuard extension: build in repo and copy to OpenClaw" -ForegroundColor Cyan
Write-Host "  Repo plugin: $pluginDir" -ForegroundColor Gray
Write-Host "  Extension:   $extDir" -ForegroundColor Gray
Write-Host ""

# 1. SDK: install + build
Write-Host "1. Building @clawguard/sdk..." -ForegroundColor Yellow
Push-Location $sdkDir
try {
    npm install
    npm run build
} finally {
    Pop-Location
}
Write-Host "   SDK build OK." -ForegroundColor Green

# 2. Plugin: install + build (esbuild bundle → dist/index.js 自包含，不依赖扩展目录 node_modules)
Write-Host "2. Building clawguard-plugin..." -ForegroundColor Yellow
Push-Location $pluginDir
try {
    npm install
    npm run build
} finally {
    Pop-Location
}
Write-Host "   Plugin build OK." -ForegroundColor Green

# 3. Ensure extension directory exists
if (-not (Test-Path $extDir)) {
    New-Item -ItemType Directory -Path $extDir -Force | Out-Null
    Write-Host "   Created extension dir: $extDir" -ForegroundColor Gray
}

# 4. Copy plugin contents (dist, node_modules, package.json, etc.) to extension dir
Write-Host "3. Copying plugin to extension directory..." -ForegroundColor Yellow
Get-ChildItem -Path $pluginDir -Force | ForEach-Object {
    $dest = Join-Path $extDir $_.Name
    if ($_.Name -eq "node_modules") {
        if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
        Copy-Item -Path $_.FullName -Destination $dest -Recurse -Force
    } else {
        if ($_.PSIsContainer) {
            if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
            Copy-Item -Path $_.FullName -Destination $dest -Recurse -Force
        } else {
            Copy-Item -Path $_.FullName -Destination $dest -Force
        }
    }
}
Write-Host "   Copy done." -ForegroundColor Green

Write-Host ""
Write-Host "Done. Restart OpenClaw Gateway (or run openclaw start) to load the plugin." -ForegroundColor Cyan
