<?php

namespace App\Modules\Sales\Models;

use Illuminate\Database\Eloquent\Model;

class OrderReturnItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['order_return_id', 'order_item_id', 'variant_id', 'qty', 'amount'];

    protected $casts = ['qty' => 'float', 'amount' => 'float'];
}
