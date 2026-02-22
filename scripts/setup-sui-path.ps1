# Add Sui CLI to PATH (Windows)
# This script adds %USERPROFILE%\Local\bin to PATH (where suiup creates symlinks)

$suiBinPath = "$env:USERPROFILE\Local\bin"
$suiExe = Join-Path $suiBinPath "sui.exe"

Write-Host "Checking Sui installation..." -ForegroundColor Cyan

# Check if Local\bin exists, if not create it
if (-not (Test-Path $suiBinPath)) {
    Write-Host "Creating directory: $suiBinPath" -ForegroundColor Cyan
    New-Item -ItemType Directory -Path $suiBinPath -Force | Out-Null
}

# Check if sui.exe exists (symlink or actual file)
if (-not (Test-Path $suiExe)) {
    Write-Host "Checking suiup installation..." -ForegroundColor Yellow
    
    # Check suiup default location
    $suiupPath = "$env:LOCALAPPDATA\suiup\binaries\testnet"
    $suiupExe = Get-ChildItem -Path $suiupPath -Filter "sui-*.exe" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    
    if ($suiupExe) {
        Write-Host "Found Sui binary at: $($suiupExe.FullName)" -ForegroundColor Green
        Write-Host "Note: suiup should create a symlink at $suiExe" -ForegroundColor Yellow
        Write-Host "Adding $suiBinPath to PATH anyway (suiup will create symlink there)" -ForegroundColor Cyan
    } else {
        Write-Host "Please run: suiup install sui@testnet" -ForegroundColor Yellow
        exit 1
    }
} else {
    Write-Host "Found Sui at: $suiExe" -ForegroundColor Green
}

# Check if already in PATH
$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($currentPath -like "*$suiBinPath*" -or $currentPath -like "*%USERPROFILE%\Local\bin*") {
    Write-Host "Sui path is already in PATH" -ForegroundColor Yellow
} else {
    Write-Host "Adding $suiBinPath to PATH..." -ForegroundColor Cyan
    [Environment]::SetEnvironmentVariable("Path", "$currentPath;$suiBinPath", "User")
    Write-Host "Added to user PATH (restart PowerShell to take effect)" -ForegroundColor Green
}

# Temporarily add to current session
$env:Path += ";$suiBinPath"

Write-Host "`nVerifying installation..." -ForegroundColor Cyan
try {
    $version = & sui --version 2>&1
    Write-Host "Sui version: $version" -ForegroundColor Green
    Write-Host "`nSui CLI is ready to use!" -ForegroundColor Green
} catch {
    Write-Host "Warning: Cannot run sui --version, may need to restart PowerShell" -ForegroundColor Yellow
    Write-Host "Try running: $suiExe --version" -ForegroundColor Cyan
}

Write-Host "`nTip: If command still not available, restart PowerShell or run:" -ForegroundColor Yellow
Write-Host '$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")' -ForegroundColor Cyan
