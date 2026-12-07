# Tạo khung Laravel rồi chép phần nghiệp vụ (overlay) đè lên. Chạy trong PowerShell (Laragon có sẵn Composer).
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

if (Test-Path "backend\artisan") {
  Write-Host "backend/ da co Laravel. Dung de tranh ghi de."; exit 0
}

Rename-Item "backend" "backend_overlay"
composer create-project laravel/laravel backend --prefer-dist
Set-Location "backend"
php artisan install:api --no-interaction
Set-Location $Root

# Chep overlay de len khung Laravel
Copy-Item "backend_overlay\*" "backend" -Recurse -Force
Copy-Item "backend_overlay\.env.example" "backend\.env.example" -Force
Remove-Item "backend_overlay" -Recurse -Force

Set-Location "backend"
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
php artisan key:generate
Write-Host ""
Write-Host "Xong. Sua backend/.env (DB_*), roi chay: php artisan migrate --seed"
