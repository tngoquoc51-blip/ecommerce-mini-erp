<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Voucher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Quản lý voucher / khuyến mãi (quản lý chi nhánh, chủ chuỗi). */
class VoucherController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Voucher::latest('id')->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->rules($request);
        $data['code'] = Str::upper(trim($data['code']));
        abort_if(Voucher::where('code', $data['code'])->exists(), 422, 'Mã voucher đã tồn tại.');

        return response()->json(Voucher::create($data), 201);
    }

    public function update(Request $request, Voucher $voucher): JsonResponse
    {
        $data = $this->rules($request, $voucher);
        $data['code'] = Str::upper(trim($data['code']));
        $voucher->update($data);

        return response()->json($voucher);
    }

    public function toggle(Voucher $voucher): JsonResponse
    {
        $voucher->update(['is_active' => ! $voucher->is_active]);

        return response()->json($voucher);
    }

    private function rules(Request $request, ?Voucher $voucher = null): array
    {
        return $request->validate([
            'code' => ['required', 'string', 'max:30', 'alpha_dash', Rule::unique('vouchers', 'code')->ignore($voucher?->id)],
            'name' => ['required', 'string', 'max:255'],
            'type' => ['required', 'in:percent,fixed'],
            'value' => ['required', 'numeric', 'gt:0', Rule::when($request->input('type') === 'percent', ['max:100'])],
            'min_order' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
