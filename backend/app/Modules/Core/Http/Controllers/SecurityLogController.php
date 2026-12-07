<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SecurityLogController extends Controller
{
    /** Nhật ký đăng nhập toàn hệ thống (thành công + thất bại). */
    public function loginLogs(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));

        $rows = DB::table('login_logs as l')
            ->leftJoin('users as u', 'u.id', '=', 'l.user_id')
            ->when($q !== '', fn ($x) => $x->where('l.email', 'like', "%{$q}%"))
            ->when($request->filled('portal'), fn ($x) => $x->where('l.portal', $request->query('portal')))
            ->when($request->filled('success'), fn ($x) => $x->where('l.success', $request->boolean('success')))
            ->orderByDesc('l.id')
            ->select('l.id', 'l.email', 'u.name', 'l.portal', 'l.success', 'l.reason', 'l.ip', 'l.user_agent', 'l.created_at')
            ->paginate((int) $request->query('per_page', 20));

        return response()->json($rows);
    }

    /** Nhật ký thao tác nhạy cảm (tạo/khóa người dùng, đổi mật khẩu…). */
    public function auditLogs(Request $request): JsonResponse
    {
        $rows = DB::table('audit_logs as a')
            ->leftJoin('users as u', 'u.id', '=', 'a.user_id')
            ->when($request->filled('action'), fn ($x) => $x->where('a.action', 'like', $request->query('action').'%'))
            ->orderByDesc('a.id')
            ->select('a.id', 'u.name as actor', 'a.action', 'a.auditable_type', 'a.auditable_id', 'a.old_values', 'a.new_values', 'a.ip', 'a.created_at')
            ->paginate((int) $request->query('per_page', 20));

        return response()->json($rows);
    }

    /** Thống kê nhanh cho tab "Tổng quan bảo mật". */
    public function summary(): JsonResponse
    {
        $since = now()->subDay();

        return response()->json([
            'logins_24h' => DB::table('login_logs')->where('created_at', '>=', $since)->where('success', true)->count(),
            'failed_24h' => DB::table('login_logs')->where('created_at', '>=', $since)->where('success', false)->count(),
            'locked_now' => DB::table('users')->where('locked_until', '>', now())->count(),
            'inactive_users' => DB::table('users')->where('is_active', false)->count(),
            'must_change_password' => DB::table('users')->where('must_change_password', true)->count(),
        ]);
    }
}