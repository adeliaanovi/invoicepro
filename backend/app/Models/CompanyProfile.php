<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompanyProfile extends Model
{
    protected $fillable = [
        'user_id',

        // Company Information
        'company_name',
        'logo_url',
        'signature_url',
        'email',
        'phone',
        'address',
        'tax_number',
        'website',

        // Banking Details
        'bank_name',
        'bank_account_name',
        'bank_account_number',

        // Invoice Defaults
        'default_currency',
        'default_tax_rate',
        'default_payment_terms',
        'invoice_footer',
        'timezone',
    ];

    protected $hidden = [
        'company_password_hash',
    ];

    protected function casts(): array
    {
        return [
            'default_tax_rate' => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}