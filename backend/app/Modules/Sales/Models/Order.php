<?php

namespace App\Modules\Sales\Models;

use App\Models\User;
use App\Modules\Core\Models\Branch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Order extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'code', 'branch_id', 'customer_id', 'shift_id', 'channel', 'status',
        'subtotal', 'discount', 'tax', 'shipping_fee', 'total', 'paid_amount',
        'payment_status', 'shipping_address', 'note', 'created_by',
        'voucher_code', 'voucher_discount', 'manual_discount', 'points_used', 'points_discount', 'change_amount',
    ];

    protected $casts = [
        'subtotal' => 'float', 'discount' => 'float', 'tax' => 'float',
        'shipping_fee' => 'float', 'total' => 'float', 'paid_amount' => 'float',
        'voucher_discount' => 'float', 'manual_discount' => 'float', 'points_discount' => 'float',
        'change_amount' => 'float', 'points_used' => 'integer',
        'shipping_address' => 'array',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function returns(): HasMany
    {
        return $this->hasMany(OrderReturn::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
