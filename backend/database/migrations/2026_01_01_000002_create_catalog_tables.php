<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('parent_id')->nullable()->constrained('categories')->nullOnDelete();
            $t->string('name');
            $t->string('slug')->unique();
            $t->timestamps();
        });

        Schema::create('brands', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->timestamps();
        });

        Schema::create('units', function (Blueprint $t) {
            $t->id();
            $t->string('name', 30)->unique();    // cái, hộp, kg...
            $t->timestamps();
        });

        Schema::create('products', function (Blueprint $t) {
            $t->id();
            $t->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('brand_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('unit_id')->nullable()->constrained()->nullOnDelete();
            $t->string('name');
            $t->string('slug')->unique();
            $t->text('description')->nullable();
            $t->boolean('track_batch')->default(false);
            $t->boolean('is_active')->default(true);
            $t->boolean('is_online')->default(true);      // hiển thị trên web bán hàng
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->softDeletes();
        });

        Schema::create('product_variants', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->string('sku', 50)->unique();
            $t->string('barcode', 50)->nullable()->unique();
            $t->string('name');                           // ví dụ: "Đen / L"
            $t->json('attributes')->nullable();
            $t->decimal('sale_price', 14, 2)->default(0);
            $t->decimal('cost_price', 14, 2)->default(0); // giá vốn tham chiếu (giá vốn thật nằm ở inventories.avg_cost)
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->softDeletes();
        });

        Schema::create('customers', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();
            $t->string('name');
            $t->string('phone', 20)->nullable()->unique();
            $t->string('email')->nullable();
            $t->unsignedInteger('points')->default(0);
            $t->string('tier', 20)->default('standard');
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete(); // tài khoản web (nếu có)
            $t->timestamps();
            $t->softDeletes();
        });

        Schema::create('addresses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $t->string('receiver_name');
            $t->string('phone', 20);
            $t->string('line');
            $t->string('ward')->nullable();
            $t->string('district')->nullable();
            $t->string('province')->nullable();
            $t->boolean('is_default')->default(false);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('addresses');
        Schema::dropIfExists('customers');
        Schema::dropIfExists('product_variants');
        Schema::dropIfExists('products');
        Schema::dropIfExists('units');
        Schema::dropIfExists('brands');
        Schema::dropIfExists('categories');
    }
};
