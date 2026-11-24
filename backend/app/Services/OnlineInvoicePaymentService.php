<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Service untuk membuat transaksi pembayaran online invoice customer via Midtrans.
 *
 * Berbeda dari subscription checkout:
 * - Order ID prefix: INV- (subscription: SUB-)
 * - Webhook ditangani oleh InvoicePaymentWebhookController, bukan MidtransCallbackController
 * - Tidak menyentuh subscription sama sekali
 *
 * Pembatasan paket:
 * - Pro plan: boleh menggunakan online payment (Midtrans)
 * - Free plan: hanya manual transfer
 *
 * Idempotency: jika sudah ada transaksi pending aktif dengan nominal sama, kembalikan yang ada.
 */
class OnlineInvoicePaymentService
{
    public function __construct(
        private MidtransService    $midtrans,
        private PlanLimitService   $planLimitService
    ) {}

    /**
     * Cek apakah user boleh menggunakan pembayaran online.
     * Hanya Pro plan yang memiliki fitur online_payment.
     */
    public function canUseOnlinePayment(\App\Models\User $user): bool
    {
        $subscription = $this->planLimitService->getActiveSubscription($user);

        if (!$subscription || !$subscription->plan) {
            return false;
        }

        $features = $subscription->plan->features;

        if (is_string($features)) {
            $features = json_decode($features, true) ?? [];
        }

        if (!is_array($features)) {
            return false;
        }

        // Periksa apakah plan memiliki fitur online_payment
        return ($features['online_payment'] ?? false) === true
            || in_array('online_payment', $features, true)
            || in_array('all', $features, true);
    }

    /**
     * Buat atau gunakan kembali transaksi Midtrans untuk invoice.
     *
     * @throws ValidationException
     * @throws HttpResponseException
     */
    public function createOrReuse(Invoice $invoice, \App\Models\User $user): Payment
    {
        // Cek akses fitur
        if (!$this->canUseOnlinePayment($user)) {
            throw new HttpResponseException(
                response()->json([
                    'message' => 'Fitur pembayaran online hanya tersedia untuk paket Pro. Upgrade paket Anda untuk menggunakan fitur ini.',
                    'feature' => 'online_payment',
                ], 403)
            );
        }

        $result = DB::transaction(function () use ($invoice, $user) {
            $lockedInvoice = Invoice::whereKey($invoice->id)
                ->lockForUpdate()
                ->firstOrFail();

            // Validasi status invoice
            if ($lockedInvoice->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'invoice' => ['Invoice yang dibatalkan tidak dapat dibayar.'],
                ]);
            }

            if ($lockedInvoice->status === 'draft') {
                throw ValidationException::withMessages([
                    'invoice' => ['Invoice yang masih Draft tidak dapat dibayar. Kirim invoice terlebih dahulu.'],
                ]);
            }

            // Hitung sisa tagihan
            $totalPaid = (float) $lockedInvoice->payments()
                ->whereIn('status', ['settlement', 'capture'])
                ->sum('amount');

                       $remaining = max(
                0,
                (int) round((float) $lockedInvoice->total - $totalPaid)
            );
            if ($remaining <= 0) {
                throw ValidationException::withMessages([
                    'invoice' => ['Invoice sudah lunas.'],
                ]);
            }

            // Cek apakah ada transaksi pending aktif dengan nominal sama
            $existingPayment = $lockedInvoice->payments()
                ->where('gateway', 'midtrans')
                ->where('status', 'pending')
                ->whereNotNull('payment_url')
                ->where('payment_category', 'invoice_online')
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if ($existingPayment) {
                $existingAmount = (float) $existingPayment->amount;

                if (abs($existingAmount - $remaining) > 0.01) {
                    throw ValidationException::withMessages([
                        'invoice' => [
                            'Masih ada transaksi online yang belum selesai dengan nominal berbeda. '
                            . 'Selesaikan atau tunggu transaksi tersebut kedaluwarsa.'
                        ],
                    ]);
                }

                return ['existing' => true, 'payment' => $existingPayment];
            }

            // Tandai transaksi pending tanpa URL sebagai gagal
            $lockedInvoice->payments()
                ->where('gateway', 'midtrans')
                ->where('status', 'pending')
                ->whereNull('payment_url')
                ->where('payment_category', 'invoice_online')
                ->update(['status' => 'failed']);

            // Buat payment baru
            $publicToken = bin2hex(random_bytes(32));

            $payment = Payment::create([
                'user_id'          => $lockedInvoice->user_id,
                'invoice_id'       => $lockedInvoice->id,
                'subscription_id'  => null,
                'payment_type'     => 'one_time',
                'payment_category' => 'invoice_online',
                'gateway'          => 'midtrans',
                'payment_method'   => 'midtrans',
                'public_token'     => $publicToken,
                'amount'           => $remaining,
                'status'           => 'pending',
            ]);

            $orderId = 'INV-' . $lockedInvoice->id
                . '-' . $payment->id
                . '-' . Str::upper(Str::random(8));

            $payment->update(['transaction_id' => $orderId]);

            // Perbarui status invoice (payment_status saja, bukan document status)
            $lockedInvoice->update([
                'payment_type'    => 'one_time',
                'payment_gateway' => 'midtrans',
                'payment_status'  => $totalPaid > 0 ? 'partially_paid' : 'pending',
            ]);

            return [
                'existing'       => false,
                'payment'        => $payment->fresh(),
                'order_id'       => $orderId,
                'amount'         => $remaining,
                'invoice_number' => $lockedInvoice->invoice_number,
                'customer'       => [
                    'name'  => $lockedInvoice->customer?->name
                        ?: $lockedInvoice->customer?->company_name
                        ?: 'Customer',
                    'email' => $lockedInvoice->customer?->email ?? '',
                ],
            ];
        }, 3);

        // Jika reuse, langsung kembalikan
        if ($result['existing']) {
            return $result['payment'];
        }

        $payment = $result['payment'];

        // Buat transaksi Midtrans (di luar DB transaction)
        try {
            $frontendUrl = rtrim(
                config('services.frontend_url', 'http://localhost:5173'),
                '/'
            );

            $finishUrl = $frontendUrl
                . '/payment/finish?token='
                . urlencode($payment->public_token);

            $transaction = $this->midtrans->createTransaction(
                $result['order_id'],
                (float) $result['amount'],
                $result['customer'],
                'Invoice ' . $result['invoice_number'],
                $finishUrl
            );

            if (empty($transaction->redirect_url)) {
                throw new \RuntimeException('Midtrans tidak mengembalikan payment URL.');
            }

            $payment->update([
                'payment_url' => $transaction->redirect_url,
                'snap_token'  => $transaction->token ?? null,
            ]);

            return $payment->fresh();
        } catch (Throwable $e) {
            $payment->update(['status' => 'failed']);

            // Reset invoice payment_status
            $invoice->refresh();
            $paidSoFar = (float) $invoice->payments()
                ->whereIn('status', ['settlement', 'capture'])
                ->sum('amount');

            $invoice->update([
                'amount_paid'    => $paidSoFar,
                'payment_status' => $paidSoFar > 0
                    ? ($paidSoFar >= (float) $invoice->total ? 'paid' : 'partially_paid')
                    : 'unpaid',
            ]);

            report($e);
            throw $e;
        }
    }
}