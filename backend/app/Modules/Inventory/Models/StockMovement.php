<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Sổ cái xuất nhập: chỉ thêm dòng mới, không sửa/xóa. */
class StockMovement extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'branch_id', 'variant_id', 'type', 'qty', 'reserved_delta', 'on_hand_after',
        'unit_cost', 'ref_type', 'ref_id', 'note', 'created_by',
    ];

    protected $casts = [
        'qty' => 'float',
        'reserved_delta' => 'float',
        'on_hand_after' => 'float',
        'unit_cost' => 'float',
        'created_at' => 'datetime',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
