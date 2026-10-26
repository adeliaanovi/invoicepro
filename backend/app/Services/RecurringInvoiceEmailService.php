<?php

namespace App\Services;

use App\Mail\InvoiceMail;
use App\Models\Invoice;
use App\Models\InvoiceEmailLog;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class RecurringInvoiceEmailService
{
    public function __construct(
        private InvoicePdfService $pdfService,
        private GoogleGmailService $gmailService,
    ) {}

    public function send(Invoice $invoice): string
    {
        /*
         * Kunci baris invoice sebelum memeriksa log dan memulai
         * pengiriman. Jangan menahan transaksi ini saat memanggil Gmail.
         */
        try {
            $reservation = DB::transaction(function () use ($invoice) {
                $lockedInvoice = Invoice::query()
                    ->whereKey($invoice->id)
                    ->lockForUpdate()
                    ->first();

                if (!$lockedInvoice) {
                    return ['status' => 'failed'];
                }

                $alreadySent = InvoiceEmailLog::query()
                    ->where('invoice_id', $lockedInvoice->id)
                    ->where('status', 'success')
                    ->exists();

                if ($alreadySent) {
                    return ['status' => 'already_sent'];
                }

                $pendingExists = InvoiceEmailLog::query()
                    ->where('invoice_id', $lockedInvoice->id)
                    ->where('status', 'pending')
                    ->exists();

                if ($pendingExists) {
                    return ['status' => 'manual_review'];
                }

                $lockedInvoice->loadMissing([
                    'customer',
                    'items.product',
                    'payments',
                    'user.companyProfile',
                    'user.googleMailAccount',
                ]);

                $recipient = trim(
                    (string) ($lockedInvoice->customer?->email ?? '')
                );

                if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
                    return [
                        'status' => 'failed',
                        'failure' => 'invalid_recipient',
                        'recipient' => $recipient,
                    ];
                }

                $account = $lockedInvoice->user?->googleMailAccount;

                if (!$account) {
                    return [
                        'status' => 'failed',
                        'failure' => 'gmail_not_connected',
                        'recipient' => $recipient,
                    ];
                }

                if (!str_contains(
                    (string) $account->scope,
                    'https://www.googleapis.com/auth/gmail.send'
                )) {
                    return [
                        'status' => 'failed',
                        'failure' => 'gmail_scope_missing',
                        'recipient' => $recipient,
                    ];
                }

                /*
                 * Penanda pending dibuat saat baris invoice terkunci.
                 * Proses kedua yang mengunci invoice akan melihat pending.
                 */
                $log = InvoiceEmailLog::create([
                    'invoice_id' => $lockedInvoice->id,
                    'recipient_email' => $recipient,
                    'status' => 'pending',
                    'attempted_at' => now(),
                    'sent_at' => null,
                    'error_category' => null,
                ]);

                return [
                    'status' => 'reserved',
                    'invoice_id' => $lockedInvoice->id,
                    'recipient' => $recipient,
                    'account_id' => $account->id,
                    'log_id' => $log->id,
                ];
            }, 3);
        } catch (Throwable $e) {
            Log::error('Could not reserve recurring invoice email.', [
                'invoice_id' => $invoice->id,
                'exception_class' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            return 'failed';
        }

        if ($reservation['status'] !== 'reserved') {
            if (isset($reservation['failure'])) {
                return $this->recordFailure(
                    $invoice,
                    $reservation['recipient'] ?? '',
                    $reservation['failure']
                );
            }

            return $reservation['status'];
        }

        $freshInvoice = Invoice::query()
            ->with([
                'customer',
                'items.product',
                'payments',
                'user.companyProfile',
                'user.googleMailAccount',
            ])
            ->find($reservation['invoice_id']);

        $log = InvoiceEmailLog::find($reservation['log_id']);

        if (!$freshInvoice || !$log) {
            Log::critical('Reserved recurring email data is missing.', [
                'invoice_id' => $reservation['invoice_id'],
                'log_id' => $reservation['log_id'],
            ]);

            return 'manual_review';
        }

        $recipient = $reservation['recipient'];
        $account = $freshInvoice->user?->googleMailAccount;

        if (!$account || $account->id !== $reservation['account_id']) {
            $this->markPreparationFailed($log, 'gmail_account_changed');

            return 'failed';
        }

        /*
         * Siapkan HTML dan PDF setelah reservasi.
         * Jika persiapan gagal, belum ada panggilan Gmail.
         */
        try {
            $mail = new InvoiceMail($freshInvoice);
            $content = $mail->content();

            $htmlBody = view(
                'emails.invoice',
                $content->with
            )->render();

            $pdfBytes = $this->pdfService->generate($freshInvoice);

            $plainText = 'Invoice ' . $freshInvoice->invoice_number
                . ' dari ' . $mail->resolveCompanyName()
                . ' dengan total ' . $mail->formatAmount($freshInvoice->total)
                . '. PDF terlampir.';

            $safeNumber = preg_replace(
                '/[^A-Za-z0-9._-]/',
                '_',
                (string) $freshInvoice->invoice_number
            );

            $filename = 'Invoice-' . $safeNumber . '.pdf';
        } catch (Throwable $e) {
            Log::error('Recurring invoice preparation failed.', [
                'invoice_id' => $freshInvoice->id,
                'exception_class' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            $this->markPreparationFailed($log, 'preparation_failed');

            return 'failed';
        }

        /*
         * Jangan otomatis mengulang pengiriman setelah panggilan Gmail
         * dimulai jika hasilnya tidak pasti.
         */
        try {
            $this->gmailService->sendInvoice(
                $account,
                $recipient,
                $mail->envelope()->subject,
                $htmlBody,
                $plainText,
                $pdfBytes,
                $filename,
            );
        } catch (Throwable $e) {
            Log::warning('Recurring invoice email needs manual review.', [
                'invoice_id' => $freshInvoice->id,
                'log_id' => $log->id,
                'exception_class' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            return 'manual_review';
        }

        /*
         * Gmail berhasil merespons. Perbarui log dan status invoice
         * dengan transaksi terpisah.
         */
        try {
            DB::transaction(function () use ($log, $freshInvoice): void {
                $lockedInvoice = Invoice::query()
                    ->whereKey($freshInvoice->id)
                    ->lockForUpdate()
                    ->first();

                $lockedLog = InvoiceEmailLog::query()
                    ->whereKey($log->id)
                    ->lockForUpdate()
                    ->first();

                if (!$lockedInvoice || !$lockedLog) {
                    throw new \RuntimeException(
                        'Invoice or email log missing after Gmail send.'
                    );
                }

                $lockedLog->update([
                    'status' => 'success',
                    'sent_at' => now(),
                    'error_category' => null,
                ]);

                if (
                    $lockedInvoice->status === 'draft' &&
                    $lockedInvoice->payment_status !== 'paid'
                ) {
                    $lockedInvoice->update([
                        'status' => 'sent',
                    ]);
                }
            }, 3);
        } catch (Throwable $e) {
            /*
             * Email bisa sudah terkirim. Pertahankan pending jika hasil
             * database tidak bisa disimpan; jangan kirim ulang otomatis.
             */
            Log::critical(
                'Email may have been sent but result logging failed.',
                [
                    'invoice_id' => $freshInvoice->id,
                    'log_id' => $log->id,
                    'exception_class' => get_class($e),
                    'message' => $e->getMessage(),
                ]
            );

            return 'manual_review';
        }

        return 'sent';
    }

    private function markPreparationFailed(
        InvoiceEmailLog $log,
        string $category
    ): void {
        try {
            $log->update([
                'status' => 'failed',
                'error_category' => $category,
            ]);
        } catch (Throwable $e) {
            Log::error('Could not update recurring email log.', [
                'log_id' => $log->id,
                'exception_class' => get_class($e),
            ]);
        }
    }

    private function recordFailure(
        Invoice $invoice,
        string $recipient,
        string $category
    ): string {
        try {
            InvoiceEmailLog::create([
                'invoice_id' => $invoice->id,
                'recipient_email' => $recipient,
                'status' => 'failed',
                'attempted_at' => now(),
                'sent_at' => null,
                'error_category' => $category,
            ]);
        } catch (Throwable $e) {
            Log::error('Could not record recurring email failure.', [
                'invoice_id' => $invoice->id,
                'error_category' => $category,
                'exception_class' => get_class($e),
            ]);
        }

        Log::warning('Recurring invoice email was not sent.', [
            'invoice_id' => $invoice->id,
            'error_category' => $category,
        ]);

        return 'failed';
    }
}
