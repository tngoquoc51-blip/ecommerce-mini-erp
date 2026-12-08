<?php

namespace App\Modules\Sales\Services;

use App\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Enums\MovementType;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Sales\Models\Customer;
use App\Modules\Sales\Models\Order;
use App\Modules\Sales\Models\OrderReturn;
use App\Modules\Sales\Models\Shift;
use App\Modules\Sales\Models\Voucher;
use App\Support\AuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Thanh toán tại quầy (POS) đầy đủ: giảm giá dòng, giảm giá tay (có hạn mức theo vai trò),
 * voucher, đổi điểm, thanh toán nhiều phương thức (kể cả phiếu đổi trả), tích điểm + lên hạng.
 * Mọi số tiền tính lại ở server — không tin số client gửi lên.
 */
class PosCheckoutService
{
    public function __construct(private readonly InventoryService $inventory)
    {
    }

    public function checkout(array $data, User $user): Order
    {
        $branchId = (int) $data['branch_id'];

        return DB::transaction(function () use ($data, $user, $branchId) {
            $shift = Shift::where('branch_id', $branchId)->where('user_id', $user->id)
                ->whereNull('closed_at')->lockForUpdate()->first();
            if (! $shift) {
                $this->fail('shift', 'Bạn chưa mở ca bán hàng tại chi nhánh này.');
            }

            // ---- 1. Dòng hàng (giá lấy từ server) ----
            $variants = ProductVariant::whereIn('id', collect($data['items'])->pluck('variant_id'))
                ->where('is_active', true)->get()->keyBy('id');

            $lines = collect($data['items'])->map(function ($i) use ($variants) {
                $v = $variants->get($i['variant_id']);
                if (! $v) {
                    $this->fail('items', "Sản phẩm #{$i['variant_id']} không tồn tại hoặc đã ngừng bán.");
                }
                $qty = (float) $i['qty'];
                $gross = round($qty * (float) $v->sale_price);
                $disc = round((float) ($i['discount'] ?? 0));
                if ($disc < 0 || $disc > $gross) {
                    $this->fail('items', "Giảm giá dòng “{$v->name}” không hợp lệ.");
                }

                return ['variant' => $v, 'qty' => $qty, 'price' => (float) $v->sale_price, 'gross' => $gross, 'discount' => $disc, 'extra' => 0];
            })->sortBy(fn ($l) => $l['variant']->id)->values();   // thứ tự cố định → tránh deadlock

            $gross = (float) $lines->sum('gross');
            $lineDiscount = (float) $lines->sum('discount');
            $base = $gross - $lineDiscount;

            // ---- 2. Giảm giá tay ----
            $manual = round((float) ($data['manual_discount'] ?? 0));
            if ($manual > 0) {
                $pct = $user->hasRole(['branch_manager', 'owner'], $branchId) ? 100 : (int) config('pos.cashier_max_discount_percent');
                if ($manual > floor($base * $pct / 100) + 0.5) {
                    $this->fail('manual_discount', "Bạn chỉ được giảm tối đa {$pct}% giá trị hóa đơn. Cần quản lý duyệt mức cao hơn.");
                }
            }
            $afterManual = $base - $manual;

            // ---- 3. Voucher ----
            $voucher = null;
            $voucherDiscount = 0.0;
            if (! empty($data['voucher_code'])) {
                $voucher = Voucher::where('code', Str::upper(trim($data['voucher_code'])))->lockForUpdate()->first();
                if (! $voucher) {
                    $this->fail('voucher_code', 'Mã giảm giá không tồn tại.');
                }
                $voucher->check($afterManual);
                $voucherDiscount = $voucher->discountFor($afterManual);
            }
            $afterVoucher = $afterManual - $voucherDiscount;

            // ---- 4. Điểm tích lũy ----
            $customer = ! empty($data['customer_id']) ? Customer::lockForUpdate()->find($data['customer_id']) : null;
            $pointsUsed = (int) ($data['points_used'] ?? 0);
            $pointsDiscount = 0.0;
            if ($pointsUsed > 0) {
                if (! $customer) {
                    $this->fail('points_used', 'Cần chọn khách hàng để dùng điểm.');
                }
                if ($customer->points < $pointsUsed) {
                    $this->fail('points_used', "Khách chỉ còn {$customer->points} điểm.");
                }
                $pointsDiscount = (float) ($pointsUsed * (int) config('pos.point_value'));
                $cap = floor($afterVoucher * (int) config('pos.max_redeem_percent') / 100);
                if ($pointsDiscount > $cap + 0.5) {
                    $this->fail('points_used', 'Điểm dùng vượt tối đa '.config('pos.max_redeem_percent').'% hóa đơn.');
                }
            }

            $total = max(0.0, round($afterVoucher - $pointsDiscount));
            $orderLevel = $manual + $voucherDiscount + $pointsDiscount;

            // Phân bổ giảm giá cấp hóa đơn vào từng dòng (theo tỷ lệ) để lãi gộp trên báo cáo vẫn đúng.
            $allocated = 0.0;
            $last = $lines->count() - 1;
            $lines = $lines->map(function ($l, $idx) use (&$allocated, $orderLevel, $base, $last) {
                $net = $l['gross'] - $l['discount'];
                $share = $idx === $last ? $orderLevel - $allocated : ($base > 0 ? round($orderLevel * $net / $base) : 0);
                $l['extra'] = max(0, $share);
                $allocated += $l['extra'];

                return $l;
            });

            // ---- 5. Thanh toán ----
            $payments = collect($data['payments'] ?? [])
                ->map(fn ($p) => ['method' => $p['method'], 'amount' => round((float) $p['amount']), 'ref' => $p['transaction_ref'] ?? null])
                ->sortBy(fn ($p) => $p['method'] === 'cash' ? 1 : 0)->values();   // tiền mặt xếp cuối để phần dư là tiền thối
            $paid = (float) $payments->sum('amount');
            $nonCash = (float) $payments->where('method', '!=', 'cash')->sum('amount');

            if ($total > 0 && $paid + 0.5 < $total) {
                $this->fail('payments', 'Số tiền thanh toán còn thiếu '.number_format($total - $paid, 0, ',', '.').'đ.');
            }
            if ($nonCash > $total + 0.5) {
                $this->fail('payments', 'Thanh toán không dùng tiền mặt không được vượt số phải thu.');
            }

            // ---- 6. Lập hóa đơn ----
            $order = Order::create([
                'code' => $this->code('HD'),
                'branch_id' => $branchId,
                'customer_id' => $customer?->id,
                'shift_id' => $shift->id,
                'channel' => 'pos',
                'status' => 'completed',
                'subtotal' => $gross,
                'discount' => $lineDiscount + $orderLevel,
                'total' => $total,
                'paid_amount' => $total,
                'payment_status' => 'paid',
                'note' => $data['note'] ?? null,
                'created_by' => $user->id,
                'voucher_code' => $voucher?->code,
                'voucher_discount' => $voucherDiscount,
                'manual_discount' => $manual,
                'points_used' => $pointsUsed,
                'points_discount' => $pointsDiscount,
                'change_amount' => max(0, $paid - $total),
            ]);

            foreach ($lines as $l) {
                $cost = $this->inventory->issue(
                    $branchId, $l['variant']->id, $l['qty'],
                    MovementType::SaleOut, false, 'order', $order->id, $user->id,
                );
                $order->items()->create([
                    'variant_id' => $l['variant']->id, 'qty' => $l['qty'], 'unit_price' => $l['price'],
                    'unit_cost' => $cost, 'discount' => $l['discount'] + $l['extra'],
                    'line_total' => $l['gross'] - $l['discount'] - $l['extra'],
                ]);
            }

            $remaining = $total;
            foreach ($payments as $p) {
                $amount = min($p['amount'], $remaining);
                if ($amount <= 0) {
                    continue;
                }
                $ref = $p['ref'];

                if ($p['method'] === 'return_credit') {
                    $ret = OrderReturn::where('code', $ref)->where('refund_method', 'credit')->lockForUpdate()->first();
                    if (! $ret) {
                        $this->fail('payments', 'Không tìm thấy phiếu đổi trả để trừ.');
                    }
                    if ($ret->refund_amount - $ret->credit_used + 0.5 < $amount) {
                        $this->fail('payments', 'Phiếu đổi trả không đủ số dư.');
                    }
                    $ret->credit_used = $ret->credit_used + $amount;
                    $ret->save();
                    $ref = $ret->code.'@'.$order->code;
                }

                $order->payments()->create([
                    'method' => $p['method'], 'amount' => $amount, 'status' => 'success',
                    'transaction_ref' => $ref, 'paid_at' => now(),
                ]);
                $remaining -= $amount;
            }

            // ---- 7. Khách hàng: trừ điểm dùng, cộng điểm mới, lên hạng ----
            if ($voucher) {
                $voucher->increment('used_count');
            }
            if ($customer) {
                $earn = (int) floor($total / max(1, (int) config('pos.earn_per')));
                $spent = (float) Order::where('customer_id', $customer->id)->where('status', 'completed')->sum('total');
                $customer->forceFill([
                    'points' => $customer->points - $pointsUsed + $earn,
                    'tier' => $this->tierFor($spent),
                ])->save();
            }

            if ($manual > 0 || $voucher || $pointsUsed > 0) {
                AuditLogger::log('pos.discount', $user->id, 'orders', $order->id, null, [
                    'manual' => $manual, 'voucher' => $voucher?->code, 'voucher_discount' => $voucherDiscount, 'points_used' => $pointsUsed,
                ], request()->ip());
            }

            return $order;
        });
    }

    private function tierFor(float $spent): string
    {
        $tier = 'standard';
        foreach ((array) config('pos.tiers') as $name => $min) {
            if ($spent >= $min) {
                $tier = $name;
            }
        }

        return $tier;
    }

    private function code(string $prefix): string
    {
        return $prefix.now()->format('ymd').'-'.Str::upper(Str::random(5));
    }

    private function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
