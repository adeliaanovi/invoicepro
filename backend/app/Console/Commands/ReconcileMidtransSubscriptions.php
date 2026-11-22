<?php

namespace App\Console\Commands;

use App\Http\Controllers\Api\MidtransCallbackController;
use App\Models\Payment;
use App\Services\MidtransService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Midtrans\Transaction;
use Throwable;

class ReconcileMidtransSubscriptions extends Command
{
    protected $signature = 'app:reconcile-midtrans-subscriptions
                            {--dry-run : Check transactions without updating data}
                            {--limit=50 : Maximum transactions per run}';

    protected $description =
        'Reconcile pending Midtrans subscription payments';

    public function handle(
        MidtransService $midtransService,
        MidtransCallbackController $callbackController
    ): int {
        // Initialize Midtrans SDK configuration.
        new MidtransService();

        $limit = max(1, min((int) $this->option('limit'), 200));

        $payments = Payment::query()
            ->where('gateway', 'midtrans')
            ->where('payment_type', 'one_time')
            ->whereNotNull('subscription_id')
            ->whereNull('invoice_id')
            ->where('status', 'pending')
            ->whereNotNull('transaction_id')
            ->orderBy('id')
            ->limit($limit)
            ->get();

        if ($payments->isEmpty()) {
            $this->info('No pending Midtrans subscription payments found.');

            return self::SUCCESS;
        }

        $checked = 0;
        $recovered = 0;
        $stillPending = 0;
        $failed = 0;

        foreach ($payments as $payment) {
            try {
                $status = Transaction::status($payment->transaction_id);

                // Verify transaction identity and amount before processing.
                if (
                    (string) ($status->order_id ?? '') !==
                    (string) $payment->transaction_id
                ) {
                    throw new \RuntimeException('Midtrans order ID mismatch.');
                }

                if (
                    number_format((float) ($status->gross_amount ?? 0), 2, '.', '') !==
                    number_format((float) $payment->amount, 2, '.', '')
                ) {
                    throw new \RuntimeException('Midtrans amount mismatch.');
                }

                $transactionStatus = (string) ($status->transaction_status ?? '');

                if ($this->option('dry-run')) {
                    $this->line(
                        "Payment {$payment->id}: {$transactionStatus} (dry run)"
                    );

                    $checked++;
                    continue;
                }

                // Only pass supported Midtrans statuses to the existing callback.
                if (!in_array($transactionStatus, [
                    'settlement',
                    'capture',
                    'pending',
                    'expire',
                    'cancel',
                    'deny',
                    'failure',
                ], true)) {
                    $this->warn(
                        "Payment {$payment->id}: unsupported status {$transactionStatus}"
                    );

                    $checked++;
                    continue;
                }

                // Re-create a signed notification and reuse the existing
                // callback logic instead of duplicating payment processing.
                $payload = [
                    'order_id' => $status->order_id,
                    'status_code' => $status->status_code,
                    'gross_amount' => $status->gross_amount,
                    'transaction_status' => $transactionStatus,
                    'signature_key' => hash(
                        'sha512',
                        $status->order_id .
                        $status->status_code .
                        $status->gross_amount .
                        config('midtrans.server_key')
                    ),
                    'payment_type' => $status->payment_type ?? null,
                    'fraud_status' => $status->fraud_status ?? null,
                    'transaction_time' => $status->transaction_time ?? null,
                    'settlement_time' => $status->settlement_time ?? null,
                ];

                $request = Request::create(
                    '/api/midtrans/callback',
                    'POST',
                    [],
                    [],
                    [],
                    ['CONTENT_TYPE' => 'application/json'],
                    json_encode($payload)
                );

                $response = $callbackController->callback($request);

                if ($response->getStatusCode() >= 400) {
                    throw new \RuntimeException(
                        'Callback processing returned HTTP ' .
                        $response->getStatusCode()
                    );
                }

                $payment->refresh();

                if ($payment->isSuccessful()) {
                    $recovered++;
                    $this->info("Payment {$payment->id}: recovered.");
                } elseif ($payment->status === 'pending') {
                    $stillPending++;
                    $this->line("Payment {$payment->id}: still pending.");
                }

                $checked++;
            } catch (Throwable $e) {
                $failed++;

                Log::error('Midtrans subscription reconciliation failed.', [
                    'payment_id' => $payment->id,
                    'transaction_id' => $payment->transaction_id,
                    'exception_class' => get_class($e),
                    'message' => $e->getMessage(),
                ]);

                $this->error(
                    "Payment {$payment->id}: reconciliation failed. Check laravel.log."
                );
            }
        }

        $this->newLine();
        $this->info("Checked: {$checked}");
        $this->info("Recovered: {$recovered}");
        $this->info("Still pending: {$stillPending}");
        $this->info("Failed: {$failed}");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
