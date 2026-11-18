<?php

namespace App\Console\Commands;

use App\Models\Invoice;
use App\Models\InvoiceEmailLog;
use App\Models\UserGoogleAccount;
use App\Services\InvoicePdfService;
use App\Services\GoogleGmailService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class TestInvoiceEmail extends Command
{
    protected $signature = 'app:test-invoice-email
                            {invoice_id : ID invoice yang akan dites}
                            {--to= : Alamat email penerima tes}';

    protected $description = 'Test kirim invoice PDF melalui Gmail tanpa memproses recurring invoice';

    public function handle(
        InvoicePdfService $pdfService,
        GoogleGmailService $gmailService
    ): int {
        $invoiceId = (int) $this->argument('invoice_id');
        $recipient = trim((string) $this->option('to'));

        if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
            $this->error('Masukkan alamat email penerima yang valid menggunakan --to=');
            return self::FAILURE;
        }

        $invoice = Invoice::with([
            'customer',
            'items.product',
            'payments',
            'user.companyProfile',
        ])->find($invoiceId);

        if (!$invoice) {
            $this->error('Invoice tidak ditemukan.');
            return self::FAILURE;
        }

        $account = UserGoogleAccount::where('user_id', $invoice->user_id)->first();

        if (!$account) {
            $this->error('Akun Gmail pemilik invoice tidak ditemukan.');
            return self::FAILURE;
        }

        if (!str_contains((string) $account->scope,
            'https://www.googleapis.com/auth/gmail.send')) {
            $this->error('Akun Gmail tidak memiliki izin gmail.send.');
            return self::FAILURE;
        }

        if (!$this->confirm(
            "Kirim email TES invoice {$invoice->id} ke {$recipient}? Email sungguhan akan dikirim."
        )) {
            $this->info('Tes dibatalkan.');
            return self::SUCCESS;
        }

        try {
            $pdfBytes = $pdfService->generate($invoice);

            $html = '<p>Ini adalah email pengujian pengiriman invoice PDF.</p>'
                . '<p>Nomor invoice: '
                . e($invoice->invoice_number)
                . '</p>';

            $plainText = "Ini adalah email pengujian pengiriman invoice PDF.\n"
                . "Nomor invoice: {$invoice->invoice_number}\n";

            $messageId = $gmailService->sendInvoice(
                $account,
                $recipient,
                '[TES] Invoice PDF - ' . $invoice->invoice_number,
                $html,
                $plainText,
                $pdfBytes,
                $invoice->invoice_number . '.pdf'
            );

            $this->info('Email tes berhasil dikirim.');
            $this->line('Penerima: ' . $recipient);
            $this->line('Gmail message ID: ' . $messageId);

            return self::SUCCESS;
        } catch (Throwable $e) {
            Log::error('Test invoice email failed', [
                'invoice_id' => $invoiceId,
                'error_type' => get_class($e),
            ]);

            $this->error('Pengiriman gagal. Periksa log Laravel untuk detail aman.');
            return self::FAILURE;
        }
    }
}