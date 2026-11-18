<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InvoiceReminder extends Model
{
    public const TYPE_H_MINUS_3 = 'H-3';
    public const TYPE_H_MINUS_1 = 'H-1';
    public const TYPE_H         = 'hari_h';
    public const TYPE_H_ALT     = 'H';
    public const TYPE_H_PLUS_3  = 'H+3';
    public const TYPE_H_PLUS_7  = 'H+7';

    public const STATUS_PENDING       = 'pending';
    public const STATUS_PROCESSING    = 'processing';
    public const STATUS_SENT          = 'sent';
    public const STATUS_FAILED        = 'failed';
    public const STATUS_SKIPPED       = 'skipped';
    public const STATUS_CANCELLED     = 'cancelled';
    public const STATUS_MANUAL_REVIEW = 'manual_review';

    protected $fillable = [
        'invoice_id',
        'reminder_type',
        'due_date_snapshot',
        'status',
        'scheduled_at',
        'sent_at',
        'recipient_email',
        'error_category',
    ];

    protected function casts(): array
    {
        return [
            'due_date_snapshot' => 'date',
            'scheduled_at' => 'datetime',
            'sent_at' => 'datetime',
        ];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PENDING);
    }

    public function scopeForType(Builder $query, string $type): Builder
    {
        $upper = strtoupper(trim($type));
        if (in_array($upper, ['H', 'HARI_H', 'HARI H', 'H-0'], true)) {
            return $query->whereIn('reminder_type', [self::TYPE_H, self::TYPE_H_ALT]);
        }

        return $query->where('reminder_type', $type);
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    public function isSent(): bool
    {
        return $this->status === self::STATUS_SENT;
    }
}
