<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('branches', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();
            $t->string('name');
            $t->string('type', 20)->default('store');      // warehouse | store
            $t->string('address')->nullable();
            $t->string('phone', 20)->nullable();
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->softDeletes();
        });

        Schema::create('roles', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();   // admin, owner, branch_manager, cashier, warehouse, purchaser, accountant, sales_online
            $t->string('name');
        });

        // Một người có thể có vai trò khác nhau ở các chi nhánh. branch_id = null: áp dụng toàn chuỗi.
        Schema::create('user_branch_roles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('branch_id')->nullable()->constrained('branches')->cascadeOnDelete();
            $t->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
            $t->unique(['user_id', 'branch_id', 'role_id']);
        });

        Schema::table('users', function (Blueprint $t) {
            $t->string('phone', 20)->nullable()->after('email');
            $t->boolean('is_active')->default(true)->after('password');
            $t->foreignId('default_branch_id')->nullable()->after('is_active')->constrained('branches')->nullOnDelete();
        });

        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('action', 50);
            $t->string('auditable_type')->nullable();
            $t->unsignedBigInteger('auditable_id')->nullable();
            $t->json('old_values')->nullable();
            $t->json('new_values')->nullable();
            $t->string('ip', 45)->nullable();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['auditable_type', 'auditable_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('default_branch_id');
            $t->dropColumn(['phone', 'is_active']);
        });
        Schema::dropIfExists('user_branch_roles');
        Schema::dropIfExists('roles');
        Schema::dropIfExists('branches');
    }
};
