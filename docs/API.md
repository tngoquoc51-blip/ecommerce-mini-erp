# Hợp đồng API (v1)

Base URL: `http://127.0.0.1:8000/api/v1` · JSON · Header `Accept: application/json`
Xác thực: `Authorization: Bearer <token>` (lấy từ `/auth/login`).
Lỗi: `422` (validate / nghiệp vụ, có `message` và `errors`), `401` (chưa đăng nhập), `403` (không đủ quyền), `404`.
Lỗi hết hàng: `422` với `{"code":"INSUFFICIENT_STOCK","variant_id":…,"requested":…,"available":…}`.

Phân trang Laravel: `{ data: [...], current_page, last_page, total, per_page }`.

> Đây là nơi **chốt trước** khi frontend và backend làm song song. Đổi response → sửa file này + `frontend/src/types/index.ts`.

## Công khai

| Method | Path | Mô tả |
|---|---|---|
| GET | `/health` | Kiểm tra sống |
| POST | `/auth/login` | `{email,password}` → `{token,user}` |
| GET | `/shop/products?q=&page=` | Sản phẩm bán online, kèm `variants[].available` (tại chi nhánh xuất hàng của web) |
| GET | `/shop/products/{slug}` | Chi tiết sản phẩm |
| POST | `/shop/orders` | Đặt hàng khách vãng lai: `{customer:{name,phone,email?}, shipping_address:{line}, payment_method:cod\|transfer, items:[{variant_id,qty}]}` → `{code,total,status}`. Giá/tồn do server quyết định; **giữ chỗ tồn** ngay |
| POST | `/shop/orders/track` | `{code,phone}` → trạng thái đơn |

## Nhân viên (Bearer token) — vai trò cần có

| Method | Path | Vai trò | Mô tả |
|---|---|---|---|
| GET | `/auth/me` | mọi NV | Thông tin + `assignments:[{role,branch_id}]` |
| POST | `/auth/logout` | mọi NV | |
| GET | `/branches` | mọi NV | Chi nhánh được phép |
| POST/PUT | `/branches`, `/branches/{id}` | owner | |
| GET | `/dashboard?branch_id=` | owner, branch_manager, accountant | Doanh thu hôm nay, lãi gộp, 7 ngày, top SP, số mã sắp hết |
| GET | `/products?q=&per_page=` | mọi NV | Tìm theo tên/SKU/mã vạch (POS dùng) |
| POST/PUT | `/products`, `/products/{id}`, `/variants/{id}` | owner, branch_manager, purchaser, warehouse | |
| GET/POST | `/customers?q=` | cashier, branch_manager, sales_online, owner | Tra cứu theo SĐT / tạo nhanh |
| GET | `/inventory?branch_id=&low_stock=1&q=` | kho/quản lý/mua hàng/kế toán/thu ngân | Tồn: `on_hand, reserved, available, min_qty` |
| GET | `/inventory/movements?branch_id=&variant_id=` | như trên | Thẻ kho |
| POST | `/inventory/adjust` | warehouse, branch_manager, owner | `{branch_id,variant_id,counted_qty,note}` |
| PUT | `/inventory/levels` | warehouse, branch_manager, owner | `{branch_id,variant_id,min_qty,max_qty}` |
| GET/POST | `/transfers` | warehouse, branch_manager, owner | Tạo phiếu chuyển kho |
| POST | `/transfers/{id}/ship` · `/receive` | warehouse, branch_manager, owner (đúng chi nhánh nguồn/đích) | Xuất / nhận |
| GET/POST/PUT | `/suppliers` | đọc: mua hàng…; ghi: purchaser, owner | |
| GET | `/purchase-orders`, `/purchase-orders/{id}` | mua hàng/kho/quản lý/kế toán | |
| GET | `/purchase-orders/reorder-suggestions` | như trên | Gợi ý nhập hàng cơ bản (sau này AI thay phần tính số lượng) |
| POST | `/purchase-orders` | purchaser, owner | `{supplier_id,branch_id,items:[{variant_id,qty,unit_price}]}` |
| POST | `/purchase-orders/{id}/approve` | owner, branch_manager, accountant | |
| POST | `/purchase-orders/{id}/receive` | warehouse, branch_manager, owner | `{items:[{variant_id,qty_received,qty_damaged?}]}` → tạo GRN, tăng tồn, ghi công nợ |
| GET/POST | `/pos/shift`, `/pos/shift/open`, `/pos/shift/close` | cashier, branch_manager, owner | Mở/đóng ca, đối soát tiền mặt |
| POST | `/pos/orders` | cashier, branch_manager, owner | `{branch_id,customer_id?,items:[{variant_id,qty,discount?}],payments:[{method,amount}]}` → trừ kho ngay |
| GET | `/orders?channel=&status=&branch_id=` | sales_online, branch_manager, owner, cashier | |
| POST | `/orders` | sales_online, branch_manager, owner | Nhập đơn thủ công (kênh `manual`) |
| POST | `/orders/{id}/status` | sales_online, branch_manager, owner | `{status}` — luồng: `new→confirmed→packed→shipped→completed`, hủy được trước khi giao |

`admin` toàn chuỗi vượt qua mọi kiểm tra vai trò. Phân quyền theo chi nhánh được kiểm tra thêm trong controller.

## Trạng thái và quy tắc tồn kho

| Sự kiện | `on_hand` | `reserved` |
|---|---|---|
| Nhập kho (GRN, nhận chuyển kho) | + | – |
| Bán POS | − (ngay) | – |
| Đặt hàng online | – | + |
| Giao hàng (`shipped`) | − | − |
| Hủy đơn trước khi giao | – | − |

Tồn khả dụng = `on_hand − reserved`. Mọi thay đổi ghi 1 dòng `stock_movements`.
