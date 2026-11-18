<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SubscriptionWebhookTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private Plan $monthlyPlan;
    private Plan $yearlyPlan;
    private string $serverKey = 'sandbox-server-key-test-12345';

    protected function setUp(): void
    {
        parent::setUp();

        config(['midtrans.server_key' => $this->serverKey]);

        $this->user = User::factory()->create([
            'email' => 'pro-user@example.com',
            'name'  => 'Pro User',
        ]);

        $this->monthlyPlan = Plan::create([
            'name'           => 'Pro Monthly',
            'slug'           => 'pro-monthly',
            'price'          => 99000,
            'billing_cycle'  => 'monthly',
            'max_invoices'   => 500,
            'max_products'   => 500,
            'max_customers'  => 500,
            'template_limit' => 10,
            'features'       => ['all'],
            'is_active'      => true,
        ]);

        $this->yearlyPlan = Plan::create([
            'name'           => 'Pro Yearly',
            'slug'           => 'pro-yearly',
            'price'          => 990000,
            'billing_cycle'  => 'yearly',
            'max_invoices'   => 5000,
            'max_products'   => 5000,
            'max_customers'  => 5000,
            'template_limit' => 50,
            'features'       => ['all'],
            'is_active'      => true,
        ]);
    }

    private function generateSignature(string $orderId, string $statusCode, string $grossAmount, ?string $key = null): string
    {
        $serverKey = $key ?? $this->serverKey;
        return hash('sha512', $orderId . $statusCode . $grossAmount . $serverKey);
    }

    private function createSubscriptionPayment(Plan $plan, ?User $user = null): array
    {
        $targetUser = $user ?? $this->user;

        $subscription = Subscription::create([
            'user_id'   => $targetUser->id,
            'plan_id'   => $plan->id,
            'status'    => 'pending',
            'starts_at' => now(),
            'ends_at'   => null,
        ]);

        $orderId = 'SUB-' . uniqid() . '-TEST';
        $amount = (float) $plan->price;

        $payment = Payment::create([
            'user_id'         => $targetUser->id,
            'subscription_id' => $subscription->id,
            'payment_type'    => 'one_time',
            'gateway'         => 'midtrans',
            'payment_method'  => null,
            'transaction_id'  => $orderId,
            'amount'          => $amount,
            'status'          => 'pending',
        ]);

        return [$subscription, $payment, $orderId, number_format($amount, 2, '.', '')];
    }

    public function test_settlement_activates_subscription_and_sets_dates(): void
    {
        // User starts with an existing active subscription that should be replaced
        $oldSub = Subscription::create([
            'user_id'   => $this->user->id,
            'plan_id'   => $this->monthlyPlan->id,
            'status'    => 'active',
            'starts_at' => now()->subMonth(),
            'ends_at'   => now()->addDays(5),
        ]);

        [$newSub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'settlement',
            'payment_type'       => 'bank_transfer',
        ]);

        $response->assertStatus(200)
            ->assertJson(['message' => 'Callback processed']);

        $payment->refresh();
        $this->assertEquals('settlement', $payment->status);
        $this->assertNotNull($payment->paid_at);
        $this->assertEquals('bank_transfer', $payment->payment_method);

        $newSub->refresh();
        $this->assertEquals('active', $newSub->status);
        $this->assertNotNull($newSub->starts_at);
        $this->assertNotNull($newSub->ends_at);
        // Ends roughly 1 month from now
        $this->assertTrue($newSub->ends_at->isAfter(now()->addDays(27)));

        $oldSub->refresh();
        $this->assertEquals('cancelled', $oldSub->status);
    }

    public function test_yearly_plan_settlement_sets_one_year_ends_at(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->yearlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'settlement',
            'payment_type'       => 'qris',
        ]);

        $response->assertStatus(200);

        $sub->refresh();
        $this->assertEquals('active', $sub->status);
        // Ends roughly 1 year from now
        $this->assertTrue($sub->ends_at->isAfter(now()->addDays(360)));
    }

    public function test_capture_with_accept_fraud_status_activates_subscription(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'capture',
            'fraud_status'       => 'accept',
            'payment_type'       => 'credit_card',
        ]);

        $response->assertStatus(200);

        $payment->refresh();
        $this->assertEquals('settlement', $payment->status);

        $sub->refresh();
        $this->assertEquals('active', $sub->status);
    }

    public function test_capture_with_challenge_fraud_status_keeps_payment_and_subscription_pending(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'capture',
            'fraud_status'       => 'challenge',
            'payment_type'       => 'credit_card',
        ]);

        $response->assertStatus(200);

        $payment->refresh();
        $this->assertEquals('pending', $payment->status);

        $sub->refresh();
        $this->assertEquals('pending', $sub->status);
    }

    public function test_pending_notification_keeps_status_pending(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '201';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'pending',
            'payment_type'       => 'bank_transfer',
        ]);

        $response->assertStatus(200);

        $payment->refresh();
        $this->assertEquals('pending', $payment->status);

        $sub->refresh();
        $this->assertEquals('pending', $sub->status);
    }

    public function test_expire_marks_payment_and_subscription_expired(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'expire',
        ]);

        $response->assertStatus(200);

        $payment->refresh();
        $this->assertEquals('expired', $payment->status);

        $sub->refresh();
        $this->assertEquals('expired', $sub->status);
    }

    public function test_cancel_marks_payment_and_subscription_cancelled(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'cancel',
        ]);

        $response->assertStatus(200);

        $payment->refresh();
        $this->assertEquals('cancelled', $payment->status);

        $sub->refresh();
        $this->assertEquals('cancelled', $sub->status);
    }

    public function test_deny_or_failure_marks_payment_failed_and_subscription_cancelled(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'deny',
        ]);

        $response->assertStatus(200);

        $payment->refresh();
        $this->assertEquals('failed', $payment->status);

        $sub->refresh();
        $this->assertEquals('cancelled', $sub->status);
    }

    public function test_invalid_signature_returns_403(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => '200',
            'gross_amount'       => $grossAmount,
            'signature_key'      => 'tampered-signature-invalid',
            'transaction_status' => 'settlement',
        ]);

        $response->assertStatus(403)
            ->assertJson(['message' => 'Invalid signature']);

        $payment->refresh();
        $this->assertEquals('pending', $payment->status);
    }

    public function test_missing_required_fields_returns_400(): void
    {
        $response = $this->postJson('/api/midtrans/callback', [
            'status_code'        => '200',
            'gross_amount'       => '99000.00',
            'transaction_status' => 'settlement',
        ]);

        $response->assertStatus(400)
            ->assertJson(['message' => 'Invalid notification.']);
    }

    public function test_missing_server_key_configuration_returns_500(): void
    {
        config(['midtrans.server_key' => '']);

        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => '200',
            'gross_amount'       => $grossAmount,
            'signature_key'      => 'any-sig',
            'transaction_status' => 'settlement',
        ]);

        $response->assertStatus(500)
            ->assertJson(['message' => 'Midtrans server key is not configured.']);
    }

    public function test_amount_mismatch_returns_422(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $mismatchedAmount = '50000.00';
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $mismatchedAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $mismatchedAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'settlement',
        ]);

        $response->assertStatus(422)
            ->assertJson(['message' => 'Payment amount mismatch']);

        $payment->refresh();
        $this->assertEquals('pending', $payment->status);
    }

    public function test_duplicate_webhook_is_idempotent_and_does_not_reprocess(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $payload = [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'settlement',
        ];

        // First callback
        $res1 = $this->postJson('/api/midtrans/callback', $payload);
        $res1->assertStatus(200)->assertJson(['message' => 'Callback processed']);

        $sub->refresh();
        $initialStartsAt = $sub->starts_at->toIso8601String();
        $initialEndsAt = $sub->ends_at->toIso8601String();

        // Second duplicate callback
        $res2 = $this->postJson('/api/midtrans/callback', $payload);
        $res2->assertStatus(200)->assertJson(['message' => 'Already processed or unsupported status']);

        $sub->refresh();
        $this->assertEquals($initialStartsAt, $sub->starts_at->toIso8601String());
        $this->assertEquals($initialEndsAt, $sub->ends_at->toIso8601String());
    }

    public function test_webhook_cannot_alter_another_users_subscription_tenant_isolation(): void
    {
        // User B has a pending subscription
        $userB = User::factory()->create([
            'email' => 'user-b@example.com',
            'name'  => 'User B',
        ]);

        $subB = Subscription::create([
            'user_id'   => $userB->id,
            'plan_id'   => $this->monthlyPlan->id,
            'status'    => 'pending',
            'starts_at' => now(),
            'ends_at'   => null,
        ]);

        // Malicious or mismatched payment: user_id is User A, but subscription_id points to User B's sub
        $orderId = 'SUB-MISMATCH-12345';
        $amount = (float) $this->monthlyPlan->price;
        $grossAmount = number_format($amount, 2, '.', '');

        Payment::create([
            'user_id'         => $this->user->id, // User A
            'subscription_id' => $subB->id,       // User B's subscription
            'payment_type'    => 'one_time',
            'gateway'         => 'midtrans',
            'transaction_id'  => $orderId,
            'amount'          => $amount,
            'status'          => 'pending',
        ]);

        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/callback', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'settlement',
        ]);

        $response->assertStatus(200);

        // User B's subscription MUST NOT be altered
        $subB->refresh();
        $this->assertEquals('pending', $subB->status);
        $this->assertNull($subB->ends_at);
    }

    public function test_recurring_endpoint_processes_notification_identically(): void
    {
        [$sub, $payment, $orderId, $grossAmount] = $this->createSubscriptionPayment($this->monthlyPlan);
        $statusCode = '200';
        $signature = $this->generateSignature($orderId, $statusCode, $grossAmount);

        $response = $this->postJson('/api/midtrans/recurring', [
            'order_id'           => $orderId,
            'status_code'        => $statusCode,
            'gross_amount'       => $grossAmount,
            'signature_key'      => $signature,
            'transaction_status' => 'settlement',
            'payment_type'       => 'gopay',
        ]);

        $response->assertStatus(200)
            ->assertJson(['message' => 'Callback processed']);

        $sub->refresh();
        $this->assertEquals('active', $sub->status);
    }

    public function test_get_health_check_endpoints_return_ok(): void
    {
        $res1 = $this->getJson('/api/midtrans/callback');
        $res1->assertStatus(200)
            ->assertJson(['status' => 'ok', 'message' => 'Midtrans callback endpoint is active']);

        $res2 = $this->getJson('/api/midtrans/recurring');
        $res2->assertStatus(200)
            ->assertJson(['status' => 'ok', 'message' => 'Midtrans recurring callback endpoint is active']);
    }
}
