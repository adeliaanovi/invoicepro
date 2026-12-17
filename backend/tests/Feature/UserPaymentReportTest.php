<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserPaymentReportTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private User $otherUser;
    private Customer $customer;
    private Plan $proPlan;
    private Plan $freePlan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->otherUser = User::factory()->create();

        $this->proPlan = Plan::create([
            'name' => 'Pro Monthly',
            'slug' => 'pro',
            'price' => 99000,
            'features' => [
                'all_templates' => true,
                'financial_report' => true,
            ],
            'is_active' => true,
        ]);

        $this->freePlan = Plan::create([
            'name' => 'Free',
            'slug' => 'free',
            'price' => 0,
            'max_products' => 10,
            'template_limit' => 2,
            'features' => [
                'basic_invoice' => true,
            ],
            'is_active' => true,
        ]);

        // Berikan subscription Pro default untuk user utama
        Subscription::create([
            'user_id' => $this->user->id,
            'plan_id' => $this->proPlan->id,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => now()->addMonth(),
        ]);

        $this->customer = Customer::create([
            'user_id' => $this->user->id,
            'name' => 'PT Customer Report',
            'company_name' => 'PT Customer Report',
            'email' => 'customer@example.test',
        ]);
    }

    private function invoice(User $user, Customer $customer, array $attributes = []): Invoice
    {
        return Invoice::create(array_merge([
            'user_id' => $user->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'RPT-' . uniqid(),
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(14)->toDateString(),
            'subtotal' => 1000000,
            'discount' => 0,
            'tax' => 0,
            'total' => 1000000,
            'amount_paid' => 0,
            'currency' => 'IDR',
            'status' => 'sent',
            'payment_type' => 'one_time',
            'payment_status' => 'unpaid',
        ], $attributes));
    }

    private function payment(Invoice $invoice, array $attributes = []): Payment
    {
        return Payment::create(array_merge([
            'user_id' => $invoice->user_id,
            'invoice_id' => $invoice->id,
            'subscription_id' => null,
            'payment_type' => 'one_time',
            'gateway' => 'manual',
            'payment_method' => 'Bank Transfer',
            'transaction_id' => 'RPT-' . uniqid(),
            'amount' => 100000,
            'status' => 'settlement',
            'paid_at' => now(),
        ], $attributes));
    }

    public function test_report_summarizes_confirmed_manual_online_and_pending_invoice_payments(): void
    {
        Sanctum::actingAs($this->user);
        $invoice = $this->invoice($this->user, $this->customer);

        $this->payment($invoice, ['gateway' => 'manual', 'amount' => 200000]);
        $this->payment($invoice, [
            'gateway' => 'midtrans',
            'payment_method' => 'bank_transfer',
            'amount' => 300000,
            'status' => 'capture',
        ]);
        $this->payment($invoice, [
            'gateway' => 'midtrans',
            'payment_method' => 'bank_transfer',
            'amount' => 100000,
            'status' => 'pending',
            'paid_at' => null,
        ]);
        $this->payment($invoice, [
            'gateway' => 'manual',
            'amount' => 50000,
            'status' => 'failed',
            'paid_at' => null,
        ]);

        $response = $this->getJson('/api/payments/report');

        $response->assertOk()
            ->assertJsonPath('summary.total_transactions', 4)
            ->assertJsonPath('summary.successful_transactions', 2)
            ->assertJsonPath('summary.total_confirmed', 500000)
            ->assertJsonPath('summary.manual_confirmed', 200000)
            ->assertJsonPath('summary.online_confirmed', 300000)
            ->assertJsonPath('summary.pending_transactions', 1)
            ->assertJsonPath('summary.pending_amount', 100000)
            ->assertJsonPath('summary.failed_transactions', 1);
    }

    public function test_report_is_isolated_to_authenticated_users_and_excludes_subscription_payments(): void
    {
        Sanctum::actingAs($this->user);

        $ownInvoice = $this->invoice($this->user, $this->customer);
        $this->payment($ownInvoice, ['amount' => 125000]);

        $otherCustomer = Customer::create([
            'user_id' => $this->otherUser->id,
            'name' => 'Other Customer',
            'email' => 'other@example.test',
        ]);
        $otherInvoice = $this->invoice($this->otherUser, $otherCustomer);
        $this->payment($otherInvoice, ['amount' => 900000]);

        // Pembayaran subscription tidak memiliki invoice_id dan tidak boleh masuk laporan invoice.
        Payment::create([
            'user_id' => $this->user->id,
            'invoice_id' => null,
            'subscription_id' => null,
            'payment_type' => 'subscription',
            'gateway' => 'midtrans',
            'payment_method' => 'midtrans',
            'transaction_id' => 'SUB-' . uniqid(),
            'amount' => 500000,
            'status' => 'settlement',
            'paid_at' => now(),
        ]);

        $response = $this->getJson('/api/payments/report');

        $response->assertOk()
            ->assertJsonPath('summary.total_transactions', 1)
            ->assertJsonPath('summary.total_confirmed', 125000)
            ->assertJsonCount(1, 'payments.data');
    }

    public function test_report_filters_payment_status_and_gateway(): void
    {
        Sanctum::actingAs($this->user);
        $invoice = $this->invoice($this->user, $this->customer);

        $this->payment($invoice, ['gateway' => 'manual', 'status' => 'settlement']);
        $this->payment($invoice, ['gateway' => 'midtrans', 'status' => 'pending', 'paid_at' => null]);

        $response = $this->getJson('/api/payments/report?status=pending&method=midtrans');

        $response->assertOk()
            ->assertJsonPath('payments.total', 1)
            ->assertJsonPath('payments.data.0.gateway', 'midtrans')
            ->assertJsonPath('payments.data.0.status', 'pending');
    }

    public function test_financial_report_blocked_for_free_user(): void
    {
        $freeUser = User::factory()->create();
        Subscription::create([
            'user_id' => $freeUser->id,
            'plan_id' => $this->freePlan->id,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => null,
        ]);

        Sanctum::actingAs($freeUser);

        $response = $this->getJson('/api/payments/report');
        $response->assertStatus(403)
            ->assertJsonPath('feature', 'financial_report');
    }

    public function test_financial_report_allowed_for_admin_without_subscription(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/payments/report');
        $response->assertOk()
            ->assertJsonStructure(['summary', 'payments']);
    }

    public function test_dashboard_revenue_uses_confirmed_payment_amount_including_partial_payments(): void
    {
        Sanctum::actingAs($this->user);
        $invoice = $this->invoice($this->user, $this->customer, [
            'total' => 1000000,
            'payment_status' => 'partially_paid',
            'amount_paid' => 200000,
        ]);

        $this->payment($invoice, [
            'gateway' => 'manual',
            'amount' => 200000,
            'status' => 'settlement',
        ]);
        $this->payment($invoice, [
            'gateway' => 'midtrans',
            'amount' => 800000,
            'status' => 'pending',
            'paid_at' => null,
        ]);

        $response = $this->getJson('/api/dashboard');

        $response->assertOk()
            ->assertJsonPath('stats.revenue', 200000)
            ->assertJsonPath('stats.total_confirmed_payments', 200000)
            ->assertJsonPath('stats.manual_revenue', 200000)
            ->assertJsonPath('stats.online_revenue', 0)
            ->assertJsonPath('stats.pending_payment_count', 1)
            ->assertJsonPath('stats.pending_payment_amount', 800000)
            ->assertJsonPath('stats.outstanding_amount', 800000)
            ->assertJsonPath('stats.outstanding_count', 1);
    }
}
