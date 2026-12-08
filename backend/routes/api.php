<?php

use App\Modules\Catalog\Http\Controllers\ProductController;
use App\Modules\Catalog\Http\Controllers\ShopCatalogController;
use App\Modules\Core\Http\Controllers\AuthController;
use App\Modules\Core\Http\Controllers\BranchController;
use App\Modules\Core\Http\Controllers\SecurityLogController;
use App\Modules\Core\Http\Controllers\UserController;
use App\Modules\Reports\Http\Controllers\NotificationController;
use App\Modules\Sales\Http\Controllers\AccountController;
use App\Modules\Inventory\Http\Controllers\InventoryController;
use App\Modules\Inventory\Http\Controllers\TransferController;
use App\Modules\Purchasing\Http\Controllers\PurchaseOrderController;
use App\Modules\Purchasing\Http\Controllers\SupplierController;
use App\Modules\Reports\Http\Controllers\DashboardController;
use App\Modules\Sales\Http\Controllers\CustomerController;
use App\Modules\Sales\Http\Controllers\OrderController;
use App\Modules\Sales\Http\Controllers\PosCatalogController;
use App\Modules\Sales\Http\Controllers\PosController;
use App\Modules\Sales\Http\Controllers\PosSaleController;
use App\Modules\Sales\Http\Controllers\PosShiftController;
use App\Modules\Sales\Http\Controllers\VoucherController;
use App\Modules\Sales\Http\Controllers\ShopOrderController;
use Illuminate\Support\Facades\Route;

