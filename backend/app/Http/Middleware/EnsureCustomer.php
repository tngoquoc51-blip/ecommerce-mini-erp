<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Chỉ cho tài khoản khách hàng (user_type = customer) vào khu vực /account. */
class EnsureCustomer
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->isCustomer() || ! $user->is_active) {
            return response()->json(['message' => 'Chỉ dành cho tài khoản khách hàng.'], 403);
        }

        return $next($request);
    }
}