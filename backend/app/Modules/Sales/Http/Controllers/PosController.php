<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Shift;
use App\Modules\Sales\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PosController extends Controller
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    /** Lập hóa đơn bán tại quầy. */
    public function storeOrder(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'exists:product_variants,id', 'distinct'],
            'items.*.qty' => ['required', 'numeric', 'gt:0'],
            'items.*.discount' => ['nullable', 'numeric', 'min:0'],
            'payments' => ['required', 'array', 'min:1'],
            'payments.*.method' => ['required', 'in:cash,transfer,card,momo,vnpay'],
            'payments.*.amount' => ['required', 'numeric', 'gt:0'],
            'payments.*.transaction_ref' => ['nullable', 'string', 'max:100'],
        ]);

        if (! $request->user()->hasRole(['cashier', 'branch_manager', 'owner'], (int) $data['branch_id'])) {
            return response()->json(['message' => 'Bạn không có quyền bán hàng tại chi nhánh này.'], 403);
        }

        return response()->json($this->orders->createPosOrder($data, $request->user()), 201);
    }

    public function currentShift(Request $request): JsonResponse
    {
        $shift = Shift::where('user_id', $request->user()->id)->whereNull('closed_at')->latest('id')->first();

        return response()->json($shift);
    }

    public function openShift(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'opening_cash' => ['required', 'numeric', 'min:0'],
        ]);

        if (! $request->user()->hasRole(['cashier', 'branch_manager'], (int) $data['branch_id'])) {
            return response()->json(['message' => 'Không có quyền mở ca tại chi nhánh này.'], 403);
        }
        if (Shift::where('user_id', $request->user()->id)->whereNull('closed_at')->exists()) {
            return response()->json(['message' => 'Bạn đang có một ca chưa đóng.'], 422);
        }

        $shift = Shift::create([
            'branch_id' => $data['branch_id'], 'user_id' => $request->user()->id,
            'opened_at' => now(), 'opening_cash' => $data['opening_cash'],
        ]);

        return response()->json($shift, 201);
    }

    public function closeShift(Request $request): JsonResponse
    {
        $data = $request->validate(['closing_cash' => ['required', 'numeric', 'min:0']]);

        $shift = Shift::where('user_id', $request->user()->id)->whereNull('closed_at')->latest('id')->first();
        if (! $shift) {
            return response()->json(['message' => 'Không có ca đang mở.'], 422);
        }

        // Tiền mặt dự kiến = tiền đầu ca + tiền mặt thu được trong ca
        $cashIn = (float) DB::table('payments as p')
            ->join('orders as o', 'o.id', '=', 'p.order_id')
            ->where('o.shift_id', $shift->id)->where('p.method', 'cash')->where('p.status', 'success')
            ->sum('p.amount');

        $expected = (float) $shift->opening_cash + $cashIn;
        $shift->update([
            'closed_at' => now(),
            'closing_cash' => $data['closing_cash'],
            'expected_cash' => $expected,
            'difference' => (float) $data['closing_cash'] - $expected,
        ]);

        return response()->json($shift);
    }
}
