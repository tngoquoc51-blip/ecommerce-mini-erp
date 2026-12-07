<?php

namespace App\Modules\Purchasing\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GoodsReceipt extends Model
{
    protected $fillable = ['code', 'purchase_order_id', 'branch_id', 'note', 'created_by'];

    public function items(): HasMany
    {
        return $this->hasMany(GoodsReceiptItem::class);
    }
}
