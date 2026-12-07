<?php

namespace App\Modules\Reports\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /** Dashboard chi nhánh / toàn chuỗi: doanh thu hôm nay, lãi gộp, 7 ngày gần nhất, top sản phẩm, hàng sắp hết. */
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $branchId = $request->query('branch_id');

        if ($branchId && ! $user->canAccessBranch((int) $branchId)) {
            return response()->json(['message' => 'Không có quyền xem chi nhánh này.'], 403);
        }

        $ids = $user->accessibleBranchIds();
        $scope = fn ($q, string $col) => $q
            ->when($branchId, fn ($x) => $x->where($col, $branchId))
            ->when(! $branchId && $ids !== null, fn ($x) => $x->whereIn($col, $ids));

        $today = now()->startOfDay();
        $from7 = now()->subDays(6)->startOfDay();

        $todayOrders = $scope(DB::table('orders')->where('status', '<>', 'cancelled')->whereNull('deleted_at')
            ->where('created_at', '>=', $today), 'branch_id');

        $profit = $scope(DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->where('o.status', '<>', 'cancelled')->whereNull('o.deleted_at')->where('o.created_at', '>=', $today), 'o.branch_id')
            ->selectRaw('COALESCE(SUM(oi.line_total - oi.unit_cost * oi.qty), 0) as gross_profit')->value('gross_profit');

        $daily = $scope(DB::table('orders')->where('status', '<>', 'cancelled')->whereNull('deleted_at')
            ->where('created_at', '>=', $from7), 'branch_id')
            ->selectRaw('DATE(created_at) as date, COUNT(*) as orders, SUM(total) as revenue')
            ->groupBy(DB::raw('DATE(created_at)'))->orderBy('date')->get();

        $top = $scope(DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->join('product_variants as v', 'v.id', '=', 'oi.variant_id')
            ->where('o.status', '<>', 'cancelled')->whereNull('o.deleted_at')->where('o.created_at', '>=', $from7), 'o.branch_id')
            ->selectRaw('v.id as variant_id, v.sku, v.name, SUM(oi.qty) as qty, SUM(oi.line_total) as revenue')
            ->groupBy('v.id', 'v.sku', 'v.name')->orderByDesc('qty')->limit(5)->get();

        $lowStock = $scope(DB::table('inventories')->where('min_qty', '>', 0)->whereColumn('on_hand', '<=', 'min_qty'), 'branch_id')->count();

        return response()->json([
            'today' => [
                'revenue' => (float) (clone $todayOrders)->sum('total'),
                'orders' => (clone $todayOrders)->count(),
                'gross_profit' => (float) $profit,
            ],
            'daily' => $daily,
            'top_products' => $top,
            'low_stock_count' => $lowStock,
        ]);
    }
}
