<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    /** Các cổng đăng nhập: mỗi nhóm người dùng một cổng riêng. */
    public const PORTALS = ['admin', 'staff', 'customer'];

    protected $fillable = ['name', 'email', 'phone', 'password', 'is_active', 'default_branch_id'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
            'locked_until' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    private ?Collection $assignmentCache = null;

    /** Danh sách (mã vai trò, chi nhánh). branch_id = null nghĩa là áp dụng toàn chuỗi. */
    public function assignments(): Collection
    {
        return $this->assignmentCache ??= DB::table('user_branch_roles as ubr')
            ->join('roles as r', 'r.id', '=', 'ubr.role_id')
            ->where('ubr.user_id', $this->id)
            ->get(['r.code', 'ubr.branch_id']);
    }

    /**
     * Có ít nhất một trong các vai trò? Nếu truyền $branchId thì xét riêng chi nhánh đó
     * (vai trò toàn chuỗi vẫn hợp lệ). Vai trò admin toàn chuỗi luôn được phép.
     */
    public function hasRole(array|string $codes, ?int $branchId = null): bool
    {
        $codes = (array) $codes;

        return $this->assignments()->contains(function ($a) use ($codes, $branchId) {
            if ($a->code === 'admin' && $a->branch_id === null) {
                return true;
            }

            return in_array($a->code, $codes, true)
                && ($a->branch_id === null || $branchId === null || (int) $a->branch_id === $branchId);
        });
    }

    /** Có đúng mã vai trò này không (không coi admin là "có tất cả"). Dùng để phân cổng đăng nhập. */
    public function holdsRole(array $codes): bool
    {
        return $this->assignments()->contains(fn ($a) => in_array($a->code, $codes, true));
    }

    /** null = được truy cập mọi chi nhánh. */
    public function accessibleBranchIds(): ?array
    {
        if ($this->assignments()->contains(fn ($a) => $a->branch_id === null)) {
            return null;
        }

        return $this->assignments()->pluck('branch_id')->map(fn ($id) => (int) $id)->unique()->values()->all();
    }

    public function canAccessBranch(int $branchId): bool
    {
        $ids = $this->accessibleBranchIds();

        return $ids === null || in_array($branchId, $ids, true);
    }

    public function isCustomer(): bool
    {
        return $this->user_type === 'customer';
    }

    public function isLocked(): bool
    {
        return $this->locked_until !== null && $this->locked_until->isFuture();
    }

    /**
     * Cổng quản trị: admin, chủ chuỗi. Cổng nhân viên: mọi vai trò vận hành.
     * Cổng khách hàng: chỉ tài khoản khách.
     */
    public function canUsePortal(string $portal): bool
    {
        return match ($portal) {
            'customer' => $this->isCustomer(),
            'admin' => ! $this->isCustomer() && $this->holdsRole(['admin', 'owner']),
            'staff' => ! $this->isCustomer() && $this->assignments()->isNotEmpty(),
            default => false,
        };
    }

    /** Danh sách cổng mà tài khoản này được dùng (để gợi ý khi đăng nhập nhầm cổng). */
    public function allowedPortals(): array
    {
        return array_values(array_filter(self::PORTALS, fn ($p) => $this->canUsePortal($p)));
    }
}