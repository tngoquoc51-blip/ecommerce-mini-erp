<?php

namespace App\Modules\Purchasing\Services;

use App\Models\User;
use App\Modules\Inventory\Enums\MovementType;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Purchasing\Models\GoodsReceipt;
use App\Modules\Purchasing\Models\PurchaseOrder;
use App\Modules\Purchasing\Models\Supplier;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Procure-to-Pay: PO → duyệt → nhập kho (GRN) → công nợ phải trả. */
class PurchaseService
{
    public function __construct(private readonly InventoryService $inventory)
    {
    }

    public function create(array $data, User $user): PurchaseOrder
    {
        return DB::transaction(function () use ($data, $user) {
            $total = collect($data['items'])->sum(fn ($i) => $i['qty'] * $i['unit_price']);

            $po = PurchaseOrder::create([
                'code' => 'PO'.now()->format('ymd').'-'.Str::upper(Str::random(5)),
                'supplier_id' => $data['supplier_id'],
                'branch_id' => $data['branch_id'],
                'expected_date' => $data['expected_date'] ?? null,
                'note' => $data['note'] ?? null,
                'source' => $data['source'] ?? 'manual',
                'total' => round($total, 2),
                'created_by' => $user->id,
            ]);
            $po->items()->createMany($data['items']);

            return $po->load('items');
        });
    }

    public function approve(PurchaseOrder $po, User $user): PurchaseOrder
    {
        return DB::transaction(function () use ($po, $user) {
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);
            abort_unless($po->status === 'draft', 422, 'Chỉ duyệt được đơn mua ở trạng thái nháp.');
            $po->update(['status' => 'approved', 'approved_by' => $user->id]);

            return $po->load('items');
        });
    }

    /**
     * Nhập kho theo PO. $lines: [{variant_id, qty_received, qty_damaged?}]
     * Số nhập vào kho = qty_received - qty_damaged. Không cho nhận vượt số còn lại của PO.
     */
    public function receive(PurchaseOrder $po, array $lines, User $user, ?string $note = null): GoodsReceipt
    {
        return DB::transaction(function () use ($po, $lines, $user, $note) {
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);
            abort_unless(in_array($po->status, ['approved', 'partial'], true), 422, 'Đơn mua chưa được duyệt hoặc đã nhận đủ.');

            $items = $po->items()->get()->keyBy('variant_id');

            $grn = GoodsReceipt::create([
                'code' => 'GRN'.now()->format('ymd').'-'.Str::upper(Str::random(5)),
                'purchase_order_id' => $po->id,
                'branch_id' => $po->branch_id,
                'note' => $note,
                'created_by' => $user->id,
            ]);

            $payable = 0.0;
            $lines = collect($lines)->sortBy('variant_id');   // thứ tự cố định → tránh deadlock

            foreach ($lines as $line) {
                $item = $items->get($line['variant_id']);
                if (! $item) {
                    throw ValidationException::withMessages(['items' => "Biến thể #{$line['variant_id']} không thuộc đơn mua."]);
                }

                $received = (float) $line['qty_received'];
                $damaged = (float) ($line['qty_damaged'] ?? 0);
                $good = $received - $damaged;

                if ($damaged < 0 || $good < 0) {
                    throw ValidationException::withMessages(['items' => 'Số lượng hỏng không hợp lệ.']);
                }
                if ($good > ((float) $item->qty - (float) $item->received_qty) + 0.0005) {
                    throw ValidationException::withMessages(['items' => "Nhận vượt số lượng đặt (biến thể #{$line['variant_id']})."]);
                }

                $grn->items()->create([
                    'variant_id' => $item->variant_id,
                    'qty_received' => $received,
                    'qty_damaged' => $damaged,
                    'unit_price' => $item->unit_price,
                ]);

                if ($good > 0) {
                    $this->inventory->receive(
                        $po->branch_id, $item->variant_id, $good, (float) $item->unit_price,
                        MovementType::PurchaseIn, 'goods_receipt', $grn->id, $user->id,
                    );
                    $item->increment('received_qty', $good);
                    $payable += $good * (float) $item->unit_price;
                }
            }

            $po->refresh();
            $done = $po->items()->get()->every(fn ($i) => (float) $i->received_qty + 0.0005 >= (float) $i->qty);
            $po->update(['status' => $done ? 'received' : 'partial']);

            if ($payable > 0) {
                $supplier = Supplier::find($po->supplier_id);
                DB::table('payables')->insert([
                    'supplier_id' => $po->supplier_id,
                    'goods_receipt_id' => $grn->id,
                    'amount' => round($payable, 2),
                    'paid' => 0,
                    'due_date' => now()->addDays((int) ($supplier->payment_terms_days ?? 0))->toDateString(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            return $grn->load('items');
        });
    }
}
