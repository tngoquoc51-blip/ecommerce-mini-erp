<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\CashMovement;
use App\Modules\Sales\Models\Shift;
use App\Modules\Sales\Services\PosShiftService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Ca làm việc: số liệu ca, thu/chi két, đóng ca có đối soát, lịch sử ca. */
class PosShiftController extends Controller
{
    public function __construct(private readonly PosShiftService $shifts)
    {
    }

    public function summary(Request $request): JsonResponse
    {
        return response()->json($this->shifts->summary($this->openShift($request)));
    }

    public function close(Request $request): JsonResponse
    {
        $data = $request->validate([
            'closing_cash' => ['required', 'numeric', 'min:0'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        return response()->json($this->shifts->close($this->openShift($request), (float) $data['closing_cash'], $data['note'] ?? null));
    }

    public function movements(Request $request): JsonResponse
    {
        $shift = $this->openShift($request);

        return response()->json(
            CashMovement::with('creator:id,name')->where('shift_id', $shift->id)->latest('id')->get()
        );
    }

    public function storeMovement(Request $request): JsonResponse
    {
        $shift = $this->openShift($request);
        $data = $request->validate([
            'type' => ['required', 'in:in,out'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        $move = CashMovement::create($data + [
            'shift_id' => $shift->id, 'branch_id' => $shift->branch_id, 'created_by' => $request->user()->id,
        ]);

        return response()->json($move->load('creator:id,name'), 201);
    }

    /** 10 ca gần nhất đã đóng của người dùng. */
    public function history(Request $request): JsonResponse
    {
        return response()->json(
            Shift::where('user_id', $request->user()->id)->whereNotNull('closed_at')
                ->latest('id')->limit(10)
                ->get(['id', 'branch_id', 'opened_at', 'closed_at', 'opening_cash', 'closing_cash', 'expected_cash', 'difference'])
        );
    }

    private function openShift(Request $request): Shift
    {
        $shift = Shift::where('user_id', $request->user()->id)->whereNull('closed_at')->latest('id')->first();
        abort_if(! $shift, 422, 'Không có ca đang mở.');

        return $shift;
    }
}
