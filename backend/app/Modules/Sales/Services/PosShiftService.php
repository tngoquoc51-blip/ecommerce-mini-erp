<?php

namespace App\Modules\Sales\Services;

use App\Modules\Sales\Models\Shift;
use Illuminate\Support\Facades\DB;

/** Tổng hợp số liệu ca làm việc và đối soát két. */
class PosShiftService
{
    public function summary(Shift $shift): array
    {
        $orders = DB::table('orders')->where('shift_id', $shift->id)->where('status', 'completed');

        $count = (clone $orders)->count();
        $revenue = (float) (clone $orders)->sum('total');
        $discount = (float) (clone $orders)->sum('discount');
        $items = (float) DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->where('o.shift_id', $shift->id)->where('o.status', 'completed')->sum('oi.qty');

        $byMethod = DB::table('payments as p')->join('orders as o', 'o.id', '=', 'p.order_id')
            ->where('o.shift_id', $shift->id)->where('p.status', 'success')
            ->groupBy('p.method')->selectRaw('p.method, SUM(p.amount) as amount')
            ->pluck('amount', 'method')->map(fn ($v) => (float) $v)->all();

        $hourly = (clone $orders)->selectRaw('HOUR(created_at) as hour, COUNT(*) as orders, SUM(total) as revenue')
            ->groupBy('hour')->orderBy('hour')->get()
            ->map(fn ($r) => ['hour' => (int) $r->hour, 'orders' => (int) $r->orders, 'revenue' => (float) $r->revenue])->all();

        $ret = DB::table('order_returns')->where('shift_id', $shift->id);
        $returns = [
            'count' => (clone $ret)->count(),
            'amount' => (float) (clone $ret)->sum('refund_amount'),
            'cash' => (float) (clone $ret)->where('refund_method', 'cash')->sum('refund_amount'),
        ];

        $cashIn = (float) DB::table('cash_movements')->where('shift_id', $shift->id)->where('type', 'in')->sum('amount');
        $cashOut = (float) DB::table('cash_movements')->where('shift_id', $shift->id)->where('type', 'out')->sum('amount');
        $cashSales = (float) ($byMethod['cash'] ?? 0);
        $opening = (float) $shift->opening_cash;

        return [
            'shift' => $shift->only(['id', 'branch_id', 'opened_at', 'closed_at', 'opening_cash', 'closing_cash', 'expected_cash', 'difference', 'note']),
            'orders' => $count,
            'revenue' => $revenue,
            'discount' => $discount,
            'items' => $items,
            'average' => $count > 0 ? round($revenue / $count) : 0,
            'by_method' => $byMethod,
            'hourly' => $hourly,
            'returns' => $returns,
            'cash' => [
                'opening' => $opening,
                'sales' => $cashSales,
                'in' => $cashIn,
                'out' => $cashOut,
                'refunds' => $returns['cash'],
                'expected' => $opening + $cashSales + $cashIn - $cashOut - $returns['cash'],
            ],
        ];
    }

    public function close(Shift $shift, float $closingCash, ?string $note): array
    {
        $expected = $this->summary($shift)['cash']['expected'];

        $shift->update([
            'closed_at' => now(),
            'closing_cash' => $closingCash,
            'expected_cash' => $expected,
            'difference' => $closingCash - $expected,
        ]);
        if ($note !== null && $note !== '') {
            $shift->forceFill(['note' => mb_substr($note, 0, 255)])->save();
        }

        return $this->summary($shift->fresh());
    }
}
