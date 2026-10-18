<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class MidtransCallbackController extends Controller
{
    public function callback(Request $request): JsonResponse
    {
        /*
        |--------------------------------------------------------------------------
        | Ambil notification dari Midtrans
        |--------------------------------------------------------------------------
        */

        $notification = json_decode($request->getContent());

        if (!$notification) {
            return response()->json([
                'message' => 'Invalid notification',
            ], 400);
        }


        /*
        |--------------------------------------------------------------------------
        | Validasi field wajib
        |--------------------------------------------------------------------------
        */

        $requiredFields = [
            'order_id',
            'status_code',
            'gross_amount',
            'signature_key',
            'transaction_status',
        ];

        foreach ($requiredFields as $field) {

            if (!isset($notification->{$field})) {

                return response()->json([
                    'message' => 'Invalid notification.',
                    'missing_field' => $field,
                ], 400);
            }
        }


        /*
        |--------------------------------------------------------------------------
        | Verifikasi signature Midtrans
        |--------------------------------------------------------------------------
        */

        $serverKey = config('midtrans.server_key');

        $signatureKey = hash(
            'sha512',
            $notification->order_id .
            $notification->status_code .
            $notification->gross_amount .
            $serverKey
        );


        if (!hash_equals(
            $signatureKey,
            $notification->signature_key
        )) {

            Log::warning(
                'Midtrans invalid signature',
                [
                    'order_id' => $notification->order_id,
                ]
            );

            return response()->json([
                'message' => 'Invalid signature',
            ], 403);
        }


        /*
        |--------------------------------------------------------------------------
        | Data transaksi
        |--------------------------------------------------------------------------
        */

        $orderId = $notification->order_id;

        $transactionStatus =
            $notification->transaction_status;


        /*
        |--------------------------------------------------------------------------
        | Cari payment
        |--------------------------------------------------------------------------
        */

        $payment = Payment::with([
            'subscription',
            'invoice',
        ])
            ->where(
                'transaction_id',
                $orderId
            )
            ->first();


        if (!$payment) {

            Log::warning(
                'Payment not found',
                [
                    'order_id' => $orderId,
                ]
            );

            return response()->json([
                'message' => 'Payment not found',
            ], 404);
        }


        /*
        |--------------------------------------------------------------------------
        | Cek nominal
        |--------------------------------------------------------------------------
        */

        if (
            number_format(
                (float) $payment->amount,
                2,
                '.',
                ''
            )
            !==
            number_format(
                (float) $notification->gross_amount,
                2,
                '.',
                ''
            )
        ) {

            Log::warning(
                'Midtrans amount mismatch',
                [
                    'order_id' =>
                        $orderId,

                    'database_amount' =>
                        $payment->amount,

                    'notification_amount' =>
                        $notification->gross_amount,
                ]
            );

            return response()->json([
                'message' => 'Payment amount mismatch',
            ], 422);
        }


        /*
        |--------------------------------------------------------------------------
        | Hindari callback double
        |--------------------------------------------------------------------------
        */

        if (
            in_array(
                $payment->status,
                [
                    'settlement',
                    'expired',
                    'cancelled',
                ],
                true
            )
        ) {

            return response()->json([
                'message' => 'Already processed',
            ]);
        }


        /*
        |--------------------------------------------------------------------------
        | Proses transaksi
        |--------------------------------------------------------------------------
        */

        DB::transaction(function () use (
            $payment,
            $transactionStatus
        ) {

            /*
            |--------------------------------------------------------------------------
            | SUCCESS
            |--------------------------------------------------------------------------
            */

            if (
                in_array(
                    $transactionStatus,
                    [
                        'capture',
                        'settlement',
                    ],
                    true
                )
            ) {

                /*
                | Update Payment
                */

                $payment->update([
                    'status' => 'settlement',
                    'paid_at' => now(),
                ]);


                /*
                |--------------------------------------------------------------------------
                | Subscription Payment
                |--------------------------------------------------------------------------
                */

                if ($payment->subscription_id) {

                    $subscription =
                        $payment->subscription;


                    if ($subscription) {

                        /*
                        | Nonaktifkan subscription lama
                        */

                        Subscription::where(
                            'user_id',
                            $payment->user_id
                        )
                            ->where(
                                'id',
                                '!=',
                                $subscription->id
                            )
                            ->where(
                                'status',
                                'active'
                            )
                            ->update([
                                'status' => 'cancelled',
                                'ends_at' => now(),
                            ]);


                        /*
                        | Aktifkan subscription baru
                        */

                        $subscription->update([
                            'status' => 'active',
                            'starts_at' => now(),
                            'ends_at' => now()->addMonth(),
                        ]);
                    }
                }


                /*
                |--------------------------------------------------------------------------
                | Invoice Payment
                |--------------------------------------------------------------------------
                */

                if ($payment->invoice_id) {

                    $invoice =
                        $payment->invoice;


                    if ($invoice) {

                        $invoice->update([
                            'payment_status' => 'paid',
                            'status' => 'paid',
                        ]);
                    }
                }
            }


            /*
            |--------------------------------------------------------------------------
            | PENDING
            |--------------------------------------------------------------------------
            */

            elseif (
                $transactionStatus === 'pending'
            ) {

                $payment->update([
                    'status' => 'pending',
                ]);
            }


            /*
            |--------------------------------------------------------------------------
            | EXPIRED
            |--------------------------------------------------------------------------
            */

            elseif (
                $transactionStatus === 'expire'
            ) {

                $payment->update([
                    'status' => 'expired',
                ]);


                if ($payment->subscription) {

                    $payment->subscription->update([
                        'status' => 'expired',
                    ]);
                }


                if ($payment->invoice) {

                    $payment->invoice->update([
                        'payment_status' => 'expired',
                        'status' => 'overdue',
                    ]);
                }
            }


            /*
            |--------------------------------------------------------------------------
            | CANCEL
            |--------------------------------------------------------------------------
            */

            elseif (
                $transactionStatus === 'cancel'
            ) {

                $payment->update([
                    'status' => 'cancelled',
                ]);


                if ($payment->subscription) {

                    $payment->subscription->update([
                        'status' => 'cancelled',
                    ]);
                }


                if ($payment->invoice) {

                    $payment->invoice->update([
                        'payment_status' => 'cancelled',
                        'status' => 'cancelled',
                    ]);
                }
            }


            /*
            |--------------------------------------------------------------------------
            | DENY
            |--------------------------------------------------------------------------
            */

            elseif (
                $transactionStatus === 'deny'
            ) {

                $payment->update([
                    'status' => 'cancelled',
                ]);


                if ($payment->subscription) {

                    $payment->subscription->update([
                        'status' => 'cancelled',
                    ]);
                }


                if ($payment->invoice) {

                    $payment->invoice->update([
                        'payment_status' => 'cancelled',
                        'status' => 'cancelled',
                    ]);
                }
            }


            /*
            |--------------------------------------------------------------------------
            | FAILURE
            |--------------------------------------------------------------------------
            */

            elseif (
                $transactionStatus === 'failure'
            ) {

                $payment->update([
                    'status' => 'cancelled',
                ]);


                if ($payment->subscription) {

                    $payment->subscription->update([
                        'status' => 'cancelled',
                    ]);
                }


                if ($payment->invoice) {

                    $payment->invoice->update([
                        'payment_status' => 'cancelled',
                        'status' => 'cancelled',
                    ]);
                }
            }


            /*
            |--------------------------------------------------------------------------
            | Logging
            |--------------------------------------------------------------------------
            */

            Log::info(
                'Midtrans callback processed',
                [
                    'order_id' =>
                        $payment->transaction_id,

                    'status' =>
                        $transactionStatus,
                ]
            );
        });


        return response()->json([
            'message' => 'Callback processed',
        ]);
    }
}