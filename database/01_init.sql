-- Chạy bằng tài khoản root (HeidiSQL/DBeaver). ĐỔI MẬT KHẨU trước khi chạy.
CREATE DATABASE IF NOT EXISTS ecommerce_erp
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Tài khoản cho Laravel (không dùng root)
CREATE USER IF NOT EXISTS 'erp_app'@'%' IDENTIFIED BY 'DoiMatKhauManh';
GRANT ALL PRIVILEGES ON ecommerce_erp.* TO 'erp_app'@'%';

-- Tài khoản CHỈ ĐỌC cho AI Service.
-- Chỉ cấp quyền trên các view v_* (tạo bởi migration), KHÔNG cấp trên toàn schema,
-- để AI/Text-to-SQL không đọc được bảng users (mật khẩu băm) hay dữ liệu cá nhân khách hàng.
CREATE USER IF NOT EXISTS 'erp_ai'@'%' IDENTIFIED BY 'DoiMatKhauKhac';
FLUSH PRIVILEGES;

-- Sau khi chạy `php artisan migrate`, cấp quyền SELECT cho từng view:
--   GRANT SELECT ON ecommerce_erp.v_daily_sales TO 'erp_ai'@'%';
--   GRANT SELECT ON ecommerce_erp.v_stock_levels TO 'erp_ai'@'%';
--   FLUSH PRIVILEGES;
-- (file database/02_grant_ai_views.sql đã gom sẵn lệnh này)
