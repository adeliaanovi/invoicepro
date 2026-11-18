<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\InvoicePaymentConfirmationMail;
use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Carbon;

/**
 * Webhook Midtrans KHUSUS untuk pembayaran invoice customer.
 *
 * Terpisah dari MidtransCallbackController (subscription) agar tidak ada konflik.
 *
 * VA Storage  : VA number dari pending/settlement notification disimpan ke
 *               kolom va_number dan va_bank.
 * Idempotency : Payment yang sudah settlement/capture tidak diproses ulang.
 * Isolation   : Hanya memproses transaksi dengan prefix INV- dan invoice_id.
 */
class InvoicePaymentWebhookController extends Controller
{
    public function handle(Request $request): JsonResponse
    {
        $notification = json_decode($request->getContent());

        if (!$notification) {
            return response()->json(['message' => 'Invalid notification body.'], 400);
        }

        $required = ['order_id', 'status_code', 'gross_amount', 'signature_key', 'transaction_status'];
        foreach ($required as $field) {
            if (!isset($notification->{$field})) {
                return response()->json([
                    'message'       => 'Missing required field.',
                    'missing_field' => $field,
                ], 400);
            }
        }

        $serverKey = config('midtrans.server_key');
        if (empty($serverKey)) {
            Log::error('[InvoiceWebhook] Midtrans server key tidak terkonfigurasi.');
            return response()->json(['message' => 'Server key not configured.'], 500);
        }

        $expectedSignature = hash(
            'sha512',
            $notification->order_id .
            $notification->status_code .
            $notification->gross_amount .
            $serverKey
        );

        if (!hash_equals($expectedSignature, (string) $notification->signature_key)) {
            Log::warning('[InvoiceWebhook] Signature tidak valid.', ['order_id' => $notification->order_id]);
            return response()->json(['message' => 'Invalid signature.'], 403);
        }

        $orderId = $notification->order_id;

        if (!str_starts_with($orderId, 'INV-')) {
            Log::info('[InvoiceWebhook] Order ID bukan transaksi invoice.', ['order_id' => $orderId]);
            return response()->json(['message' => 'Not an invoice transaction.'], 200);
        }

        $payment = Payment::with(['invoice.customer', 'invoice.user'])
            ->where('transaction_id', $orderId)
            ->whereNotNull('invoice_id')
            ->whereNull('subscription_id')
            ->first();

        if (!$payment) {
            Log::warning('[InvoiceWebhook] Payment tidak ditemukan.', ['order_id' => $orderId]);
            return response()->json(['message' => 'Payment not found.'], 404);
        }

        $dbAmount    = number_format((float) $payment->amount, 2, '.', '');
        $notifAmount = number_format((float) $notification->gross_amount, 2, '.', '');

        if ($dbAmount !== $notifAmount) {
            Log::warning('[InvoiceWebhook] Nominal tidak cocok.', [
                'order_id'  => $orderId,
                'db_amount' => $dbAmount,
                'notif'     => $notifAmount,
            ]);
            return response()->json(['message' => 'Amount mismatch.'], 422);
        }

        // Idempotency cek awal (sebelum masuk DB transaction)
        if (in_array($payment->status, ['settlement', 'capture'], true)) {
            Log::info('[InvoiceWebhook] Payment sudah final, diabaikan.', [
                'order_id' => $orderId,
                'status'   => $payment->status,
            ]);
            return response()->json(['message' => 'Already processed.'], 200);
        }

        $transactionStatus = $notification->transaction_status;
        $fraudStatus       = $notification->fraud_status ?? null;
        $isCapture         = $transactionStatus === 'capture';
        $isSuccess         = $isCapture && $fraudStatus === 'accept';
        $isSuccessfulNotification = $transactionStatus === 'settlement' || $isSuccess;

        // Midtrans mengirim expiry_time pada notifikasi pending untuk beberapa
        // metode pembayaran. Parse secara defensif karena payload berasal dari luar.
        $expiryAt = null;
        if (!empty($notification->expiry_time)) {
            try {
                $expiryAt = Carbon::parse($notification->expiry_time);
            } catch (\Throwable $e) {
                Log::warning('[InvoiceWebhook] expiry_time tidak valid.', [
                    'order_id' => $orderId,
                    'expiry_time' => $notification->expiry_time,
                ]);
            }
        }

        $shouldSendEmail = false;

        $processed = DB::transaction(function () use (
            $payment,
            $notification,
            $transactionStatus,
            $isSuccess,
            $isSuccessfulNotification,
            $fraudStatus,
            $expiryAt,
            &$shouldSendEmail
        ) {
            /** @var Payment $lockedPayment */
            $lockedPayment = Payment::whereKey($payment->id)
                ->lockForUpdate()
                ->first();

            if (!$lockedPayment) {
                return false;
            }

            // Status sukses selalu dipertahankan. Notifikasi non-sukses yang
            // terlambat tidak boleh menurunkan status terminal menjadi pending/failed.
            if ($lockedPayment->isSuccessful()) {
                return false;
            }

            if ($lockedPayment->isFinal() && !$isSuccessfulNotification) {
                return false;
            }

            $lockedInvoice = $lockedPayment->invoice_id
                ? Invoice::whereKey($lockedPayment->invoice_id)->lockForUpdate()->first()
                : null;

            $method = $notification->payment_type ?? $lockedPayment->payment_method;

            // Ekstrak VA details dari notifikasi
            $vaData = self::extractVaDetails($notification);

            // ── SETTLEMENT (bank transfer) ──────────────────────────────────
            if ($transactionStatus === 'settlement') {
                $updateData = [
                    'status'         => 'settlement',
                    'payment_method' => $method,
                    'paid_at'        => now(),
                ];
                // Simpan VA jika belum ada (mungkin pending notification terlewat)
                if ($vaData['va_number'] !== null && empty($lockedPayment->va_number)) {
                    $updateData['va_number'] = $vaData['va_number'];
                    $updateData['va_bank']   = $vaData['va_bank'];
                }
                $lockedPayment->update($updateData);

                if ($lockedInvoice) {
                    self::syncInvoicePaymentStatus($lockedInvoice);
                }
                $shouldSendEmail = true;
                return true;
            }

            // ── CAPTURE (kartu kredit) ──────────────────────────────────────
            if ($transactionStatus === 'capture' && $isSuccess) {
                $lockedPayment->update([
                    'status'         => 'capture',
                    'payment_method' => $method,
                    'paid_at'        => now(),
                ]);
                if ($lockedInvoice) {
                    self::syncInvoicePaymentStatus($lockedInvoice);
                }
                $shouldSendEmail = true;
                return true;
            }

            // ── PENDING — simpan VA number bila tersedia ────────────────────
            if ($transactionStatus === 'pending') {
                $updateFields = [
                    'status'         => 'pending',
                    'payment_method' => $method,
                ];
                if ($vaData['va_number'] !== null) {
                    $updateFields['va_number'] = $vaData['va_number'];
                    $updateFields['va_bank']   = $vaData['va_bank'];
                }
                if ($expiryAt !== null) {
                    $updateFields['expired_at'] = $expiryAt;
                }
                $lockedPayment->update($updateFields);
                return true;
            }

            // ── EXPIRE ──────────────────────────────────────────────────────
            if ($transactionStatus === 'expire') {
                $lockedPayment->update([
                    'status'         => 'expired',
                    'expired_at'     => $lockedPayment->expired_at ?? $expiryAt ?? now(),
                    'payment_method' => $method,
                ]);
                if ($lockedInvoice) {
                    self::syncInvoicePaymentStatus($lockedInvoice);
                }
                return true;
            }

            // ── CAPTURE CHALLENGE — belum boleh dianggap gagal ─────────────
            if ($transactionStatus === 'capture' && $fraudStatus === 'challenge') {
                $updateFields = [
                    'status'         => 'pending',
                    'payment_method' => $method,
                ];
                if ($expiryAt !== null) {
                    $updateFields['expired_at'] = $expiryAt;
                }
                $lockedPayment->update($updateFields);
                return true;
            }

            // ── CANCEL / DENY / FAILURE ─────────────────────────────────────
            if (in_array($transactionStatus, ['cancel', 'deny', 'failure'], true)
                || ($transactionStatus === 'capture' && !$isSuccess)) {
                $lockedPayment->update([
                    'status'         => 'failed',
                    'payment_method' => $method,
                ]);
                if ($lockedInvoice) {
                    self::syncInvoicePaymentStatus($lockedInvoice);
                }
                return true;
            }

            return false;
        });

        // Kirim email konfirmasi (di luar DB transaction)
        if ($shouldSendEmail && $payment->invoice) {
            try {
                $invoice = $payment->invoice->fresh(['customer', 'user.companyProfile']);
                if ($invoice && $invoice->customer?->email) {
                    Mail::to($invoice->customer->email)
                        ->send(new InvoicePaymentConfirmationMail($invoice, $payment->fresh()));
                }
            } catch (\Throwable $e) {
                Log::error('[InvoiceWebhook] Gagal mengirim email konfirmasi.', [
                    'order_id' => $orderId,
                    'error'    => $e->getMessage(),
                ]);
            }
        }

        Log::info('[InvoiceWebhook] Callback diproses.', [
            'order_id' => $orderId,
            'status'   => $transactionStatus,
            'result'   => $processed ? 'processed' : 'skipped',
        ]);

        return response()->json([
            'message' => $processed ? 'Callback processed.' : 'Skipped or already processed.',
        ]);
    }

    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Ekstrak informasi Virtual Account dari notifikasi Midtrans.
     *
     * Midtrans mengirim field va_numbers sebagai array objek:
     *   [{bank: "bca", va_number: "12345678"}]
     *
     * Khusus Mandiri: menggunakan biller_code + bill_key (bukan va_numbers).
     * Khusus Permata: menggunakan permata_va_number.
     *
     * Hanya relevan untuk payment_type = bank_transfer.
     * Untuk GoPay/QRIS tidak ada VA number.
     *
     * @return array{va_number: string|null, va_bank: string|null}
     */
    private static function extractVaDetails(object $notification): array
    {
        $vaNumber = null;
        $vaBank   = null;

        // Bank transfer standard: BCA, BNI, BRI, dll.
        if (!empty($notification->va_numbers) && is_array($notification->va_numbers)) {
            $first    = $notification->va_numbers[0];
            $vaNumber = $first->va_number ?? null;
            $vaBank   = $first->bank       ?? null;
        }

        // Mandiri menggunakan biller_code + bill_key
        if ($vaNumber === null && !empty($notification->bill_key)) {
            $vaNumber = $notification->bill_key;
            $vaBank   = 'mandiri';
        }

        // Permata menggunakan permata_va_number
        if ($vaNumber === null && !empty($notification->permata_va_number)) {
            $vaNumber = $notification->permata_va_number;
            $vaBank   = 'permata';
        }

        return [
            'va_number' => (is_string($vaNumber) && $vaNumber !== '') ? $vaNumber : null,
            'va_bank'   => (is_string($vaBank)   && $vaBank   !== '') ? strtolower($vaBank) : null,
        ];
    }

    /**
     * Hitung ulang amount_paid dan payment_status invoice.
     * Tidak mengubah Document Status (draft/sent/cancelled).
     */
    private static function syncInvoicePaymentStatus(Invoice $invoice): void
    {
        $totalPaid = (float) $invoice->payments()
            ->whereIn('status', ['settlement', 'capture'])
            ->sum('amount');

        $total = (float) $invoice->total;

        $newStatus = $totalPaid >= $total
            ? 'paid'
            : ($totalPaid > 0 ? 'partially_paid' : 'unpaid');

        $invoice->update([
            'amount_paid'    => $totalPaid,
            'payment_status' => $newStatus,
        ]);
    }
}
