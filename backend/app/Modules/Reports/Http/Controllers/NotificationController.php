<?php

namespace App\Modules\Reports\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Thông báo nghiệp vụ cho chuông trên thanh trên cùng (tính trực tiếp từ DB, theo chi nhánh của người dùng). */
class NotificationController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $ids = $user->accessibleBranchIds();
        $scope = fn ($q, string $col) => $q->when($ids !== null, fn ($x) => $x->whereIn($col, $ids));

        $items = [];

        if ($user->hasRole(['warehouse', 'branch_manager', 'owner', 'purchaser', 'accountant'])) {
            $low = $scope(DB::table('inventories')->where('min_qty', '>', 0)->whereColumn('on_hand', '<=', 'min_qty'), 'branch_id')->count();
            if ($low > 0) {
                $items[] = ['key' => 'low_stock', 'level' => 'warning', 'title' => "{$low} mặt hàng sắp hết tồn", 'link' => '/app/inventory'];
            }
        }

        if ($user->hasRole(['sales_online', 'branch_manager', 'owner'])) {
            $new = $scope(DB::table('orders')->whereNull('deleted_at')->where('status', 'new')->whereIn('channel', ['web', 'manual']), 'branch_id')->count();
            if ($new > 0) {
                $items[] = ['key' => 'new_orders', 'level' => 'info', 'title' => "{$new} đơn online chờ xác nhận", 'link' => '/app/orders'];
            }
        }

        if ($user->hasRole(['owner', 'branch_manager', 'accountant'])) {
            $po = $scope(DB::table('purchase_orders')->whereNull('deleted_at')->where('status', 'draft'), 'branch_id')->count();
            if ($po > 0) {
                $items[] = ['key' => 'po_pending', 'level' => 'info', 'title' => "{$po} đơn mua hàng chờ duyệt", 'link' => '/app/purchase-orders'];
            }
        }

        if ($user->must_change_password) {
            $items[] = ['key' => 'change_password', 'level' => 'danger', 'title' => 'Bạn cần đổi mật khẩu tạm thời', 'link' => '/app/profile'];
        }

        return response()->json(['total' => count($items), 'items' => $items]);
    }
}