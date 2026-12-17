<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\InvoiceMail;
use App\Models\Invoice;
use App\Models\InvoiceEmailLog;
use App\Services\GoogleGmailService;
use App\Services\ManualInvoicePaymentLinkService;
use App\Services\OnlineInvoicePaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class GmailInvoiceSendController extends Controller
{
    public function send(
        Request $request,
        Invoice $invoice,
        GoogleGmailService $gmail,
        ManualInvoicePaymentLinkService $paymentLinks,
        OnlineInvoicePaymentService $onlinePaymentLinks
    ): JsonResponse {
        abort_unless(
            (int) $invoice->user_id === (int) $request->user()->id,
            404
        );

        if ($invoice->status === 'cancelled') {
            return response()->json([
                'message' => 'Cancelled invoice cannot be sent.',
            ], 422);
        }

        $invoice->loadMissing([
            'customer',
            'items.product',
            'payments',
            'user.companyProfile',
        ]);

        $recipient = trim((string) ($invoice->customer?->email ?? ''));

        if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
            return response()->json([
                'message' => 'Customer does not have a valid email address.',
            ], 422);
        }

        $validated = $request->validate([
            'pdf' => ['required', 'file', 'mimes:pdf', 'max:10240'],
        ]);

        $account = $request->user()->googleMailAccount;

        if (!$account) {
            return response()->json([
                'message' => 'Hubungkan Gmail Anda terlebih dahulu.',
            ], 409);
        }

        if (!str_contains(
            (string) $account->scope,
            'https://www.googleapis.com/auth/gmail.send'
        )) {
            return response()->json([
                'message' => 'Akses pengiriman Gmail belum diberikan. Hubungkan kembali Gmail.',
            ], 409);
        }

        $file = $validated['pdf'];
        $bytes = file_get_contents($file->getRealPath());

        if (!is_string($bytes) || !str_starts_with($bytes, '%PDF-')) {
            throw ValidationException::withMessages([
                'pdf' => 'Lampiran harus berupa PDF valid.',
            ]);
        }

        // Simpan status awal untuk keperluan pemulihan jika proses gagal.
        $wasDraft = $invoice->status === 'draft';
        $attemptedAt = now();

        try {
            // Terbitkan invoice sebelum membuat link pembayaran.
            if ($wasDraft) {
                $invoice->update(['status' => 'sent']);
                $invoice->refresh();
            }

            // Buat link pembayaran sesuai paket pengguna.
            if (
                $invoice->status !== 'paid' &&
                $invoice->payment_status !== 'paid'
            ) {
                if ($onlinePaymentLinks->canUseOnlinePayment($request->user())) {
                    // Pro: Midtrans
                    $onlinePaymentLinks->createOrReuse(
                        $invoice,
                        $request->user()
                    );
                } else {
                    // Free: Transfer manual
                    $paymentLinks->createOrReuse($invoice);
                }
            }

            // Muat ulang pembayaran agar link terbaru terbaca.
            $invoice->unsetRelation('payments');
            $invoice->load('payments');

            $invoiceMail = new InvoiceMail($invoice);

            $emailContent = $invoiceMail->content();
            $subject = $invoiceMail->envelope()->subject;

          $html = view(
    'emails.invoice-notification',
    $emailContent->with
)->render();

            $plain = 'Invoice ' . $invoice->invoice_number
                . ' dari ' . $invoiceMail->resolveCompanyName()
                . ' dengan total ' . $invoiceMail->formatAmount($invoice->total)
                . '. PDF terlampir.';

            $filename = 'Invoice-' . preg_replace(
                '/[^A-Za-z0-9._-]/',
                '_',
                (string) $invoice->invoice_number
            ) . '.pdf';

            // Kirim email melalui Gmail.
            $gmailMessageId = $gmail->sendInvoice(
                $account,
                $recipient,
                $subject,
                $html,
                $plain,
                $bytes,
                $filename
            );

            InvoiceEmailLog::create([
                'invoice_id' => $invoice->id,
                'recipient_email' => $recipient,
                'status' => 'success',
                'attempted_at' => $attemptedAt,
                'sent_at' => now(),
                'error_category' => null,
            ]);

            return response()->json([
                'message' => 'Invoice sent successfully via Gmail.',
                'data' => [
                    'invoice_id' => $invoice->id,
                    'recipient' => $recipient,
                    'sender' => $account->email,
                    'status' => $invoice->fresh()->status,
                    'gmail_message_id' => $gmailMessageId,
                ],
            ]);

        } catch (\Throwable $e) {
            // Kembalikan status hanya jika invoice sebelumnya masih draft.
            if ($wasDraft) {
                try {
                    $invoice->update(['status' => 'draft']);
                } catch (\Throwable $rollbackError) {
                    Log::error('Failed to restore invoice draft status', [
                        'invoice_id' => $invoice->id,
                        'exception_class' => get_class($rollbackError),
                    ]);
                }
            }

            $category = match (true) {
                str_contains(strtolower($e->getMessage()), 'token')
                    => 'token_error',

                str_contains($e->getMessage(), 'Gmail API')
                    => 'gmail_api_error',

                default => 'unexpected_error',
            };

            Log::error('Gmail invoice delivery failed', [
    'invoice_id' => $invoice->id,
    'recipient' => $recipient,
    'exception_class' => get_class($e),
    'exception_message' => $e->getMessage(),
    'previous_exception' => $e->getPrevious()
        ? [
            'class' => get_class($e->getPrevious()),
            'message' => $e->getPrevious()->getMessage(),
        ]
        : null,
    'error_category' => $category,
    'file' => $e->getFile(),
    'line' => $e->getLine(),
    'http_status' => preg_match(
        '/HTTP (\d{3})/',
        $e->getMessage(),
        $matches
    ) ? (int) $matches[1] : null,
]);

            InvoiceEmailLog::create([
                'invoice_id' => $invoice->id,
                'recipient_email' => $recipient,
                'status' => 'failed',
                'attempted_at' => $attemptedAt,
                'sent_at' => null,
                'error_category' => $category,
            ]);

            return response()->json([
                'message' => 'Gmail gagal mengirim invoice. Periksa log backend.',
                'error_category' => $category,
            ], 502);
        }
    }
}
