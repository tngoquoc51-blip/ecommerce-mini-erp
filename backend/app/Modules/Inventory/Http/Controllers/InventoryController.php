<?php

namespace App\Modules\Inventory\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockMovement;
use App\Modules\Inventory\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InventoryController extends Controller
{
    public function __construct(private readonly InventoryService $inventory)
    {
    }

    /** Tồn kho theo chi nhánh (chỉ các chi nhánh người dùng được phép xem). */
    public function index(Request $request): JsonResponse
    {
        $ids = $request->user()->accessibleBranchIds();
        $branchId = $request->query('branch_id');

        if ($branchId && ! $request->user()->canAccessBranch((int) $branchId)) {
            return response()->json(['message' => 'Không có quyền xem chi nhánh này.'], 403);
        }

        $q = trim((string) $request->query('q', ''));

        $rows = Inventory::query()
            ->with(['variant:id,product_id,sku,barcode,name', 'variant.product:id,name', 'branch:id,name'])
            ->when($branchId, fn ($query) => $query->where('branch_id', $branchId))
            ->when(! $branchId && $ids !== null, fn ($query) => $query->whereIn('branch_id', $ids))
            ->when($request->boolean('low_stock'), fn ($query) => $query->whereColumn('on_hand', '<=', 'min_qty')->where('min_qty', '>', 0))
            ->when($q !== '', fn ($query) => $query->whereHas('variant', fn ($v) => $v->where('sku', 'like', "%{$q}%")->orWhere('name', 'like', "%{$q}%")))
            ->orderBy('branch_id')->orderBy('variant_id')
            ->paginate((int) $request->query('per_page', 30));

        return response()->json($rows);
    }

    /** Thẻ kho: mọi biến động của một sản phẩm tại một chi nhánh. */
    public function movements(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'variant_id' => ['required', 'exists:product_variants,id'],
        ]);

        if (! $request->user()->canAccessBranch((int) $data['branch_id'])) {
            return response()->json(['message' => 'Không có quyền xem chi nhánh này.'], 403);
        }

        $rows = StockMovement::where($data)->orderByDesc('id')->paginate(50);

        return response()->json($rows);
    }

    /** Điều chỉnh tồn về số đếm thực tế (kiểm kê nhanh). Cần thủ kho / quản lý chi nhánh. */
    public function adjust(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'variant_id' => ['required', 'exists:product_variants,id'],
            'counted_qty' => ['required', 'numeric', 'min:0'],
            'note' => ['required', 'string', 'max:255'],
        ]);

        if (! $request->user()->hasRole(['warehouse', 'branch_manager', 'owner'], (int) $data['branch_id'])) {
            return response()->json(['message' => 'Không có quyền điều chỉnh tồn tại chi nhánh này.'], 403);
        }

        $movement = $this->inventory->adjustTo(
            (int) $data['branch_id'], (int) $data['variant_id'], (float) $data['counted_qty'],
            'manual_adjust', null, $request->user()->id, $data['note'],
        );

        return response()->json($movement, 201);
    }

    /** Thiết lập mức tồn tối thiểu/tối đa (điểm đặt hàng lại). */
    public function setLevels(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'variant_id' => ['required', 'exists:product_variants,id'],
            'min_qty' => ['required', 'numeric', 'min:0'],
            'max_qty' => ['required', 'numeric', 'gte:min_qty'],
        ]);

        $inv = Inventory::firstOrCreate(['branch_id' => $data['branch_id'], 'variant_id' => $data['variant_id']]);
        $inv->update(['min_qty' => $data['min_qty'], 'max_qty' => $data['max_qty']]);

        return response()->json($inv);
    }
}
