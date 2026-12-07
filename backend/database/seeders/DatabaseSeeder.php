<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\Unit;
use App\Modules\Core\Models\Branch;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Purchasing\Models\Supplier;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** Dữ liệu mẫu để chạy thử. KHÔNG dùng mật khẩu này khi triển khai thật. */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            'admin' => 'Quản trị hệ thống', 'owner' => 'Chủ chuỗi', 'branch_manager' => 'Quản lý chi nhánh',
            'cashier' => 'Thu ngân', 'warehouse' => 'Thủ kho', 'purchaser' => 'Nhân viên mua hàng',
            'accountant' => 'Kế toán', 'sales_online' => 'Bán hàng online / CSKH',
        ];
        foreach ($roles as $code => $name) {
            DB::table('roles')->updateOrInsert(['code' => $code], ['name' => $name]);
        }
        $roleId = fn (string $code) => DB::table('roles')->where('code', $code)->value('id');

        $warehouse = Branch::firstOrCreate(['code' => 'KHO'], ['name' => 'Kho tổng', 'type' => 'warehouse']);
        $store1 = Branch::firstOrCreate(['code' => 'CH01'], ['name' => 'Cửa hàng 1', 'type' => 'store']);

        // [email, tên, vai trò, chi nhánh (null = toàn chuỗi)]
        $users = [
            ['admin@example.com', 'Quản trị', 'admin', null],
            ['owner@example.com', 'Chủ chuỗi', 'owner', null],
            ['manager@example.com', 'Quản lý CH1', 'branch_manager', $store1->id],
            ['cashier@example.com', 'Thu ngân CH1', 'cashier', $store1->id],
            ['kho@example.com', 'Thủ kho', 'warehouse', $warehouse->id],
            ['muahang@example.com', 'Nhân viên mua hàng', 'purchaser', null],
            ['online@example.com', 'CSKH online', 'sales_online', null],
        ];
        foreach ($users as [$email, $name, $role, $branchId]) {
            $user = User::firstOrCreate(
                ['email' => $email],
                ['name' => $name, 'password' => 'password', 'is_active' => true, 'default_branch_id' => $branchId ?? $store1->id],
            );
            DB::table('user_branch_roles')->updateOrInsert(
                ['user_id' => $user->id, 'branch_id' => $branchId, 'role_id' => $roleId($role)],
                [],
            );
        }

        // Khách hàng mẫu có tài khoản (đăng nhập ở cổng khách hàng)
        $guest = User::firstOrCreate(
            ['email' => 'khach@example.com'],
            ['name' => 'Nguyễn Văn Khách', 'phone' => '0900000001', 'password' => 'password', 'is_active' => true],
        );
        $guest->forceFill(['user_type' => 'customer'])->save();
        DB::table('customers')->updateOrInsert(
            ['phone' => '0900000001'],
            ['code' => 'KH-DEMO', 'name' => $guest->name, 'email' => $guest->email, 'user_id' => $guest->id,
             'points' => 0, 'tier' => 'standard', 'created_at' => now(), 'updated_at' => now()],
        );

        // Danh mục + sản phẩm mẫu
        $unit = Unit::firstOrCreate(['name' => 'cái']);
        $cat = Category::firstOrCreate(['slug' => 'thoi-trang'], ['name' => 'Thời trang']);
        $brand = Brand::firstOrCreate(['name' => 'Demo']);

        if (Product::count() === 0) {
            $product = Product::create([
                'category_id' => $cat->id, 'brand_id' => $brand->id, 'unit_id' => $unit->id,
                'name' => 'Áo thun cổ tròn', 'slug' => 'ao-thun-co-tron-demo',
            ]);
            $product->variants()->createMany([
                ['sku' => 'AT-DEN-M', 'barcode' => '8930000000011', 'name' => 'Đen / M', 'sale_price' => 150000, 'cost_price' => 80000],
                ['sku' => 'AT-DEN-L', 'barcode' => '8930000000028', 'name' => 'Đen / L', 'sale_price' => 150000, 'cost_price' => 80000],
            ]);

            Supplier::firstOrCreate(['code' => 'NCC01'], ['name' => 'Nhà cung cấp mẫu', 'payment_terms_days' => 15]);

            // Tồn đầu kỳ nhập qua InventoryService để sổ kho (stock_movements) khớp
            $inventory = app(InventoryService::class);
            foreach ($product->variants as $variant) {
                $inventory->receive($warehouse->id, $variant->id, 100, 80000, note: 'Tồn đầu kỳ');
                $inventory->receive($store1->id, $variant->id, 20, 80000, note: 'Tồn đầu kỳ');
                DB::table('inventories')
                    ->where('branch_id', $store1->id)->where('variant_id', $variant->id)
                    ->update(['min_qty' => 5, 'max_qty' => 30]);
            }
        }
    }
}