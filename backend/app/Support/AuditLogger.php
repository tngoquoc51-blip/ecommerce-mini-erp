<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/** Ghi nhật ký thao tác nhạy cảm (tạo/sửa/khóa người dùng, đổi mật khẩu...). */
class AuditLogger
{
    public static function log(
        string $action,
        ?int $userId,
        ?string $targetType = null,
        ?int $targetId = null,
        ?array $old = null,
        ?array $new = null,
        ?string $ip = null,
    ): void {
        DB::table('audit_logs')->insert([
            'user_id' => $userId,
            'action' => $action,
            'auditable_type' => $targetType,
            'auditable_id' => $targetId,
            'old_values' => $old === null ? null : json_encode($old, JSON_UNESCAPED_UNICODE),
            'new_values' => $new === null ? null : json_encode($new, JSON_UNESCAPED_UNICODE),
            'ip' => $ip,
            'created_at' => now(),
        ]);
    }
}