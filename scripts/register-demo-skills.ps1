# Register "malicious" (risk 87) and "benign" (risk 20) on-chain for real demo.
# Run after: sui client publish (in contracts/clawguard)
# Set env: $env:CLAWGUARD_PACKAGE_ID = "0x..."; $env:CLAWGUARD_REGISTRY_ID = "0x..."

param(
    [string]$PackageId = $env:CLAWGUARD_PACKAGE_ID,
    [string]$RegistryId = $env:CLAWGUARD_REGISTRY_ID
)

if (-not $PackageId -or -not $RegistryId) {
    Write-Host "Usage: Set CLAWGUARD_PACKAGE_ID and CLAWGUARD_REGISTRY_ID (from publish output), then run:" -ForegroundColor Yellow
    Write-Host "  .\scripts\register-demo-skills.ps1" -ForegroundColor Cyan
    Write-Host "Or: .\scripts\register-demo-skills.ps1 -PackageId 0x... -RegistryId 0x..." -ForegroundColor Cyan
    exit 1
}

# skill_id as hex: "malicious"=0x6d616c6963696f7573, "benign"=0x62656e69676e, "transfer"=0x7472616e73666572
$ErrorActionPreference = "Continue"
Write-Host "Registering 'malicious' (risk 87)..." -ForegroundColor Cyan
sui client call --package $PackageId --module skill_registry --function register_skill_entry --args $RegistryId 0x6d616c6963696f7573 0x 87 0 --gas-budget 10000000
$n = 0; if ($LASTEXITCODE -ne 0) { $n++ }
Write-Host "Registering 'benign' (risk 20)..." -ForegroundColor Cyan
sui client call --package $PackageId --module skill_registry --function register_skill_entry --args $RegistryId 0x62656e69676e 0x 20 0 --gas-budget 10000000
if ($LASTEXITCODE -ne 0) { $n++ }
Write-Host "Registering 'transfer' (risk 20, for Agent using skillId transfer)..." -ForegroundColor Cyan
sui client call --package $PackageId --module skill_registry --function register_skill_entry --args $RegistryId 0x7472616e73666572 0x 20 0 --gas-budget 10000000
if ($LASTEXITCODE -ne 0) { $n++ }
if ($n -eq 3) {
    Write-Host "All calls failed. Check PackageId/RegistryId and gas." -ForegroundColor Red
    exit 1
}
Write-Host "Done. (Already-registered errors are OK.) Set CLAWGUARD_REGISTRY_ID and restart middleware." -ForegroundColor Green
Write-Host "  `$env:CLAWGUARD_REGISTRY_ID = `"$RegistryId`"" -ForegroundColor Cyan
Write-Host "  npm run middleware" -ForegroundColor Cyan
