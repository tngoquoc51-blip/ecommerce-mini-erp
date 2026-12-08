<?php

namespace App\Modules\Sales\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

class Voucher extends Model
{
    protected $fillable = [
        'code', 'name', 'type', 'value', 'min_order', 'max_discount',
        'starts_at', 'ends_at', 'usage_limit', 'used_count', 'is_active',
    ];

    protected $casts = [
        'value' => 'float', 'min_order' => 'float', 'max_discount' => 'float',
        'starts_at' => 'datetime', 'ends_at' => 'datetime',
        'usage_limit' => 'integer', 'used_count' => 'integer', 'is_active' => 'boolean',
    ];

    /** Voucher đang dùng được (bật, trong thời hạn, còn lượt). */
    public function scopeUsable(Builder $q): Builder
    {
        return $q->where('is_active', true)
            ->where(fn ($w) => $w->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($w) => $w->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->where(fn ($w) => $w->whereNull('usage_limit')->orWhereColumn('used_count', '<', 'usage_limit'));
    }

    /** Ném lỗi validate (tiếng Việt) nếu voucher không áp dụng được cho mức tiền $base. */
    public function check(float $base): void
    {
        $fail = fn (string $m) => throw ValidationException::withMessages(['voucher_code' => $m]);

        if (! $this->is_active) {
            $fail('Mã giảm giá đã bị tắt.');
        }
        if ($this->starts_at && $this->starts_at->isFuture()) {
            $fail('Mã giảm giá chưa đến thời gian áp dụng.');
        }
        if ($this->ends_at && $this->ends_at->isPast()) {
            $fail('Mã giảm giá đã hết hạn.');
        }
        if ($this->usage_limit !== null && $this->used_count >= $this->usage_limit) {
            $fail('Mã giảm giá đã hết lượt sử dụng.');
        }
        if ($base + 0.5 < $this->min_order) {
            $fail('Đơn tối thiểu '.number_format($this->min_order, 0, ',', '.').'đ mới dùng được mã này.');
        }
    }

    public function discountFor(float $base): float
    {
        $d = $this->type === 'percent' ? floor($base * $this->value / 100) : $this->value;
        if ($this->type === 'percent' && $this->max_discount) {
            $d = min($d, $this->max_discount);
        }

        return (float) max(0, min($d, $base));
    }
}
