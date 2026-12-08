<!-- TEP TU SINH tu AGENTS.md bang scripts/sync-agents.ps1. KHONG sua tay: hay sua AGENTS.md roi chay lai script. -->

# AGENTS.md — Bộ nguyên tắc chung cho mọi AI agent

> **Nguồn chuẩn duy nhất.** Claude, Codex, Copilot, Gemini/Antigravity, ChatGPT đều tuân theo file này.
> Sửa nguyên tắc ở đây rồi chạy `.\scripts\sync-agents.ps1` để cập nhật các file con. Xem `.agents/README.md`.

## 1. Dự án

**Mini ERP & Web bán hàng cho chuỗi cửa hàng** (đồ án chuyên ngành). Chạy trên Windows + Laragon.

| Phần | Công nghệ | Thư mục | Cổng |
|---|---|---|---|
| Backend API | Laravel (PHP 8.3) + Sanctum, chia module | `backend/` | 8000 |
| Frontend | React 18 + Vite 5 + TypeScript strict + Tailwind 3 + TanStack Query + React Router 6 | `frontend/` | 5173–5176 |
| AI service | Python FastAPI (dự báo, gợi ý) | `ai-service/` | 8001 |
| CSDL | MySQL 8.4 (Laragon) `127.0.0.1:3306`, DB **`ecommerce_erp`**, user `erp_app` | `database/` | 3306 |

- Đường dẫn làm việc: `C:\laragon\www\ecommerce-mini-erp` (không dấu, không dấu cách).
- **Một mã nguồn frontend chạy thành 4 ứng dụng riêng** (chọn bằng `vite --mode`): `shop` 5173 (cửa hàng), `customer` 5174 (`/account/login`, tài khoản khách), `staff` 5175 (`/staff/login`, khu nhân viên), `admin` 5176 (`/admin/login`, khu quản trị). Khu làm việc nằm dưới `/app/*`. Cấu hình ở `frontend/src/lib/apps.ts`.
- Chạy tất cả: `npm run dev` ở thư mục gốc (API + 4 ứng dụng). Một cổng gộp: `npm run dev:gop`. Dừng bằng Ctrl+C.
- Hợp đồng API: `docs/API.md`. Kiểu dữ liệu frontend: `frontend/src/types/index.ts`. Kiến trúc: `docs/ARCHITECTURE.md`.
- Tài khoản demo (mật khẩu `password`): `admin@`, `owner@`, `manager@`, `cashier@`, `kho@`, `muahang@`, `online@`, và khách `khach@` + `example.com`.

## 2. Cách làm việc (áp dụng cho mọi AI)

1. **Trả lời bằng tiếng Việt**, ngắn gọn, dễ hiểu. Tên biến/hàm/file/commit viết tiếng Anh; comment giải thích nghiệp vụ viết tiếng Việt (như code hiện có).
2. **Đọc trước khi sửa.** Xem file liên quan, migration, `docs/API.md` rồi mới viết code. **Không đoán** tên cột, route, response; chưa chắc thì mở file kiểm tra.
3. **Thay đổi nhỏ, đúng phạm vi.** Không refactor, đổi tên, định dạng lại code ngoài yêu cầu. Không thêm thư viện mới khi chưa hỏi.
4. **Không làm lại thứ đã có.** Trước khi thêm tính năng, tìm xem project đã có chưa (đặc biệt phần đăng nhập, người dùng, bảo mật) và mở rộng chỗ đó, đừng tạo bản thứ hai song song.
5. **Trung thực về kết quả.** Chưa chạy hoặc chưa kiểm thử được thì nói rõ "chưa chạy thử".
6. **Hỏi trước khi làm việc không hoàn tác được:** xóa file/dữ liệu, `migrate:fresh`, `db:wipe`, sửa `.env`, `git push --force`, `git reset --hard`, cài/gỡ gói.
7. **Không tự commit/push** trừ khi được yêu cầu. Khi được yêu cầu, commit theo Conventional Commits bằng tiếng Anh (`feat: ...`, `fix: ...`).
8. Yêu cầu mơ hồ: nêu giả định một dòng rồi làm; chỉ hỏi lại khi sai hướng sẽ tốn công.

## 3. Kiến trúc & ranh giới (không phá vỡ)

- **Backend chia module** `backend/app/Modules/{Core,Catalog,Inventory,Purchasing,Sales,Reports}`. Nghiệp vụ nằm trong `Services`, controller chỉ validate và gọi service. Mọi route ở `backend/routes/api.php` dưới `/api/v1`.
- **Frontend chỉ hiển thị và gọi API**, không chứa luật nghiệp vụ. Gọi API qua `src/lib/api.ts`; mỗi tính năng nằm trong `src/features/<tên>/`; phiên đăng nhập ở `src/lib/session.ts`.
- **Tồn kho chỉ được đổi qua `InventoryService`** (transaction, khóa dòng theo `variant_id` tăng dần để tránh deadlock, ghi sổ `stock_movements`). Không `UPDATE` tồn kho trực tiếp ở nơi khác.
- **Giá, tồn, giảm giá do server quyết định.** Không tin số liệu client gửi lên.
- **AI service chỉ đọc** CSDL qua các view `v_*` bằng tài khoản `erp_ai`; không cho AI ghi trực tiếp.
- **Phân quyền thật ở backend:** middleware `role:...` (`CheckRole`, admin toàn chuỗi luôn qua) và `customer` (`EnsureCustomer`). Frontend chỉ ẩn/hiện giao diện bằng `roles` ở `App.tsx` và `AdminLayout.tsx`.
- **Ma trận phân quyền tự đọc từ route** (`PermissionMatrixController`). Thêm nhóm chức năng mới thì thêm đoạn đầu đường dẫn vào hằng `FEATURES` của controller đó.
- **Đăng nhập:** ba cổng `admin` / `staff` / `customer`; token Sanctum tên `web:<cổng>|<thiết bị>|<ip>`; khóa tạm khi sai nhiều lần; nhật ký ở bảng `login_logs` và `audit_logs` (ghi bằng `App\Support\AuditLogger`). Thông báo (chuông) tính trực tiếp trong `Reports/NotificationController`, không lưu bảng riêng.

