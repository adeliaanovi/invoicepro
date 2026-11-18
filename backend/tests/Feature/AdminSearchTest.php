<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminSearchTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
        ]);
    }

    public function test_admin_can_search_users_case_insensitively_on_sqlite(): void
    {
        User::factory()->create([
            'name' => 'Alice Wonderland',
            'email' => 'alice@example.com',
        ]);

        User::factory()->create([
            'name' => 'Bob Builder',
            'email' => 'bob@example.com',
        ]);

        Sanctum::actingAs($this->admin);

        $response = $this->getJson('/api/admin/users?search=ALICE');
        $response->assertOk()
            ->assertJsonCount(1, 'users.data')
            ->assertJsonPath('users.data.0.name', 'Alice Wonderland');
    }

    public function test_admin_can_search_invoices_on_sqlite(): void
    {
        $user = User::factory()->create(['name' => 'John Doe', 'email' => 'john@test.com']);
        $customer = Customer::create([
            'user_id' => $user->id,
            'name' => 'Acme Corporation',
            'email' => 'contact@acme.com',
        ]);

        Invoice::create([
            'user_id' => $user->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-2026-001',
            'issue_date' => now(),
            'due_date' => now()->addDays(7),
            'subtotal' => 100000,
            'total' => 100000,
            'payment_type' => 'one_time',
            'status' => 'draft',
        ]);

        Sanctum::actingAs($this->admin);

        $response = $this->getJson('/api/admin/invoices?search=inv-2026');
        $response->assertOk()
            ->assertJsonCount(1, 'invoices.data')
            ->assertJsonPath('invoices.data.0.invoice_number', 'INV-2026-001');

        $responseByCustomer = $this->getJson('/api/admin/invoices?search=ACME');
        $responseByCustomer->assertOk()
            ->assertJsonCount(1, 'invoices.data');
    }

    public function test_admin_can_search_payment_reports_on_sqlite(): void
    {
        $user = User::factory()->create(['name' => 'Jane Client', 'email' => 'jane@test.com']);

        Payment::create([
            'user_id' => $user->id,
            'payment_type' => 'one_time',
            'amount' => 500000,
            'status' => 'settlement',
            'transaction_id' => 'TRX-ABC-9999',
        ]);

        Sanctum::actingAs($this->admin);

        $response = $this->getJson('/api/admin/payments/report?search=trx-abc');
        $response->assertOk()
            ->assertJsonCount(1, 'payments.data')
            ->assertJsonPath('payments.data.0.transaction_id', 'TRX-ABC-9999');
    }
}