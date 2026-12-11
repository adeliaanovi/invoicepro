<?php

namespace App\Mail;

use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Email konfirmasi pembayaran invoice customer.
 * Dikirim setelah webhook Midtrans menyatakan settlement/capture.
 * Berbeda dari InvoiceMail (pengiriman invoice awal) dan
 * PaymentReminderMail (pengingat jatuh tempo).
 */
class InvoicePaymentConfirmationMail extends Mailable
{
    public function __construct(
        public Invoice $invoice,
        public Payment $payment
    ) {}

    public function envelope(): Envelope
    {
        $companyName  = $this->resolveCompanyName();
        $fromAddress  = config('mail.from.address', 'hello@example.com');
        $replyTo      = [];
        $replyToEmail = $this->resolveCompanyEmail();

        if (!empty($replyToEmail) && filter_var($replyToEmail, FILTER_VALIDATE_EMAIL)) {
            $replyTo[] = new Address($replyToEmail, $companyName);
        }

        return new Envelope(
            from:    new Address($fromAddress, $companyName),
            replyTo: $replyTo,
            subject: "Konfirmasi Pembayaran Invoice #{$this->invoice->invoice_number} - {$companyName}",
        );
    }

    public function content(): Content
    {
        $currency      = strtoupper($this->invoice->currency ?? 'IDR');
        $companyName   = $this->resolveCompanyName();
        $customerName  = $this->resolveCustomerName();
        $totalPaid     = (float) $this->payment->amount;
        $balanceDue    = max(0, (float) $this->invoice->total - (float) $this->invoice->amount_paid);
        $isFullyPaid   = $balanceDue <= 0;
$receiptUrl = null;

if (!empty($this->payment->public_token)) {
    $frontendUrl = rtrim(
        config('services.frontend_url', 'http://localhost:5173'),
        '/'
    );

    $receiptUrl = $frontendUrl
        . '/payment/finish?token='
        . urlencode($this->payment->public_token);
}
        return new Content(
            view: 'emails.invoice-payment-confirmation',
            with: [
                'invoice'         => $this->invoice,
                'payment'         => $this->payment,
                'companyName'     => $companyName,
                'companyEmail'    => $this->resolveCompanyEmail(),
                'companyPhone'    => $this->resolveCompanyPhone(),
                'customerName'    => $customerName,
                'currency'        => $currency,
                'formattedAmount' => $this->formatAmount($totalPaid, $currency),
                'formattedTotal'  => $this->formatAmount($this->invoice->total, $currency),
                'formattedBalanceDue' => $this->formatAmount($balanceDue, $currency),
                'formattedAmountPaid' => $this->formatAmount($this->invoice->amount_paid, $currency),
                'isFullyPaid'     => $isFullyPaid,
                'paidAt'          => $this->payment->paid_at?->format('d F Y, H:i') ?? '-',
                'paymentMethod'   => ucwords(str_replace('_', ' ', $this->payment->payment_method ?? 'Midtrans')),
                'safeLogoUrl'     => $this->resolveSafeLogoUrl(),
                'receiptUrl' => $receiptUrl,
            ],
        );
    }

    public function attachments(): array
    {
        return [];
    }

    // -------------------------------------------------------------------------
    // Helper methods (mirror dari InvoiceMail agar independen)
    // -------------------------------------------------------------------------

    private function resolveCompanyName(): string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        return $snapshot['company_name']
            ?? $this->invoice->user?->companyProfile?->company_name
            ?? config('app.name', 'InvoicePro');
    }

    private function resolveCompanyEmail(): ?string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        return $snapshot['email']
            ?? $this->invoice->user?->companyProfile?->email;
    }

    private function resolveCompanyPhone(): ?string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        return $snapshot['phone']
            ?? $this->invoice->user?->companyProfile?->phone;
    }

    private function resolveCustomerName(): string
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

    private function resolveSafeLogoUrl(): ?string
    {
        $snapshot = $this->invoice->company_snapshot ?? [];
        $rawUrl   = $snapshot['logo_url'] ?? $this->invoice->user?->companyProfile?->logo_url;

        if (empty($rawUrl) || !is_string($rawUrl)) {
            return null;
        }

        if (filter_var($rawUrl, FILTER_VALIDATE_URL)
            && (str_starts_with($rawUrl, 'https://') || str_starts_with($rawUrl, 'http://'))) {
            return $rawUrl;
        }

        return null;
    }

    private function formatAmount(float|int|string|null $amount, string $currency = 'IDR'): string
    {
        $val = (float) ($amount ?? 0);

        if ($currency === 'IDR') {
            return 'Rp ' . number_format($val, 0, ',', '.');
        }

        return $currency . ' ' . number_format($val, 2, '.', ',');
    }
}