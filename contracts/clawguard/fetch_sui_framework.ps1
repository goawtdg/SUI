# Fetch Sui framework via mirror (no direct GitHub needed)
# Run from: contracts\clawguard

$ErrorActionPreference = "Stop"
$Commit = "868c226359ef914f1f3b080518f27eb13d8967f5"
$GitHubZip = "https://github.com/MystenLabs/sui/archive/$Commit.zip"
$OutDir = $PSScriptRoot
$ZipPath = Join-Path $OutDir "sui-archive.zip"
$ExtractDir = Join-Path $OutDir "sui-repo"
$ArchiveRoot = "sui-$Commit"

# Try these mirrors in order (prefix + GitHub URL = mirror zip URL)
$Mirrors = @(
    "https://mirror.ghproxy.com/",
    "https://ghproxy.net/",
    "https://gh.h233.eu.org/",
    "https://ghproxy.com/"
)

$MoveStdlibPath = Join-Path $ExtractDir "move-stdlib"
if (Test-Path $MoveStdlibPath -PathType Container) {
    Write-Host "sui-repo already exists, skip. Delete it to re-download."
    exit 0
}

function Test-ZipValid {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return $false }
    $size = (Get-Item $Path).Length
    if ($size -lt 5000000) { return $false }
    $bytes = [System.IO.File]::ReadAllBytes($Path) | Select-Object -First 2
    return ($bytes[0] -eq 80 -and $bytes[1] -eq 75)
}

$downloaded = $false
if (Test-ZipValid $ZipPath) {
    Write-Host "Using existing sui-archive.zip"
    $downloaded = $true
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
foreach ($base in $Mirrors) {
    if ($downloaded) { break }
    $url = $base + $GitHubZip
    Write-Host "Trying: $base..."
    try {
        Invoke-WebRequest -Uri $url -OutFile $ZipPath -UseBasicParsing -TimeoutSec 60
        if (Test-ZipValid $ZipPath) {
            $downloaded = $true
            Write-Host "OK (valid zip)."
            break
        }
        $sz = (Get-Item $ZipPath).Length
        Write-Host "  Invalid response (size: $sz)."
    } catch {
        Write-Host "  Failed: $($_.Exception.Message)"
    }
    if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
}

if (-not $downloaded) {
    Write-Host ""
    Write-Host "All mirrors failed or returned non-zip. Options:"
    Write-Host "1. Use VPN/proxy, then run this script again (it will try mirrors)."
    Write-Host "2. In browser (with VPN if needed), download:"
    Write-Host "   $GitHubZip"
    Write-Host "   Save as: $ZipPath"
    Write-Host "   Then run this script again; it will use the existing zip if valid."
    Write-Host "3. On another PC with GitHub access, download the zip, copy sui-repo here."
    throw "No valid zip. See above for manual steps."
}

Write-Host "Extracting..."
try {
    Expand-Archive -Path $ZipPath -DestinationPath $OutDir -Force
} catch {
    Remove-Item $ZipPath -Force -ErrorAction SilentlyContinue
    if (Test-Path (Join-Path $OutDir $ArchiveRoot)) { Remove-Item (Join-Path $OutDir $ArchiveRoot) -Recurse -Force }
    Write-Host "Extract failed. Try manual download in browser: $GitHubZip"
    throw
}

$Src = Join-Path (Join-Path $OutDir $ArchiveRoot) "crates\sui-framework\packages"
if (-not (Test-Path $Src)) {
    Remove-Item $ZipPath -Force -ErrorAction SilentlyContinue
    $arDir = Join-Path $OutDir $ArchiveRoot
    if (Test-Path $arDir) { Remove-Item $arDir -Recurse -Force }
    throw "packages folder not found after extract."
}

New-Item -ItemType Directory -Path $ExtractDir -Force | Out-Null
Copy-Item (Join-Path $Src "move-stdlib") $MoveStdlibPath -Recurse -Force
# repo folder is "sui-framework", we copy to "sui" for Move.toml dependency path
Copy-Item (Join-Path $Src "sui-framework") (Join-Path $ExtractDir "sui") -Recurse -Force

Remove-Item $ZipPath -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $OutDir $ArchiveRoot) -Recurse -Force -ErrorAction SilentlyContinue

Write-Host "Done. Run: sui move build"
