# Install OpenClaw via npm only (bypass antivirus)
# This method doesn't use the installer script

Write-Host "Installing OpenClaw via npm (no installer script)" -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Cyan
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "WARNING: Not running as Administrator" -ForegroundColor Yellow
    Write-Host "Some operations may require admin rights." -ForegroundColor Yellow
    Write-Host "If installation fails, try:" -ForegroundColor Yellow
    Write-Host "  1. Right-click PowerShell -> Run as Administrator" -ForegroundColor Cyan
    Write-Host "  2. Or use: npm install -g openclaw@latest --force" -ForegroundColor Cyan
    Write-Host ""
}

# Check Node.js
Write-Host "Checking Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "Node.js version: $nodeVersion" -ForegroundColor Green
    
    # Parse version: v22.11.0 -> [22, 11, 0]
    $versionParts = $nodeVersion -replace 'v', '' -split '\.'
    $nodeMajor = [int]$versionParts[0]
    $nodeMinor = [int]$versionParts[1]
    $nodePatch = [int]$versionParts[2]
    
    # OpenClaw requires Node.js >= 22.12.0
    $requiredMajor = 22
    $requiredMinor = 12
    
    if ($nodeMajor -lt $requiredMajor -or ($nodeMajor -eq $requiredMajor -and $nodeMinor -lt $requiredMinor)) {
        Write-Host "`nWARNING: OpenClaw requires Node.js >= 22.12.0" -ForegroundColor Red
        Write-Host "Current version: $nodeVersion" -ForegroundColor Red
        Write-Host "`nPlease upgrade Node.js:" -ForegroundColor Yellow
        Write-Host "  1. Download from: https://nodejs.org/" -ForegroundColor Cyan
        Write-Host "  2. Or use winget: winget install OpenJS.NodeJS.LTS" -ForegroundColor Cyan
        Write-Host "  3. Or use nvm-windows: nvm install 22.12.0" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "After upgrading, restart PowerShell and run this script again." -ForegroundColor Yellow
        exit 1
    }
} catch {
    Write-Host "ERROR: Node.js not found!" -ForegroundColor Red
    Write-Host "Please install Node.js 22.12+ from https://nodejs.org/" -ForegroundColor Yellow
    exit 1
}

# Check npm
Write-Host "`nChecking npm..." -ForegroundColor Yellow
try {
    $npmVersion = npm --version
    Write-Host "npm version: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "ERROR: npm not found!" -ForegroundColor Red
    exit 1
}

# Install OpenClaw
Write-Host "`nInstalling OpenClaw..." -ForegroundColor Cyan
Write-Host "This may take a few minutes..." -ForegroundColor Yellow
Write-Host ""

try {
    # Try with --force to bypass permission issues
    if ($isAdmin) {
        npm install -g openclaw@latest
    } else {
        Write-Host "Attempting installation without admin rights..." -ForegroundColor Yellow
        npm install -g openclaw@latest --force
    }
    
    Write-Host "`nInstallation successful!" -ForegroundColor Green
    Write-Host "`nNext steps:" -ForegroundColor Yellow
    Write-Host "  1. Run configuration wizard:" -ForegroundColor Cyan
    Write-Host "     openclaw onboard --install-daemon" -ForegroundColor White
    Write-Host ""
    Write-Host "  2. Or check if already configured:" -ForegroundColor Cyan
    Write-Host "     openclaw doctor" -ForegroundColor White
    Write-Host "     openclaw status" -ForegroundColor White
    Write-Host ""
    Write-Host "  3. Start Gateway:" -ForegroundColor Cyan
    Write-Host "     openclaw start" -ForegroundColor White
    Write-Host ""
    Write-Host "  4. Open dashboard:" -ForegroundColor Cyan
    Write-Host "     openclaw dashboard" -ForegroundColor White
    
} catch {
    Write-Host "`nERROR: Installation failed!" -ForegroundColor Red
    Write-Host "Error: $_" -ForegroundColor Red
    Write-Host "`nTroubleshooting:" -ForegroundColor Yellow
    
    if ($_.Exception.Message -match "EPERM|permission|denied") {
        Write-Host "`nPERMISSION ERROR DETECTED" -ForegroundColor Red
        Write-Host "Solutions:" -ForegroundColor Yellow
        Write-Host "  1. Run PowerShell as Administrator:" -ForegroundColor Cyan
        Write-Host "     Right-click PowerShell -> Run as Administrator" -ForegroundColor White
        Write-Host "     Then run this script again" -ForegroundColor White
        Write-Host ""
        Write-Host "  2. Or change npm global directory:" -ForegroundColor Cyan
        Write-Host "     mkdir $env:APPDATA\npm-global" -ForegroundColor White
        Write-Host "     npm config set prefix `"$env:APPDATA\npm-global`"" -ForegroundColor White
        Write-Host "     Add to PATH: $env:APPDATA\npm-global" -ForegroundColor White
        Write-Host ""
        Write-Host "  3. Or disable antivirus temporarily" -ForegroundColor Cyan
    } else {
        Write-Host "  1. Check npm permissions: npm config get prefix" -ForegroundColor Cyan
        Write-Host "  2. Try with admin rights (Right-click PowerShell -> Run as Administrator)" -ForegroundColor Cyan
        Write-Host "  3. Check internet connection" -ForegroundColor Cyan
        Write-Host "  4. Check Node.js version (need >= 22.12.0)" -ForegroundColor Cyan
    }
    exit 1
}

# Verify installation
Write-Host "`nVerifying installation..." -ForegroundColor Cyan
try {
    $version = openclaw --version 2>&1
    Write-Host "OpenClaw version: $version" -ForegroundColor Green
} catch {
    Write-Host "WARNING: openclaw command not found in PATH" -ForegroundColor Yellow
    Write-Host "`nTry:" -ForegroundColor Yellow
    Write-Host "  1. Restart PowerShell" -ForegroundColor Cyan
    Write-Host "  2. Check npm global path: npm prefix -g" -ForegroundColor Cyan
    Write-Host "  3. Add it to PATH if needed" -ForegroundColor Cyan
}
