<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Mở rộng module POS: voucher, giữ đơn, thu/chi két, đổi trả + cột giảm giá/điểm trên orders.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('vouchers', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->string('name');
            $t->string('type', 10)->default('percent');          // percent | fixed
            $t->decimal('value', 14, 2);
            $t->decimal('min_order', 14, 2)->default(0);
            $t->decimal('max_discount', 14, 2)->nullable();      // trần giảm (chỉ áp dụng cho percent)
            $t->timestamp('starts_at')->nullable();
            $t->timestamp('ends_at')->nullable();
            $t->unsignedInteger('usage_limit')->nullable();
            $t->unsignedInteger('used_count')->default(0);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
        });

        Schema::create('held_orders', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->foreignId('branch_id')->constrained('branches');
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $t->string('label')->nullable();
            $t->json('payload');
            $t->decimal('total', 14, 2)->default(0);
            $t->timestamps();
            $t->index(['user_id', 'branch_id']);
        });

        Schema::create('cash_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('shift_id')->constrained('shifts')->cascadeOnDelete();
            $t->foreignId('branch_id')->constrained('branches');
            $t->string('type', 10);                               // in | out
            $t->decimal('amount', 14, 2);
            $t->string('reason');
            $t->foreignId('created_by')->constrained('users');
            $t->timestamps();
        });

        Schema::create('order_returns', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->foreignId('order_id')->constrained('orders');
            $t->foreignId('branch_id')->constrained('branches');
            $t->foreignId('shift_id')->nullable()->constrained('shifts')->nullOnDelete();
            $t->string('refund_method', 20);                      // cash | transfer | card | credit (phiếu đổi hàng)
            $t->decimal('refund_amount', 14, 2);
            $t->decimal('credit_used', 14, 2)->default(0);
            $t->string('reason')->nullable();
            $t->boolean('restocked')->default(true);
            $t->foreignId('created_by')->constrained('users');
            $t->timestamps();
        });

        Schema::create('order_return_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_return_id')->constrained('order_returns')->cascadeOnDelete();
            $t->foreignId('order_item_id')->constrained('order_items');
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->decimal('qty', 14, 3);
            $t->decimal('amount', 14, 2);
        });

        Schema::table('orders', function (Blueprint $t) {
            $t->string('voucher_code', 30)->nullable()->after('note');
            $t->decimal('voucher_discount', 14, 2)->default(0)->after('voucher_code');
            $t->decimal('manual_discount', 14, 2)->default(0)->after('voucher_discount');
            $t->unsignedInteger('points_used')->default(0)->after('manual_discount');
            $t->decimal('points_discount', 14, 2)->default(0)->after('points_used');
            $t->decimal('change_amount', 14, 2)->default(0)->after('points_discount');
        });

        Schema::table('shifts', function (Blueprint $t) {
            $t->string('note')->nullable()->after('difference');
        });
    }

    public function down(): void
    {
        Schema::table('shifts', fn (Blueprint $t) => $t->dropColumn('note'));
        Schema::table('orders', fn (Blueprint $t) => $t->dropColumn([
            'voucher_code', 'voucher_discount', 'manual_discount', 'points_used', 'points_discount', 'change_amount',
        ]));
        Schema::dropIfExists('order_return_items');
        Schema::dropIfExists('order_returns');
        Schema::dropIfExists('cash_movements');
        Schema::dropIfExists('held_orders');
        Schema::dropIfExists('vouchers');
    }
};
