<?php

namespace Tests\Feature;

use App\Mail\InvoicePaymentConfirmationMail;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Services\MidtransService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoiceOnlinePaymentTest extends TestCase
{
    use RefreshDatabase;

    private User     $user;
    private User     $otherUser;
    private Customer $customer;
    private Plan     $freePlan;
    private Plan     $proPlan;
    private string   $serverKey = 'test-invoice-server-key-12345';

    protected function setUp(): void
    {
        parent::setUp();
        config(['midtrans.server_key' => $this->serverKey]);
        $this->user      = User::factory()->create(['name' => 'Owner', 'email' => 'owner@test.com']);
        $this->otherUser = User::factory()->create(['name' => 'Other',  'email' => 'other@test.com']);
        $this->customer  = Customer::create(['user_id' => $this->user->id, 'name' => 'PT Mitra Sejati', 'email' => 'finance@mitrasejati.com']);
        $this->freePlan  = Plan::create(['name' => 'Free',       'slug' => 'free',       'price' => 0,     'features' => [],                                        'is_active' => true]);
        $this->proPlan   = Plan::create(['name' => 'Pro Monthly', 'slug' => 'pro-monthly', 'price' => 99000, 'features' => ['online_payment' => true, 'all_templates' => true], 'is_active' => true]);
    }

    private function createInvoice(array $attrs = []): Invoice
    {
        return Invoice::create(array_merge([
            'user_id' => $this->user->id, 'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TEST-' . uniqid(), 'issue_date' => '2026-11-01',
            'due_date' => '2026-11-30', 'subtotal' => 1000000, 'discount' => 0, 'tax' => 0,
            'total' => 1000000, 'amount_paid' => 0, 'currency' => 'IDR',
            'status' => 'sent', 'payment_status' => 'unpaid',
        ], $attrs));
    }

    private function activateProSub(): Subscription
    {
        return Subscription::create(['user_id' => $this->user->id, 'plan_id' => $this->proPlan->id, 'status' => 'active', 'starts_at' => now(), 'ends_at' => now()->addMonth()]);
    }

    private function activateFreeSub(): Subscription
    {
        return Subscription::create(['user_id' => $this->user->id, 'plan_id' => $this->freePlan->id, 'status' => 'active', 'starts_at' => now(), 'ends_at' => null]);
    }

    private function makePayment(Invoice $invoice, array $attrs = []): Payment
    {
        $oid = 'INV-' . $invoice->id . '-' . rand(1,999) . '-' . strtoupper(substr(md5(rand()), 0, 8));
        return Payment::create(array_merge([
            'user_id' => $this->user->id, 'invoice_id' => $invoice->id, 'subscription_id' => null,
            'payment_type' => 'one_time', 'payment_category' => 'invoice_online',
            'gateway' => 'midtrans', 'payment_method' => 'midtrans',
            'transaction_id' => $oid, 'public_token' => bin2hex(random_bytes(32)),
            'amount' => $invoice->total, 'status' => 'pending',
        ], $attrs));
    }

    private function sig(string $oid, string $sc, string $ga): string
    {
        return hash('sha512', $oid . $sc . $ga . $this->serverKey);
    }

    private function wb(array $p): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/midtrans/invoice-callback', $p);
    }

    // 1-Plan limits
    public function test_feature_check_free_plan(): void
    {
        $this->activateFreeSub(); Sanctum::actingAs($this->user);
        $this->getJson('/api/invoices/payment-link/feature-check')->assertStatus(200)->assertJsonPath('can_use_online_payment', false);
    }
    public function test_feature_check_pro_plan(): void
    {
        $this->activateProSub(); Sanctum::actingAs($this->user);
        $this->getJson('/api/invoices/payment-link/feature-check')->assertStatus(200)->assertJsonPath('can_use_online_payment', true);
    }

    // 2-Manual link
    public function test_create_manual_payment_link(): void
    {
        Sanctum::actingAs($this->user);
        $invoice = $this->createInvoice(['total' => 500000]);
        $this->postJson("/api/invoices/{$invoice->id}/payment-link/manual")->assertStatus(201)->assertJsonStructure(['data' => ['payment', 'payment_url', 'token']]);
        $p = Payment::where('invoice_id', $invoice->id)->first();
        $this->assertEquals('manual', $p->gateway);
    }
    public function test_manual_payment_link_preserves_recurring_payment_type(): void
{
    Sanctum::actingAs($this->user);

    $invoice = $this->createInvoice([
        'total' => 500000,
        'payment_type' => 'recurring',
    ]);

    $this->postJson("/api/invoices/{$invoice->id}/payment-link/manual")
        ->assertStatus(201);

    $invoice->refresh();

    $this->assertEquals(
        'recurring',
        $invoice->payment_type,
        'Membuat manual payment link tidak boleh mengubah tipe invoice recurring.'
    );
}
    public function test_manual_link_reused_if_pending(): void
    {
        Sanctum::actingAs($this->user);
        $invoice = $this->createInvoice(['total' => 500000]);
        $r1 = $this->postJson("/api/invoices/{$invoice->id}/payment-link/manual");
        $r2 = $this->postJson("/api/invoices/{$invoice->id}/payment-link/manual");
        $r1->assertStatus(201); $r2->assertStatus(201);
        $this->assertEquals($r1->json('data.token'), $r2->json('data.token'));
        $this->assertEquals(1, Payment::where('invoice_id', $invoice->id)->count());
    }
    public function test_manual_link_blocked_for_cancelled(): void
    {
        Sanctum::actingAs($this->user);
        $this->postJson("/api/invoices/{$this->createInvoice(['status' => 'cancelled'])->id}/payment-link/manual")->assertStatus(422);
    }

    // 3-Online link
    public function test_online_blocked_for_free_plan(): void
    {
        $this->activateFreeSub(); Sanctum::actingAs($this->user);
        $this->postJson("/api/invoices/{$this->createInvoice()->id}/payment-link/online")->assertStatus(403);
    }
    public function test_online_payment_link_preserves_recurring_payment_type(): void
{
    $this->activateProSub();
    Sanctum::actingAs($this->user);

    $this->mock(MidtransService::class, function ($mock) {
        $mock->shouldReceive('createTransaction')
            ->once()
            ->andReturn((object) [
                'redirect_url' => 'https://example.test/payment',
                'token' => 'mock-snap-token',
            ]);
    });

    $invoice = $this->createInvoice([
        'total' => 500000,
        'payment_type' => 'recurring',
    ]);

    $this->postJson("/api/invoices/{$invoice->id}/payment-link/online")
        ->assertStatus(201);

    $invoice->refresh();

    $this->assertEquals(
        'recurring',
        $invoice->payment_type,
        'Membuat online payment link tidak boleh mengubah tipe invoice recurring.'
    );
}

    // 4-Public page
    public function test_public_page_returns_invoice_data(): void
    {
        $invoice = $this->createInvoice(['total' => 750000, 'company_snapshot' => ['bank_name' => 'BCA', 'bank_account_number' => '123', 'bank_account_name' => 'PT X']]);
        $p = $this->makePayment($invoice, ['amount' => 750000]);
        $this->getJson("/api/public/payments/{$p->public_token}")
            ->assertStatus(200)->assertJsonPath('data.summary.total', 750000)->assertJsonPath('data.bank_details.bank_name', 'BCA');
    }
    public function test_public_page_returns_va_when_set(): void
    {
        $invoice = $this->createInvoice(['total' => 400000]);
        $p = $this->makePayment($invoice, ['amount' => 400000, 'va_number' => '1234567890123456', 'va_bank' => 'bni']);
        $this->getJson("/api/public/payments/{$p->public_token}")
            ->assertStatus(200)->assertJsonPath('data.va_details.va_number', '1234567890123456')->assertJsonPath('data.va_details.va_bank', 'bni');
    }
    public function test_public_page_returns_expired_at_when_set(): void
    {
        $invoice = $this->createInvoice(['total' => 400000]);
        $p = $this->makePayment($invoice, ['amount' => 400000, 'status' => 'expired', 'expired_at' => now()->subHour()]);
        $r = $this->getJson("/api/public/payments/{$p->public_token}")->assertStatus(200);
        $this->assertNotNull($r->json('data.payment.expired_at'));
        $this->assertEquals('expired', $r->json('data.payment.status'));
    }
    public function test_public_page_va_null_when_no_va(): void
    {
        $invoice = $this->createInvoice(['total' => 200000]);
        $p = $this->makePayment($invoice, ['amount' => 200000]);
        $this->getJson("/api/public/payments/{$p->public_token}")->assertStatus(200)->assertJsonPath('data.va_details', null);
    }
    public function test_public_page_expired_at_null_for_pending(): void
    {
        $invoice = $this->createInvoice(['total' => 300000]);
        $p = $this->makePayment($invoice, ['amount' => 300000]);
        $this->getJson("/api/public/payments/{$p->public_token}")->assertStatus(200);
        $this->assertNull($this->getJson("/api/public/payments/{$p->public_token}")->json('data.payment.expired_at'));
    }
    public function test_public_page_invalid_token_404(): void { $this->getJson('/api/public/payments/invalidtoken')->assertStatus(404); }
    public function test_public_page_nonexistent_token_404(): void { $this->getJson('/api/public/payments/' . str_repeat('a', 64))->assertStatus(404); }

    // 5-Webhook validation
    public function test_webhook_rejects_missing_fields(): void
    {
        $this->wb(['order_id' => 'INV-123'])->assertStatus(400)->assertJsonStructure(['missing_field']);
    }
    public function test_webhook_rejects_invalid_signature(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $this->wb(['order_id' => $p->transaction_id, 'status_code' => '200', 'gross_amount' => '500000.00', 'signature_key' => 'wrong', 'transaction_status' => 'settlement'])->assertStatus(403);
    }
    public function test_webhook_rejects_amount_mismatch(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $wrong = '999999.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $wrong, 'signature_key' => $this->sig($oid, '200', $wrong), 'transaction_status' => 'settlement'])->assertStatus(422);
        $p->refresh(); $this->assertEquals('pending', $p->status);
    }
    public function test_webhook_ignores_non_invoice_order(): void
    {
        $oid = 'SUB-NOT-INVOICE-123'; $gross = '99000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement'])->assertStatus(200)->assertJsonFragment(['message' => 'Not an invoice transaction.']);
    }

    // 6-Settlement
    public function test_settlement_marks_paid_updates_invoice(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement'])->assertStatus(200)->assertJsonFragment(['message' => 'Callback processed.']);
        $p->refresh(); $this->assertEquals('settlement', $p->status); $this->assertNotNull($p->paid_at);
        $invoice->refresh(); $this->assertEquals(500000, (float) $invoice->amount_paid); $this->assertEquals('paid', $invoice->payment_status); $this->assertEquals('sent', $invoice->status);
    }

    // 7-Pending
    public function test_pending_does_not_mark_paid(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '201', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '201', $gross), 'transaction_status' => 'pending'])->assertStatus(200);
        $p->refresh(); $this->assertEquals('pending', $p->status);
        $invoice->refresh(); $this->assertNotEquals('paid', $invoice->payment_status);
    }

    // 8-VA from pending
    public function test_pending_stores_bca_va(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '201', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '201', $gross), 'transaction_status' => 'pending', 'payment_type' => 'bank_transfer', 'va_numbers' => [['bank' => 'bca', 'va_number' => '8778774410282165']]])->assertStatus(200);
        $p->refresh();
        $this->assertEquals('pending', $p->status);
        $this->assertEquals('8778774410282165', $p->va_number);
        $this->assertEquals('bca', $p->va_bank);
    }
    public function test_pending_stores_mandiri_bill_key(): void
    {
        $invoice = $this->createInvoice(['total' => 300000]);
        $p = $this->makePayment($invoice, ['amount' => 300000]);
        $oid = $p->transaction_id; $gross = '300000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '201', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '201', $gross), 'transaction_status' => 'pending', 'payment_type' => 'echannel', 'bill_key' => '123456789012', 'biller_code' => '70012'])->assertStatus(200);
        $p->refresh(); $this->assertEquals('123456789012', $p->va_number); $this->assertEquals('mandiri', $p->va_bank);
    }
    public function test_pending_stores_permata_va(): void
    {
        $invoice = $this->createInvoice(['total' => 250000]);
        $p = $this->makePayment($invoice, ['amount' => 250000]);
        $oid = $p->transaction_id; $gross = '250000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '201', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '201', $gross), 'transaction_status' => 'pending', 'payment_type' => 'bank_transfer', 'permata_va_number' => '8562000020129583'])->assertStatus(200);
        $p->refresh(); $this->assertEquals('8562000020129583', $p->va_number); $this->assertEquals('permata', $p->va_bank);
    }
    public function test_pending_no_va_for_gopay(): void
    {
        $invoice = $this->createInvoice(['total' => 200000]);
        $p = $this->makePayment($invoice, ['amount' => 200000]);
        $oid = $p->transaction_id; $gross = '200000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '201', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '201', $gross), 'transaction_status' => 'pending', 'payment_type' => 'gopay'])->assertStatus(200);
        $p->refresh(); $this->assertNull($p->va_number); $this->assertNull($p->va_bank);
    }

    // 9-VA preserved on settlement
    public function test_va_preserved_pending_to_settlement(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '201', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '201', $gross), 'transaction_status' => 'pending', 'payment_type' => 'bank_transfer', 'va_numbers' => [['bank' => 'bni', 'va_number' => '9999887766554433']]])->assertStatus(200);
        $p->refresh(); $this->assertEquals('9999887766554433', $p->va_number);
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement', 'payment_type' => 'bank_transfer'])->assertStatus(200);
        $p->refresh(); $this->assertEquals('settlement', $p->status); $this->assertEquals('9999887766554433', $p->va_number); $this->assertEquals('bni', $p->va_bank);
    }
    public function test_va_stored_on_settlement_if_pending_missed(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 400000]);
        $p = $this->makePayment($invoice, ['amount' => 400000]);
        $oid = $p->transaction_id; $gross = '400000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement', 'payment_type' => 'bank_transfer', 'va_numbers' => [['bank' => 'bri', 'va_number' => '0000111122223333']]])->assertStatus(200);
        $p->refresh(); $this->assertEquals('settlement', $p->status); $this->assertEquals('0000111122223333', $p->va_number); $this->assertEquals('bri', $p->va_bank);
    }

    // 10-expired_at
    public function test_expire_stores_expired_at(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '407', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '407', $gross), 'transaction_status' => 'expire'])->assertStatus(200);
        $p->refresh(); $this->assertEquals('expired', $p->status); $this->assertNotNull($p->expired_at); $this->assertInstanceOf(\Carbon\Carbon::class, $p->expired_at);
        $invoice->refresh(); $this->assertEquals('unpaid', $invoice->payment_status); $this->assertEquals('sent', $invoice->status);
    }
    public function test_expired_at_returned_in_public_api(): void
    {
        $invoice = $this->createInvoice(['total' => 400000]);
        $p = $this->makePayment($invoice, ['amount' => 400000, 'status' => 'expired', 'expired_at' => now()->subMinutes(30)]);
        $r = $this->getJson("/api/public/payments/{$p->public_token}")->assertStatus(200);
        $this->assertNotNull($r->json('data.payment.expired_at'));
        $this->assertMatchesRegularExpression('/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/', $r->json('data.payment.expired_at'));
    }
    public function test_pending_payment_has_no_expired_at(): void
    {
        $invoice = $this->createInvoice(['total' => 300000]);
        $p = $this->makePayment($invoice, ['amount' => 300000]);
        $r = $this->getJson("/api/public/payments/{$p->public_token}")->assertStatus(200);
        $this->assertNull($r->json('data.payment.expired_at'));
    }

    // 11-Deny/failed
    public function test_deny_marks_failed(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '202', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '202', $gross), 'transaction_status' => 'deny'])->assertStatus(200);
        $p->refresh(); $this->assertEquals('failed', $p->status);
    }
    public function test_cancel_marks_failed(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'cancel'])->assertStatus(200);
        $p->refresh(); $this->assertEquals('failed', $p->status);
    }

    // 12-Idempotency
    public function test_duplicate_settlement_idempotent(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $payload = ['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement'];
        $this->wb($payload)->assertStatus(200);
        $r2 = $this->wb($payload); $r2->assertStatus(200); $this->assertStringContainsString('Already processed', $r2->json('message'));
        Mail::assertSent(InvoicePaymentConfirmationMail::class, 1);
        $invoice->refresh(); $this->assertEquals(500000, (float) $invoice->amount_paid);
    }
    public function test_already_settled_payment_skipped_before_dbtransaction(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 300000]);
        $p = $this->makePayment($invoice, ['amount' => 300000, 'status' => 'settlement', 'paid_at' => now()]);
        $oid = $p->transaction_id; $gross = '300000.00';
        $r = $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement']);
        $r->assertStatus(200); $this->assertStringContainsString('Already processed', $r->json('message'));
        Mail::assertNotSent(InvoicePaymentConfirmationMail::class);
    }

    // 13-Partial payment
    public function test_partial_payment_updates_balance(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 1000000]);
        $p1 = $this->makePayment($invoice, ['amount' => 400000]); $g1 = '400000.00';
        $this->wb(['order_id' => $p1->transaction_id, 'status_code' => '200', 'gross_amount' => $g1, 'signature_key' => $this->sig($p1->transaction_id, '200', $g1), 'transaction_status' => 'settlement'])->assertStatus(200);
        $invoice->refresh(); $this->assertEquals(400000, (float) $invoice->amount_paid); $this->assertEquals('partially_paid', $invoice->payment_status); $this->assertEquals(600000, $invoice->balance_due);
        $p2 = $this->makePayment($invoice, ['amount' => 600000]); $g2 = '600000.00';
        $this->wb(['order_id' => $p2->transaction_id, 'status_code' => '200', 'gross_amount' => $g2, 'signature_key' => $this->sig($p2->transaction_id, '200', $g2), 'transaction_status' => 'settlement'])->assertStatus(200);
        $invoice->refresh(); $this->assertEquals(1000000, (float) $invoice->amount_paid); $this->assertEquals('paid', $invoice->payment_status); $this->assertEquals(0, $invoice->balance_due); $this->assertEquals('sent', $invoice->status);
    }

    // 14-Tenant isolation
    public function test_other_user_cannot_create_link(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]); Sanctum::actingAs($this->otherUser);
        $this->postJson("/api/invoices/{$invoice->id}/payment-link/manual")->assertStatus(404);
        $this->postJson("/api/invoices/{$invoice->id}/payment-link/online")->assertStatus(404);
    }
    public function test_webhook_only_updates_correct_tenant(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 300000]);
        $p = $this->makePayment($invoice, ['amount' => 300000]);
        $otherInvoice = Invoice::create(['user_id' => $this->otherUser->id, 'customer_id' => $this->customer->id, 'invoice_number' => 'INV-O-' . uniqid(), 'issue_date' => '2026-11-01', 'due_date' => '2026-11-30', 'subtotal' => 300000, 'discount' => 0, 'tax' => 0, 'total' => 300000, 'amount_paid' => 0, 'currency' => 'IDR', 'status' => 'sent', 'payment_status' => 'unpaid']);
        $oid = $p->transaction_id; $gross = '300000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement'])->assertStatus(200);
        $invoice->refresh(); $otherInvoice->refresh();
        $this->assertEquals('paid', $invoice->payment_status); $this->assertEquals('unpaid', $otherInvoice->payment_status); $this->assertEquals(0, (float) $otherInvoice->amount_paid);
    }

    // 15-Subscription not affected
    public function test_invoice_webhook_does_not_affect_subscription(): void
    {
        $sub = Subscription::create(['user_id' => $this->user->id, 'plan_id' => $this->proPlan->id, 'status' => 'active', 'starts_at' => now(), 'ends_at' => now()->addMonth()]);
        $subP = Payment::create(['user_id' => $this->user->id, 'subscription_id' => $sub->id, 'payment_type' => 'subscription', 'gateway' => 'midtrans', 'transaction_id' => 'SUB-999', 'amount' => 99000, 'status' => 'settlement', 'paid_at' => now()]);
        $invoice = $this->createInvoice(['total' => 200000]);
        $p = $this->makePayment($invoice, ['amount' => 200000]);
        $oid = $p->transaction_id; $gross = '200000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement'])->assertStatus(200);
        $subP->refresh(); $sub->refresh();
        $this->assertEquals('settlement', $subP->status); $this->assertEquals('active', $sub->status);
    }

    // 16-Email confirmation
    public function test_email_sent_on_settlement(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 400000]);
        $p = $this->makePayment($invoice, ['amount' => 400000]);
        $oid = $p->transaction_id; $gross = '400000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement'])->assertStatus(200);
        Mail::assertSent(InvoicePaymentConfirmationMail::class, fn($m) => $m->hasTo('finance@mitrasejati.com'));
    }
    public function test_email_not_sent_on_pending(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '201', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '201', $gross), 'transaction_status' => 'pending'])->assertStatus(200);
        Mail::assertNotSent(InvoicePaymentConfirmationMail::class);
    }
    public function test_email_not_sent_on_expire(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000]);
        $oid = $p->transaction_id; $gross = '500000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '407', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '407', $gross), 'transaction_status' => 'expire'])->assertStatus(200);
        Mail::assertNotSent(InvoicePaymentConfirmationMail::class);
    }

    // 17-Document status tidak berubah
    public function test_online_payment_does_not_change_document_status(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 400000, 'status' => 'sent']);
        $p = $this->makePayment($invoice, ['amount' => 400000]);
        $oid = $p->transaction_id; $gross = '400000.00';
        $this->wb(['order_id' => $oid, 'status_code' => '200', 'gross_amount' => $gross, 'signature_key' => $this->sig($oid, '200', $gross), 'transaction_status' => 'settlement'])->assertStatus(200);
        $invoice->refresh(); $this->assertEquals('sent', $invoice->status); $this->assertEquals('paid', $invoice->payment_status);
    }

    // 18-Pembayaran ulang hanya jika invoice belum lunas atau dibatalkan
    public function test_manual_link_blocked_when_already_paid(): void
    {
        Sanctum::actingAs($this->user);
        $invoice = $this->createInvoice(['total' => 500000]);
        $this->makePayment($invoice, ['amount' => 500000, 'status' => 'settlement', 'paid_at' => now()]);
        $invoice->update(['amount_paid' => 500000, 'payment_status' => 'paid']);

        $this->postJson("/api/invoices/{$invoice->id}/payment-link/manual")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['invoice']);
    }

    public function test_online_link_blocked_when_already_paid(): void
    {
        $this->activateProSub();
        Sanctum::actingAs($this->user);
        $invoice = $this->createInvoice(['total' => 500000]);
        $this->makePayment($invoice, ['amount' => 500000, 'status' => 'settlement', 'paid_at' => now()]);
        $invoice->update(['amount_paid' => 500000, 'payment_status' => 'paid']);

        $this->postJson("/api/invoices/{$invoice->id}/payment-link/online")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['invoice']);
    }

    public function test_online_link_blocked_when_cancelled(): void
    {
        $this->activateProSub();
        Sanctum::actingAs($this->user);
        $invoice = $this->createInvoice(['total' => 500000, 'status' => 'cancelled']);

        $this->postJson("/api/invoices/{$invoice->id}/payment-link/online")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['invoice']);
    }

    // 19-Webhook pending tidak menimpa transaksi yang sudah berhasil
    public function test_pending_webhook_does_not_overwrite_settled_payment(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000, 'status' => 'settlement', 'paid_at' => now()]);
        $oid = $p->transaction_id;
        $gross = '500000.00';

        $r = $this->wb([
            'order_id'           => $oid,
            'status_code'        => '201',
            'gross_amount'       => $gross,
            'signature_key'      => $this->sig($oid, '201', $gross),
            'transaction_status' => 'pending',
            'payment_type'       => 'bank_transfer',
            'va_numbers'         => [['bank' => 'bca', 'va_number' => '123456789']],
        ]);

        $r->assertStatus(200);
        $this->assertStringContainsString('Already processed', $r->json('message'));

        $p->refresh();
        $this->assertEquals('settlement', $p->status);
        $this->assertNotNull($p->paid_at);
    }

    public function test_pending_webhook_does_not_overwrite_captured_payment(): void
    {
        $invoice = $this->createInvoice(['total' => 500000]);
        $p = $this->makePayment($invoice, ['amount' => 500000, 'status' => 'capture', 'paid_at' => now()]);
        $oid = $p->transaction_id;
        $gross = '500000.00';

        $r = $this->wb([
            'order_id'           => $oid,
            'status_code'        => '201',
            'gross_amount'       => $gross,
            'signature_key'      => $this->sig($oid, '201', $gross),
            'transaction_status' => 'pending',
        ]);

        $r->assertStatus(200);
        $this->assertStringContainsString('Already processed', $r->json('message'));

        $p->refresh();
        $this->assertEquals('capture', $p->status);
        $this->assertNotNull($p->paid_at);
    }


    // 20-Pending expiry_time dan transisi status terminal
    public function test_pending_notification_stores_expiry_time(): void
    {
        $invoice = $this->createInvoice(['total' => 350000]);
        $p = $this->makePayment($invoice, ['amount' => 350000]);
        $oid = $p->transaction_id;
        $gross = '350000.00';
        $expiry = '2026-11-12 15:30:00';

        $this->wb([
            'order_id' => $oid,
            'status_code' => '201',
            'gross_amount' => $gross,
            'signature_key' => $this->sig($oid, '201', $gross),
            'transaction_status' => 'pending',
            'payment_type' => 'bank_transfer',
            'expiry_time' => $expiry,
            'va_numbers' => [['bank' => 'bca', 'va_number' => '123456789012']],
        ])->assertStatus(200);

        $p->refresh();
        $this->assertSame('pending', $p->status);
        $this->assertSame('123456789012', $p->va_number);
        $this->assertSame('bca', $p->va_bank);
        $this->assertNotNull($p->expired_at);
        $this->assertSame($expiry, $p->expired_at->format('Y-m-d H:i:s'));

        $response = $this->getJson("/api/public/payments/{$p->public_token}");
        $response->assertStatus(200)
            ->assertJsonPath('data.payment.expired_at', $p->expired_at->toIso8601String());
    }

    public function test_late_pending_notification_cannot_overwrite_expired_payment(): void
    {
        $invoice = $this->createInvoice(['total' => 250000]);
        $p = $this->makePayment($invoice, [
            'amount' => 250000,
            'status' => 'expired',
            'expired_at' => now()->subMinute(),
        ]);
        $oid = $p->transaction_id;
        $gross = '250000.00';

        $this->wb([
            'order_id' => $oid,
            'status_code' => '201',
            'gross_amount' => $gross,
            'signature_key' => $this->sig($oid, '201', $gross),
            'transaction_status' => 'pending',
        ])->assertStatus(200);

        $this->assertSame('expired', $p->fresh()->status);
    }

    public function test_late_pending_notification_cannot_overwrite_failed_payment(): void
    {
        $invoice = $this->createInvoice(['total' => 250000]);
        $p = $this->makePayment($invoice, ['amount' => 250000, 'status' => 'failed']);
        $oid = $p->transaction_id;
        $gross = '250000.00';

        $this->wb([
            'order_id' => $oid,
            'status_code' => '201',
            'gross_amount' => $gross,
            'signature_key' => $this->sig($oid, '201', $gross),
            'transaction_status' => 'pending',
        ])->assertStatus(200);

        $this->assertSame('failed', $p->fresh()->status);
    }

    public function test_verified_settlement_can_reconcile_previously_expired_payment(): void
    {
        Mail::fake();
        $invoice = $this->createInvoice(['total' => 250000]);
        $p = $this->makePayment($invoice, [
            'amount' => 250000,
            'status' => 'expired',
            'expired_at' => now()->subMinute(),
        ]);
        $oid = $p->transaction_id;
        $gross = '250000.00';

        $this->wb([
            'order_id' => $oid,
            'status_code' => '200',
            'gross_amount' => $gross,
            'signature_key' => $this->sig($oid, '200', $gross),
            'transaction_status' => 'settlement',
        ])->assertStatus(200);

        $this->assertSame('settlement', $p->fresh()->status);
        $this->assertSame('paid', $invoice->fresh()->payment_status);
    }



    public function test_capture_challenge_remains_pending_until_review(): void
    {
        $invoice = $this->createInvoice(['total' => 250000]);
        $p = $this->makePayment($invoice, ['amount' => 250000]);
        $oid = $p->transaction_id;
        $gross = '250000.00';

        $this->wb([
            'order_id' => $oid,
            'status_code' => '200',
            'gross_amount' => $gross,
            'signature_key' => $this->sig($oid, '200', $gross),
            'transaction_status' => 'capture',
            'fraud_status' => 'challenge',
        ])->assertStatus(200);

        $this->assertSame('pending', $p->fresh()->status);
        $this->assertSame('unpaid', $invoice->fresh()->payment_status);
    }

}
