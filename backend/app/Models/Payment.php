<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;


class Payment extends Model
{
    use HasFactory;


    protected $fillable = [

        'user_id',

        'invoice_id',

        'subscription_id',

        'payment_type',

        'gateway',

        'transaction_id',

        'payment_url',

        'amount',

        'status',

        'paid_at',

        'expired_at',

    ];



    protected $casts = [

        'amount' => 'decimal:2',

        'paid_at' => 'datetime',

        'expired_at' => 'datetime',

    ];



    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }



    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }



    public function subscription(): BelongsTo
    {
        return $this->belongsTo(Subscription::class);
    }
}