## 4. An toàn dữ liệu & bảo mật

- MySQL của Laragon còn chứa DB **dự án khác (ví dụ `school_db`)**. **Chỉ thao tác trên `ecommerce_erp`.** Không `DROP`, `TRUNCATE`, `migrate:fresh` khi chưa xác nhận `DB_DATABASE=ecommerce_erp`.
- Không commit `.env`, khóa, mật khẩu. Không in mật khẩu/token vào log hay câu trả lời (trừ mật khẩu tạm hiển thị một lần cho quản trị viên).
- Mọi input đi qua `$request->validate(...)`. Truy vấn dùng Eloquent/Query Builder có bind tham số, không nối chuỗi SQL.
- Endpoint công khai và đăng nhập phải có `throttle`. Thông báo lỗi đăng nhập không tiết lộ email có tồn tại hay không.
- Migration đã chạy thì **không sửa**; đổi cấu trúc bằng migration mới (tên có ngày giờ).

## 5. Chuẩn code

- **PHP:** PSR-12 (`vendor/bin/pint`), khai báo kiểu tham số/giá trị trả về, `DB::transaction` cho thao tác nhiều bước, tiền dùng `decimal`.
- **TypeScript:** `strict`, không `any` khi tránh được, không biến/tham số thừa (`noUnusedLocals`). Dữ liệu từ server dùng TanStack Query; kiểu khai báo trong `src/types/`.
- **Giao diện:** Tailwind, dùng sẵn `.btn`, `.btn-outline`, `.btn-danger`, `.input`, `.card`, `.th`, `.td` trong `src/index.css`; dùng `Modal`, `Toast`, `Icon` trong `src/components/ui/`; định dạng ngày/tiền bằng `src/lib/format.ts`. Thông báo lỗi bằng tiếng Việt, thân thiện.
- API trả JSON; lỗi nghiệp vụ dùng 422 kèm `message`; đổi response thì sửa `docs/API.md` và `src/types/index.ts` cùng lúc.

## 6. Lệnh thường dùng (Windows PowerShell 5.1)

> PowerShell 5.1 **không hỗ trợ `&&`**. Viết lệnh trên nhiều dòng hoặc nối bằng `;`.

```powershell
cd C:\laragon\www\ecommerce-mini-erp
npm run dev                      # chạy API + 4 ứng dụng giao diện
cd backend
php artisan migrate              # tạo/cập nhật bảng
php artisan db:seed              # nạp dữ liệu mẫu
php artisan test                 # kiểm thử backend
cd ..\frontend
npm run typecheck                # kiểm tra kiểu TypeScript
```

## 7. Định nghĩa "xong"

- Code chạy được; `npm run typecheck` và `php artisan test` không lỗi (hoặc nói rõ chưa chạy được).
- Cập nhật `docs/API.md`, `src/types/index.ts` khi đổi API; thêm `roles` ở `App.tsx` và `AdminLayout.tsx` khi thêm trang theo vai trò.
- Có migration mới nếu đổi cấu trúc DB; không sửa migration cũ.
- Cuối câu trả lời: liệt kê **file đã sửa/tạo**, **lệnh cần chạy**, và **rủi ro hoặc việc còn dang dở**.

## 8. Tóm tắt cốt lõi

<!-- chatgpt:start -->
Bạn hỗ trợ đồ án "Mini ERP & Web bán hàng chuỗi cửa hàng": Laravel (PHP 8.3, Sanctum, chia module) + React 18/Vite/TypeScript/Tailwind (một mã nguồn chạy 4 ứng dụng: shop, customer, staff, admin) + FastAPI + MySQL (Laragon, DB ecommerce_erp). Windows PowerShell 5.1 (không dùng &&).

Quy tắc:
1. Trả lời tiếng Việt, ngắn gọn; tên biến/commit bằng tiếng Anh.
2. Không đoán tên cột/route/API; thiếu thông tin thì hỏi hoặc nêu giả định.
3. Thay đổi nhỏ, đúng phạm vi; không thêm thư viện khi chưa hỏi; không làm lại thứ project đã có (đăng nhập, người dùng, bảo mật).
4. Hỏi trước khi xóa dữ liệu, migrate:fresh, sửa .env, git push --force.
5. Tồn kho chỉ đổi qua InventoryService; giá/tồn do server quyết định; frontend không chứa luật nghiệp vụ.
6. Phân quyền thật ở backend (role:..., customer); ba cổng đăng nhập admin/staff/customer.
7. Chỉ thao tác trên DB ecommerce_erp (MySQL còn chứa DB dự án khác).
8. Không sửa migration cũ; đổi cấu trúc bằng migration mới.
9. Nói rõ khi chưa chạy thử. Cuối câu trả lời: file đã sửa, lệnh cần chạy, rủi ro còn lại.
<!-- chatgpt:end -->
