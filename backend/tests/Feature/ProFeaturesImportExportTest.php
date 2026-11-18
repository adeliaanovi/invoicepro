<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProFeaturesImportExportTest extends TestCase
{
    use RefreshDatabase;

    private User $freeUser;
    private User $proUser;
    private Plan $freePlan;
    private Plan $proPlan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->freePlan = Plan::create([
            'name' => 'Free',
            'slug' => 'free',
            'price' => 0,
            'max_products' => 10,
            'is_active' => true,
        ]);

        $this->proPlan = Plan::create([
            'name' => 'Pro',
            'slug' => 'pro',
            'price' => 99000,
            'features' => [
                'all_templates' => true,
                'financial_report' => true,
                'import_export' => true,
            ],
            'is_active' => true,
        ]);

        $this->freeUser = User::factory()->create();
        Subscription::create([
            'user_id' => $this->freeUser->id,
            'plan_id' => $this->freePlan->id,
            'status' => 'active',
            'starts_at' => now(),
        ]);

        $this->proUser = User::factory()->create();
        Subscription::create([
            'user_id' => $this->proUser->id,
            'plan_id' => $this->proPlan->id,
            'status' => 'active',
            'starts_at' => now(),
        ]);
    }

    public function test_free_user_cannot_export_invoices_to_csv(): void
    {
        Sanctum::actingAs($this->freeUser);

        $response = $this->getJson('/api/invoices/export');
        $response->assertStatus(403)
            ->assertJsonPath('feature', 'import_export');
    }

    public function test_pro_user_can_export_invoices_to_csv(): void
    {
        Sanctum::actingAs($this->proUser);

        $customer = Customer::create([
            'user_id' => $this->proUser->id,
            'name' => 'Client Pro',
            'email' => 'client@pro.test',
        ]);

        Invoice::create([
            'user_id' => $this->proUser->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-EXP-001',
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(7)->toDateString(),
            'subtotal' => 500000,
            'total' => 500000,
            'amount_paid' => 0,
            'currency' => 'IDR',
            'status' => 'sent',
            'payment_status' => 'unpaid',
        ]);

        $response = $this->get('/api/invoices/export');
        $response->assertOk();
        $this->assertStringContainsString('text/csv', $response->headers->get('Content-Type'));
        $this->assertStringContainsString('attachment; filename="invoices-', $response->headers->get('Content-Disposition'));
    }

    public function test_free_user_cannot_export_payment_report_to_csv(): void
    {
        Sanctum::actingAs($this->freeUser);

        $response = $this->getJson('/api/payments/report/export');
        $response->assertStatus(403)
            ->assertJsonPath('feature', 'financial_report');
    }

    public function test_pro_user_can_export_payment_report_to_csv(): void
    {
        Sanctum::actingAs($this->proUser);

        $customer = Customer::create([
            'user_id' => $this->proUser->id,
            'name' => 'Client Pro Pay',
            'email' => 'clientpay@pro.test',
        ]);

        $invoice = Invoice::create([
            'user_id' => $this->proUser->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-EXP-002',
            'issue_date' => now()->toDateString(),
            'subtotal' => 200000,
            'total' => 200000,
            'amount_paid' => 200000,
            'status' => 'sent',
            'payment_status' => 'paid',
        ]);

        Payment::create([
            'user_id' => $this->proUser->id,
            'invoice_id' => $invoice->id,
            'payment_type' => 'one_time',
            'gateway' => 'manual',
            'payment_method' => 'bank_transfer',
            'transaction_id' => 'PAY-EXP-001',
            'amount' => 200000,
            'status' => 'settlement',
            'paid_at' => now(),
        ]);

        $response = $this->get('/api/payments/report/export');
        $response->assertOk();
        $this->assertStringContainsString('text/csv', $response->headers->get('Content-Type'));
        $this->assertStringContainsString('attachment; filename="payment-report-', $response->headers->get('Content-Disposition'));
    }

    public function test_free_user_cannot_import_products_csv(): void
    {
        Sanctum::actingAs($this->freeUser);

        $csvContent = "Name,Price,Stock,Description\nWidget A,10000,50,Awesome widget";
        $file = UploadedFile::fake()->createWithContent('products.csv', $csvContent);

        $response = $this->postJson('/api/products/import', [
            'file' => $file,
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('feature', 'import_export');
    }

    public function test_pro_user_can_import_products_from_csv(): void
    {
        Sanctum::actingAs($this->proUser);

        $csvContent = "Name,Price,Stock,Description\nLaptop Stand,150000,20,Alumunium laptop stand\nUSB-C Cable,50000,100,Braided cable";
        $file = UploadedFile::fake()->createWithContent('products.csv', $csvContent);

        $response = $this->postJson('/api/products/import', [
            'file' => $file,
        ]);

        $response->assertOk()
            ->assertJsonPath('imported_count', 2);

        $this->assertDatabaseHas('products', [
            'user_id' => $this->proUser->id,
            'name' => 'Laptop Stand',
            'price' => 150000,
        ]);

        $this->assertDatabaseHas('products', [
            'user_id' => $this->proUser->id,
            'name' => 'USB-C Cable',
            'price' => 50000,
        ]);
    }

    public function test_invoice_index_filters_by_status_and_payment_status(): void
    {
        Sanctum::actingAs($this->proUser);

        $customer = Customer::create([
            'user_id' => $this->proUser->id,
            'name' => 'Filter Customer',
            'email' => 'filter@pro.test',
        ]);

        Invoice::create([
            'user_id' => $this->proUser->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-F-01',
            'issue_date' => now()->toDateString(),
            'subtotal' => 100000,
            'total' => 100000,
            'status' => 'sent',
            'payment_status' => 'unpaid',
        ]);

        Invoice::create([
            'user_id' => $this->proUser->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-F-02',
            'issue_date' => now()->toDateString(),
            'subtotal' => 200000,
            'total' => 200000,
            'status' => 'sent',
            'payment_status' => 'paid',
        ]);

        Invoice::create([
            'user_id' => $this->proUser->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-F-03',
            'issue_date' => now()->toDateString(),
            'subtotal' => 300000,
            'total' => 300000,
            'status' => 'draft',
            'payment_status' => 'unpaid',
        ]);

        // Filter status sent
        $r1 = $this->getJson('/api/invoices?status=sent');
        $r1->assertOk()->assertJsonCount(2, 'invoices');

        // Filter payment_status paid
        $r2 = $this->getJson('/api/invoices?payment_status=paid');
        $r2->assertOk()->assertJsonCount(1, 'invoices')
            ->assertJsonPath('invoices.0.invoice_number', 'INV-F-02');

        // Filter combined
        $r3 = $this->getJson('/api/invoices?status=sent&payment_status=unpaid');
        $r3->assertOk()->assertJsonCount(1, 'invoices')
            ->assertJsonPath('invoices.0.invoice_number', 'INV-F-01');
    }
}