/*
| Tất cả endpoint nằm dưới /api/v1. Hợp đồng chi tiết: docs/API.md
| Vai trò: admin, owner, branch_manager, cashier, warehouse, purchaser, accountant, sales_online
*/
Route::prefix('v1')->group(function () {

    Route::get('health', fn () => ['status' => 'ok', 'time' => now()->toIso8601String()]);

    // ---------- Công khai ----------
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
    Route::post('auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1');

    Route::prefix('shop')->group(function () {
        Route::get('products', [ShopCatalogController::class, 'index']);
        Route::get('products/{slug}', [ShopCatalogController::class, 'show']);
        Route::post('orders', [ShopOrderController::class, 'store'])->middleware('throttle:20,1');
        Route::post('orders/track', [ShopOrderController::class, 'track'])->middleware('throttle:20,1');
    });

    // ---------- Cần đăng nhập ----------
    Route::middleware('auth:sanctum')->group(function () {
        // Mọi người dùng đã đăng nhập (nhân viên lẫn khách)
        Route::get('auth/me', [AuthController::class, 'me']);
        Route::put('auth/profile', [AuthController::class, 'updateProfile']);
        Route::post('auth/change-password', [AuthController::class, 'changePassword']);
        Route::get('auth/login-history', [AuthController::class, 'loginHistory']);
        Route::post('auth/logout', [AuthController::class, 'logout']);

        // Khu vực khách hàng
        Route::middleware('customer')->prefix('account')->group(function () {
            Route::get('summary', [AccountController::class, 'summary']);
            Route::get('orders', [AccountController::class, 'orders']);
        });

        // Toàn bộ khu vực nhân viên: phải có ít nhất một vai trò vận hành (chặn token của khách)
        Route::middleware('role:admin,owner,branch_manager,cashier,warehouse,purchaser,accountant,sales_online')->group(function () {

        // Quản trị người dùng & bảo mật (admin / chủ chuỗi)
        Route::middleware('role:owner')->group(function () {
            Route::get('roles', [UserController::class, 'roles']);
            Route::get('users', [UserController::class, 'index']);
            Route::post('users', [UserController::class, 'store']);
            Route::put('users/{user}', [UserController::class, 'update']);
            Route::post('users/{user}/lock', [UserController::class, 'lock']);
            Route::post('users/{user}/unlock', [UserController::class, 'unlock']);
            Route::post('users/{user}/reset-password', [UserController::class, 'resetPassword']);
            Route::get('security/summary', [SecurityLogController::class, 'summary']);
            Route::get('security/login-logs', [SecurityLogController::class, 'loginLogs']);
            Route::get('security/audit-logs', [SecurityLogController::class, 'auditLogs']);
        });

        // Chuông thông báo
        Route::get('notifications', NotificationController::class);

        // Chi nhánh
        Route::get('branches', [BranchController::class, 'index']);
        Route::middleware('role:owner')->group(function () {
            Route::post('branches', [BranchController::class, 'store']);
            Route::put('branches/{branch}', [BranchController::class, 'update']);
        });

        // Dashboard
        Route::get('dashboard', DashboardController::class)
            ->middleware('role:owner,branch_manager,accountant');

        // Danh mục sản phẩm
        Route::get('products', [ProductController::class, 'index']);
        Route::get('products/{product}', [ProductController::class, 'show']);
        Route::middleware('role:owner,branch_manager,purchaser,warehouse')->group(function () {
            Route::post('products', [ProductController::class, 'store']);
            Route::put('products/{product}', [ProductController::class, 'update']);
            Route::put('variants/{variant}', [ProductController::class, 'updateVariant']);
        });

        // Khách hàng
        Route::middleware('role:cashier,branch_manager,sales_online,owner')->group(function () {
            Route::get('customers', [CustomerController::class, 'index']);
            Route::post('customers', [CustomerController::class, 'store']);
        });

        // Kho
        Route::middleware('role:warehouse,branch_manager,owner,purchaser,accountant,cashier')->group(function () {
            Route::get('inventory', [InventoryController::class, 'index']);
            Route::get('inventory/movements', [InventoryController::class, 'movements']);
        });
        Route::middleware('role:warehouse,branch_manager,owner')->group(function () {
            Route::post('inventory/adjust', [InventoryController::class, 'adjust']);
            Route::put('inventory/levels', [InventoryController::class, 'setLevels']);
            Route::get('transfers', [TransferController::class, 'index']);
            Route::post('transfers', [TransferController::class, 'store']);
            Route::post('transfers/{transfer}/ship', [TransferController::class, 'ship']);
            Route::post('transfers/{transfer}/receive', [TransferController::class, 'receive']);
        });

        // Mua hàng
        Route::middleware('role:purchaser,warehouse,branch_manager,owner,accountant')->group(function () {
            Route::get('suppliers', [SupplierController::class, 'index']);
            Route::get('purchase-orders', [PurchaseOrderController::class, 'index']);
            Route::get('purchase-orders/reorder-suggestions', [PurchaseOrderController::class, 'reorderSuggestions']);
            Route::get('purchase-orders/{purchaseOrder}', [PurchaseOrderController::class, 'show']);
        });
        Route::middleware('role:purchaser,owner')->group(function () {
            Route::post('suppliers', [SupplierController::class, 'store']);
            Route::put('suppliers/{supplier}', [SupplierController::class, 'update']);
            Route::post('purchase-orders', [PurchaseOrderController::class, 'store']);
        });
        // Duyệt / nhập kho: quyền kiểm tra chi tiết theo chi nhánh trong controller
        Route::middleware('role:owner,branch_manager,accountant,warehouse')->group(function () {
            Route::post('purchase-orders/{purchaseOrder}/approve', [PurchaseOrderController::class, 'approve']);
            Route::post('purchase-orders/{purchaseOrder}/receive', [PurchaseOrderController::class, 'receive']);
        });

        // POS (bán tại quầy)
        Route::middleware('role:cashier,branch_manager,owner')->prefix('pos')->group(function () {
            // Tra cứu
            Route::get('config', [PosCatalogController::class, 'config']);
            Route::get('categories', [PosCatalogController::class, 'categories']);
            Route::get('catalog', [PosCatalogController::class, 'catalog']);
            Route::get('stock/{variant}', [PosCatalogController::class, 'stock']);

            // Ca làm việc
            Route::get('shift', [PosController::class, 'currentShift']);
            Route::post('shift/open', [PosController::class, 'openShift']);
            Route::get('shift/summary', [PosShiftController::class, 'summary']);
            Route::post('shift/close', [PosShiftController::class, 'close']);
            Route::get('shifts', [PosShiftController::class, 'history']);
            Route::get('cash-movements', [PosShiftController::class, 'movements']);
            Route::post('cash-movements', [PosShiftController::class, 'storeMovement']);

            // Bán hàng
            Route::post('orders', [PosController::class, 'storeOrder']);          // bản cũ, giữ để tương thích
            Route::post('checkout', [PosSaleController::class, 'checkout']);
            Route::get('vouchers', [PosSaleController::class, 'vouchers']);
            Route::post('vouchers/validate', [PosSaleController::class, 'validateVoucher']);
            Route::get('held', [PosSaleController::class, 'heldIndex']);
            Route::post('held', [PosSaleController::class, 'heldStore']);
            Route::delete('held/{held}', [PosSaleController::class, 'heldDestroy']);

            // Lịch sử & đổi trả
            Route::get('orders', [PosSaleController::class, 'orders']);
            Route::get('orders/{order}', [PosSaleController::class, 'order']);
            Route::post('orders/{order}/return', [PosSaleController::class, 'returnOrder']);
            Route::get('returns/{code}/credit', [PosSaleController::class, 'credit']);
        });

        // Quản lý voucher / khuyến mãi
        Route::middleware('role:owner,branch_manager')->group(function () {
            Route::get('vouchers', [VoucherController::class, 'index']);
            Route::post('vouchers', [VoucherController::class, 'store']);
            Route::put('vouchers/{voucher}', [VoucherController::class, 'update']);
            Route::post('vouchers/{voucher}/toggle', [VoucherController::class, 'toggle']);
        });

        // Đơn hàng online / thủ công
        Route::middleware('role:sales_online,branch_manager,owner,cashier')->group(function () {
            Route::get('orders', [OrderController::class, 'index']);
            Route::get('orders/{order}', [OrderController::class, 'show']);
        });
        Route::middleware('role:sales_online,branch_manager,owner')->group(function () {
            Route::post('orders', [OrderController::class, 'store']);
            Route::post('orders/{order}/status', [OrderController::class, 'transition']);
        });

        }); // hết nhóm nhân viên
    });
});
