<?php

namespace App\Modules\Purchasing\Models;

use Illuminate\Database\Eloquent\Model;

class GoodsReceiptItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['goods_receipt_id', 'variant_id', 'qty_received', 'qty_damaged', 'unit_price'];

    protected $casts = ['qty_received' => 'float', 'qty_damaged' => 'float', 'unit_price' => 'float'];
}
