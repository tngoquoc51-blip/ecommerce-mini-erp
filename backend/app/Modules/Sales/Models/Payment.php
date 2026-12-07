<?php

namespace App\Modules\Sales\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $fillable = ['order_id', 'method', 'amount', 'status', 'transaction_ref', 'paid_at'];

    protected $casts = ['amount' => 'float', 'paid_at' => 'datetime'];
}
