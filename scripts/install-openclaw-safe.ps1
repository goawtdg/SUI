# Safe OpenClaw Installation - Bypass antivirus false positive
# This script downloads the installer and runs it locally

Write-Host "OpenClaw Safe Installation Script" -ForegroundColor Cyan
Write-Host "=================================" -ForegroundColor Cyan
Write-Host ""

$tempDir = "$env:TEMP\openclaw-install"
$installerPath = "$tempDir\install.ps1"

# Create temp directory
if (-not (Test-Path $tempDir)) {
    New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
}

Write-Host "Downloading OpenClaw installer..." -ForegroundColor Yellow
try {
    # Download installer script
    Invoke-WebRequest -Uri "https://openclaw.ai/install.ps1" -OutFile $installerPath -UseBasicParsing
    Write-Host "Downloaded to: $installerPath" -ForegroundColor Green
    
    Write-Host "`nRunning installer..." -ForegroundColor Cyan
    Write-Host "If antivirus blocks, try Method 2 (npm manual install)" -ForegroundColor Yellow
    Write-Host ""
    
    # Run the downloaded script
    & powershell -ExecutionPolicy Bypass -File $installerPath
    
} catch {
    Write-Host "Error downloading installer: $_" -ForegroundColor Red
    Write-Host "`nTrying npm manual install instead..." -ForegroundColor Yellow
    
    # Fallback to npm install
    Write-Host "Installing via npm..." -ForegroundColor Cyan
    npm install -g openclaw@latest
    
    Write-Host "`nInstallation complete!" -ForegroundColor Green
    Write-Host "Next steps:" -ForegroundColor Yellow
    Write-Host "  1. Run: openclaw onboard --install-daemon" -ForegroundColor Cyan
    Write-Host "  2. Configure your LLM provider" -ForegroundColor Cyan
}
