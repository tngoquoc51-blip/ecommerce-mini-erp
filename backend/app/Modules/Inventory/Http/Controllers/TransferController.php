<?php

namespace App\Modules\Inventory\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Inventory\Enums\MovementType;
use App\Modules\Inventory\Models\StockTransfer;
use App\Modules\Inventory\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Chuyển kho: tạo phiếu (draft) → xuất (in_transit, trừ kho nguồn) → nhận (received, cộng kho đích). */
class TransferController extends Controller
{
    public function __construct(private readonly InventoryService $inventory)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $ids = $request->user()->accessibleBranchIds();

        $rows = StockTransfer::with('items')
            ->when($ids !== null, fn ($q) => $q->whereIn('from_branch_id', $ids)->orWhereIn('to_branch_id', $ids))
            ->orderByDesc('id')->paginate(20);

        return response()->json($rows);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from_branch_id' => ['required', 'exists:branches,id'],
            'to_branch_id' => ['required', 'exists:branches,id', 'different:from_branch_id'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'exists:product_variants,id', 'distinct'],
            'items.*.qty' => ['required', 'numeric', 'gt:0'],
        ]);

        if (! $request->user()->canAccessBranch((int) $data['from_branch_id'])
            && ! $request->user()->canAccessBranch((int) $data['to_branch_id'])) {
            return response()->json(['message' => 'Không có quyền với các chi nhánh này.'], 403);
        }

        $transfer = DB::transaction(function () use ($data, $request) {
            $t = StockTransfer::create([
                'code' => 'CK'.now()->format('ymd').'-'.Str::upper(Str::random(5)),
                'from_branch_id' => $data['from_branch_id'],
                'to_branch_id' => $data['to_branch_id'],
                'note' => $data['note'] ?? null,
                'created_by' => $request->user()->id,
            ]);
            $t->items()->createMany($data['items']);

            return $t;
        });

        return response()->json($transfer->load('items'), 201);
    }

    /** Xuất hàng khỏi kho nguồn. */
    public function ship(Request $request, StockTransfer $transfer): JsonResponse
    {
        if (! $request->user()->hasRole(['warehouse', 'branch_manager', 'owner'], $transfer->from_branch_id)) {
            return response()->json(['message' => 'Không có quyền xuất kho tại chi nhánh nguồn.'], 403);
        }

        DB::transaction(function () use ($transfer, $request) {
            $transfer = StockTransfer::lockForUpdate()->findOrFail($transfer->id);
            abort_unless($transfer->status === 'draft', 422, 'Phiếu không ở trạng thái nháp.');

            foreach ($transfer->items->sortBy('variant_id') as $item) {
                $cost = $this->inventory->issue(
                    $transfer->from_branch_id, $item->variant_id, (float) $item->qty,
                    MovementType::TransferOut, false, 'stock_transfer', $transfer->id, $request->user()->id,
                );
                $item->update(['unit_cost' => $cost]);
            }
            $transfer->update(['status' => 'in_transit', 'approved_by' => $request->user()->id]);
        });

        return response()->json($transfer->fresh('items'));
    }

    /** Nhận hàng tại kho đích. */
    public function receive(Request $request, StockTransfer $transfer): JsonResponse
    {
        if (! $request->user()->hasRole(['warehouse', 'branch_manager', 'owner'], $transfer->to_branch_id)) {
            return response()->json(['message' => 'Không có quyền nhận hàng tại chi nhánh đích.'], 403);
        }

        DB::transaction(function () use ($transfer, $request) {
            $transfer = StockTransfer::lockForUpdate()->findOrFail($transfer->id);
            abort_unless($transfer->status === 'in_transit', 422, 'Phiếu chưa xuất kho hoặc đã nhận.');

            foreach ($transfer->items->sortBy('variant_id') as $item) {
                $this->inventory->receive(
                    $transfer->to_branch_id, $item->variant_id, (float) $item->qty, (float) $item->unit_cost,
                    MovementType::TransferIn, 'stock_transfer', $transfer->id, $request->user()->id,
                );
                $item->update(['received_qty' => $item->qty]);
            }
            $transfer->update(['status' => 'received']);
        });

        return response()->json($transfer->fresh('items'));
    }
}
