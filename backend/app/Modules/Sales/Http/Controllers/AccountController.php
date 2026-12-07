<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Customer;
use App\Modules\Sales\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Khu vực "Tài khoản của tôi" cho khách hàng đã đăng nhập. */
class AccountController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $customer = Customer::where('user_id', $request->user()->id)->first();

        $orders = $customer ? Order::where('customer_id', $customer->id) : null;

        return response()->json([
            'customer' => $customer ? $customer->only(['code', 'name', 'phone', 'email', 'points', 'tier']) : null,
            'orders_count' => $orders ? (clone $orders)->count() : 0,
            'total_spent' => $orders ? (float) (clone $orders)->where('status', '<>', 'cancelled')->sum('total') : 0,
        ]);
    }

    public function orders(Request $request): JsonResponse
    {
        $customer = Customer::where('user_id', $request->user()->id)->first();

        if (! $customer) {
            return response()->json(['data' => [], 'total' => 0, 'current_page' => 1, 'last_page' => 1]);
        }

        $rows = Order::where('customer_id', $customer->id)
            ->withCount('items')
            ->orderByDesc('id')
            ->paginate(10, ['id', 'code', 'channel', 'status', 'payment_status', 'total', 'created_at']);

        return response()->json($rows);
    }
}