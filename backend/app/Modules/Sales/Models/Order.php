<?php

namespace App\Modules\Sales\Models;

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
    ];

    protected $casts = [
        'subtotal' => 'float', 'discount' => 'float', 'tax' => 'float',
        'shipping_fee' => 'float', 'total' => 'float', 'paid_amount' => 'float',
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

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }
}
