<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;

/**
 * Endpoint publik untuk halaman pembayaran invoice customer.
 * Tidak memerlukan autentikasi (login).
 * Diakses menggunakan secure token (64-char hex).
 *
 * Menampilkan:
 * - Informasi invoice (nomor, perusahaan, nominal, sisa tagihan)
 * - Rekening transfer (dari company_snapshot)
 * - Informasi VA jika ada (pembayaran online via Midtrans)
 * - Riwayat pembayaran
 * - Riwayat bukti transfer (manual)
 */
class PublicPaymentController extends Controller
{
    public function show(string $token): JsonResponse
    {
        if (!preg_match('/\A[a-f0-9]{64}\z/i', $token)) {
            return response()->json(['message' => 'Payment not found.'], 404);
        }

        $payment = Payment::query()
            ->where('public_token', $token)
            ->whereNotNull('invoice_id')
            ->with(['invoice.customer'])
            ->first();

        if (!$payment || !$payment->invoice) {
            return response()->json(['message' => 'Payment not found.'], 404);
        }

        $invoice = $payment->invoice;

        // Snapshot rekening bank dari saat invoice dibuat
        $snapshot    = $invoice->company_snapshot ?? [];
        $bankDetails = !empty($snapshot['bank_account_number'])
            ? [
                'bank_name'           => $snapshot['bank_name'] ?? null,
                'bank_account_name'   => $snapshot['bank_account_name'] ?? null,
                'bank_account_number' => $snapshot['bank_account_number'],
            ]
            : null;

        // Informasi VA dari payment online (jika ada)
        $vaDetails = null;
        if (!empty($payment->va_number)) {
            $vaDetails = [
                'va_number' => $payment->va_number,
                'va_bank'   => $payment->va_bank,
            ];
        }

        // Riwayat semua pembayaran invoice ini
        $payments = $invoice->payments()
            ->orderByDesc('created_at')
            ->get([
                'id',
                'gateway',
                'payment_method',
                'payment_category',
                'transaction_id',
                'amount',
                'status',
                'paid_at',
                'expired_at',
                'created_at',
                'notes',
                'va_number',
                'va_bank',
            ]);

        // Riwayat bukti transfer manual
        $proofs = $invoice->paymentProofs()
            ->latest()
            ->get([
                'id',
                'payment_id',
                'amount',
                'transfer_date',
                'status',
                'rejection_reason',
                'created_at',
            ]);

        // Hitung total yang benar-benar sudah settlement/capture
        $totalPaid  = (float) $invoice->payments()
            ->whereIn('status', ['settlement', 'capture'])
            ->sum('amount');

        $total      = (float) $invoice->total;
        $balanceDue = max(0, round($total - $totalPaid, 2));

        $invoicePaymentStatus = $balanceDue <= 0
            ? 'paid'
            : ($totalPaid > 0 ? 'partially_paid' : 'unpaid');

        return response()->json([
            'data' => [
                'invoice_number' => $invoice->invoice_number,
                'invoice_status' => $invoice->status,

                'currency' => strtoupper($invoice->currency ?? 'IDR'),

                'company' => [
                    'name'    => $snapshot['company_name'] ?? null,
                    'email'   => $snapshot['email']        ?? null,
                    'phone'   => $snapshot['phone']        ?? null,
                    'address' => $snapshot['address']      ?? null,
                ],

                'customer' => [
                    'name' => $invoice->customer?->name
                        ?: $invoice->customer?->company_name
                        ?: 'Customer',
                ],

                // Rekening bank (manual transfer)
                'bank_details' => $bankDetails,

                // Virtual Account (pembayaran online Midtrans)
                'va_details' => $vaDetails,

                // Informasi transaksi saat ini
                'payment' => [
                    'amount'           => (float) $payment->amount,
                    'status'           => $payment->status,
                    'gateway'          => $payment->gateway,
                    'payment_category' => $payment->payment_category,
                    'payment_url'      => $payment->payment_url,
                    'snap_token'       => $payment->snap_token,
                    'paid_at'          => $payment->paid_at?->toIso8601String(),
                    'expired_at'       => $payment->expired_at?->toIso8601String(),
                ],

                // Semua riwayat pembayaran
                'payments' => $payments,

                // Bukti transfer manual
                'proofs' => $proofs,

                // Ringkasan tagihan
                'summary' => [
                    'total'          => $total,
                    'amount_paid'    => $totalPaid,
                    'balance_due'    => $balanceDue,
                    'payment_status' => $invoicePaymentStatus,
                ],
            ],
        ]);
    }
}