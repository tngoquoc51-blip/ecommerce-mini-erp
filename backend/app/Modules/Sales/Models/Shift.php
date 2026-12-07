<?php

namespace App\Modules\Sales\Models;

use Illuminate\Database\Eloquent\Model;

class Shift extends Model
{
    protected $fillable = [
        'branch_id', 'user_id', 'opened_at', 'closed_at',
        'opening_cash', 'closing_cash', 'expected_cash', 'difference',
    ];

    protected $casts = [
        'opened_at' => 'datetime', 'closed_at' => 'datetime',
        'opening_cash' => 'float', 'closing_cash' => 'float',
        'expected_cash' => 'float', 'difference' => 'float',
    ];
}
