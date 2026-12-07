<?php

namespace App\Modules\Sales\Services;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Enums\MovementType;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Sales\Models\Customer;
use App\Modules\Sales\Models\Order;
use App\Modules\Sales\Models\Shift;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Order-to-Cash.
 *  - POS: bán tại quầy → trừ kho ngay, hoàn tất ngay.
 *  - Online/thủ công: giữ chỗ tồn → xác nhận → đóng gói → giao (trừ kho từ phần đã giữ) → hoàn tất.
 * Giá luôn lấy từ server (không tin giá client gửi lên).
 */
class OrderService
{
    /** Luồng trạng thái hợp lệ của đơn online. */
    private const TRANSITIONS = [
        'new' => ['confirmed', 'cancelled'],
        'confirmed' => ['packed', 'cancelled'],
        'packed' => ['shipped', 'cancelled'],
        'shipped' => ['completed'],
    ];

    public function __construct(private readonly InventoryService $inventory)
    {
    }

    public function createPosOrder(array $data, User $user): Order
    {
        $branchId = (int) $data['branch_id'];

        return DB::transaction(function () use ($data, $user, $branchId) {
            $lines = $this->priceLines($data['items']);
            $subtotal = $lines->sum(fn ($l) => $l['qty'] * $l['unit_price']);
            $discount = $lines->sum('discount');
            $total = round($subtotal - $discount, 2);

            $payments = collect($data['payments'] ?? []);
            if ($payments->sum('amount') + 0.005 < $total) {
                throw ValidationException::withMessages(['payments' => 'Số tiền thanh toán chưa đủ.']);
            }

            $shift = Shift::where('branch_id', $branchId)->where('user_id', $user->id)->whereNull('closed_at')->first();

            $order = Order::create([
                'code' => $this->code('HD'),
                'branch_id' => $branchId,
                'customer_id' => $data['customer_id'] ?? null,
                'shift_id' => $shift?->id,
                'channel' => 'pos',
                'status' => 'completed',
                'subtotal' => round($subtotal, 2),
                'discount' => round($discount, 2),
                'total' => $total,
                'paid_amount' => $total,
                'payment_status' => 'paid',
                'note' => $data['note'] ?? null,
                'created_by' => $user->id,
            ]);

            $this->createItemsAndIssue($order, $lines, $branchId, $user);

            // Ghi nhận thanh toán, giới hạn tổng đúng bằng total (phần dư là tiền thối)
            $remaining = $total;
            foreach ($payments as $p) {
                $amount = min((float) $p['amount'], $remaining);
                if ($amount <= 0) {
                    continue;
                }
                $order->payments()->create([
                    'method' => $p['method'], 'amount' => $amount, 'status' => 'success',
                    'transaction_ref' => $p['transaction_ref'] ?? null, 'paid_at' => now(),
                ]);
                $remaining -= $amount;
            }

            if (! empty($data['customer_id'])) {
                Customer::where('id', $data['customer_id'])->increment('points', (int) floor($total / 10000));
            }

            return $order->load(['items', 'payments']);
        });
    }

    /** Đơn từ web bán hàng ($user = null) hoặc nhân viên nhập thủ công. */
    public function createOnlineOrder(array $data, ?User $user = null, string $channel = 'web'): Order
    {
        $branchId = (int) ($data['branch_id'] ?? config('erp.web_fulfill_branch_id'));

        return DB::transaction(function () use ($data, $user, $channel, $branchId) {
            $lines = $this->priceLines($data['items']);
            $subtotal = $lines->sum(fn ($l) => $l['qty'] * $l['unit_price']);
            $discount = $lines->sum('discount');
            $shipping = (float) ($data['shipping_fee'] ?? 0);
            $total = round($subtotal - $discount + $shipping, 2);

            $customer = Customer::firstOrCreate(
                ['phone' => $data['customer']['phone']],
                ['code' => $this->code('KH'), 'name' => $data['customer']['name'], 'email' => $data['customer']['email'] ?? null],
            );

            $order = Order::create([
                'code' => $this->code('DH'),
                'branch_id' => $branchId,
                'customer_id' => $customer->id,
                'channel' => $channel,
                'status' => 'new',
                'subtotal' => round($subtotal, 2),
                'discount' => round($discount, 2),
                'shipping_fee' => $shipping,
                'total' => $total,
                'payment_status' => 'unpaid',
                'shipping_address' => $data['shipping_address'] ?? null,
                'note' => $data['note'] ?? null,
                'created_by' => $user?->id,
            ]);

            // Tạo dòng hàng + giữ chỗ tồn (chưa trừ on_hand)
            foreach ($lines as $l) {
                $order->items()->create([
                    'variant_id' => $l['variant']->id, 'qty' => $l['qty'], 'unit_price' => $l['unit_price'],
                    'unit_cost' => 0, 'discount' => $l['discount'],
                    'line_total' => round($l['qty'] * $l['unit_price'] - $l['discount'], 2),
                ]);
                $this->inventory->reserve($branchId, $l['variant']->id, $l['qty'], 'order', $order->id, $user?->id);
            }

            $order->payments()->create([
                'method' => $data['payment_method'] ?? 'cod', 'amount' => $total, 'status' => 'pending',
            ]);

            return $order->load(['items', 'payments']);
        });
    }

