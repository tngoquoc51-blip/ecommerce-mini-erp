<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Core\Models\Branch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Inventory extends Model
{
    protected $table = 'inventories';

    protected $fillable = ['branch_id', 'variant_id', 'on_hand', 'reserved', 'min_qty', 'max_qty', 'avg_cost'];

    // Lưu ý: dùng float cho tiện ở mức đồ án; nếu cần chính xác tuyệt đối về tiền, đổi sang bcmath/Brick\Money.
    protected $casts = [
        'on_hand' => 'float',
        'reserved' => 'float',
        'min_qty' => 'float',
        'max_qty' => 'float',
        'avg_cost' => 'float',
    ];

    protected $appends = ['available'];

    public function getAvailableAttribute(): float
    {
        return (float) $this->on_hand - (float) $this->reserved;
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }
}
