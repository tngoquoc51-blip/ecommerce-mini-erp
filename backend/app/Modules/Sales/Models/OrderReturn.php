<?php

namespace App\Modules\Sales\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OrderReturn extends Model
{
    protected $fillable = [
        'code', 'order_id', 'branch_id', 'shift_id', 'refund_method',
        'refund_amount', 'credit_used', 'reason', 'restocked', 'created_by',
    ];

    protected $casts = ['refund_amount' => 'float', 'credit_used' => 'float', 'restocked' => 'boolean'];

    public function items(): HasMany
    {
        return $this->hasMany(OrderReturnItem::class);
    }
}
