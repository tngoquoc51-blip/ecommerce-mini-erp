<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Dữ liệu tra cứu cho màn hình POS: cấu hình, danh mục, sản phẩm kèm tồn tại chi nhánh, tồn các chi nhánh. */
class PosCatalogController extends Controller
{
    public function config(Request $request): JsonResponse
    {
        $manager = $request->user()->hasRole(['branch_manager', 'owner']);
        $bank = config('pos.bank');

        return response()->json([
            'point_value' => (int) config('pos.point_value'),
            'earn_per' => (int) config('pos.earn_per'),
            'max_redeem_percent' => (int) config('pos.max_redeem_percent'),
            'max_discount_percent' => $manager ? 100 : (int) config('pos.cashier_max_discount_percent'),
            'return_window_days' => (int) config('pos.return_window_days'),
            'cashier_max_refund' => $manager ? null : (float) config('pos.cashier_max_refund'),
            'is_manager' => $manager,
            'bank' => ($bank['id'] && $bank['account_no']) ? $bank : null,
        ]);
    }

    public function categories(): JsonResponse
    {
        return response()->json(DB::table('categories')->orderBy('name')->get(['id', 'name']));
    }

    /** Danh sách biến thể bán được + tồn khả dụng tại chi nhánh. `barcode` khớp chính xác mã vạch hoặc SKU. */
    public function catalog(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'q' => ['nullable', 'string', 'max:100'],
            'barcode' => ['nullable', 'string', 'max:60'],
            'category_id' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:60'],
        ]);
        abort_unless($request->user()->canAccessBranch((int) $data['branch_id']), 403);

        $q = trim($data['q'] ?? '');
        $barcode = trim($data['barcode'] ?? '');

        $page = DB::table('product_variants as v')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->leftJoin('inventories as i', function ($j) use ($data) {
                $j->on('i.variant_id', '=', 'v.id')->where('i.branch_id', $data['branch_id']);
            })
            ->whereNull('v.deleted_at')->whereNull('p.deleted_at')
            ->where('v.is_active', true)->where('p.is_active', true)
            ->when($barcode !== '', fn ($w) => $w->where(fn ($x) => $x->where('v.barcode', $barcode)->orWhere('v.sku', $barcode)))
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x
                ->where('p.name', 'like', "%{$q}%")->orWhere('v.name', 'like', "%{$q}%")
                ->orWhere('v.sku', 'like', "%{$q}%")->orWhere('v.barcode', $q)))
            ->when(! empty($data['category_id']), fn ($w) => $w->where('p.category_id', $data['category_id']))
            ->orderByRaw('(COALESCE(i.on_hand, 0) - COALESCE(i.reserved, 0)) <= 0')   // còn hàng lên trước
            ->orderBy('p.name')->orderBy('v.name')
            ->select([
                'v.id as variant_id', 'p.id as product_id', 'p.name as product_name', 'v.name as variant_name',
                'v.sku', 'v.barcode', 'v.sale_price as price', 'p.category_id', 'c.name as category_name',
                DB::raw('COALESCE(i.on_hand, 0) as on_hand'),
                DB::raw('COALESCE(i.on_hand, 0) - COALESCE(i.reserved, 0) as available'),
                DB::raw('COALESCE(i.min_qty, 0) as min_qty'),
            ])
            ->paginate((int) ($data['per_page'] ?? 30))
            ->through(fn ($r) => [
                'variant_id' => (int) $r->variant_id, 'product_id' => (int) $r->product_id,
                'product_name' => $r->product_name, 'variant_name' => $r->variant_name,
                'sku' => $r->sku, 'barcode' => $r->barcode, 'price' => (float) $r->price,
                'category_id' => $r->category_id ? (int) $r->category_id : null, 'category_name' => $r->category_name,
                'on_hand' => (float) $r->on_hand, 'available' => (float) $r->available, 'min_qty' => (float) $r->min_qty,
            ]);

        return response()->json($page);
    }

    /** Tồn của một biến thể ở mọi chi nhánh (tra cứu: chỗ khác còn hàng không?). */
    public function stock(ProductVariant $variant): JsonResponse
    {
        $rows = DB::table('branches as b')
            ->leftJoin('inventories as i', function ($j) use ($variant) {
                $j->on('i.branch_id', '=', 'b.id')->where('i.variant_id', $variant->id);
            })
            ->whereNull('b.deleted_at')->where('b.is_active', true)
            ->orderBy('b.type')->orderBy('b.name')
            ->get(['b.id', 'b.name', 'b.type',
                DB::raw('COALESCE(i.on_hand, 0) as on_hand'), DB::raw('COALESCE(i.reserved, 0) as reserved')])
            ->map(fn ($r) => [
                'branch_id' => (int) $r->id, 'name' => $r->name, 'type' => $r->type,
                'on_hand' => (float) $r->on_hand, 'reserved' => (float) $r->reserved,
                'available' => (float) $r->on_hand - (float) $r->reserved,
            ]);

        return response()->json(['variant' => $variant->only(['id', 'sku', 'name']), 'branches' => $rows]);
    }
}
