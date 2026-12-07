<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Tồn kho hiện tại: mỗi (chi nhánh, biến thể) một dòng.
        Schema::create('inventories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_id')->constrained('branches');
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->decimal('on_hand', 14, 3)->default(0);    // tồn thực tế
            $t->decimal('reserved', 14, 3)->default(0);   // đã giữ cho đơn chưa xuất; khả dụng = on_hand - reserved
            $t->decimal('min_qty', 14, 3)->default(0);    // điểm đặt hàng lại
            $t->decimal('max_qty', 14, 3)->default(0);
            $t->decimal('avg_cost', 14, 4)->default(0);   // giá vốn bình quân gia quyền
            $t->timestamps();
            $t->unique(['branch_id', 'variant_id']);
        });

        // Sổ cái xuất nhập: tồn kho là kết quả kiểm chứng được từ bảng này. Không sửa/xóa dòng cũ.
        Schema::create('stock_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_id')->constrained('branches');
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->string('type', 30);                       // xem App\Modules\Inventory\Enums\MovementType
            $t->decimal('qty', 14, 3);                    // có dấu: + nhập, - xuất (0 với RESERVE/RELEASE)
            $t->decimal('reserved_delta', 14, 3)->default(0);
            $t->decimal('on_hand_after', 14, 3);
            $t->decimal('unit_cost', 14, 4)->default(0);
            $t->string('ref_type', 40)->nullable();      // order, goods_receipt, stock_transfer, stocktake...
            $t->unsignedBigInteger('ref_id')->nullable();
            $t->string('note')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['branch_id', 'variant_id', 'created_at']);
            $t->index(['ref_type', 'ref_id']);
        });

        Schema::create('stock_transfers', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->foreignId('from_branch_id')->constrained('branches');
            $t->foreignId('to_branch_id')->constrained('branches');
            $t->string('status', 20)->default('draft');  // draft → in_transit → received
            $t->string('note')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('stock_transfer_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('stock_transfer_id')->constrained()->cascadeOnDelete();
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->decimal('qty', 14, 3);
            $t->decimal('received_qty', 14, 3)->default(0);
            $t->decimal('unit_cost', 14, 4)->default(0);   // giá vốn tại lúc xuất, dùng khi nhận
        });

        Schema::create('stocktakes', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->foreignId('branch_id')->constrained('branches');
            $t->string('status', 20)->default('draft');  // draft → counting → pending_approval → completed
            $t->string('note')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('stocktake_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('stocktake_id')->constrained()->cascadeOnDelete();
            $t->foreignId('variant_id')->constrained('product_variants');
            $t->decimal('system_qty', 14, 3)->default(0);
            $t->decimal('counted_qty', 14, 3)->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stocktake_items');
        Schema::dropIfExists('stocktakes');
        Schema::dropIfExists('stock_transfer_items');
        Schema::dropIfExists('stock_transfers');
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('inventories');
    }
};
