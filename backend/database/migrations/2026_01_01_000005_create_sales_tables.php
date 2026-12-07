<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('shifts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_id')->constrained('branches');
            $t->foreignId('user_id')->constrained('users');
            $t->timestamp('opened_at');
            $t->timestamp('closed_at')->nullable();
            $t->decimal('opening_cash', 14, 2)->default(0);
            $t->decimal('closing_cash', 14, 2)->nullable();
            $t->decimal('expected_cash', 14, 2)->nullable();
            $t->decimal('difference', 14, 2)->nullable();
            $t->timestamps();
        });

        Schema::create('orders', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->foreignId('branch_id')->constrained('branches');          // chi nhánh xuất hàng
            $t->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('shift_id')->nullable()->constrained('shifts')->nullOnDelete();
            $t->string('channel', 20);                                     // pos | web | manual
            // POS: completed ngay. Online: new → confirmed → packed → shipped → completed | cancelled
            $t->string('status', 20)->default('new');
            $t->decimal('subtotal', 14, 2)->default(0);
            $t->decimal('discount', 14, 2)->default(0);
            $t->decimal('tax', 14, 2)->default(0);
            $t->decimal('shipping_fee', 14, 2)->default(0);
            $t->decimal('total', 14, 2)->default(0);
            $t->decimal('paid_amount', 14, 2)->default(0);
            $t->string('payment_status', 20)->default('unpaid');           // unpaid | partial | paid | refunded
            $t->json('shipping_address')->nullable();
            $t->string('note')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->softDeletes();
            $t->index(['branch_id', 'created_at']);
            $t->index(['status', 'channel']);
        });

        Schema::create('order_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->decimal('qty', 14, 3);
            $t->decimal('unit_price', 14, 2);   // giá bán tại thời điểm bán
            $t->decimal('unit_cost', 14, 4);    // giá vốn tại thời điểm bán (để tính lãi gộp)
            $t->decimal('discount', 14, 2)->default(0);
            $t->decimal('line_total', 14, 2);
        });

        Schema::create('payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained()->cascadeOnDelete();
            $t->string('method', 20);           // cash | transfer | card | vnpay | momo | cod
            $t->decimal('amount', 14, 2);
            $t->string('status', 20)->default('success'); // pending | success | failed | refunded
            $t->string('transaction_ref')->nullable()->unique(); // chống xử lý trùng webhook
            $t->timestamp('paid_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('shifts');
    }
};
