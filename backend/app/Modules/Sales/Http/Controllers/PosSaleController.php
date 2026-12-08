<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\HeldOrder;
use App\Modules\Sales\Models\Order;
use App\Modules\Sales\Models\OrderReturn;
use App\Modules\Sales\Models\Shift;
use App\Modules\Sales\Models\Voucher;
use App\Modules\Sales\Services\PosCheckoutService;
use App\Modules\Sales\Services\PosReturnService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Bán hàng tại quầy: thanh toán, voucher, giữ đơn, lịch sử hóa đơn, đổi trả. */
class PosSaleController extends Controller
{
    private const POS_ROLES = ['cashier', 'branch_manager', 'owner'];

    public function __construct(
        private readonly PosCheckoutService $checkout,
        private readonly PosReturnService $returns,
    ) {
    }

    // ---------- Thanh toán ----------

    public function checkout(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'exists:product_variants,id', 'distinct'],
            'items.*.qty' => ['required', 'numeric', 'gt:0'],
            'items.*.discount' => ['nullable', 'numeric', 'min:0'],
            'manual_discount' => ['nullable', 'numeric', 'min:0'],
            'voucher_code' => ['nullable', 'string', 'max:30'],
            'points_used' => ['nullable', 'integer', 'min:0'],
            'payments' => ['present', 'array'],
            'payments.*.method' => ['required', 'in:cash,transfer,card,momo,vnpay,return_credit'],
            'payments.*.amount' => ['required', 'numeric', 'gt:0'],
            'payments.*.transaction_ref' => ['nullable', 'string', 'max:100'],
        ]);

        if (! $request->user()->hasRole(self::POS_ROLES, (int) $data['branch_id'])) {
            return response()->json(['message' => 'Bạn không có quyền bán hàng tại chi nhánh này.'], 403);
        }

        $order = $this->checkout->checkout($data, $request->user());

        return response()->json($this->detail($order), 201);
    }

    // ---------- Voucher ----------

    public function vouchers(): JsonResponse
    {
        return response()->json(
            Voucher::usable()->orderBy('min_order')->get(['id', 'code', 'name', 'type', 'value', 'min_order', 'max_discount', 'ends_at'])
        );
    }

    public function validateVoucher(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:30'], 'subtotal' => ['required', 'numeric', 'min:0']]);

        $voucher = Voucher::where('code', Str::upper(trim($data['code'])))->first();
        if (! $voucher) {
            return response()->json(['message' => 'Mã giảm giá không tồn tại.', 'errors' => ['voucher_code' => ['Mã giảm giá không tồn tại.']]], 422);
        }
        $voucher->check((float) $data['subtotal']);

        return response()->json([
            'voucher' => $voucher->only(['id', 'code', 'name', 'type', 'value', 'min_order', 'max_discount', 'ends_at']),
            'discount' => $voucher->discountFor((float) $data['subtotal']),
        ]);
    }

    // ---------- Giữ đơn ----------

    public function heldIndex(Request $request): JsonResponse
    {
        return response()->json(
            HeldOrder::where('user_id', $request->user()->id)
                ->when($request->filled('branch_id'), fn ($q) => $q->where('branch_id', $request->query('branch_id')))
                ->latest('id')->limit(30)->get()
        );
    }

    public function heldStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'exists:branches,id'],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'label' => ['nullable', 'string', 'max:100'],
            'total' => ['required', 'numeric', 'min:0'],
            'payload' => ['required', 'array'],
        ]);
        abort_unless($request->user()->hasRole(self::POS_ROLES, (int) $data['branch_id']), 403);

        $held = HeldOrder::create($data + [
            'code' => 'GD'.now()->format('ymd').'-'.Str::upper(Str::random(4)),
            'user_id' => $request->user()->id,
        ]);

        return response()->json($held, 201);
    }

    public function heldDestroy(Request $request, HeldOrder $held): JsonResponse
    {
        abort_unless($held->user_id === $request->user()->id, 403);
        $held->delete();

        return response()->json(['ok' => true]);
    }

    // ---------- Lịch sử hóa đơn & đổi trả ----------

    public function orders(Request $request): JsonResponse
    {
        $ids = $request->user()->accessibleBranchIds();
        $q = trim((string) $request->query('q', ''));
        $scope = $request->query('scope', 'shift');

        $shiftId = $scope === 'shift'
            ? Shift::where('user_id', $request->user()->id)->whereNull('closed_at')->value('id')
            : null;

        $rows = Order::with(['customer:id,name,phone', 'creator:id,name'])->withCount('items')
            ->where('channel', 'pos')
            ->when($ids !== null, fn ($w) => $w->whereIn('branch_id', $ids))
            ->when($request->filled('branch_id'), fn ($w) => $w->where('branch_id', $request->query('branch_id')))
            ->when($scope === 'shift', fn ($w) => $w->where('shift_id', $shiftId ?? 0))
            ->when($scope === 'today', fn ($w) => $w->whereDate('created_at', today()))
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x
                ->where('code', 'like', "%{$q}%")
                ->orWhereHas('customer', fn ($c) => $c->where('phone', 'like', "%{$q}%")->orWhere('name', 'like', "%{$q}%"))))
            ->orderByDesc('id')->paginate(20);

        return response()->json($rows);
    }

    public function order(Request $request, Order $order): JsonResponse
    {
        abort_unless($request->user()->canAccessBranch($order->branch_id), 403);

        return response()->json($this->detail($order));
    }

    public function returnOrder(Request $request, Order $order): JsonResponse
    {
        abort_unless($request->user()->hasRole(self::POS_ROLES, $order->branch_id), 403);

        $data = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.order_item_id' => ['required', 'integer'],
            'items.*.qty' => ['required', 'numeric', 'gt:0'],
            'refund_method' => ['required', 'in:cash,transfer,card,credit'],
            'reason' => ['nullable', 'string', 'max:255'],
            'restock' => ['sometimes', 'boolean'],
        ]);

        return response()->json($this->returns->create($order, $data, $request->user()), 201);
    }

    /** Số dư phiếu đổi trả (để dùng như một phương thức thanh toán). */
    public function credit(string $code): JsonResponse
    {
        $ret = OrderReturn::where('code', Str::upper(trim($code)))->where('refund_method', 'credit')->first();
        abort_if(! $ret, 404, 'Không tìm thấy phiếu đổi trả này.');

        return response()->json([
            'code' => $ret->code,
            'remaining' => max(0, $ret->refund_amount - $ret->credit_used),
        ]);
    }

    /** Hóa đơn đầy đủ (dùng để in và xem lại). */
    private function detail(Order $order): Order
    {
        $order->load([
            'items.variant:id,sku,name,product_id', 'items.variant.product:id,name',
            'payments', 'returns', 'customer:id,name,phone,points,tier',
            'branch:id,name,address,phone', 'creator:id,name',
        ]);

        $returned = DB::table('order_return_items')->whereIn('order_item_id', $order->items->pluck('id'))
            ->selectRaw('order_item_id, SUM(qty) as q')->groupBy('order_item_id')->pluck('q', 'order_item_id');
        $order->items->each(fn ($i) => $i->setAttribute('returned_qty', (float) ($returned[$i->id] ?? 0)));

        return $order;
    }
}
