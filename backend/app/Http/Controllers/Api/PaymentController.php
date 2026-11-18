<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Payment;
use App\Services\MidtransService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PaymentController extends Controller
{

/**
 * Membuat payment invoice melalui Midtrans.
 */
public function store(
    Request $request,
    Invoice $invoice,
    MidtransService $midtrans
): JsonResponse {
    if ($invoice->user_id !== $request->user()->id) {
        return response()->json([
            'message' => 'Invoice not found.',
        ], 404);
    }

    $validated = $request->validate([
        'gateway' => [
            'nullable',
            'string',
            'in:midtrans',
        ],
    ]);

    $user = $request->user();

    /*
    |--------------------------------------------------------------------------
    | Lock invoice dan buat payment pending
    |--------------------------------------------------------------------------
    */
    $result = DB::transaction(function () use (
        $invoice,
        $user,
        $validated
    ) {
        $lockedInvoice = Invoice::whereKey($invoice->id)
            ->lockForUpdate()
            ->firstOrFail();

        if ($lockedInvoice->user_id !== $user->id) {
            abort(404, 'Invoice not found.');
        }

        if ($lockedInvoice->status === 'draft') {
            abort(422, 'Draft invoice cannot be paid.');
        }

        if ($lockedInvoice->status === 'cancelled') {
            abort(422, 'Cancelled invoice cannot be paid.');
        }

        $currentPaid = (float) $lockedInvoice->payments()
            ->whereIn('status', ['settlement', 'capture'])
            ->sum('amount');

        $remaining = max(
            0,
            round((float) $lockedInvoice->total - $currentPaid, 2)
        );

        if ($remaining <= 0) {
            abort(422, 'Invoice already paid.');
        }

        $existingPayment = $lockedInvoice->payments()
            ->where('status', 'pending')
            ->latest()
            ->first();

        if ($existingPayment) {
            return [
                'existing' => true,
                'payment' => $existingPayment,
            ];
        }

        $payment = Payment::create([
            'user_id' => $user->id,
            'invoice_id' => $lockedInvoice->id,
            'payment_type' => 'one_time',
            'gateway' => $validated['gateway'] ?? 'midtrans',
            'payment_method' => 'midtrans',
            'amount' => $remaining,
            'status' => 'pending',
        ]);

        $orderId = 'INV-' . $lockedInvoice->id . '-' . Str::random(8);

        $payment->update([
            'transaction_id' => $orderId,
        ]);

        // Jangan mengubah Document Status.
        // Jika belum ada pembayaran sebelumnya, tandai pending.
        if ($currentPaid <= 0) {
            $lockedInvoice->update([
                'payment_status' => 'pending',
                'payment_type' => 'one_time',
                'payment_gateway' => 'midtrans',
            ]);
        } else {
            $lockedInvoice->update([
                'payment_type' => 'one_time',
                'payment_gateway' => 'midtrans',
            ]);
        }

        return [
            'existing' => false,
            'payment' => $payment->fresh(),
            'order_id' => $orderId,
            'amount' => $remaining,
        ];
    });

    if ($result['existing']) {
        return response()->json([
            'message' => 'Pending payment already exists.',
            'data' => [
                'payment' => $result['payment'],
                'payment_url' => $result['payment']->payment_url,
            ],
        ], 409);
    }

    /*
    |--------------------------------------------------------------------------
    | Buat transaksi Midtrans setelah transaksi DB selesai
    |--------------------------------------------------------------------------
    */
    $payment = $result['payment'];

    try {
        $transaction = $midtrans->createTransaction(
            $result['order_id'],
            (float) $result['amount'],
            [
                'name' => $user->name,
                'email' => $user->email,
            ],
            'Invoice ' . $invoice->invoice_number
        );

        $payment->update([
            'payment_url' => $transaction->redirect_url,
        ]);

        return response()->json([
            'message' => 'Invoice payment created successfully.',
            'data' => [
                'payment' => $payment->fresh(),
                'snap_token' => $transaction->token,
                'redirect_url' => $transaction->redirect_url,
            ],
        ], 201);

    } catch (\Throwable $e) {
        report($e);

        $payment->update([
            'status' => 'failed',
        ]);

        // Sinkronkan kembali status invoice.
        // Pembayaran sebelumnya tidak boleh hilang.
        $invoice->refresh();

        $paid = (float) $invoice->payments()
            ->whereIn('status', ['settlement', 'capture'])
            ->sum('amount');

        $invoice->update([
            'payment_status' => $paid > 0
                ? 'partially_paid'
                : 'failed',
        ]);

        return response()->json([
            'message' => 'Gagal membuat transaksi pembayaran Midtrans.',
        ], 502);
    }
}


    /**
     * Mencatat pembayaran manual (Cash, Bank Transfer, dll.) beserta partial payment.
     */
    public function storeManual(
        Request $request,
        Invoice $invoice
    ): JsonResponse {
        if ($invoice->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Invoice not found.',
            ], 404);
        }

        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_method' => ['required', 'string', 'max:100'],
            'paid_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $result = DB::transaction(function () use ($invoice, $request, $validated) {
            $lockedInvoice = Invoice::where('id', $invoice->id)
                ->lockForUpdate()
                ->firstOrFail();

            $currentPaid = (float) $lockedInvoice->payments()
                ->whereIn('status', ['settlement', 'capture'])
                ->sum('amount');

            $total = (float) $lockedInvoice->total;
            $remaining = max(0, round($total - $currentPaid, 2));

            if ($lockedInvoice->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'amount' => ['Tidak dapat mencatat pembayaran untuk invoice yang telah dibatalkan.'],
                ]);
            }

            if ($lockedInvoice->status === 'draft') {
                throw ValidationException::withMessages([
                    'amount' => ['Invoice masih berstatus Draft. Kirimkan invoice terlebih dahulu sebelum mencatat pembayaran.'],
                ]);
            }

            if ($remaining <= 0 || $lockedInvoice->payment_status === 'paid') {
                throw ValidationException::withMessages([
                    'amount' => ['Invoice ini sudah lunas.'],
                ]);
            }

            $paymentAmount = round((float) $validated['amount'], 2);

            if ($paymentAmount > $remaining) {
                throw ValidationException::withMessages([
                    'amount' => [
                        "Nominal pembayaran (" . number_format($paymentAmount, 2) . ") melebihi sisa tagihan (" . number_format($remaining, 2) . ")."
                    ],
                ]);
            }

            $transactionId = 'MAN-' . $lockedInvoice->id . '-' . Str::upper(Str::random(8));
            $paidAt = !empty($validated['paid_at']) ? Carbon::parse($validated['paid_at']) : now();

            $payment = Payment::create([
                'user_id' => $request->user()->id,
                'invoice_id' => $lockedInvoice->id,
                'payment_type' => 'one_time',
                'gateway' => 'manual',
                'payment_method' => $validated['payment_method'],
                'transaction_id' => $transactionId,
                'amount' => $paymentAmount,
                'status' => 'settlement',
                'paid_at' => $paidAt,
                'notes' => $validated['notes'] ?? null,
            ]);

            $newTotalPaid = round($currentPaid + $paymentAmount, 2);
            $newPaymentStatus = ($newTotalPaid >= $total) ? 'paid' : ($newTotalPaid > 0 ? 'partially_paid' : 'unpaid');

            // Hanya perbarui Payment Status dan amount_paid.
            // Document Status (draft/sent/cancelled) tidak diubah oleh pembayaran.
            $lockedInvoice->update([
                'amount_paid' => $newTotalPaid,
                'payment_status' => $newPaymentStatus,
            ]);

            return [
                'payment' => $payment->fresh(),
                'invoice' => $lockedInvoice->fresh(['customer', 'payments', 'items']),
            ];
        });

        return response()->json([
            'message' => 'Pembayaran manual berhasil dicatat.',
            'data' => $result,
        ], 201);
    }

    /**
     * Menampilkan semua payment pada invoice.
     */
    public function index(
        Request $request,
        Invoice $invoice
    ): JsonResponse {
        if ($invoice->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Invoice not found.',
            ], 404);
        }

        $payments = $invoice
            ->payments()
            ->latest()
            ->get();

        $totalPaid = (float) $invoice->payments()
            ->whereIn('status', ['settlement', 'capture'])
            ->sum('amount');

        $balanceDue = max(0, round((float) $invoice->total - $totalPaid, 2));

        return response()->json([
            'data' => $payments,
            'summary' => [
                'total' => (float) $invoice->total,
                'amount_paid' => $totalPaid,
                'balance_due' => $balanceDue,
                'payment_status' => $invoice->payment_status,
            ],
        ]);
    }

    /**
     * Menampilkan detail payment.
     */
    public function show(
        Request $request,
        Invoice $invoice,
        Payment $payment
    ): JsonResponse {
        if ($invoice->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Invoice not found.',
            ], 404);
        }

        if ($payment->invoice_id !== $invoice->id) {
            return response()->json([
                'message' => 'Payment not found.',
            ], 404);
        }

        return response()->json([
            'data' => $payment,
        ]);
    }
}