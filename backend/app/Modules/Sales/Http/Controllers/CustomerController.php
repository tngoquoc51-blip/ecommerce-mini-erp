<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CustomerController extends Controller
{
    /** Tra cứu theo số điện thoại / tên (POS gắn khách và tích điểm). */
    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));

        return response()->json(
            Customer::when($q !== '', fn ($query) => $query->where('phone', 'like', "%{$q}%")->orWhere('name', 'like', "%{$q}%"))
                ->orderBy('name')->limit(20)->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:20', 'unique:customers,phone'],
            'email' => ['nullable', 'email'],
        ]);

        $customer = Customer::create($data + ['code' => 'KH'.now()->format('ymd').'-'.Str::upper(Str::random(5))]);

        return response()->json($customer, 201);
    }
}
