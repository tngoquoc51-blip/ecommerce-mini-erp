<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Order;
use App\Modules\Sales\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $ids = $request->user()->accessibleBranchIds();

        $rows = Order::with('customer:id,name,phone')
            ->when($ids !== null, fn ($q) => $q->whereIn('branch_id', $ids))
            ->when($request->filled('branch_id'), fn ($q) => $q->where('branch_id', $request->query('branch_id')))
            ->when($request->filled('channel'), fn ($q) => $q->where('channel', $request->query('channel')))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->query('status')))
            ->orderByDesc('id')->paginate(20);

        return response()->json($rows);
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        abort_unless($request->user()->canAccessBranch($order->branch_id), 403);

        return response()->json($order->load(['items.variant:id,sku,name', 'payments', 'customer']));
    }

    /** Nhân viên nhập đơn thủ công (điện thoại, Zalo, Facebook). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'customer.name' => ['required', 'string', 'max:255'],
            'customer.phone' => ['required', 'string', 'max:20'],
            'shipping_address' => ['nullable', 'array'],
            'payment_method' => ['nullable', 'in:cod,transfer'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'exists:product_variants,id', 'distinct'],
            'items.*.qty' => ['required', 'numeric', 'gt:0'],
        ]);
        abort_unless($request->user()->canAccessBranch((int) $data['branch_id']), 403);

        return response()->json($this->orders->createOnlineOrder($data, $request->user(), 'manual'), 201);
    }

    public function transition(Request $request, Order $order): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:confirmed,packed,shipped,completed,cancelled']]);
        abort_unless($request->user()->canAccessBranch($order->branch_id), 403);

        return response()->json($this->orders->transition($order, $data['status'], $request->user()));
    }
}
