<?php

namespace App\Providers;

use App\Http\Middleware\CheckRole;
use App\Http\Middleware\EnsureCustomer;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Dùng trong routes: ->middleware('role:cashier,branch_manager')
        Route::aliasMiddleware('role', CheckRole::class);
        Route::aliasMiddleware('customer', EnsureCustomer::class);
    }
}