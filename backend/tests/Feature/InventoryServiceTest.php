<?php

namespace Tests\Feature;

use App\Modules\Catalog\Models\Product;
use App\Modules\Core\Models\Branch;
use App\Modules\Inventory\Exceptions\InsufficientStockException;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockMovement;
use App\Modules\Inventory\Services\InventoryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InventoryServiceTest extends TestCase
{
    use RefreshDatabase;

    private InventoryService $inventory;
    private int $branchId;
    private int $variantId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->inventory = app(InventoryService::class);
        $this->branchId = Branch::create(['code' => 'T1', 'name' => 'Test', 'type' => 'store'])->id;

        $product = Product::create(['name' => 'SP test', 'slug' => 'sp-test']);
        $this->variantId = $product->variants()->create(['sku' => 'T-001', 'name' => 'Mặc định', 'sale_price' => 100000])->id;
    }

    private function stock(): Inventory
    {
        return Inventory::where(['branch_id' => $this->branchId, 'variant_id' => $this->variantId])->firstOrFail();
    }

    public function test_receive_updates_weighted_average_cost(): void
    {
        $this->inventory->receive($this->branchId, $this->variantId, 10, 100);
        $this->inventory->receive($this->branchId, $this->variantId, 10, 200);

        $this->assertEquals(20, $this->stock()->on_hand);
        $this->assertEquals(150, $this->stock()->avg_cost);
    }

    public function test_cannot_issue_more_than_available(): void
    {
        $this->inventory->receive($this->branchId, $this->variantId, 5, 100);

        $this->expectException(InsufficientStockException::class);
        $this->inventory->issue($this->branchId, $this->variantId, 6);
    }

    public function test_failed_issue_leaves_stock_unchanged(): void
    {
        $this->inventory->receive($this->branchId, $this->variantId, 5, 100);

        try {
            $this->inventory->issue($this->branchId, $this->variantId, 6);
        } catch (InsufficientStockException) {
        }

        $this->assertEquals(5, $this->stock()->on_hand);
        $this->assertEquals(1, StockMovement::count()); // chỉ dòng nhập, không có dòng xuất
    }

    public function test_reserved_stock_is_not_available_for_other_sales(): void
    {
        $this->inventory->receive($this->branchId, $this->variantId, 10, 100);
        $this->inventory->reserve($this->branchId, $this->variantId, 8);

        $this->assertEquals(2, $this->stock()->available);

        $this->expectException(InsufficientStockException::class);
        $this->inventory->issue($this->branchId, $this->variantId, 3); // bán quầy không được lấy phần đã giữ
    }

    public function test_shipping_reserved_order_consumes_reservation_and_on_hand(): void
    {
        $this->inventory->receive($this->branchId, $this->variantId, 10, 100);
        $this->inventory->reserve($this->branchId, $this->variantId, 4);

        $cost = $this->inventory->issue($this->branchId, $this->variantId, 4, fromReservation: true);

        $this->assertEquals(100, $cost);
        $this->assertEquals(6, $this->stock()->on_hand);
        $this->assertEquals(0, $this->stock()->reserved);
    }

    public function test_release_returns_reserved_quantity(): void
    {
        $this->inventory->receive($this->branchId, $this->variantId, 10, 100);
        $this->inventory->reserve($this->branchId, $this->variantId, 4);
        $this->inventory->release($this->branchId, $this->variantId, 4);

        $this->assertEquals(10, $this->stock()->available);
    }

    public function test_ledger_matches_on_hand(): void
    {
        $this->inventory->receive($this->branchId, $this->variantId, 10, 100);
        $this->inventory->issue($this->branchId, $this->variantId, 3);
        $this->inventory->adjustTo($this->branchId, $this->variantId, 6);

        $this->assertEquals($this->stock()->on_hand, StockMovement::sum('qty'));
    }
}
