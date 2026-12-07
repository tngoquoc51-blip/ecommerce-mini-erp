<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Quản lý tài khoản nhân viên + phân quyền theo chi nhánh. Chỉ admin / chủ chuỗi. */
class UserController extends Controller
{
    public function roles(): JsonResponse
    {
        return response()->json(DB::table('roles')->orderBy('id')->get(['id', 'code', 'name']));
    }

    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));

        $users = User::query()
            ->when($request->query('type', 'staff') !== 'all', fn ($x) => $x->where('user_type', $request->query('type', 'staff')))
            ->when($q !== '', fn ($x) => $x->where(fn ($w) => $w->where('name', 'like', "%{$q}%")->orWhere('email', 'like', "%{$q}%")->orWhere('phone', 'like', "%{$q}%")))
            ->when($request->filled('status'), fn ($x) => $x->where('is_active', $request->query('status') === 'active'))
            ->orderBy('name')
            ->paginate((int) $request->query('per_page', 15));

        $assignments = DB::table('user_branch_roles as ubr')
            ->join('roles as r', 'r.id', '=', 'ubr.role_id')
            ->leftJoin('branches as b', 'b.id', '=', 'ubr.branch_id')
            ->whereIn('ubr.user_id', $users->getCollection()->pluck('id'))
            ->get(['ubr.user_id', 'r.code as role', 'r.name as role_name', 'ubr.branch_id', 'b.name as branch_name'])
            ->groupBy('user_id');

        $users->through(fn (User $u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'user_type' => $u->user_type,
            'is_active' => $u->is_active,
            'is_locked' => $u->isLocked(),
            'must_change_password' => $u->must_change_password,
            'last_login_at' => $u->last_login_at?->toIso8601String(),
            'default_branch_id' => $u->default_branch_id,
            'assignments' => $assignments->get($u->id, collect())->values(),
        ]);

        return response()->json($users);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'regex:/^[0-9+\s]{9,15}$/'],
            'password' => ['required', 'string', 'min:8'],
            'default_branch_id' => ['nullable', 'exists:branches,id'],
            'assignments' => ['required', 'array', 'min:1'],
            'assignments.*.role' => ['required', 'exists:roles,code'],
            'assignments.*.branch_id' => ['nullable', 'exists:branches,id'],
        ]);

        if ($denied = $this->forbidAdminGrant($request, $data['assignments'])) {
            return $denied;
        }

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'], 'email' => $data['email'], 'phone' => $data['phone'] ?? null,
                'password' => $data['password'], 'is_active' => true,
                'default_branch_id' => $data['default_branch_id'] ?? null,
            ]);
            // Mật khẩu do quản trị đặt hộ → bắt đổi ở lần đăng nhập đầu tiên
            $user->forceFill(['user_type' => 'staff', 'must_change_password' => true])->save();
            $this->syncAssignments($user->id, $data['assignments']);

            return $user;
        });

        AuditLogger::log('user.create', $request->user()->id, 'user', $user->id, null,
            ['email' => $user->email, 'assignments' => $data['assignments']], $request->ip());

        return response()->json(['id' => $user->id], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        abort_if($user->isCustomer(), 422, 'Không sửa tài khoản khách hàng ở đây.');

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'regex:/^[0-9+\s]{9,15}$/'],
            'default_branch_id' => ['nullable', 'exists:branches,id'],
            'assignments' => ['sometimes', 'array', 'min:1'],
            'assignments.*.role' => ['required_with:assignments', 'exists:roles,code'],
            'assignments.*.branch_id' => ['nullable', 'exists:branches,id'],
        ]);

        if (isset($data['assignments']) && ($denied = $this->forbidAdminGrant($request, $data['assignments']))) {
            return $denied;
        }
        // Chủ chuỗi không được sửa tài khoản admin
        if ($user->holdsRole(['admin']) && ! $request->user()->holdsRole(['admin'])) {
            return response()->json(['message' => 'Chỉ quản trị hệ thống mới được sửa tài khoản admin.'], 403);
        }

        $old = ['name' => $user->name, 'assignments' => $user->assignments()->values()];

        DB::transaction(function () use ($user, $data) {
            $user->update(collect($data)->only(['name', 'phone', 'default_branch_id'])->all());
            if (isset($data['assignments'])) {
                $this->syncAssignments($user->id, $data['assignments']);
            }
        });

        AuditLogger::log('user.update', $request->user()->id, 'user', $user->id, $old,
            collect($data)->only(['name', 'phone', 'assignments'])->all(), $request->ip());

        return response()->json(['message' => 'Đã cập nhật.']);
    }

    public function lock(Request $request, User $user): JsonResponse
    {
        abort_if($user->id === $request->user()->id, 422, 'Bạn không thể tự khóa tài khoản của mình.');
        if ($user->holdsRole(['admin']) && ! $request->user()->holdsRole(['admin'])) {
            return response()->json(['message' => 'Chỉ quản trị hệ thống mới được khóa tài khoản admin.'], 403);
        }

        $user->update(['is_active' => false]);
        $user->tokens()->delete();   // đăng xuất ngay mọi thiết bị
        AuditLogger::log('user.lock', $request->user()->id, 'user', $user->id, null, null, $request->ip());

        return response()->json(['message' => 'Đã khóa tài khoản và đăng xuất khỏi mọi thiết bị.']);
    }

    public function unlock(Request $request, User $user): JsonResponse
    {
        $user->update(['is_active' => true]);
        $user->forceFill(['locked_until' => null, 'failed_login_attempts' => 0])->save();
        AuditLogger::log('user.unlock', $request->user()->id, 'user', $user->id, null, null, $request->ip());

        return response()->json(['message' => 'Đã mở khóa tài khoản.']);
    }

    /** Cấp mật khẩu tạm; hiển thị đúng một lần, người dùng bị bắt đổi khi đăng nhập. */
    public function resetPassword(Request $request, User $user): JsonResponse
    {
        if ($user->holdsRole(['admin']) && ! $request->user()->holdsRole(['admin'])) {
            return response()->json(['message' => 'Chỉ quản trị hệ thống mới được đặt lại mật khẩu admin.'], 403);
        }

        $temp = Str::password(10, symbols: false);
        $user->forceFill(['password' => $temp, 'must_change_password' => true, 'failed_login_attempts' => 0, 'locked_until' => null])->save();
        $user->tokens()->delete();
        AuditLogger::log('user.reset_password', $request->user()->id, 'user', $user->id, null, null, $request->ip());

        return response()->json(['temporary_password' => $temp]);
    }

    // ------------------------------------------------------------------

    /** Chỉ admin mới được cấp vai trò admin (tránh chủ chuỗi tự nâng quyền). */
    private function forbidAdminGrant(Request $request, array $assignments): ?JsonResponse
    {
        $grantsAdmin = collect($assignments)->contains(fn ($a) => ($a['role'] ?? null) === 'admin');

        if ($grantsAdmin && ! $request->user()->holdsRole(['admin'])) {
            return response()->json(['message' => 'Chỉ quản trị hệ thống mới được cấp vai trò admin.'], 403);
        }

        return null;
    }

    private function syncAssignments(int $userId, array $assignments): void
    {
        $roleIds = DB::table('roles')->pluck('id', 'code');

        DB::table('user_branch_roles')->where('user_id', $userId)->delete();
        $rows = collect($assignments)->unique(fn ($a) => ($a['role']).'|'.($a['branch_id'] ?? 'all'))
            ->map(fn ($a) => ['user_id' => $userId, 'role_id' => $roleIds[$a['role']], 'branch_id' => $a['branch_id'] ?? null])
            ->all();
        DB::table('user_branch_roles')->insert($rows);
    }
}