<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Payment;
use App\Services\MidtransService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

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

        /*
        |--------------------------------------------------------------------------
        | Cek kepemilikan invoice
        |--------------------------------------------------------------------------
        */

        if ($invoice->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Invoice not found.',
            ], 404);
        }


        /*
        |--------------------------------------------------------------------------
        | Validasi request
        |--------------------------------------------------------------------------
        */

        $validated = $request->validate([
            'gateway' => [
                'nullable',
                'string',
                'in:midtrans',
            ],
        ]);


        /*
        |--------------------------------------------------------------------------
        | Cek invoice sudah lunas
        |--------------------------------------------------------------------------
        */

        if ($invoice->payment_status === 'paid') {
            return response()->json([
                'message' => 'Invoice already paid.',
            ], 422);
        }


        /*
        |--------------------------------------------------------------------------
        | Cek total invoice
        |--------------------------------------------------------------------------
        */

        if (
            $invoice->total === null ||
            (float) $invoice->total <= 0
        ) {
            return response()->json([
                'message' => 'Invoice total must be greater than zero.',
            ], 422);
        }


        /*
        |--------------------------------------------------------------------------
        | Cegah pembayaran pending ganda
        |--------------------------------------------------------------------------
        */

        $existingPayment = $invoice
            ->payments()
            ->where('status', 'pending')
            ->latest()
            ->first();

        if ($existingPayment) {
            return response()->json([
                'message' => 'Pending payment already exists.',
                'data' => [
                    'payment' => $existingPayment,
                    'payment_url' => $existingPayment->payment_url,
                ],
            ], 409);
        }


        /*
        |--------------------------------------------------------------------------
        | Buat payment dan transaksi Midtrans
        |--------------------------------------------------------------------------
        */

        $result = DB::transaction(function () use (
            $invoice,
            $request,
            $midtrans,
            $validated
        ) {

            /*
            |--------------------------------------------------------------------------
            | Buat payment record
            |--------------------------------------------------------------------------
            */

            $payment = Payment::create([
                'user_id' =>
                    $request->user()->id,

                'invoice_id' =>
                    $invoice->id,

                'payment_type' =>
                    'one_time',

                'gateway' =>
                    $validated['gateway'] ?? 'midtrans',

                'amount' =>
                    $invoice->total,

                'status' =>
                    'pending',
            ]);


            /*
            |--------------------------------------------------------------------------
            | Generate order ID unik
            |--------------------------------------------------------------------------
            */

            $orderId =
                'INV-' .
                $invoice->id .
                '-' .
                Str::random(8);


            /*
            |--------------------------------------------------------------------------
            | Buat transaksi Midtrans
            |--------------------------------------------------------------------------
            */

            $transaction = $midtrans->createTransaction(
                $orderId,
                (float) $invoice->total,
                [
                    'name' =>
                        $request->user()->name,

                    'email' =>
                        $request->user()->email,
                ],
                'Invoice ' . $invoice->invoice_number
            );


            /*
            |--------------------------------------------------------------------------
            | Simpan data transaksi Midtrans
            |--------------------------------------------------------------------------
            */

            $payment->update([
                'transaction_id' =>
                    $orderId,

                'payment_url' =>
                    $transaction->redirect_url,
            ]);


            /*
            |--------------------------------------------------------------------------
            | Update status pembayaran invoice
            |--------------------------------------------------------------------------
            */

            $invoice->update([
                'payment_type' =>
                    'one_time',

                'payment_status' =>
                    'pending',

                'payment_gateway' =>
                    'midtrans',
            ]);


            /*
            |--------------------------------------------------------------------------
            | Return data
            |--------------------------------------------------------------------------
            */

            return [
                'payment' =>
                    $payment->fresh(),

                'snap_token' =>
                    $transaction->token,

                'redirect_url' =>
                    $transaction->redirect_url,
            ];
        });


        /*
        |--------------------------------------------------------------------------
        | Response
        |--------------------------------------------------------------------------
        */

        return response()->json([
            'message' =>
                'Invoice payment created successfully.',

            'data' =>
                $result,
        ], 201);
    }


    /**
     * Menampilkan semua payment pada invoice.
     */
    public function index(
        Request $request,
        Invoice $invoice
    ): JsonResponse {

        /*
        |--------------------------------------------------------------------------
        | Cek kepemilikan invoice
        |--------------------------------------------------------------------------
        */

        if ($invoice->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Invoice not found.',
            ], 404);
        }


        /*
        |--------------------------------------------------------------------------
        | Ambil payment invoice
        |--------------------------------------------------------------------------
        */

        $payments = $invoice
            ->payments()
            ->latest()
            ->get();


        return response()->json([
            'data' => $payments,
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

        /*
        |--------------------------------------------------------------------------
        | Cek kepemilikan invoice
        |--------------------------------------------------------------------------
        */

        if ($invoice->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Invoice not found.',
            ], 404);
        }


        /*
        |--------------------------------------------------------------------------
        | Pastikan payment milik invoice
        |--------------------------------------------------------------------------
        */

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