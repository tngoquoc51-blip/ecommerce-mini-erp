<?php

namespace App\Modules\Sales\Services;

use App\Models\User;
use App\Modules\Inventory\Enums\MovementType;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Sales\Models\Order;
use App\Modules\Sales\Models\OrderReturn;
use App\Modules\Sales\Models\Shift;
use App\Support\AuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Trả / đổi hàng tại quầy. Hoàn tiền theo giá THỰC TẾ khách đã trả (đã trừ giảm giá),
 * nhập lại kho theo giá vốn lúc bán, trừ điểm đã tích tương ứng.
 * refund_method = credit: không trả tiền, sinh phiếu để khách trừ vào đơn mới (đổi hàng).
 */
class PosReturnService
{
    private const EPS = 0.0005;

    public function __construct(private readonly InventoryService $inventory)
    {
    }

    public function create(Order $order, array $data, User $user): OrderReturn
    {
        return DB::transaction(function () use ($order, $data, $user) {
            $order = Order::lockForUpdate()->findOrFail($order->id);

            if ($order->channel !== 'pos' || $order->status !== 'completed') {
                $this->fail('Chỉ đổi trả được hóa đơn bán tại quầy đã hoàn tất.');
            }
            $days = (int) config('pos.return_window_days');
            if ($order->created_at->lt(now()->subDays($days))) {
                $this->fail("Hóa đơn đã quá {$days} ngày, không còn được đổi trả.");
            }

            $shift = Shift::where('user_id', $user->id)->whereNull('closed_at')->first();
            if ($data['refund_method'] === 'cash' && (! $shift || $shift->branch_id !== $order->branch_id)) {
                $this->fail('Cần mở ca tại chi nhánh này để hoàn tiền mặt.');
            }

            $items = $order->items()->get()->keyBy('id');
            $returned = DB::table('order_return_items')->whereIn('order_item_id', $items->keys())
                ->selectRaw('order_item_id, SUM(qty) as q')->groupBy('order_item_id')->pluck('q', 'order_item_id');

            $rows = [];
            $amount = 0.0;
            foreach ($data['items'] as $i) {
                $item = $items->get($i['order_item_id']);
                if (! $item) {
                    $this->fail('Dòng hàng không thuộc hóa đơn này.');
                }
                $qty = (float) $i['qty'];
                $left = (float) $item->qty - (float) ($returned[$item->id] ?? 0);
                if ($qty > $left + self::EPS) {
                    $this->fail('Số lượng trả vượt số lượng còn lại có thể trả.');
                }
                $line = round($item->qty > 0 ? ((float) $item->line_total / (float) $item->qty) * $qty : 0);
                $rows[] = ['item' => $item, 'qty' => $qty, 'amount' => $line];
                $amount += $line;
            }

            if ($amount > (float) config('pos.cashier_max_refund') && ! $user->hasRole(['branch_manager', 'owner'], $order->branch_id)) {
                $this->fail('Giá trị trả vượt hạn mức của thu ngân ('.number_format((float) config('pos.cashier_max_refund'), 0, ',', '.').'đ). Cần quản lý thực hiện.');
            }

            $restock = (bool) ($data['restock'] ?? true);
            $ret = OrderReturn::create([
                'code' => 'TH'.now()->format('ymd').'-'.Str::upper(Str::random(5)),
                'order_id' => $order->id,
                'branch_id' => $order->branch_id,
                'shift_id' => $shift?->id,
                'refund_method' => $data['refund_method'],
                'refund_amount' => $amount,
                'reason' => $data['reason'] ?? null,
                'restocked' => $restock,
                'created_by' => $user->id,
            ]);

            usort($rows, fn ($a, $b) => $a['item']->variant_id <=> $b['item']->variant_id);   // tránh deadlock
            foreach ($rows as $r) {
                $ret->items()->create([
                    'order_item_id' => $r['item']->id, 'variant_id' => $r['item']->variant_id,
                    'qty' => $r['qty'], 'amount' => $r['amount'],
                ]);
                if ($restock) {
                    $this->inventory->receive(
                        $order->branch_id, $r['item']->variant_id, $r['qty'], (float) $r['item']->unit_cost,
                        MovementType::SaleReturnIn, 'order_return', $ret->id, $user->id, 'Khách trả hàng '.$order->code,
                    );
                }
            }

            // Trả hết mọi dòng → đánh dấu hóa đơn đã hoàn tiền
            $fully = $items->every(function ($item) use ($returned, $rows) {
                $now = collect($rows)->where('item.id', $item->id)->sum('qty');

                return (float) $item->qty - (float) ($returned[$item->id] ?? 0) - $now <= self::EPS;
            });
            if ($fully) {
                $order->payment_status = 'refunded';
                $order->save();
            }

            if ($order->customer_id) {
                $back = (int) floor($amount / max(1, (int) config('pos.earn_per')));
                if ($back > 0) {
                    DB::table('customers')->where('id', $order->customer_id)
                        ->update(['points' => DB::raw("GREATEST(0, points - {$back})")]);
                }
            }

            AuditLogger::log('pos.return', $user->id, 'orders', $order->id, null, [
                'return' => $ret->code, 'amount' => $amount, 'method' => $data['refund_method'], 'reason' => $data['reason'] ?? null,
            ], request()->ip());

            return $ret->load('items');
        });
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['items' => $message]);
    }
}
