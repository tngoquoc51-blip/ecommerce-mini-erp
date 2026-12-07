<?php

namespace App\Modules\Sales\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['order_id', 'variant_id', 'qty', 'unit_price', 'unit_cost', 'discount', 'line_total'];

    protected $casts = [
        'qty' => 'float', 'unit_price' => 'float', 'unit_cost' => 'float',
        'discount' => 'float', 'line_total' => 'float',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
