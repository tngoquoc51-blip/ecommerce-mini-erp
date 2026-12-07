# Kiến trúc

```
Trình duyệt (React PWA: Web bán hàng "/" + Admin/POS "/admin")
        │ HTTP/JSON  /api/v1
        ▼
Laravel (monolith theo module) ──queue (Redis, sau)──▶ AI Service (FastAPI)
        │                                               │ đọc view v_* bằng tài khoản chỉ đọc
        ▼                                               ▼
                    MySQL 8 (InnoDB, utf8mb4)
```

## Cấu trúc backend (theo module)

```
backend/app/Modules/
  Core/        Auth, Branch                      (users, roles, branches)
  Catalog/     Product, Variant + API công khai cho shop
  Inventory/   InventoryService, chuyển kho, thẻ kho
  Purchasing/  Supplier, PO, GRN, công nợ phải trả, PurchaseService
  Sales/       POS, ca làm, đơn online, khách hàng, OrderService
  Reports/     Dashboard
```
Mỗi module: `Models/`, `Services/` (nghiệp vụ), `Http/Controllers/` (mỏng, chỉ validate + gọi service).
Thêm module mới: tạo thư mục `app/Modules/<Ten>`, thêm migration và route trong `routes/api.php`.

## Cấu trúc frontend (theo tính năng)

```
frontend/src/
  features/<ten>/   trang + hook của từng nghiệp vụ (auth, dashboard, catalog, inventory, purchasing, orders, pos)
  shop/             web bán hàng công khai (giỏ hàng, checkout)
  components/       layout, RequireAuth
  lib/              api.ts (axios + token), format.ts
  types/            kiểu TS khớp docs/API.md
```

## Quy tắc bất biến

1. **Chỉ `InventoryService` được sửa tồn kho.** Mỗi lần: transaction + `lockForUpdate` + 1 dòng `stock_movements`. Nhiều dòng hàng → xử lý theo `variant_id` tăng dần (tránh deadlock).
2. **Server quyết định giá và tồn.** Frontend chỉ gửi `variant_id` + số lượng.
3. **Giá vốn bình quân gia quyền** cập nhật khi nhập; `order_items.unit_cost` chốt giá vốn lúc xuất (để tính lãi gộp).
4. **AI chỉ đề xuất.** Kết quả vào `ai_forecasts` / PO nháp (`source = ai_suggested`), người duyệt. Khi AI lỗi, bán hàng và kho vẫn chạy.
5. **AI đọc qua view `v_*`** bằng tài khoản `erp_ai` chỉ có SELECT trên các view đó (không đọc `users`, `customers`).
6. Không xóa cứng dữ liệu nghiệp vụ (soft delete). Không commit `.env`.

## Việc chưa có trong khung (cố ý, làm theo lộ trình)

- Trả hàng/đổi hàng POS, voucher/khuyến mãi, tích điểm đổi quà (mới cộng điểm)
- Thanh toán online (VNPay/MoMo/PayOS) và webhook (`payments.transaction_ref` unique để chống xử lý trùng)
- Vận chuyển (GHN/GHTK), hóa đơn điện tử, in hóa đơn K80
- Kiểm kê theo đợt (bảng `stocktakes` đã có, mới có điều chỉnh nhanh), lô/hạn/serial
- Form tạo/sửa trong frontend (đã có chỗ `TODO` trong từng trang)
- Phân quyền chi tiết theo từng thao tác; audit log (bảng đã có, chưa ghi)
- Gọi AI service từ Laravel (`config('erp.ai_service_url')`, header `X-Internal-Key`)
