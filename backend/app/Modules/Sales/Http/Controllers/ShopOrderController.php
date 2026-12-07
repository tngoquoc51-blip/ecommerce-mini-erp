<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Order;
use App\Modules\Sales\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Đặt hàng từ web bán hàng (khách vãng lai, không cần đăng nhập). */
class ShopOrderController extends Controller
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer.name' => ['required', 'string', 'max:255'],
            'customer.phone' => ['required', 'string', 'regex:/^[0-9+\s]{9,15}$/'],
            'customer.email' => ['nullable', 'email'],
            'shipping_address' => ['required', 'array'],
            'shipping_address.line' => ['required', 'string', 'max:255'],
            'payment_method' => ['required', 'in:cod,transfer'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.variant_id' => ['required', 'exists:product_variants,id', 'distinct'],
            'items.*.qty' => ['required', 'numeric', 'gt:0', 'max:100'],
        ]);

        // Khách không được chọn chi nhánh hay giảm giá: bỏ các trường này nếu có
        unset($data['branch_id']);

        $order = $this->orders->createOnlineOrder($data, null, 'web');

        return response()->json(['code' => $order->code, 'total' => $order->total, 'status' => $order->status], 201);
    }

    /** Tra cứu đơn: cần cả mã đơn và số điện thoại. */
    public function track(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string'], 'phone' => ['required', 'string']]);

        $order = Order::where('code', $data['code'])
            ->whereHas('customer', fn ($q) => $q->where('phone', $data['phone']))
            ->first(['id', 'code', 'status', 'total', 'payment_status', 'created_at']);

        abort_unless($order, 404, 'Không tìm thấy đơn hàng.');

        return response()->json($order);
    }
}
