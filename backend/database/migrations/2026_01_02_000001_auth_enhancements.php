<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('user_type', 20)->default('staff');            // staff | customer
            $t->unsignedSmallInteger('failed_login_attempts')->default(0);
            $t->timestamp('locked_until')->nullable();                // khóa tạm do nhập sai nhiều lần
            $t->timestamp('last_login_at')->nullable();
            $t->string('last_login_ip', 45)->nullable();
            $t->boolean('must_change_password')->default(false);     // bắt đổi mật khẩu sau khi admin cấp lại
        });

        // Mọi lần đăng nhập (thành công hoặc thất bại) để truy vết
        Schema::create('login_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('email');
            $t->string('portal', 20);                                 // admin | staff | customer
            $t->boolean('success');
            $t->string('reason', 40)->nullable();                     // bad_credentials | locked | inactive | wrong_portal
            $t->string('ip', 45)->nullable();
            $t->string('user_agent', 255)->nullable();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['email', 'created_at']);
            $t->index(['user_id', 'created_at']);
        });

        // Bảng này có sẵn trong Laravel mặc định; tạo nếu thiếu (an toàn khi chạy lại)
        if (! Schema::hasTable('password_reset_tokens')) {
            Schema::create('password_reset_tokens', function (Blueprint $t) {
                $t->string('email')->primary();
                $t->string('token');
                $t->timestamp('created_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('login_logs');
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn([
                'user_type', 'failed_login_attempts', 'locked_until',
                'last_login_at', 'last_login_ip', 'must_change_password',
            ]);
        });
    }
};