<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('suppliers', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();
            $t->string('name');
            $t->string('contact_name')->nullable();
            $t->string('phone', 20)->nullable();
            $t->string('email')->nullable();
            $t->string('address')->nullable();
            $t->string('tax_code', 20)->nullable();
            $t->unsignedSmallInteger('payment_terms_days')->default(0);
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->softDeletes();
        });

        Schema::create('purchase_orders', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->foreignId('supplier_id')->constrained('suppliers');
            $t->foreignId('branch_id')->constrained('branches');      // kho nhận hàng
            $t->string('status', 20)->default('draft');               // draft → approved → partial → received | cancelled
            $t->date('expected_date')->nullable();
            $t->decimal('total', 14, 2)->default(0);
            $t->string('note')->nullable();
            $t->string('source', 20)->default('manual');              // manual | ai_suggested
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->softDeletes();
        });

        Schema::create('purchase_order_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('purchase_order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->decimal('qty', 14, 3);
            $t->decimal('received_qty', 14, 3)->default(0);
            $t->decimal('unit_price', 14, 4);
        });

        Schema::create('goods_receipts', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->foreignId('purchase_order_id')->constrained('purchase_orders');
            $t->foreignId('branch_id')->constrained('branches');
            $t->string('note')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('goods_receipt_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('goods_receipt_id')->constrained()->cascadeOnDelete();
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->decimal('qty_received', 14, 3);
            $t->decimal('qty_damaged', 14, 3)->default(0);
            $t->decimal('unit_price', 14, 4);
        });

        // Công nợ phải trả nhà cung cấp (phát sinh khi nhập hàng)
        Schema::create('payables', function (Blueprint $t) {
            $t->id();
            $t->foreignId('supplier_id')->constrained('suppliers');
            $t->foreignId('goods_receipt_id')->nullable()->constrained('goods_receipts')->nullOnDelete();
            $t->decimal('amount', 14, 2);
            $t->decimal('paid', 14, 2)->default(0);
            $t->date('due_date')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payables');
        Schema::dropIfExists('goods_receipt_items');
        Schema::dropIfExists('goods_receipts');
        Schema::dropIfExists('purchase_order_items');
        Schema::dropIfExists('purchase_orders');
        Schema::dropIfExists('suppliers');
    }
};
