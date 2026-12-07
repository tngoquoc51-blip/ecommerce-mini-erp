<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Kết quả AI ghi vào đây; con người duyệt rồi mới thành PO thật.
        Schema::create('ai_forecasts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_id')->constrained('branches');
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->date('forecast_date');
            $t->decimal('qty_predicted', 14, 3);
            $t->string('model', 30);            // moving_average | prophet | xgboost
            $t->timestamp('created_at')->useCurrent();
            $t->unique(['branch_id', 'variant_id', 'forecast_date', 'model'], 'ai_forecast_unique');
        });

        // View chỉ-đọc cho AI Service / Text-to-SQL (không chứa dữ liệu cá nhân).
        if (DB::getDriverName() === 'mysql') {
            DB::statement(<<<SQL
                CREATE OR REPLACE VIEW v_daily_sales AS
                SELECT DATE(o.created_at) AS date,
                       oi.variant_id,
                       o.branch_id,
                       SUM(oi.qty) AS qty,
                       SUM(oi.line_total) AS revenue
                FROM orders o
                JOIN order_items oi ON oi.order_id = o.id
                WHERE o.status <> 'cancelled' AND o.deleted_at IS NULL
                GROUP BY DATE(o.created_at), oi.variant_id, o.branch_id
            SQL);

            DB::statement(<<<SQL
                CREATE OR REPLACE VIEW v_stock_levels AS
                SELECT branch_id, variant_id, on_hand, reserved,
                       (on_hand - reserved) AS available, min_qty, max_qty, avg_cost
                FROM inventories
            SQL);
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement('DROP VIEW IF EXISTS v_stock_levels');
            DB::statement('DROP VIEW IF EXISTS v_daily_sales');
        }
        Schema::dropIfExists('ai_forecasts');
    }
};
