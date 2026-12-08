<?php

namespace Database\Seeders;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\Unit;
use App\Modules\Core\Models\Branch;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Sales\Models\Voucher;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/** Dữ liệu mẫu cho POS: voucher + thêm sản phẩm/tồn kho để thử giao diện. Chạy: php artisan db:seed --class=PosDemoSeeder */
class PosDemoSeeder extends Seeder
{
    public function run(): void
    {
        $vouchers = [
            ['code' => 'WELCOME10', 'name' => 'Khách mới giảm 10%', 'type' => 'percent', 'value' => 10, 'min_order' => 100000, 'max_discount' => 50000],
            ['code' => 'GIAM20K', 'name' => 'Giảm 20.000đ cho đơn từ 150.000đ', 'type' => 'fixed', 'value' => 20000, 'min_order' => 150000, 'max_discount' => null],
            ['code' => 'VIP5', 'name' => 'Ưu đãi VIP giảm 5%', 'type' => 'percent', 'value' => 5, 'min_order' => 0, 'max_discount' => 200000],
        ];
        foreach ($vouchers as $v) {
            Voucher::firstOrCreate(['code' => $v['code']], $v + ['is_active' => true]);
        }

        $unit = Unit::firstOrCreate(['name' => 'cái']);
        $brand = Brand::firstOrCreate(['name' => 'Demo']);
        $store = Branch::where('type', 'store')->orderBy('id')->first();
        $warehouse = Branch::where('type', 'warehouse')->orderBy('id')->first();
        $inventory = app(InventoryService::class);

        $catalog = [
            'Thời trang' => [
                ['Quần jeans slim', [['QJ-XANH-30', '30', 350000, 180000], ['QJ-XANH-32', '32', 350000, 180000]]],
                ['Áo sơ mi trắng', [['SM-TRANG-M', 'Trắng / M', 280000, 140000], ['SM-TRANG-L', 'Trắng / L', 280000, 140000]]],
                ['Nón lưỡi trai', [['NON-DEN', 'Đen', 120000, 50000]]],
            ],
            'Phụ kiện' => [
                ['Thắt lưng da', [['TL-NAU', 'Nâu', 220000, 100000], ['TL-DEN', 'Đen', 220000, 100000]]],
                ['Ví nam mini', [['VI-DEN', 'Đen', 180000, 80000]]],
                ['Tất cổ ngắn (3 đôi)', [['TAT-3D', 'Combo 3 đôi', 59000, 22000]]],
            ],
            'Giày dép' => [
                ['Giày sneaker trắng', [['GS-TRANG-40', 'Size 40', 590000, 320000], ['GS-TRANG-41', 'Size 41', 590000, 320000]]],
                ['Dép quai ngang', [['DEP-DEN-41', 'Đen / 41', 150000, 60000]]],
            ],
        ];

        foreach ($catalog as $catName => $products) {
            $cat = Category::firstOrCreate(['slug' => Str::slug($catName)], ['name' => $catName]);

            foreach ($products as [$name, $variants]) {
                $slug = Str::slug($name).'-pos-demo';
                $product = Product::firstOrCreate(['slug' => $slug], [
                    'category_id' => $cat->id, 'brand_id' => $brand->id, 'unit_id' => $unit->id, 'name' => $name,
                ]);

                foreach ($variants as $i => [$sku, $vName, $price, $cost]) {
                    $variant = $product->variants()->firstOrCreate(['sku' => $sku], [
                        'barcode' => '89300'.str_pad((string) (crc32($sku) % 100000000), 8, '0', STR_PAD_LEFT),
                        'name' => $vName, 'sale_price' => $price, 'cost_price' => $cost,
                    ]);

                    foreach ([[$warehouse, 100], [$store, 12 + $i * 9]] as [$branch, $qty]) {
                        if ($branch && ! Inventory::where(['branch_id' => $branch->id, 'variant_id' => $variant->id])->where('on_hand', '>', 0)->exists()) {
                            $inventory->receive($branch->id, $variant->id, $qty, $cost, note: 'Tồn đầu kỳ (demo POS)');
                        }
                    }
                    if ($store) {
                        Inventory::where(['branch_id' => $store->id, 'variant_id' => $variant->id])->update(['min_qty' => 5, 'max_qty' => 40]);
                    }
                }
            }
        }
    }
}
