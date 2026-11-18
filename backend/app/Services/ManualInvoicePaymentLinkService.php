<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ManualInvoicePaymentLinkService
{
    /**
     * Membuat atau menggunakan kembali tautan pembayaran manual.
     * Tidak menggunakan Midtrans.
     */
    public function createOrReuse(Invoice $invoice): Payment
    {
        return DB::transaction(function () use ($invoice) {

            $lockedInvoice = Invoice::whereKey($invoice->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedInvoice->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'invoice' => [
                        'Invoice draft atau dibatalkan tidak dapat menerima pembayaran.'
                    ],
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

            // Gunakan kembali tautan manual yang masih aktif.
            $existing = $lockedInvoice->payments()
                ->where('gateway', 'manual')
                ->where('payment_method', 'bank_transfer')
                ->where('status', 'pending')
                ->whereNotNull('public_token')
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if ($existing) {
                $existing->update([
                    'amount' => $remaining,
                ]);

                return $existing->fresh();
            }

            // Buat token publik yang sulit ditebak.
            $payment = Payment::create([
                'user_id' => $lockedInvoice->user_id,
                'invoice_id' => $lockedInvoice->id,
                'subscription_id' => null,
                'payment_type' => 'one_time',
                'gateway' => 'manual',
                'payment_method' => 'bank_transfer',
                'public_token' => bin2hex(random_bytes(32)),
                'amount' => $remaining,
                'status' => 'pending',
                'notes' => 'Tautan pembayaran transfer bank manual.',
            ]);

            $lockedInvoice->update([
                'amount_paid' => $paid,
                'payment_type' => 'one_time',
                'payment_gateway' => 'manual',
                'payment_status' => $paid > 0
                    ? 'partially_paid'
                    : 'pending',
            ]);

            return $payment->fresh();
        }, 3);
    }
}
