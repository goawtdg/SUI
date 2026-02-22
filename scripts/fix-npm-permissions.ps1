# Fix npm global installation permissions on Windows
# This script changes npm's global directory to a user-writable location

Write-Host "Fixing npm Global Installation Permissions" -ForegroundColor Cyan
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host ""

# Create new global directory in user AppData
$newGlobalDir = "$env:APPDATA\npm-global"
$newGlobalBin = "$newGlobalDir"

Write-Host "Current npm global prefix:" -ForegroundColor Yellow
$currentPrefix = npm config get prefix
Write-Host "  $currentPrefix" -ForegroundColor Gray

Write-Host "`nCreating new global directory..." -ForegroundColor Yellow
if (-not (Test-Path $newGlobalDir)) {
    New-Item -ItemType Directory -Path $newGlobalDir -Force | Out-Null
    Write-Host "Created: $newGlobalDir" -ForegroundColor Green
} else {
    Write-Host "Already exists: $newGlobalDir" -ForegroundColor Green
}

Write-Host "`nUpdating npm configuration..." -ForegroundColor Yellow
npm config set prefix $newGlobalDir

Write-Host "`nNew npm global prefix:" -ForegroundColor Yellow
$newPrefix = npm config get prefix
Write-Host "  $newPrefix" -ForegroundColor Green

# Add to PATH
Write-Host "`nAdding to PATH..." -ForegroundColor Yellow
$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($currentPath -notlike "*$newGlobalBin*") {
    [Environment]::SetEnvironmentVariable("Path", "$currentPath;$newGlobalBin", "User")
    Write-Host "Added to user PATH: $newGlobalBin" -ForegroundColor Green
    Write-Host "`nIMPORTANT: Restart PowerShell for PATH changes to take effect!" -ForegroundColor Yellow
} else {
    Write-Host "Already in PATH" -ForegroundColor Green
}

Write-Host "`nDone! Now you can install OpenClaw without admin rights:" -ForegroundColor Green
Write-Host "  npm install -g openclaw@latest" -ForegroundColor Cyan
Write-Host "`nRemember to restart PowerShell first!" -ForegroundColor Yellow
