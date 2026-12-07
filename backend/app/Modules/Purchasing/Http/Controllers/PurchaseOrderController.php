<?php

namespace App\Modules\Purchasing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Purchasing\Models\PurchaseOrder;
use App\Modules\Purchasing\Services\PurchaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PurchaseOrderController extends Controller
{
    public function __construct(private readonly PurchaseService $purchasing)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $ids = $request->user()->accessibleBranchIds();

        $rows = PurchaseOrder::with('supplier:id,name')
            ->when($ids !== null, fn ($q) => $q->whereIn('branch_id', $ids))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->query('status')))
            ->orderByDesc('id')->paginate(20);

        return response()->json($rows);
    }

    public function show(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        abort_unless($request->user()->canAccessBranch($purchaseOrder->branch_id), 403);

        return response()->json($purchaseOrder->load(['items.variant:id,sku,name', 'supplier']));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'supplier_id' => ['required', 'exists:suppliers,id'],
            'branch_id' => ['required', 'exists:branches,id'],
            'expected_date' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'exists:product_variants,id', 'distinct'],
            'items.*.qty' => ['required', 'numeric', 'gt:0'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0'],
        ]);
        abort_unless($request->user()->canAccessBranch((int) $data['branch_id']), 403);

        return response()->json($this->purchasing->create($data, $request->user()), 201);
    }

    public function approve(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        abort_unless($request->user()->hasRole(['owner', 'branch_manager', 'accountant'], $purchaseOrder->branch_id), 403);

        return response()->json($this->purchasing->approve($purchaseOrder, $request->user()));
    }

    public function receive(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        abort_unless($request->user()->hasRole(['warehouse', 'branch_manager', 'owner'], $purchaseOrder->branch_id), 403);

        $data = $request->validate([
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'exists:product_variants,id', 'distinct'],
            'items.*.qty_received' => ['required', 'numeric', 'gte:0'],
            'items.*.qty_damaged' => ['nullable', 'numeric', 'gte:0'],
        ]);

        $grn = $this->purchasing->receive($purchaseOrder, $data['items'], $request->user(), $data['note'] ?? null);

        return response()->json($grn, 201);
    }

    /**
     * Gợi ý nhập hàng cơ bản (chưa dùng AI): sản phẩm có tồn <= mức tối thiểu.
     * Số lượng gợi ý = max_qty - on_hand (nếu chưa đặt max thì gấp đôi min). AI sau này thay phần tính số lượng.
     */
    public function reorderSuggestions(Request $request): JsonResponse
    {
        $ids = $request->user()->accessibleBranchIds();

        $rows = DB::table('inventories as i')
            ->join('product_variants as v', 'v.id', '=', 'i.variant_id')
            ->when($ids !== null, fn ($q) => $q->whereIn('i.branch_id', $ids))
            ->where('i.min_qty', '>', 0)
            ->whereColumn('i.on_hand', '<=', 'i.min_qty')
            ->get(['i.branch_id', 'i.variant_id', 'v.sku', 'v.name', 'i.on_hand', 'i.reserved', 'i.min_qty', 'i.max_qty'])
            ->map(function ($r) {
                $target = $r->max_qty > 0 ? $r->max_qty : $r->min_qty * 2;
                $r->suggested_qty = max(0, round($target - $r->on_hand, 3));

                return $r;
            });

        return response()->json($rows);
    }
}
