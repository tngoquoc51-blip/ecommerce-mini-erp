#!/usr/bin/env bash
# Tạo khung Laravel rồi chép phần nghiệp vụ (overlay) đè lên.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ -f backend/artisan ]; then
  echo "backend/ đã có Laravel. Dừng để tránh ghi đè."; exit 0
fi

mv backend backend_overlay
composer create-project laravel/laravel backend --prefer-dist
cd backend
php artisan install:api --no-interaction      # cài Sanctum + routes/api.php
cd "$ROOT"

# Chép overlay đè lên khung Laravel
cp -R backend_overlay/. backend/
rm -rf backend_overlay

cd backend
[ -f .env ] || cp .env.example .env
php artisan key:generate
echo
echo "Xong. Sửa backend/.env (DB_*), rồi chạy: php artisan migrate --seed"
