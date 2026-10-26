<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\InvoiceMail;
use App\Models\Invoice;
use App\Models\InvoiceEmailLog;
use App\Services\GoogleGmailService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

/** Dedicated Gmail route; the existing SMTP invoice send endpoint is unchanged. */
class GmailInvoiceSendController extends Controller
{
    public function send(Request $request, Invoice $invoice, GoogleGmailService $gmail): JsonResponse
    {
        abort_unless((int) $invoice->user_id === (int) $request->user()->id, 404);

        if ($invoice->status === 'cancelled') {
            return response()->json(['message' => 'Cancelled invoice cannot be sent.'], 422);
        }

        $invoice->loadMissing(['customer', 'items.product', 'payments', 'user.companyProfile']);
        $recipient = trim((string) ($invoice->customer?->email ?? ''));
        if (! filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['message' => 'Customer does not have a valid email address.'], 422);
        }

        // The browser sends just the PDF binary. The recipient, invoice and amounts
        // are read exclusively from the authenticated user's database record.
        $validated = $request->validate([
            'pdf' => ['required', 'file', 'mimes:pdf', 'max:10240'],
        ]);
        $account = $request->user()->googleMailAccount;
        if (! $account) {
            return response()->json(['message' => 'Hubungkan Gmail Anda terlebih dahulu.'], 409);
        }
        if (! str_contains((string) $account->scope, 'https://www.googleapis.com/auth/gmail.send')) {
            return response()->json(['message' => 'Akses pengiriman Gmail belum diberikan. Hubungkan kembali Gmail.'], 409);
        }

        $file = $validated['pdf'];
        $bytes = file_get_contents($file->getRealPath());
        if (! is_string($bytes) || ! str_starts_with($bytes, '%PDF-')) {
            throw ValidationException::withMessages(['pdf' => 'Lampiran harus berupa PDF valid.']);
        }

        $invoiceMail = new InvoiceMail($invoice);
        $emailContent = $invoiceMail->content();
        $subject = $invoiceMail->envelope()->subject;
        $html = view('emails.invoice', $emailContent->with)->render();
        $plain = 'Invoice '.$invoice->invoice_number.' dari '.$invoiceMail->resolveCompanyName()
            .' dengan total '.$invoiceMail->formatAmount($invoice->total).'. PDF terlampir.';
        $filename = 'Invoice-'.preg_replace('/[^A-Za-z0-9._-]/', '_', (string) $invoice->invoice_number).'.pdf';
        $attemptedAt = now();

        try {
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
            if ($invoice->status === 'draft' && $invoice->payment_status !== 'paid') {
                $invoice->update(['status' => 'sent']);
            }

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
    $category = match (true) {
        str_contains(strtolower($e->getMessage()), 'token') => 'token_error',
        str_contains($e->getMessage(), 'Gmail API') => 'gmail_api_error',
        default => 'unexpected_error',
    };

    Log::warning('Gmail invoice delivery failed', [
        'invoice_id' => $invoice->id,
        'exception_class' => get_class($e),
        'error_category' => $category,
        'http_status' => preg_match('/HTTP (\d{3})/', $e->getMessage(), $m)
            ? (int) $m[1]
            : null,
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
