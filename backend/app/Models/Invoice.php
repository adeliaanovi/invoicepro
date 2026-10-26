<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Invoice extends Model
{
    protected $fillable = [
        'user_id',
        'customer_id',
        'template_id',
        'invoice_number',
        'issue_date',
        'due_date',
        'subtotal',
        'discount',
        'tax',
        'total',
        'currency',
        'status',
        'payment_type',
        'payment_status',
        'payment_gateway',
        'notes',
        'terms',
        'template_config',
        'company_snapshot',
        'recurring_payment_id',
        'recurring_period_date',
    ];

    protected function casts(): array
    {
        return [
            'issue_date' => 'date',
            'due_date' => 'date',
            'recurring_period_date' => 'date',
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'tax' => 'decimal:2',
            'total' => 'decimal:2',
            'template_config' => 'array',
            'company_snapshot' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(InvoiceItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * Jadwal recurring yang menjadi sumber invoice ini.
     */
    public function recurringSchedule(): BelongsTo
    {
        return $this->belongsTo(
            RecurringPayment::class,
            'recurring_payment_id'
        );
    }

    /**
     * Jadwal recurring yang memakai invoice ini sebagai sumber.
     */
    public function recurringPayment(): HasOne
    {
        return $this->hasOne(
            RecurringPayment::class,
            'invoice_id'
        );
    }

    public function emailLogs(): HasMany
    {
        return $this->hasMany(InvoiceEmailLog::class);
    }
}
