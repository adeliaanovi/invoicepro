<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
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
        $notification = json_decode($request->getContent());

        if (!$notification) {
            return response()->json(['message' => 'Invalid notification'], 400);
        }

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
                ], 400);
            }
        }

        $serverKey = config('midtrans.server_key');

        if (!$serverKey) {
            Log::error('Midtrans server key is not configured.');
            return response()->json(['message' => 'Midtrans server key is not configured.'], 500);
        }

        $expectedSignature = hash(
            'sha512',
            $notification->order_id .
            $notification->status_code .
            $notification->gross_amount .
            $serverKey
        );

        if (!hash_equals($expectedSignature, (string) $notification->signature_key)) {
            Log::warning('Midtrans invalid signature', [
                'order_id' => $notification->order_id,
            ]);

            return response()->json(['message' => 'Invalid signature'], 403);
        }

        $orderId = (string) $notification->order_id;
        $transactionStatus = (string) $notification->transaction_status;

        // Midtrans synthetic URL test; not a real payment.
        if (str_starts_with($orderId, 'payment_notif_test_')) {
            return response()->json([
                'message' => 'Midtrans notification URL is reachable',
            ], 200);
        }

        $supportedStatuses = [
            'capture',
            'settlement',
            'pending',
            'expire',
            'cancel',
            'deny',
            'failure',
        ];

        if (!in_array($transactionStatus, $supportedStatuses, true)) {
            Log::warning('Unsupported Midtrans transaction status', [
                'order_id' => $orderId,
                'status' => $transactionStatus,
            ]);

            // Acknowledge valid but unsupported notifications.
            return response()->json(['message' => 'Notification acknowledged'], 200);
        }

        $payment = Payment::where('transaction_id', $orderId)->first();

        if (!$payment) {
            Log::warning('Midtrans payment not found', ['order_id' => $orderId]);

            // Do not acknowledge: the payment may be created shortly
            // or the order ID may indicate a configuration problem.
            return response()->json(['message' => 'Payment not found'], 404);
        }

        if (
            number_format((float) $payment->amount, 2, '.', '') !==
            number_format((float) $notification->gross_amount, 2, '.', '')
        ) {
            Log::warning('Midtrans amount mismatch', [
                'order_id' => $orderId,
                'payment_id' => $payment->id,
            ]);

            return response()->json(['message' => 'Payment amount mismatch'], 422);
        }

        $result = DB::transaction(function () use (
            $payment,
            $notification,
            $transactionStatus
        ) {
            // Lock payment first to serialize notifications for this order.
            $lockedPayment = Payment::whereKey($payment->id)
                ->lockForUpdate()
                ->first();

            if (!$lockedPayment) {
                return 'payment_missing';
            }

            $invoice = null;
            $subscription = null;

            if ($lockedPayment->invoice_id && $lockedPayment->subscription_id) {
                Log::error('Payment has both invoice and subscription references', [
                    'payment_id' => $lockedPayment->id,
                ]);

                return 'invalid_payment_relation';
            }

            if ($lockedPayment->invoice_id) {
                $invoice = Invoice::whereKey($lockedPayment->invoice_id)
                    ->lockForUpdate()
                    ->first();

                if (!$invoice) {
                    return 'invoice_missing';
                }
            }

            if ($lockedPayment->subscription_id) {
               $subscription = Subscription::whereKey($lockedPayment->subscription_id)
    ->lockForUpdate()
    ->first();

if (!$subscription) {
    Log::error('Subscription not found', [
        'payment_id' => $lockedPayment->id,
        'subscription_id' => $lockedPayment->subscription_id,
    ]);

    return 'subscription_missing';
}

if ((int) $subscription->user_id !== (int) $lockedPayment->user_id) {
    Log::warning('Subscription ownership mismatch', [
        'payment_id' => $lockedPayment->id,
        'subscription_id' => $subscription->id,
    ]);

    return 'tenant_mismatch';
}

                $subscription->loadMissing('plan');

                if (!$subscription->plan) {
                    Log::error('Subscription plan not found', [
                        'subscription_id' => $subscription->id,
                    ]);

                    return 'plan_missing';
                }
            }

            $paymentWasSuccessful = in_array(
                $lockedPayment->status,
                ['settlement', 'capture'],
                true
            );

            $paymentMethod = $notification->payment_type
                ?? $lockedPayment->payment_method;

            /*
             * SUCCESS
             *
             * A repeated Settlement can repair a subscription that was
             * not activated earlier. Existing active dates are preserved.
             */
            $isSuccess = $transactionStatus === 'settlement';

            if ($transactionStatus === 'capture') {
                $fraudStatus = $notification->fraud_status ?? 'accept';

                if ($fraudStatus === 'challenge') {
                    if (!$paymentWasSuccessful) {
                        $lockedPayment->update([
                            'status' => 'pending',
                            'payment_method' => $paymentMethod,
                        ]);
                    }

                    return 'challenge';
                }

                $isSuccess = $fraudStatus === 'accept';
            }
// Do not process a duplicate success notification again
// when the payment and its related resource are already consistent.
$resourceAlreadyProcessed = $subscription
    ? (
        $subscription->status === 'active'
        && $subscription->starts_at
        && $subscription->ends_at
    )
    : true;

if ($isSuccess && $paymentWasSuccessful && $resourceAlreadyProcessed) {
    return 'already_settled';
}
            if ($isSuccess) {
               $settlementTime = $notification->settlement_time
    ?? $notification->transaction_time
    ?? null;

$paidAt = $settlementTime
    ? \Carbon\Carbon::parse($settlementTime, 'Asia/Jakarta')->utc()
    : ($lockedPayment->paid_at ?? now());

                $lockedPayment->update([
                    'status' => 'settlement',
                    'paid_at' => $paidAt,
                    'payment_method' => $paymentMethod,
                ]);

                if ($subscription) {
                    // Preserve dates if already active and properly configured.
                    $alreadyActive = $subscription->status === 'active'
                        && $subscription->starts_at
                        && $subscription->ends_at;

                    if (!$alreadyActive) {
                        $startsAt = $paidAt->copy();

                        $endsAt = match ($subscription->plan->billing_cycle) {
                            'yearly' => $startsAt->copy()->addYear(),
                            default => $startsAt->copy()->addMonth(),
                        };

                        $subscription->update([
                            'status' => 'active',
                            'starts_at' => $startsAt,
                            'ends_at' => $endsAt,
                        ]);
                    }

                    // Cancel other active subscriptions for this user.
                    Subscription::where('user_id', $lockedPayment->user_id)
                        ->where('id', '!=', $subscription->id)
                        ->where('status', 'active')
                        ->update([
                            'status' => 'cancelled',
                            'ends_at' => now(),
                        ]);
                }

                if ($invoice) {
                    $this->syncInvoicePaymentStatus($invoice);
                }

                Log::info('Midtrans payment settled successfully', [
                    'order_id' => $lockedPayment->transaction_id,
                    'payment_id' => $lockedPayment->id,
                    'subscription_id' => $lockedPayment->subscription_id,
                    'recovered_existing_payment' => $paymentWasSuccessful,
                ]);

                return 'settlement';
            }

            // Never downgrade an already successful payment.
            if ($paymentWasSuccessful) {
                return 'already_settled';
            }

            if ($transactionStatus === 'pending') {
                $lockedPayment->update([
                    'status' => 'pending',
                    'payment_method' => $paymentMethod,
                ]);

                return 'pending';
            }

            $newStatus = match ($transactionStatus) {
                'expire' => 'expired',
                'cancel' => 'cancelled',
                'deny', 'failure', 'capture' => 'failed',
                default => null,
            };

            if ($newStatus) {
                $lockedPayment->update([
                    'status' => $newStatus,
                    'payment_method' => $paymentMethod,
                ]);

                if ($subscription) {
                    $subscription->update([
                        'status' => $newStatus === 'expired'
                            ? 'expired'
                            : 'cancelled',
                    ]);
                }

                if ($invoice) {
                    $this->syncInvoicePaymentStatus($invoice);
                }
            }

            return $newStatus ?? 'ignored';
        });

        if (in_array($result, [
            'subscription_missing',
            'plan_missing',
            'invoice_missing',
            'invalid_payment_relation',
            'payment_missing',
        ], true)) {
            return response()->json([
                'message' => 'Payment could not be processed',
                'reason' => $result,
            ], 500);
        }

       return response()->json([
    'message' => match ($result) {
        'already_settled' => 'Already processed or unsupported status',
        'settlement',
        'pending',
        'expired',
        'cancelled',
        'failed',
        'challenge',
        'ignored',
        'tenant_mismatch' => 'Callback processed',
        default => 'Callback processed',
    },
], 200);
    }

    /**
     * Recalculate invoice payment status from successful payments.
     */
    private function syncInvoicePaymentStatus(Invoice $invoice): void
    {
        $totalPaid = (float) $invoice->payments()
            ->whereIn('status', ['settlement', 'capture'])
            ->sum('amount');

        $total = (float) $invoice->total;

        $paymentStatus = $totalPaid >= $total
            ? 'paid'
            : ($totalPaid > 0 ? 'partially_paid' : 'unpaid');

        $invoice->update([
            'amount_paid' => $totalPaid,
            'payment_status' => $paymentStatus,
        ]);
    }
}
