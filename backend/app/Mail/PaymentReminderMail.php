<?php

namespace App\Mail;

use App\Models\Invoice;
use Carbon\Carbon;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class PaymentReminderMail extends InvoiceMail
{
    public function __construct(
        Invoice $invoice,
        public string $reminderType = 'hari_h'
    ) {
        parent::__construct($invoice);
    }

    public function envelope(): Envelope
    {
        $companyName = $this->resolveCompanyName();
        $fromAddress = config('mail.from.address', 'hello@example.com');
        $replyToEmail = $this->resolveCompanyEmail();

        $replyTo = [];
        if (!empty($replyToEmail) && filter_var($replyToEmail, FILTER_VALIDATE_EMAIL)) {
            $replyTo[] = new Address($replyToEmail, $companyName);
        }

        $subject = $this->resolveSubject($companyName);

        return new Envelope(
            from: new Address($fromAddress, $companyName),
            replyTo: $replyTo,
            subject: $subject,
        );
    }

    public function content(): Content
    {
        $baseContent = parent::content();
        $data = $baseContent->with;

        $tz = $this->invoice->user?->companyProfile?->timezone ?: 'Asia/Jakarta';
        $dueDate = $this->invoice->due_date
            ? Carbon::parse($this->invoice->due_date, $tz)->translatedFormat('d F Y')
            : '-';

        $data['reminderType'] = $this->reminderType;
        $data['formattedDueDate'] = $dueDate;
        $data['formattedAmountPaid'] = $this->formatAmount($this->invoice->amount_paid);
        $data['hasPartialPayment'] = ((float) ($this->invoice->amount_paid ?? 0)) > 0;
        $data['reminderSubjectText'] = $this->resolveReminderSubjectText();
        $data['reminderDescription'] = $this->resolveReminderDescription($dueDate);

        return new Content(
            view: 'emails.payment-reminder',
            with: $data,
        );
    }

    public function resolveSubject(string $companyName): string
    {
        $normalized = $this->normalizeType($this->reminderType);

        $prefix = match ($normalized) {
            'H-3' => "Pengingat: Tagihan #{$this->invoice->invoice_number} Jatuh Tempo dalam 3 Hari",
            'H-1' => "Pengingat: Tagihan #{$this->invoice->invoice_number} Jatuh Tempo Besok",
            'hari_h', 'H' => "Pengingat: Tagihan #{$this->invoice->invoice_number} Jatuh Tempo Hari Ini",
            'H+3' => "Pemberitahuan: Tagihan #{$this->invoice->invoice_number} Telah Melewati Jatuh Tempo (3 Hari)",
            'H+7' => "Peringatan: Tagihan #{$this->invoice->invoice_number} Telah Melewati Jatuh Tempo (7 Hari)",
            default => "Pengingat Pembayaran: Invoice #{$this->invoice->invoice_number}",
        };

        return "{$prefix} - {$companyName}";
    }

    public function resolveReminderSubjectText(): string
    {
        $normalized = $this->normalizeType($this->reminderType);

        return match ($normalized) {
            'H-3' => 'Pengingat Pembayaran (H-3)',
            'H-1' => 'Pengingat Pembayaran (H-1)',
            'hari_h', 'H' => 'Jatuh Tempo Hari Ini',
            'H+3' => 'Pemberitahuan Lewat Jatuh Tempo (H+3)',
            'H+7' => 'Peringatan Penting Lewat Jatuh Tempo (H+7)',
            default => 'Pengingat Pembayaran',
        };
    }

    public function resolveReminderDescription(string $dueDate): string
    {
        $normalized = $this->normalizeType($this->reminderType);

        return match ($normalized) {
            'H-3' => "Ini adalah pengingat bahwa invoice #{$this->invoice->invoice_number} akan jatuh tempo dalam 3 hari pada tanggal {$dueDate}.",
            'H-1' => "Ini adalah pengingat bahwa invoice #{$this->invoice->invoice_number} akan jatuh tempo besok pada tanggal {$dueDate}.",
            'hari_h', 'H' => "Ini adalah pemberitahuan bahwa invoice #{$this->invoice->invoice_number} jatuh tempo hari ini ({$dueDate}). Mohon segera melakukan pembayaran.",
            'H+3' => "Invoice #{$this->invoice->invoice_number} telah melewati tanggal jatuh tempo ({$dueDate}) selama 3 hari. Mohon segera menyelesaikan pembayaran yang tertunggak.",
            'H+7' => "Invoice #{$this->invoice->invoice_number} telah melewati tanggal jatuh tempo ({$dueDate}) selama 7 hari. Harap segera melunasi sisa tagihan Anda.",
            default => "Ini adalah pengingat pembayaran untuk invoice #{$this->invoice->invoice_number}.",
        };
    }

    public function buildPlainText(): string
    {
        $company = $this->resolveCompanyName();
        $total = $this->formatAmount($this->invoice->total);
        $balance = $this->formatAmount($this->invoice->balance_due);
        $due = $this->invoice->due_date ? Carbon::parse($this->invoice->due_date)->format('d-m-Y') : '-';

        $text = "Pengingat Pembayaran Invoice #{$this->invoice->invoice_number} dari {$company}.\n";
        $text .= "Jatuh Tempo: {$due}\n";
        $text .= "Total Tagihan: {$total}\n";
        if (((float) ($this->invoice->amount_paid ?? 0)) > 0) {
            $text .= "Sudah Dibayar: " . $this->formatAmount($this->invoice->amount_paid) . "\n";
        }
        $text .= "Sisa Tagihan: {$balance}\n";
        $text .= "PDF invoice terlampir.\n";

        return $text;
    }

    public static function normalizeType(string $type): string
    {
        $upper = strtoupper(trim($type));
        if (in_array($upper, ['H', 'H-0', 'H0', 'HARI_H', 'HARI H'], true)) {
            return 'hari_h';
        }
        return $upper;
    }
}
