<?php

namespace App\Models;

use App\Models\InvoiceReminder;
use App\Services\InvoiceReminderService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Log;
use Throwable;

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
        'amount_paid',
        'currency',
        'status',
        'payment_type',
        'payment_status',
        'payment_gateway',
        'auto_reminder',
        'notes',
        'terms',
        'template_config',
        'company_snapshot',
        'recurring_payment_id',
        'recurring_period_date',
    ];


    protected $appends = [
        'balance_due',
        'automatic_payment_reminder',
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
            'amount_paid' => 'decimal:2',
            'auto_reminder' => 'boolean',
            'template_config' => 'array',
            'company_snapshot' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::saved(function (Invoice $invoice) {
            try {
                // Hentikan recurring schedule jika invoice sumber dibatalkan.
                if (
                    $invoice->wasChanged('status') &&
                    $invoice->status === 'cancelled'
                ) {
                    $invoice->recurringPayment()
                        ->where('status', 'active')
                        ->update([
                            'status' => 'inactive',
                        ]);
                }
                /** @var InvoiceReminderService $service */
                $service = app(InvoiceReminderService::class);

                // Jika reminder dimatikan (OFF), batalkan semua reminder pending dan jangan jadwalkan
                if (! (bool) ($invoice->auto_reminder ?? true)) {
                    $service->cancelPendingReminders($invoice, 'reminder_disabled');
                    return;
                }

                // Jika status invoice lunas atau dibatalkan, hentikan reminder
                if (
                    $invoice->status === 'cancelled' ||
                    $invoice->status === 'paid' ||
                    $invoice->payment_status === 'paid' ||
                    (float) $invoice->balance_due <= 0
                ) {
                    $service->cancelPendingReminders($invoice);
                    return;
                }

                if ($invoice->wasChanged('auto_reminder') && $invoice->auto_reminder) {
                    $service->recalculateReminders($invoice);
                } elseif ($invoice->wasChanged('due_date')) {
                    $service->recalculateReminders($invoice);
                } elseif ($invoice->wasRecentlyCreated && $invoice->due_date) {
                    $service->scheduleReminders($invoice);
                }
            } catch (Throwable $e) {
                Log::warning('Invoice reminder hook error: ' . $e->getMessage());
            }
        });
    }

    public function getAutomaticPaymentReminderAttribute(): bool
    {
        return (bool) ($this->attributes['auto_reminder'] ?? true);
    }

    public function setAutomaticPaymentReminderAttribute($value): void
    {
        $this->attributes['auto_reminder'] = filter_var($value, FILTER_VALIDATE_BOOLEAN);
    }

    public function getBalanceDueAttribute(): float
    {
        $total = (float) $this->total;
        $paid = (float) ($this->amount_paid ?? 0);

        return max(0, round($total - $paid, 2));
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

    public function paymentProofs()
    {
        return $this->hasMany(PaymentProof::class);
    }

    public function reminders(): HasMany
    {
        return $this->hasMany(InvoiceReminder::class);
    }
    public function taxes(): HasMany
{
    return $this->hasMany(InvoiceTax::class);
}
}