<?php

namespace App\Modules\Sales\Models;

use Illuminate\Database\Eloquent\Model;

class HeldOrder extends Model
{
    protected $fillable = ['code', 'branch_id', 'user_id', 'customer_id', 'label', 'payload', 'total'];

    protected $casts = ['payload' => 'array', 'total' => 'float'];
}
