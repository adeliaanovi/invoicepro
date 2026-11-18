<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Payment extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'invoice_id',
        'subscription_id',
        'payment_type',
        'payment_category',
        'gateway',
        'payment_method',
        'transaction_id',
        'payment_url',
        'public_token',
        'va_number',
        'va_bank',
        'snap_token',
        'amount',
        'status',
        'notes',
        'paid_at',
        'expired_at',
    ];

    protected $casts = [
        'amount'     => 'decimal:2',
        'paid_at'    => 'datetime',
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

    public function proofs(): HasMany
    {
        return $this->hasMany(PaymentProof::class);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /**
     * Apakah transaksi ini merupakan pembayaran invoice customer
     * (bukan subscription)?
     */
    public function isInvoicePayment(): bool
    {
        return !is_null($this->invoice_id) && is_null($this->subscription_id);
    }

    /**
     * Apakah transaksi ini sudah final (tidak bisa berubah lagi)?
     */
    public function isFinal(): bool
    {
        return in_array($this->status, ['settlement', 'capture', 'expired', 'failed', 'cancelled'], true);
    }

    /**
     * Apakah transaksi ini dianggap sukses / lunas?
     */
    public function isSuccessful(): bool
    {
        return in_array($this->status, ['settlement', 'capture'], true);
    }
}