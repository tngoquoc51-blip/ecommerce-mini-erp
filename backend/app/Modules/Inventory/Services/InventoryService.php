<?php

namespace App\Modules\Inventory\Services;

use App\Modules\Inventory\Enums\MovementType;
use App\Modules\Inventory\Exceptions\InsufficientStockException;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockMovement;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * ĐIỂM DUY NHẤT được phép thay đổi tồn kho.
 * Mỗi thao tác: transaction + khóa dòng (SELECT ... FOR UPDATE) + ghi 1 dòng stock_movements.
 *
 * Khi một nghiệp vụ động tới nhiều dòng hàng, hãy xử lý theo thứ tự variant_id tăng dần
 * để tránh deadlock giữa hai giao dịch đồng thời.
 */
class InventoryService
{
    private const EPS = 0.0005;

    /** Nhập kho: tăng on_hand và cập nhật giá vốn bình quân gia quyền. */
    public function receive(
        int $branchId,
        int $variantId,
        float $qty,
        float $unitCost,
        MovementType $type = MovementType::PurchaseIn,
        ?string $refType = null,
        ?int $refId = null,
        ?int $userId = null,
        ?string $note = null,
    ): StockMovement {
        $this->assertPositive($qty);

        return DB::transaction(function () use ($branchId, $variantId, $qty, $unitCost, $type, $refType, $refId, $userId, $note) {
            $inv = $this->lockRow($branchId, $variantId);

            $onHand = (float) $inv->on_hand;
            $newOnHand = $onHand + $qty;
            $newAvg = $onHand > 0
                ? (($onHand * (float) $inv->avg_cost) + ($qty * $unitCost)) / $newOnHand
                : $unitCost;

            $inv->on_hand = $newOnHand;
            $inv->avg_cost = round($newAvg, 4);
            $inv->save();

            return $this->log($inv, $type, $qty, 0.0, $unitCost, $refType, $refId, $userId, $note);
        });
    }

    /**
     * Xuất kho. Trả về giá vốn đơn vị tại thời điểm xuất.
     * $fromReservation = true: xuất hàng đã được giữ chỗ trước đó (đơn online khi giao hàng).
     */
    public function issue(
        int $branchId,
        int $variantId,
        float $qty,
        MovementType $type = MovementType::SaleOut,
        bool $fromReservation = false,
        ?string $refType = null,
        ?int $refId = null,
        ?int $userId = null,
        ?string $note = null,
    ): float {
        $this->assertPositive($qty);

        return DB::transaction(function () use ($branchId, $variantId, $qty, $type, $fromReservation, $refType, $refId, $userId, $note) {
            $inv = $this->lockRow($branchId, $variantId);

            if ($fromReservation) {
                if ((float) $inv->reserved + self::EPS < $qty || (float) $inv->on_hand + self::EPS < $qty) {
                    throw new InsufficientStockException($variantId, $qty, min((float) $inv->reserved, (float) $inv->on_hand));
                }
                $inv->reserved = max(0, (float) $inv->reserved - $qty);
                $reservedDelta = -$qty;
            } else {
                $available = (float) $inv->on_hand - (float) $inv->reserved;
                if ($available + self::EPS < $qty) {
                    throw new InsufficientStockException($variantId, $qty, $available);
                }
                $reservedDelta = 0.0;
            }

            $inv->on_hand = (float) $inv->on_hand - $qty;
            $inv->save();

            $this->log($inv, $type, -$qty, $reservedDelta, (float) $inv->avg_cost, $refType, $refId, $userId, $note);

            return (float) $inv->avg_cost;
        });
    }

    /** Giữ chỗ cho đơn chưa xuất (đơn online): làm giảm tồn khả dụng nhưng chưa trừ on_hand. */
    public function reserve(
        int $branchId,
        int $variantId,
        float $qty,
        ?string $refType = null,
        ?int $refId = null,
        ?int $userId = null,
    ): StockMovement {
        $this->assertPositive($qty);

        return DB::transaction(function () use ($branchId, $variantId, $qty, $refType, $refId, $userId) {
            $inv = $this->lockRow($branchId, $variantId);
            $available = (float) $inv->on_hand - (float) $inv->reserved;

            if ($available + self::EPS < $qty) {
                throw new InsufficientStockException($variantId, $qty, $available);
            }

            $inv->reserved = (float) $inv->reserved + $qty;
            $inv->save();

            return $this->log($inv, MovementType::Reserve, 0.0, $qty, (float) $inv->avg_cost, $refType, $refId, $userId, null);
        });
    }

    /** Nhả giữ chỗ (hủy đơn trước khi giao). */
    public function release(
        int $branchId,
        int $variantId,
        float $qty,
        ?string $refType = null,
        ?int $refId = null,
        ?int $userId = null,
    ): StockMovement {
        $this->assertPositive($qty);

        return DB::transaction(function () use ($branchId, $variantId, $qty, $refType, $refId, $userId) {
            $inv = $this->lockRow($branchId, $variantId);
            $release = min($qty, (float) $inv->reserved);

            $inv->reserved = (float) $inv->reserved - $release;
            $inv->save();

            return $this->log($inv, MovementType::Release, 0.0, -$release, (float) $inv->avg_cost, $refType, $refId, $userId, null);
        });
    }

    /** Điều chỉnh tồn về số kiểm kê thực tế. Ghi chênh lệch vào sổ. */
    public function adjustTo(
        int $branchId,
        int $variantId,
        float $countedQty,
        ?string $refType = null,
        ?int $refId = null,
        ?int $userId = null,
        ?string $note = null,
    ): StockMovement {
        if ($countedQty < 0) {
            throw new InvalidArgumentException('Số lượng kiểm kê không được âm.');
        }

        return DB::transaction(function () use ($branchId, $variantId, $countedQty, $refType, $refId, $userId, $note) {
            $inv = $this->lockRow($branchId, $variantId);
            $diff = $countedQty - (float) $inv->on_hand;

            $inv->on_hand = $countedQty;
            $inv->save();

            return $this->log($inv, MovementType::Adjust, $diff, 0.0, (float) $inv->avg_cost, $refType, $refId, $userId, $note);
        });
    }

    private function lockRow(int $branchId, int $variantId): Inventory
    {
        $key = ['branch_id' => $branchId, 'variant_id' => $variantId];

        $inv = Inventory::where($key)->lockForUpdate()->first();
        if ($inv) {
            return $inv;
        }

        try {
            Inventory::create($key);
        } catch (QueryException) {
            // Giao dịch khác vừa tạo dòng này (vi phạm unique) – bỏ qua rồi khóa lại.
        }

        return Inventory::where($key)->lockForUpdate()->firstOrFail();
    }

    private function log(
        Inventory $inv,
        MovementType $type,
        float $qty,
        float $reservedDelta,
        float $unitCost,
        ?string $refType,
        ?int $refId,
        ?int $userId,
        ?string $note,
    ): StockMovement {
        return StockMovement::create([
            'branch_id' => $inv->branch_id,
            'variant_id' => $inv->variant_id,
            'type' => $type->value,
            'qty' => $qty,
            'reserved_delta' => $reservedDelta,
            'on_hand_after' => (float) $inv->on_hand,
            'unit_cost' => $unitCost,
            'ref_type' => $refType,
            'ref_id' => $refId,
            'note' => $note,
            'created_by' => $userId,
        ]);
    }

    private function assertPositive(float $qty): void
    {
        if ($qty <= 0) {
            throw new InvalidArgumentException('Số lượng phải lớn hơn 0.');
        }
    }
}
