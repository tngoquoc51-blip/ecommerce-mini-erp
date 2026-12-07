<?php

namespace App\Modules\Inventory\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockTransfer extends Model
{
    protected $fillable = ['code', 'from_branch_id', 'to_branch_id', 'status', 'note', 'created_by', 'approved_by'];

    public function items(): HasMany
    {
        return $this->hasMany(StockTransferItem::class);
    }
}
