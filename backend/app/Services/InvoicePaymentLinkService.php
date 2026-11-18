<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class InvoicePaymentLinkService
{
    public function __construct(
        private MidtransService $midtrans
    ) {}

    /**
     * Menyiapkan tautan pembayaran Midtrans untuk invoice.
     *
     * Menggunakan transaksi pending yang masih tersedia
     * agar tidak membuat transaksi duplikat.
     */
    public function createOrReuse(Invoice $invoice): Payment
    {
        $result = DB::transaction(function () use ($invoice) {
            $lockedInvoice = Invoice::whereKey($invoice->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedInvoice->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'invoice' => ['Invoice yang dibatalkan tidak dapat dibayar.'],
                ]);
            }

            $total = (float) $lockedInvoice->total;

            $paid = (float) $lockedInvoice->payments()
                ->whereIn('status', ['settlement', 'capture'])
                ->sum('amount');

            $remaining = max(0, round($total - $paid, 2));

            if ($remaining <= 0) {
                throw ValidationException::withMessages([
                    'invoice' => ['Invoice sudah lunas.'],
                ]);
            }

            // Gunakan kembali transaksi pending yang masih memiliki URL.
            $existingPayment = $lockedInvoice->payments()
                ->where('gateway', 'midtrans')
                ->where('status', 'pending')
                ->whereNotNull('payment_url')
                ->latest('id')
                ->first();

            if ($existingPayment) {
    $existingAmount = (float) $existingPayment->amount;

    if (abs($existingAmount - $remaining) > 0.01) {
        throw ValidationException::withMessages([
            'invoice' => [
                'Masih ada transaksi Midtrans dengan nominal berbeda. Selesaikan atau batalkan transaksi sebelumnya terlebih dahulu.'
            ],
        ]);
    }

    return [
        'existing' => true,
        'payment' => $existingPayment,
    ];
}

            // Tandai transaksi pending tanpa URL sebagai gagal.
            $lockedInvoice->payments()
                ->where('gateway', 'midtrans')
                ->where('status', 'pending')
                ->whereNull('payment_url')
                ->update([
                    'status' => 'failed',
                ]);

            $publicToken = bin2hex(random_bytes(32));

            $payment = Payment::create([
                'user_id' => $lockedInvoice->user_id,
                'invoice_id' => $lockedInvoice->id,
                'subscription_id' => null,
                'payment_type' => 'one_time',
                'gateway' => 'midtrans',
                'payment_method' => 'midtrans',
                'public_token' => $publicToken,
                'amount' => $remaining,
                'status' => 'pending',
            ]);

            $orderId = 'INV-' . $lockedInvoice->id
                . '-' . $payment->id
                . '-' . Str::upper(Str::random(8));

            $payment->update([
                'transaction_id' => $orderId,
            ]);

            $lockedInvoice->update([
                'payment_type' => 'one_time',
                'payment_gateway' => 'midtrans',
                'payment_status' => $paid > 0
                    ? 'partially_paid'
                    : 'pending',
            ]);

            return [
                'existing' => false,
                'payment' => $payment->fresh(),
                'order_id' => $orderId,
                'amount' => $remaining,
                'customer' => [
                    'name' => $lockedInvoice->customer?->name
                        ?: $lockedInvoice->customer?->company_name
                        ?: 'Customer',
                    'email' => $lockedInvoice->customer?->email,
                ],
                'invoice_number' => $lockedInvoice->invoice_number,
            ];
        }, 3);

        if ($result['existing']) {
            return $result['payment'];
        }

        $payment = $result['payment'];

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
                throw new \RuntimeException(
                    'Midtrans tidak mengembalikan payment URL.'
                );
            }

            $payment->update([
                'payment_url' => $transaction->redirect_url,
            ]);

            return $payment->fresh();

        } catch (Throwable $e) {
            $payment->update([
                'status' => 'failed',
            ]);

            $invoice->refresh();

            $paid = (float) $invoice->payments()
                ->whereIn('status', ['settlement', 'capture'])
                ->sum('amount');

            $invoice->update([
                'amount_paid' => $paid,
                'payment_status' => $paid > 0
                    ? ($paid >= (float) $invoice->total
                        ? 'paid'
                        : 'partially_paid')
                    : 'unpaid',
            ]);

            report($e);

            throw $e;
        }
    }
}
