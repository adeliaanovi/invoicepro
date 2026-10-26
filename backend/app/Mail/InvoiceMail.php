<?php

namespace App\Mail;

use App\Models\Invoice;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InvoiceMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Invoice $invoice
    ) {}

    public function envelope(): Envelope
    {
        $companyName = $this->resolveCompanyName();
        $fromAddress = config('mail.from.address', 'hello@example.com');
        $replyToEmail = $this->resolveCompanyEmail();

        $replyTo = [];
        if (!empty($replyToEmail) && filter_var($replyToEmail, FILTER_VALIDATE_EMAIL)) {
            $replyTo[] = new Address($replyToEmail, $companyName);
        }

        return new Envelope(
            from: new Address($fromAddress, $companyName),
            replyTo: $replyTo,
            subject: "Invoice #{$this->invoice->invoice_number} dari {$companyName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.invoice',
            with: [
                'invoice' => $this->invoice,
                'companyName' => $this->resolveCompanyName(),
                'companyEmail' => $this->resolveCompanyEmail(),
                'companyPhone' => $this->resolveCompanyPhone(),
                'companyAddress' => $this->resolveCompanyAddress(),
                'safeLogoUrl' => $this->resolveSafeLogoUrl(),
                'customerName' => $this->resolveCustomerName(),
                'customerEmail' => $this->invoice->customer?->email,
                'customerAddress' => $this->invoice->customer?->address,
                'paymentUrl' => $this->resolvePaymentUrl(),
                'bankDetails' => $this->resolveBankDetails(),
                'currency' => strtoupper($this->invoice->currency ?? 'IDR'),
                'formattedTotal' => $this->formatAmount($this->invoice->total),
                'formattedSubtotal' => $this->formatAmount($this->invoice->subtotal),
                'formattedDiscount' => $this->formatAmount($this->invoice->discount),
                'formattedTax' => $this->formatAmount($this->invoice->tax),
            ],
        );
    }

    public function attachments(): array
    {
        return [];
    }

    public function resolveCompanyName(): string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        if (!empty($snapshot['company_name'])) {
            return (string) $snapshot['company_name'];
        }

        return $this->invoice->user?->companyProfile?->company_name
            ?? config('app.name', 'InvoicePro');
    }

    public function resolveCompanyEmail(): ?string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        if (!empty($snapshot['email'])) {
            return (string) $snapshot['email'];
        }

        return $this->invoice->user?->companyProfile?->email;
    }

    public function resolveCompanyPhone(): ?string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        if (!empty($snapshot['phone'])) {
            return (string) $snapshot['phone'];
        }

        return $this->invoice->user?->companyProfile?->phone;
    }

    public function resolveCompanyAddress(): ?string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        if (!empty($snapshot['address'])) {
            return (string) $snapshot['address'];
        }

        return $this->invoice->user?->companyProfile?->address;
    }

    public function resolveSafeLogoUrl(): ?string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        $rawUrl = $snapshot['logo_url'] ?? $this->invoice->user?->companyProfile?->logo_url;

        if (empty($rawUrl) || !is_string($rawUrl)) {
            return null;
        }

        if (filter_var($rawUrl, FILTER_VALIDATE_URL) && (str_starts_with($rawUrl, 'https://') || str_starts_with($rawUrl, 'http://'))) {
            return $rawUrl;
        }

        return null;
    }

    public function resolveCustomerName(): string
    {
        $customer = $this->invoice->customer;
        if (!$customer) {
            return 'Pelanggan';
        }

        if (!empty($customer->company_name) && !empty($customer->name)) {
            return "{$customer->name} ({$customer->company_name})";
        }

        return $customer->company_name ?: ($customer->name ?: 'Pelanggan');
    }

    public function resolvePaymentUrl(): ?string
    {
        if ($this->invoice->payment_status === 'paid' || $this->invoice->status === 'paid') {
            return null;
        }

        $payments = $this->invoice->payments;
        if (!$payments || $payments->isEmpty()) {
            return null;
        }

        $pendingPayment = $payments
            ->where('status', 'pending')
            ->sortByDesc('id')
            ->first();

        if ($pendingPayment && !empty($pendingPayment->payment_url)) {
            if (filter_var($pendingPayment->payment_url, FILTER_VALIDATE_URL)) {
                return $pendingPayment->payment_url;
            }
        }

        return null;
    }

    public function resolveBankDetails(): ?array
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        $profile = $this->invoice->user?->companyProfile;

        $accountNumber = trim((string) ($snapshot['bank_account_number'] ?? $profile?->bank_account_number ?? ''));

        // Informasi transfer bank hanya valid dan ditampilkan jika nomor rekening tersedia
        if (empty($accountNumber)) {
            return null;
        }

        $bankName = trim((string) ($snapshot['bank_name'] ?? $profile?->bank_name ?? ''));
        $accountName = trim((string) ($snapshot['bank_account_name'] ?? $profile?->bank_account_name ?? ''));

        return [
            'bank_name' => $bankName ?: null,
            'bank_account_name' => $accountName ?: null,
            'bank_account_number' => $accountNumber,
        ];
    }

    public function formatAmount(float|int|string|null $amount): string
    {
        $val = (float) ($amount ?? 0);
        $currency = strtoupper($this->invoice->currency ?? 'IDR');

        if ($currency === 'IDR') {
            return 'Rp ' . number_format($val, 0, ',', '.');
        }

        return $currency . ' ' . number_format($val, 2, '.', ',');
    }
}
