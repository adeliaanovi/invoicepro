<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Services\MidtransService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SubscriptionPaymentController extends Controller
{
    /**
     * Checkout subscription melalui Midtrans.
     */
    public function checkout(
        Request $request,
        MidtransService $midtrans
    ): JsonResponse {

        /*
        |--------------------------------------------------------------------------
        | Validasi plan
        |--------------------------------------------------------------------------
        */

        $validated = $request->validate([
            'plan_id' => [
                'required',
                'integer',
                'exists:plans,id',
            ],
        ]);


        /*
        |--------------------------------------------------------------------------
        | User yang sedang login
        |--------------------------------------------------------------------------
        */

        $user = $request->user();


        /*
        |--------------------------------------------------------------------------
        | Cari plan aktif
        |--------------------------------------------------------------------------
        */

        $plan = Plan::where('id', $validated['plan_id'])
            ->where('is_active', true)
            ->first();

        if (!$plan) {
            return response()->json([
                'message' => 'Plan not found or inactive.',
            ], 404);
        }


        /*
        |--------------------------------------------------------------------------
        | Free plan tidak membutuhkan pembayaran
        |--------------------------------------------------------------------------
        */

        if ((float) $plan->price <= 0) {
            return response()->json([
                'message' => 'Free plan does not require payment.',
            ], 422);
        }


        /*
        |--------------------------------------------------------------------------
        | Cegah subscription payment pending ganda
        |--------------------------------------------------------------------------
        |
        | PENTING:
        | Hanya cek payment yang memiliki subscription_id.
        |
        | Payment invoice tidak akan ikut terblokir.
        |
        */

        $pendingPayment = Payment::where(
    'user_id',
    $user->id
)
    ->whereNotNull('subscription_id')
    ->where(
        'status',
        'pending'
    )
    ->latest()
    ->first();


        if ($pendingPayment) {

            return response()->json([
                'message' =>
                    'You already have a pending subscription payment.',

                'data' => [
                    'payment' =>
                        $pendingPayment,

                    'payment_url' =>
                        $pendingPayment->payment_url,
                ],
            ], 422);
        }


        /*
        |--------------------------------------------------------------------------
        | Cek subscription aktif user
        |--------------------------------------------------------------------------
        */

        $activeSubscription = $user
            ->subscriptions()
            ->where('status', 'active')
            ->where(function ($query) {
                $query
                    ->whereNull('ends_at')
                    ->orWhere('ends_at', '>', now());
            })
            ->with('plan')
            ->latest()
            ->first();


        /*
        |--------------------------------------------------------------------------
        | Cegah pembelian plan yang sama
        |--------------------------------------------------------------------------
        */

        if (
            $activeSubscription &&
            $activeSubscription->plan_id === $plan->id
        ) {

            return response()->json([
                'message' =>
                    'You are already subscribed to this plan.',
            ], 422);
        }


        /*
        |--------------------------------------------------------------------------
        | Buat subscription + payment
        |--------------------------------------------------------------------------
        */

        $result = DB::transaction(function () use (
            $user,
            $plan,
            $midtrans
        ) {

            /*
            |--------------------------------------------------------------------------
            | Buat subscription sementara
            |--------------------------------------------------------------------------
            */

            $subscription = Subscription::create([
                'user_id' =>
                    $user->id,

                'plan_id' =>
                    $plan->id,

                'status' =>
                    'pending',

                'starts_at' =>
                    now(),

                'ends_at' =>
                    null,
            ]);


            /*
            |--------------------------------------------------------------------------
            | Buat payment record
            |--------------------------------------------------------------------------
            */

            $payment = Payment::create([
                'user_id' =>
                    $user->id,

                'subscription_id' =>
                    $subscription->id,

                'payment_type' =>
                    'one_time',

                'gateway' =>
                    'midtrans',

                'amount' =>
                    $plan->price,

                'status' =>
                    'pending',
            ]);


            /*
            |--------------------------------------------------------------------------
            | Generate order ID unik
            |--------------------------------------------------------------------------
            */

            $orderId =
                'SUB-' .
                $payment->id .
                '-' .
                Str::random(8);


            /*
            |--------------------------------------------------------------------------
            | Create Midtrans transaction
            |--------------------------------------------------------------------------
            */

            $transaction = $midtrans->createTransaction(
                $orderId,
                (float) $plan->price,
                [
                    'name' =>
                        $user->name,

                    'email' =>
                        $user->email,
                ],
                'Subscription ' . $plan->name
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
            | Return hasil checkout
            |--------------------------------------------------------------------------
            */

            return [
                'subscription' =>
                    $subscription->fresh('plan'),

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
                'Checkout created successfully.',

            'data' =>
                $result,
        ], 201);
    }
}