<?php

namespace App\Mail;

use App\Models\Invoice;
use Carbon\Carbon;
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
            view: 'emails.invoice-notification',
            with: [
                'invoice' => $this->invoice,
                'templateConfig' => $this->invoice->template_config ?? [],
                'companySnapshot' => $this->invoice->company_snapshot ?? [],
                'companyName' => $this->resolveCompanyName(),
                'companyEmail' => $this->resolveCompanyEmail(),
                'companyPhone' => $this->resolveCompanyPhone(),
                'companyAddress' => $this->resolveCompanyAddress(),
                'safeLogoUrl' => $this->resolveSafeLogoUrl(),
                'customerName' => $this->resolveCustomerName(),
                'customerEmail' => $this->invoice->customer?->email,
                'customerAddress' => $this->invoice->customer?->address,
                'paymentUrl' => $this->resolvePaymentUrl(),
                'receiptUrl' => $this->resolveReceiptUrl(),
                'bankDetails' => $this->resolveBankDetails(),
                'currency' => strtoupper($this->invoice->currency ?? 'IDR'),
                'formattedTotal' => $this->formatAmount($this->invoice->total),
                'formattedBalanceDue' => $this->formatAmount($this->invoice->balance_due),
                'formattedSubtotal' => $this->formatAmount($this->invoice->subtotal),
                'formattedDiscount' => $this->formatAmount($this->invoice->discount),
                'formattedTax' => $this->formatAmount($this->invoice->tax),
                'formattedDueDate' => $this->resolveFormattedDueDate(),
                'isOneDayDeadline' => $this->isOneDayDeadline(),
            ],
        );
    }

    public function attachments(): array
    {
        return [];
    }

    public function resolveCompanyTimezone(): string
    {
        $tz = $this->invoice->user?->companyProfile?->timezone;
        if (!empty($tz) && in_array($tz, \DateTimeZone::listIdentifiers(), true)) {
            return $tz;
        }

        return 'Asia/Jakarta';
    }

    public function resolveFormattedDueDate(): string
    {
        if (!$this->invoice->due_date) {
            return '-';
        }

        $tz = $this->resolveCompanyTimezone();

        return Carbon::parse($this->invoice->due_date, $tz)->translatedFormat('d F Y');
    }

    public function isOneDayDeadline(): bool
    {
        if (!$this->invoice->due_date) {
            return false;
        }

        $tz = $this->resolveCompanyTimezone();
        $dueStr = $this->invoice->due_date instanceof Carbon
            ? $this->invoice->due_date->format('Y-m-d')
            : substr((string) $this->invoice->due_date, 0, 10);
        $due = Carbon::createFromFormat('Y-m-d', $dueStr, $tz)->startOfDay();

        $baseDate = $this->invoice->issue_date ?? Carbon::now($tz);
        $baseStr = $baseDate instanceof Carbon
            ? $baseDate->format('Y-m-d')
            : substr((string) $baseDate, 0, 10);
        $base = Carbon::createFromFormat('Y-m-d', $baseStr, $tz)->startOfDay();

        return (int) $base->diffInDays($due, false) === 1;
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
    if (
        $this->invoice->payment_status === 'paid' ||
        $this->invoice->status === 'paid'
    ) {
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

    if (!$pendingPayment || empty($pendingPayment->public_token)) {
        return null;
    }

    // Midtrans: langsung menuju halaman checkout.
    if (
        $pendingPayment->gateway === 'midtrans' &&
        !empty($pendingPayment->payment_url)
    ) {
        return $pendingPayment->payment_url;
    }

    // Manual: menuju halaman instruksi transfer dan upload bukti.
    $frontendUrl = rtrim(
        config('services.frontend_url', 'http://localhost:5173'),
        '/'
    );

    return $frontendUrl . '/payment/finish?token='
        . urlencode($pendingPayment->public_token);
}
public function resolveReceiptUrl(): ?string
{
    $payments = $this->invoice->payments;

    if (!$payments || $payments->isEmpty()) {
        return null;
    }

    // Utamakan transaksi yang benar-benar berhasil.
    $successfulPayment = $payments
        ->filter(function ($payment) {
            return in_array(
                $payment->status,
                ['settlement', 'capture'],
                true
            ) && !empty($payment->public_token);
        })
        ->sortByDesc('id')
        ->first();

    // Jika tidak ditemukan, gunakan token pembayaran
    // yang tersedia pada invoice.
    $payment = $successfulPayment ?: $payments
        ->filter(fn ($item) => !empty($item->public_token))
        ->sortByDesc('id')
        ->first();

    if (!$payment) {
        return null;
    }

    $frontendUrl = rtrim(
        config('services.frontend_url', 'http://localhost:5173'),
        '/'
    );

    return $frontendUrl . '/payment/finish?token='
        . urlencode($payment->public_token);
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