<?php

namespace App\Modules\Inventory\Models;

use Illuminate\Database\Eloquent\Model;

class StockTransferItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['stock_transfer_id', 'variant_id', 'qty', 'received_qty', 'unit_cost'];

    protected $casts = ['qty' => 'float', 'received_qty' => 'float', 'unit_cost' => 'float'];
}
