<?php

namespace App\Modules\Inventory\Exceptions;

use RuntimeException;

class InsufficientStockException extends RuntimeException
{
    public function __construct(
        public readonly int $variantId,
        public readonly float $requested,
        public readonly float $available,
    ) {
        parent::__construct("Không đủ tồn kho (biến thể #{$variantId}): cần {$requested}, khả dụng {$available}.");
    }

    public function render($request)
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => 'INSUFFICIENT_STOCK',
            'variant_id' => $this->variantId,
            'requested' => $this->requested,
            'available' => $this->available,
        ], 422);
    }
}
