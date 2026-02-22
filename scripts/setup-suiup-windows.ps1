# Setup suiup on Windows - Add to PATH
# Usage: .\scripts\setup-suiup-windows.ps1
#        .\scripts\setup-suiup-windows.ps1 -SuiupPath "C:\path\to\suiup-Windows-msvc-x86_64"
# Download: https://github.com/MystenLabs/suiup/releases

param(
    [string]$SuiupPath
)

if (-not $SuiupPath) {
    # Try common locations
    $candidates = @(
        (Join-Path $PSScriptRoot "..\suiup-Windows-msvc-x86_64"),
        (Join-Path $env:USERPROFILE "suiup-Windows-msvc-x86_64"),
        (Join-Path $env:LOCALAPPDATA "suiup-Windows-msvc-x86_64")
    )
    foreach ($c in $candidates) {
        if (Test-Path (Join-Path $c "suiup.exe")) {
            $SuiupPath = $c
            break
        }
    }
}

$suiupPath = $SuiupPath
$suiupExe = Join-Path $suiupPath "suiup.exe"

if (-not $suiupPath -or -not (Test-Path $suiupExe)) {
    Write-Host "Error: Cannot find suiup.exe" -ForegroundColor Red
    Write-Host "Download from https://github.com/MystenLabs/suiup/releases, extract, then run:" -ForegroundColor Yellow
    Write-Host '  .\scripts\setup-suiup-windows.ps1 -SuiupPath "C:\path\to\suiup-Windows-msvc-x86_64"' -ForegroundColor Cyan
    exit 1
}

Write-Host "Found suiup.exe: $suiupExe" -ForegroundColor Green

# Check if already in PATH
$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($currentPath -like "*$suiupPath*") {
    Write-Host "suiup path is already in PATH" -ForegroundColor Yellow
} else {
    Write-Host "Adding $suiupPath to PATH..." -ForegroundColor Cyan
    [Environment]::SetEnvironmentVariable("Path", "$currentPath;$suiupPath", "User")
    Write-Host "Added to user PATH (restart PowerShell to take effect)" -ForegroundColor Green
}

# Temporarily add to current session
$env:Path += ";$suiupPath"

Write-Host "`nVerifying installation..." -ForegroundColor Cyan
try {
    $version = & suiup --version 2>&1
    Write-Host "suiup version: $version" -ForegroundColor Green
    Write-Host "`nYou can now run: suiup install sui@testnet" -ForegroundColor Green
} catch {
    Write-Host "Warning: Cannot run suiup --version, may need to restart PowerShell" -ForegroundColor Yellow
}

Write-Host "`nTip: If command still not available, restart PowerShell or run:" -ForegroundColor Yellow
Write-Host '$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")' -ForegroundColor Cyan
