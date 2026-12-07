-- Chạy SAU `php artisan migrate`. Chỉ view được cấp quyền cho AI.
GRANT SELECT ON ecommerce_erp.v_daily_sales TO 'erp_ai'@'%';
GRANT SELECT ON ecommerce_erp.v_stock_levels TO 'erp_ai'@'%';
FLUSH PRIVILEGES;
