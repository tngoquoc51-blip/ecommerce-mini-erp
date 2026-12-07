# Ecommerce & Mini ERP – Hệ thống Quản lý Bán hàng & Chuỗi Cung ứng

Đồ án tốt nghiệp + triển khai thực tế cho chuỗi cửa hàng.

```
ecommerce-mini-erp/
├── backend/        Laravel 11+ (API, nghiệp vụ, chia module)   → cổng 8000
├── frontend/       React + Vite + TypeScript (Admin/POS + Web bán hàng) → cổng 5173
├── ai-service/     Python FastAPI (dự báo, gợi ý, bất thường)  → cổng 8001
├── database/       Script khởi tạo MySQL (DB + tài khoản app + tài khoản AI chỉ đọc)
├── docs/           Kiến trúc, hợp đồng API, lộ trình
├── scripts/        Script cài đặt backend (Windows/Laragon + Linux/macOS)
└── docker-compose.yml   MySQL + Redis + AI service (dùng khi dev / triển khai)
```

## Ranh giới Frontend – Backend

| | Backend | Frontend |
|---|---|---|
| Vai trò | Toàn bộ nghiệp vụ, kiểm tra quyền, trừ/giữ tồn kho, giao dịch DB | Chỉ hiển thị và gọi API, không chứa luật nghiệp vụ |
| Giao tiếp | JSON qua `/api/v1/*`, xác thực Bearer token (Sanctum) | `src/lib/api.ts` (axios) |
| Hợp đồng | `docs/API.md` | Kiểu TypeScript trong `src/types/` |

Hai người có thể làm song song: chốt `docs/API.md` trước, frontend dùng đúng các endpoint đó.

## Cài đặt nhanh (Windows + Laragon)

> Mã nguồn backend trong repo là **phần nghiệp vụ** (app/, database/, routes/). Phần khung Laravel (vendor, artisan, config…) được tạo bằng Composer qua script, vì vậy cần mạng khi chạy lần đầu.

1. Bật Laragon → **Start All** (MySQL 3306). Cài PHP 8.2+, Composer, Node 20+, Python 3.11+.
2. Tạo database: mở HeidiSQL, chạy `database/01_init.sql` (nhớ đổi mật khẩu).
3. Cài backend:
   ```powershell
   cd ecommerce-mini-erp
   .\scripts\setup-backend.ps1
   ```
   (Linux/macOS: `bash scripts/setup-backend.sh`)
4. Sửa `backend/.env` theo `backend/.env.example` (DB_USERNAME, DB_PASSWORD…), rồi:
   ```bash
   cd backend
   php artisan migrate --seed
   php artisan serve            # http://127.0.0.1:8000
   ```
   Sau khi migrate xong, chạy `database/02_grant_ai_views.sql` bằng root để cấp quyền đọc view cho tài khoản AI.
5. Frontend:
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev                  # http://localhost:5173
   ```
6. AI service (làm sau, khi đã có dữ liệu bán hàng):
   ```bash
   cd ai-service
   python -m venv .venv && .venv\Scripts\activate
   pip install -r requirements.txt
   cp .env.example .env
   uvicorn app.main:app --port 8001 --reload
   ```

Tài khoản mẫu sau khi seed: `admin@example.com` / `password` (đổi ngay khi dùng thật).

## Chạy test backend
```bash
cd backend && php artisan test
```
Có test cho `InventoryService` (không bán quá tồn, giữ chỗ, giá vốn bình quân).

## Thứ tự làm đề xuất (khớp lộ trình trong `docs/ROADMAP.md`)
1. Backend: auth + chi nhánh + catalog → kho (`InventoryService`) → mua hàng (PO/GRN) → POS.
2. Frontend: đăng nhập, layout, sản phẩm, tồn kho, PO, POS.
3. Web bán hàng (storefront) → thanh toán sandbox.
4. AI: dự báo nhu cầu → đề xuất PO nháp.

## Quy ước
- Mọi bảng nghiệp vụ có `branch_id`, `created_by`; dùng soft delete.
- Tồn kho **chỉ** thay đổi qua `InventoryService` (mỗi lần thay đổi ghi 1 dòng `stock_movements`).
- AI chỉ đọc qua tài khoản MySQL `erp_ai` trên các view `v_*`; AI chỉ đề xuất, người duyệt.
- Không commit `.env`.