    public function transition(Order $order, string $to, User $user): Order
    {
        return DB::transaction(function () use ($order, $to, $user) {
            $order = Order::lockForUpdate()->findOrFail($order->id);
            $allowed = self::TRANSITIONS[$order->status] ?? [];

            if (! in_array($to, $allowed, true)) {
                throw ValidationException::withMessages(['status' => "Không thể chuyển từ '{$order->status}' sang '{$to}'."]);
            }

            $items = $order->items()->orderBy('variant_id')->get();

            if ($to === 'shipped') {
                // Giao hàng: trừ on_hand từ phần đã giữ và chốt giá vốn
                foreach ($items as $item) {
                    $cost = $this->inventory->issue(
                        $order->branch_id, $item->variant_id, (float) $item->qty,
                        MovementType::SaleOut, true, 'order', $order->id, $user->id,
                    );
                    $item->update(['unit_cost' => $cost]);
                }
            }

            if ($to === 'cancelled') {
                foreach ($items as $item) {
                    $this->inventory->release($order->branch_id, $item->variant_id, (float) $item->qty, 'order', $order->id, $user->id);
                }
                $order->payments()->where('status', 'pending')->update(['status' => 'failed']);
            }

            if ($to === 'completed' && $order->payment_status !== 'paid') {
                // COD: thu tiền khi giao xong
                $order->payments()->where('status', 'pending')->update(['status' => 'success', 'paid_at' => now()]);
                $order->paid_amount = $order->total;
                $order->payment_status = 'paid';
            }

            $order->status = $to;
            $order->save();

            return $order->load(['items', 'payments']);
        });
    }

    /** @return Collection<int, array{variant: ProductVariant, qty: float, unit_price: float, discount: float}> */
    private function priceLines(array $items): Collection
    {
        $variants = ProductVariant::whereIn('id', collect($items)->pluck('variant_id'))
            ->where('is_active', true)->get()->keyBy('id');

        return collect($items)->map(function ($i) use ($variants) {
            $variant = $variants->get($i['variant_id']);
            if (! $variant) {
                throw ValidationException::withMessages(['items' => "Sản phẩm #{$i['variant_id']} không tồn tại hoặc đã ngừng bán."]);
            }
            $qty = (float) $i['qty'];
            $discount = (float) ($i['discount'] ?? 0);
            if ($discount < 0 || $discount > $qty * $variant->sale_price) {
                throw ValidationException::withMessages(['items' => 'Giảm giá không hợp lệ.']);
            }

            return ['variant' => $variant, 'qty' => $qty, 'unit_price' => (float) $variant->sale_price, 'discount' => $discount];
        })->sortBy(fn ($l) => $l['variant']->id)->values();   // thứ tự cố định → tránh deadlock
    }

    private function createItemsAndIssue(Order $order, Collection $lines, int $branchId, User $user): void
    {
        foreach ($lines as $l) {
            $cost = $this->inventory->issue(
                $branchId, $l['variant']->id, $l['qty'],
                MovementType::SaleOut, false, 'order', $order->id, $user->id,
            );
            $order->items()->create([
                'variant_id' => $l['variant']->id, 'qty' => $l['qty'], 'unit_price' => $l['unit_price'],
                'unit_cost' => $cost, 'discount' => $l['discount'],
                'line_total' => round($l['qty'] * $l['unit_price'] - $l['discount'], 2),
            ]);
        }
    }

    private function code(string $prefix): string
    {
        return $prefix.now()->format('ymd').'-'.Str::upper(Str::random(5));
    }
}
