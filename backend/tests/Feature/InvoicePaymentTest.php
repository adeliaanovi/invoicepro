<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\InvoiceReminder;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoicePaymentTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private User $otherUser;
    private Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->otherUser = User::factory()->create();

        $this->customer = Customer::create([
            'user_id' => $this->user->id,
            'name'    => 'PT Mitra Usaha',
            'email'   => 'finance@mitrausaha.com',
            'phone'   => '08123456789',
        ]);
    }

    private function createInvoice(array $attrs = []): Invoice
    {
        return Invoice::create(array_merge([
            'user_id'        => $this->user->id,
            'customer_id'    => $this->customer->id,
            'invoice_number' => 'INV-TEST-' . uniqid(),
            'issue_date'     => now()->toDateString(),
            'due_date'       => now()->addDays(30)->toDateString(),
            'subtotal'       => 1000000,
            'discount'       => 0,
            'tax'            => 0,
            'total'          => 1000000,
            'amount_paid'    => 0,
            'currency'       => 'IDR',
            'status'         => 'sent',
            'payment_type'   => 'one_time',
            'payment_status' => 'unpaid',
        ], $attrs));
    }

    // =========================================================
    // Document Status tetap TIDAK BERUBAH setelah pembayaran
    // =========================================================

    public function test_manual_payment_full_keeps_document_status_as_sent(): void
    {
        Sanctum::actingAs($this->user);

        $invoice = $this->createInvoice(['total' => 500000, 'status' => 'sent']);
        $this->assertGreaterThan(
    0,
    $invoice->reminders()->where('status', 'pending')->count(),
    'Invoice harus memiliki reminder pending sebelum pelunasan.'
);

        $response = $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 500000,
            'payment_method' => 'Bank Transfer',
            'paid_at'        => '2026-11-02 10:00:00',
            'notes'          => 'Transfer via BCA',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.payment.amount', '500000.00')
            ->assertJsonPath('data.payment.payment_method', 'Bank Transfer')
            ->assertJsonPath('data.payment.gateway', 'manual')
            ->assertJsonPath('data.payment.status', 'settlement');

        $invoice->refresh();
        $this->assertEquals(500000, (float) $invoice->amount_paid);
        $this->assertEquals('paid', $invoice->payment_status);
        // Document Status HARUS TETAP 'sent' - TIDAK berubah menjadi 'paid'
        $this->assertEquals('sent', $invoice->status);
        $this->assertEquals(0, $invoice->balance_due);

    }

    public function test_manual_payment_partial_document_status_stays_sent(): void
    {
        Sanctum::actingAs($this->user);

       $invoice = $this->createInvoice(['total' => 1000000, 'status' => 'sent']);

$pendingReminderCount = $invoice->reminders()
    ->where('status', 'pending')
    ->count();

$this->assertGreaterThan(0, $pendingReminderCount);
        // Buat reminder pending untuk menguji bahwa cicilan tidak membatalkannya.

        $response = $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 400000,
            'payment_method' => 'Cash',
            'notes'          => 'DP Pertama',
        ]);

        $response->assertStatus(201);

        $invoice->refresh();
        $this->assertEquals(400000, (float) $invoice->amount_paid);
        $this->assertEquals('partially_paid', $invoice->payment_status);
        // Document Status tetap 'sent'
        $this->assertEquals('sent', $invoice->status);
        $this->assertEquals(600000, $invoice->balance_due);
       $this->assertSame(
    $pendingReminderCount,
    $invoice->reminders()->where('status', 'pending')->count(),
    'Semua reminder pending harus tetap ada setelah pembayaran parsial.'
);
    }

    public function test_multiple_partial_payments_until_fully_paid_document_stays_sent(): void
    {
        Sanctum::actingAs($this->user);

        $invoice = $this->createInvoice(['total' => 1000000, 'status' => 'sent']);

        // Cicilan 1: 300.000
        $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 300000,
            'payment_method' => 'Cash',
        ])->assertStatus(201);

        $invoice->refresh();
        $this->assertEquals(300000, (float) $invoice->amount_paid);
        $this->assertEquals('partially_paid', $invoice->payment_status);
        $this->assertEquals('sent', $invoice->status);
        $this->assertEquals(700000, $invoice->balance_due);

        // Cicilan 2: 700.000 (Pelunasan)
        $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 700000,
            'payment_method' => 'Bank Transfer',
        ])->assertStatus(201);

        $invoice->refresh();
        $this->assertEquals(1000000, (float) $invoice->amount_paid);
        $this->assertEquals('paid', $invoice->payment_status);
        // Document Status TETAP 'sent' walau sudah lunas
        $this->assertEquals('sent', $invoice->status);
        $this->assertEquals(0, $invoice->balance_due);
    }

    // =========================================================
    // Invoice Draft tidak boleh menerima pembayaran
    // =========================================================

    public function test_draft_invoice_cannot_receive_payment(): void
    {
        Sanctum::actingAs($this->user);

        $invoice = $this->createInvoice(['status' => 'draft', 'total' => 500000]);

        $response = $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 500000,
            'payment_method' => 'Cash',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrorFor('amount');

        $invoice->refresh();
        $this->assertEquals(0, (float) $invoice->amount_paid);
        $this->assertEquals('draft', $invoice->status);
    }

    // =========================================================
    // Invoice Cancelled tidak boleh menerima pembayaran
    // =========================================================

    public function test_payment_on_cancelled_invoice_is_rejected(): void
    {
        Sanctum::actingAs($this->user);

        $invoice = $this->createInvoice(['status' => 'cancelled', 'total' => 500000]);

        $response = $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 500000,
            'payment_method' => 'Cash',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrorFor('amount');

        $invoice->refresh();
        $this->assertEquals(0, (float) $invoice->amount_paid);
    }

    // =========================================================
    // Validasi nominal
    // =========================================================

    public function test_payment_exceeding_remaining_balance_is_rejected(): void
    {
        Sanctum::actingAs($this->user);

        $invoice = $this->createInvoice(['total' => 500000]);

        $response = $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 600000,
            'payment_method' => 'Cash',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrorFor('amount');
    }

    // =========================================================
    // Payment History API
    // =========================================================

    public function test_payment_history_returns_records_and_summary(): void
    {
        Sanctum::actingAs($this->user);

        $invoice = $this->createInvoice(['total' => 1000000]);

        Payment::create([
            'user_id'        => $this->user->id,
            'invoice_id'     => $invoice->id,
            'payment_type'   => 'one_time',
            'gateway'        => 'manual',
            'payment_method' => 'Cash',
            'transaction_id' => 'MAN-TEST-001',
            'amount'         => 400000,
            'status'         => 'settlement',
            'paid_at'        => now(),
            'notes'          => 'Pembayaran tahap 1',
        ]);

        $response = $this->getJson("/api/invoices/{$invoice->id}/payments");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'invoice_id',
                        'amount',
                        'gateway',
                        'payment_method',
                        'transaction_id',
                        'status',
                        'notes',
                    ],
                ],
                'summary' => [
                    'total',
                    'amount_paid',
                    'balance_due',
                    'payment_status',
                ],
            ]);

        $this->assertEquals(400000, $response->json('summary.amount_paid'));
        $this->assertEquals(600000, $response->json('summary.balance_due'));
    }

    // =========================================================
    // Midtrans callback: Document Status tidak berubah
    // =========================================================

    public function test_midtrans_webhook_expire_does_not_cancel_invoice_document(): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        $invoice = $this->createInvoice([
            'total'          => 500000,
            'status'         => 'sent',
            'payment_status' => 'unpaid',
        ]);

        $orderId     = 'INV-ORD-' . $invoice->id . '-' . time();
        $grossAmount = '500000.00';
        $statusCode  = '200';

        $payment = Payment::create([
            'user_id'        => $this->user->id,
            'invoice_id'     => $invoice->id,
            'payment_type'   => 'one_time',
            'gateway'        => 'midtrans',
            'payment_method' => 'midtrans',
            'transaction_id' => $orderId,
            'amount'         => 500000,
            'status'         => 'pending',
        ]);

        $signature = hash('sha512', $orderId . $statusCode . $grossAmount . 'test-server-key');

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'expire',
        ]);

        $response->assertStatus(200);

        $invoice->refresh();
        $this->assertNotEquals('cancelled', $invoice->status);
        $this->assertEquals('sent', $invoice->status);
        $this->assertEquals('unpaid', $invoice->payment_status);

        $payment->refresh();
        $this->assertEquals('expired', $payment->status);
    }

    public function test_midtrans_settlement_sets_payment_status_paid_but_document_stays_sent(): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        $invoice = $this->createInvoice([
            'total'          => 500000,
            'status'         => 'sent',
            'payment_status' => 'unpaid',
        ]);

        $orderId     = 'INV-SETTLE-' . $invoice->id . '-' . time();
        $grossAmount = '500000.00';
        $statusCode  = '200';

        Payment::create([
            'user_id'        => $this->user->id,
            'invoice_id'     => $invoice->id,
            'payment_type'   => 'one_time',
            'gateway'        => 'midtrans',
            'payment_method' => 'midtrans',
            'transaction_id' => $orderId,
            'amount'         => 500000,
            'status'         => 'pending',
        ]);

        $signature = hash('sha512', $orderId . $statusCode . $grossAmount . 'test-server-key');

        $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'settlement',
        ])->assertStatus(200);

        $invoice->refresh();
        // Payment Status → paid
        $this->assertEquals('paid', $invoice->payment_status);
        // Document Status → TETAP 'sent'
        $this->assertEquals('sent', $invoice->status);
    }


    // =========================================================
    // Midtrans callback: idempotency dan pemetaan status
    // =========================================================

    public function test_midtrans_settlement_callback_twice_does_not_duplicate_payment(): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        $invoice = $this->createInvoice([
            'total' => 500000,
            'status' => 'sent',
            'payment_status' => 'unpaid',
        ]);

        $orderId = 'INV-DUP-' . $invoice->id . '-' . time();
        $grossAmount = '500000.00';
        $statusCode = '200';

        $payment = Payment::create([
            'user_id' => $this->user->id,
            'invoice_id' => $invoice->id,
            'payment_type' => 'one_time',
            'gateway' => 'midtrans',
            'payment_method' => 'midtrans',
            'transaction_id' => $orderId,
            'amount' => 500000,
            'status' => 'pending',
        ]);

        $payload = [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash(
                'sha512',
                $orderId . $statusCode . $grossAmount . 'test-server-key'
            ),
            'transaction_status' => 'settlement',
        ];

        $this->postJson('/api/midtrans/callback', $payload)
            ->assertStatus(200);

        $this->postJson('/api/midtrans/callback', $payload)
            ->assertStatus(200);

        $payment->refresh();
        $invoice->refresh();

        $this->assertEquals('settlement', $payment->status);
        $this->assertEquals(500000, (float) $invoice->amount_paid);
        $this->assertEquals('paid', $invoice->payment_status);
        $this->assertEquals('sent', $invoice->status);

        $this->assertEquals(
            1,
            $invoice->payments()
                ->where('status', 'settlement')
                ->count()
        );
    }

    public function test_midtrans_deny_marks_payment_failed(): void
    {
        $this->assertMidtransFailureStatus('deny');
    }

    public function test_midtrans_failure_marks_payment_failed(): void
    {
        $this->assertMidtransFailureStatus('failure');
    }

    public function test_midtrans_failed_callback_preserves_document_status(): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        $invoice = $this->createInvoice([
            'total' => 500000,
            'status' => 'sent',
            'payment_status' => 'unpaid',
        ]);

        $orderId = 'INV-FAIL-' . $invoice->id . '-' . time();
        $grossAmount = '500000.00';
        $statusCode = '200';

        Payment::create([
            'user_id' => $this->user->id,
            'invoice_id' => $invoice->id,
            'payment_type' => 'one_time',
            'gateway' => 'midtrans',
            'payment_method' => 'midtrans',
            'transaction_id' => $orderId,
            'amount' => 500000,
            'status' => 'pending',
        ]);

        $signature = hash(
            'sha512',
            $orderId . $statusCode . $grossAmount . 'test-server-key'
        );

        $this->postJson('/api/midtrans/callback', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => $signature,
            'transaction_status' => 'failure',
        ])->assertStatus(200);

        $invoice->refresh();

        $this->assertEquals('sent', $invoice->status);
        $this->assertEquals('unpaid', $invoice->payment_status);
        $this->assertEquals(0, (float) $invoice->amount_paid);
    }

    private function assertMidtransFailureStatus(string $transactionStatus): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        $invoice = $this->createInvoice([
            'total' => 500000,
            'status' => 'sent',
            'payment_status' => 'unpaid',
        ]);

        $orderId = 'INV-FAIL-' . $transactionStatus . '-' . $invoice->id . '-' . time();
        $grossAmount = '500000.00';
        $statusCode = '200';

        $payment = Payment::create([
            'user_id' => $this->user->id,
            'invoice_id' => $invoice->id,
            'payment_type' => 'one_time',
            'gateway' => 'midtrans',
            'payment_method' => 'midtrans',
            'transaction_id' => $orderId,
            'amount' => 500000,
            'status' => 'pending',
        ]);

        $signature = hash(
            'sha512',
            $orderId . $statusCode . $grossAmount . 'test-server-key'
        );

        $this->postJson('/api/midtrans/callback', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => $signature,
            'transaction_status' => $transactionStatus,
        ])->assertStatus(200);

        $payment->refresh();

        $this->assertEquals('failed', $payment->status);

        $invoice->refresh();

        $this->assertEquals('sent', $invoice->status);
        $this->assertEquals('unpaid', $invoice->payment_status);
    }


    // =========================================================
    // Isolasi data
    // =========================================================

    public function test_data_isolation_cannot_access_or_pay_other_user_invoice(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);

        Sanctum::actingAs($this->otherUser);

        $this->getJson("/api/invoices/{$invoice->id}/payments")
            ->assertStatus(404);

        $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 500000,
            'payment_method' => 'Cash',
        ])->assertStatus(404);

        $invoice->refresh();
        $this->assertEquals(0, (float) $invoice->amount_paid);
    }

    // =========================================================
    // Pembayaran subscription tidak terpengaruh invoice
    // =========================================================

    public function test_invoice_payment_does_not_affect_subscription_payment(): void
    {
        $plan = Plan::create([
            'name'     => 'Pro Plan',
            'slug'     => 'pro',
            'price'    => 150000,
            'features' => ['unlimited_invoices'],
        ]);

        $subscription = Subscription::create([
            'user_id'   => $this->user->id,
            'plan_id'   => $plan->id,
            'status'    => 'active',
            'starts_at' => now(),
            'ends_at'   => now()->addMonth(),
        ]);

        $subPayment = Payment::create([
            'user_id'        => $this->user->id,
            'subscription_id'=> $subscription->id,
            'payment_type'   => 'subscription',
            'gateway'        => 'midtrans',
            'transaction_id' => 'SUB-TRX-1',
            'amount'         => 150000,
            'status'         => 'settlement',
            'paid_at'        => now(),
        ]);

        Sanctum::actingAs($this->user);

        $invoice = $this->createInvoice(['total' => 200000]);

        $this->postJson("/api/invoices/{$invoice->id}/payments/manual", [
            'amount'         => 200000,
            'payment_method' => 'Cash',
        ])->assertStatus(201);

        $subPayment->refresh();
        $subscription->refresh();

        $this->assertEquals('active', $subscription->status);
        $this->assertEquals('settlement', $subPayment->status);
        $this->assertEquals('subscription', $subPayment->payment_type);
        $this->assertNull($subPayment->invoice_id);
    }
}