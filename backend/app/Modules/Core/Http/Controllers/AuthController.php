<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Sales\Models\Customer;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const MAX_ATTEMPTS = 5;
    private const LOCK_MINUTES = 15;
    private const RESET_MINUTES = 60;

    /** Đăng nhập theo cổng: admin | staff | customer. */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'portal' => ['required', 'in:admin,staff,customer'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        $user = User::where('email', $data['email'])->first();

        if ($user && $user->isLocked()) {
            $this->logAttempt($request, $data, $user, false, 'locked');
            $mins = max(1, (int) ceil(now()->diffInSeconds($user->locked_until, false) / 60));

            return response()->json([
                'message' => "Tài khoản tạm khóa do nhập sai nhiều lần. Thử lại sau {$mins} phút.",
                'code' => 'ACCOUNT_LOCKED',
            ], 423);
        }

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            if ($user) {
                $attempts = $user->failed_login_attempts + 1;
                $user->forceFill(
                    $attempts >= self::MAX_ATTEMPTS
                        ? ['failed_login_attempts' => 0, 'locked_until' => now()->addMinutes(self::LOCK_MINUTES)]
                        : ['failed_login_attempts' => $attempts]
                )->save();
            }
            $this->logAttempt($request, $data, $user, false, 'bad_credentials');

            throw ValidationException::withMessages(['email' => 'Email hoặc mật khẩu không đúng.']);
        }

        if (! $user->is_active) {
            $this->logAttempt($request, $data, $user, false, 'inactive');

            return response()->json(['message' => 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.', 'code' => 'ACCOUNT_INACTIVE'], 403);
        }

        if (! $user->canUsePortal($data['portal'])) {
            $this->logAttempt($request, $data, $user, false, 'wrong_portal');

            return response()->json([
                'message' => 'Tài khoản này không thuộc cổng đăng nhập bạn đã chọn.',
                'code' => 'WRONG_PORTAL',
                'allowed_portals' => $user->allowedPortals(),
            ], 403);
        }

        $user->forceFill([
            'failed_login_attempts' => 0,
            'locked_until' => null,
            'last_login_at' => now(),
            'last_login_ip' => $request->ip(),
        ])->save();
        $this->logAttempt($request, $data, $user, true, null);

        return $this->tokenResponse($user, $data['portal'], (bool) ($data['remember'] ?? false));
    }

    /** Khách hàng tự đăng ký tài khoản (gắn với hồ sơ khách theo số điện thoại nếu đã có). */
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'string', 'regex:/^[0-9+\s]{9,15}$/'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'], 'email' => $data['email'], 'phone' => $data['phone'],
                'password' => $data['password'], 'is_active' => true,
            ]);
            $user->forceFill(['user_type' => 'customer'])->save();

            $customer = Customer::where('phone', $data['phone'])->first();
            if ($customer && $customer->user_id === null) {
                $customer->update(['user_id' => $user->id, 'email' => $customer->email ?? $data['email']]);
            } elseif (! $customer) {
                Customer::create([
                    'code' => 'KH'.now()->format('ymd').'-'.Str::upper(Str::random(5)),
                    'name' => $data['name'], 'phone' => $data['phone'], 'email' => $data['email'], 'user_id' => $user->id,
                ]);
            }
            // Nếu số điện thoại đã gắn với tài khoản khác thì chỉ tạo user, không chiếm hồ sơ của người khác.

            return $user;
        });

        $user->forceFill(['last_login_at' => now(), 'last_login_ip' => $request->ip()])->save();
        AuditLogger::log('customer.register', $user->id, 'user', $user->id, null, ['email' => $user->email], $request->ip());

        return $this->tokenResponse($user, 'customer', false, 201);
    }

    /** Luôn trả về cùng một thông báo để không lộ email nào có tài khoản. */
    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email']]);
        $response = ['message' => 'Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi.'];

        $user = User::where('email', $data['email'])->where('is_active', true)->first();
        if (! $user) {
            return response()->json($response);
        }

        $token = Str::random(64);
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            ['token' => Hash::make($token), 'created_at' => now()],
        );

        // Mỗi nhóm người dùng có một ứng dụng (cổng) riêng nên liên kết phải trỏ đúng cổng của họ
        $base = match (true) {
            $user->isCustomer() => env('FRONTEND_CUSTOMER_URL', 'http://localhost:5174'),
            $user->canUsePortal('admin') => env('FRONTEND_ADMIN_URL', 'http://localhost:5176'),
            default => env('FRONTEND_STAFF_URL', 'http://localhost:5175'),
        };
        $url = rtrim((string) $base, '/')
            .'/reset-password?token='.$token.'&email='.urlencode($user->email);

        try {
            Mail::raw("Xin chào {$user->name},\n\nNhấn vào liên kết để đặt lại mật khẩu (hiệu lực ".self::RESET_MINUTES." phút):\n{$url}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.",
                fn ($m) => $m->to($user->email)->subject('Đặt lại mật khẩu'));
        } catch (\Throwable $e) {
            Log::warning('Không gửi được email đặt lại mật khẩu: '.$e->getMessage());
        }
        Log::info("Liên kết đặt lại mật khẩu cho {$user->email}: {$url}");

        // Chỉ khi APP_DEBUG=true (máy dev chưa cấu hình mail): trả liên kết để thử luôn. KHÔNG bật khi chạy thật.
        if (config('app.debug')) {
            $response['dev_reset_url'] = $url;
        }

        return response()->json($response);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $row = DB::table('password_reset_tokens')->where('email', $data['email'])->first();
        $valid = $row
            && $row->created_at
            && now()->diffInMinutes($row->created_at, true) <= self::RESET_MINUTES
            && Hash::check($data['token'], $row->token);

        $user = $valid ? User::where('email', $data['email'])->first() : null;
        if (! $user) {
            throw ValidationException::withMessages(['token' => 'Liên kết không hợp lệ hoặc đã hết hạn.']);
        }

        $user->forceFill([
            'password' => $data['password'],
            'must_change_password' => false,
            'failed_login_attempts' => 0,
            'locked_until' => null,
        ])->save();
        $user->tokens()->delete();   // đăng xuất mọi thiết bị
        DB::table('password_reset_tokens')->where('email', $data['email'])->delete();
        AuditLogger::log('password.reset', $user->id, 'user', $user->id, null, null, $request->ip());

        return response()->json(['message' => 'Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:current_password'],
        ]);

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Mật khẩu hiện tại không đúng.']);
        }

        $user->forceFill(['password' => $data['password'], 'must_change_password' => false])->save();
        // Đăng xuất các thiết bị khác, giữ phiên hiện tại
        $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();
        AuditLogger::log('password.change', $user->id, 'user', $user->id, null, null, $request->ip());

        return response()->json(['message' => 'Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($this->payload($request->user()));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'regex:/^[0-9+\s]{9,15}$/'],
        ]);

        $user->update($data);

        return response()->json($this->payload($user->fresh()));
    }

    public function loginHistory(Request $request): JsonResponse
    {
        $rows = DB::table('login_logs')->where('user_id', $request->user()->id)
            ->orderByDesc('id')->limit(15)
            ->get(['portal', 'success', 'reason', 'ip', 'user_agent', 'created_at']);

        return response()->json($rows);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Đã đăng xuất.']);
    }

    // ------------------------------------------------------------------

    private function tokenResponse(User $user, string $portal, bool $remember, int $status = 200): JsonResponse
    {
        $expires = $remember ? now()->addDays(30) : now()->addHours(12);

        return response()->json([
            'token' => $user->createToken('web:'.$portal, ['*'], $expires)->plainTextToken,
            'expires_at' => $expires->toIso8601String(),
            'portal' => $portal,
            'user' => $this->payload($user),
        ], $status);
    }

    private function payload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'user_type' => $user->user_type,
            'default_branch_id' => $user->default_branch_id,
            'must_change_password' => (bool) $user->must_change_password,
            'last_login_at' => $user->last_login_at?->toIso8601String(),
            'allowed_portals' => $user->allowedPortals(),
            'assignments' => $user->assignments()->map(fn ($a) => [
                'role' => $a->code,
                'branch_id' => $a->branch_id,
            ])->values(),
        ];
    }

    private function logAttempt(Request $request, array $data, ?User $user, bool $success, ?string $reason): void
    {
        DB::table('login_logs')->insert([
            'user_id' => $user?->id,
            'email' => $data['email'],
            'portal' => $data['portal'],
            'success' => $success,
            'reason' => $reason,
            'ip' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 250, ''),
            'created_at' => now(),
        ]);
    }
}