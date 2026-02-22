# Fix PATH - Remove incorrect entries and add correct directories
# PATH should contain directories, not full file paths

Write-Host "Checking PATH for incorrect entries..." -ForegroundColor Cyan

# Get current user PATH
$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
$pathArray = $currentPath -split ';' | Where-Object { $_ -ne '' }

# Find incorrect entries (contain .exe)
$incorrectEntries = $pathArray | Where-Object { $_ -like "*.exe" }
$correctEntries = $pathArray | Where-Object { $_ -notlike "*.exe" }

if ($incorrectEntries) {
    Write-Host "Found incorrect PATH entries (contain .exe):" -ForegroundColor Yellow
    foreach ($entry in $incorrectEntries) {
        Write-Host "  - $entry" -ForegroundColor Red
        
        # Try to extract directory from .exe path
        $dir = Split-Path $entry -Parent
        if ($dir -and (Test-Path $dir)) {
            Write-Host "    -> Should be: $dir" -ForegroundColor Green
            if ($correctEntries -notcontains $dir) {
                $correctEntries += $dir
            }
        }
    }
    
    Write-Host "`nFixing PATH..." -ForegroundColor Cyan
    $newPath = ($correctEntries | Sort-Object -Unique) -join ';'
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    Write-Host "PATH fixed! Restart PowerShell to take effect." -ForegroundColor Green
} else {
    Write-Host "No incorrect entries found." -ForegroundColor Green
}

# Add correct paths if needed
$pathsToAdd = @(
    "D:\suiup-Windows-msvc-x86_64",
    "$env:USERPROFILE\Local\bin"
)

$updated = $false
foreach ($pathToAdd in $pathsToAdd) {
    if ($pathToAdd -and (Test-Path $pathToAdd)) {
        if ($correctEntries -notcontains $pathToAdd) {
            Write-Host "Adding: $pathToAdd" -ForegroundColor Cyan
            $correctEntries += $pathToAdd
            $updated = $true
        } else {
            Write-Host "Already in PATH: $pathToAdd" -ForegroundColor Yellow
        }
    }
}

if ($updated) {
    $newPath = ($correctEntries | Sort-Object -Unique) -join ';'
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    Write-Host "PATH updated!" -ForegroundColor Green
}

# Temporarily add to current session
$env:Path = ($correctEntries | Sort-Object -Unique) -join ';'

Write-Host "`nVerifying..." -ForegroundColor Cyan
try {
    $suiupVersion = & suiup --version 2>&1
    Write-Host "suiup: $suiupVersion" -ForegroundColor Green
} catch {
    Write-Host "suiup not found in current session (restart PowerShell)" -ForegroundColor Yellow
}

try {
    $suiVersion = & sui --version 2>&1
    Write-Host "sui: $suiVersion" -ForegroundColor Green
} catch {
    Write-Host "sui not found in current session (restart PowerShell)" -ForegroundColor Yellow
}

Write-Host "`nTip: Restart PowerShell for changes to take effect fully." -ForegroundColor Yellow
