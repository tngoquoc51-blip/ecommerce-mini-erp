<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** API công khai cho web bán hàng (không cần đăng nhập, không lộ giá vốn). */
class ShopCatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $branchId = config('erp.web_fulfill_branch_id');

        $products = Product::query()
            ->where('is_active', true)->where('is_online', true)
            ->with(['variants' => fn ($v) => $v->where('is_active', true)->select('id', 'product_id', 'sku', 'name', 'sale_price', 'attributes')])
            ->when($q !== '', fn ($query) => $query->where('name', 'like', "%{$q}%"))
            ->orderByDesc('id')
            ->paginate((int) $request->query('per_page', 12));

        // Gắn số lượng còn bán được tại chi nhánh xuất hàng của web
        $variantIds = $products->getCollection()->flatMap(fn ($p) => $p->variants->pluck('id'))->all();
        $stock = DB::table('inventories')
            ->where('branch_id', $branchId)->whereIn('variant_id', $variantIds)
            ->selectRaw('variant_id, (on_hand - reserved) as available')
            ->pluck('available', 'variant_id');

        $products->getCollection()->each(function ($p) use ($stock) {
            $p->variants->each(fn ($v) => $v->setAttribute('available', (float) ($stock[$v->id] ?? 0)));
        });

        return response()->json($products);
    }

    public function show(string $slug): JsonResponse
    {
        $product = Product::where('slug', $slug)->where('is_active', true)->where('is_online', true)
            ->with(['variants:id,product_id,sku,name,sale_price,attributes', 'category:id,name', 'brand:id,name'])
            ->firstOrFail();

        return response()->json($product);
    }
}
