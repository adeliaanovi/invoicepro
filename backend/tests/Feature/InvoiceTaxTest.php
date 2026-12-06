<?php

namespace Tests\Feature;

use App\Models\CompanyProfile;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\TaxRate;
use App\Models\TaxType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InvoiceTaxTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();

        CompanyProfile::create([
            'user_id' => $this->user->id,
            'company_name' => 'PT Solusi Digital',
            'email' => 'finance@solusidigital.com',
            'phone' => '081234567890',
            'address' => 'Jl. Sudirman No. 1, Jakarta',
            'bank_name' => 'Bank Mandiri',
            'bank_account_name' => 'PT Solusi Digital',
            'bank_account_number' => '123-456-7890',
            'timezone' => 'Asia/Jakarta',
        ]);

        $this->customer = Customer::create([
            'user_id' => $this->user->id,
            'name' => 'Budi Santoso',
            'company_name' => 'CV Maju Lancar',
            'email' => 'budi@majulancar.com',
            'phone' => '08987654321',
            'address' => 'Jl. Gatot Subroto No. 5',
        ]);

        $plan = Plan::firstOrCreate(
            ['slug' => 'pro'],
            [
                'name' => 'Pro Plan',
                'price' => 99000,
                'max_invoices' => null,
                'is_active' => true,
            ]
        );

        Subscription::create([
            'user_id' => $this->user->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addMonth(),
        ]);
    }

    public function test_invoice_calculates_and_saves_additive_exclusive_tax(): void
    {
        $taxType = TaxType::create([
            'user_id' => $this->user->id,
            'name' => 'PPN',
            'code' => 'PPN',
            'calculation_type' => 'additive',
            'is_active' => true,
        ]);

        TaxRate::create([
            'tax_type_id' => $taxType->id,
            'rate' => 11,
            'effective_from' => '2026-01-01',
            'effective_until' => '2026-12-31',
            'is_active' => true,
        ]);

        $response = $this->actingAs($this->user, 'sanctum')
            ->postJson('/api/invoices', [
                'customer_id' => $this->customer->id,
                'invoice_number' => 'INV-TAX-001',
                'issue_date' => '2026-11-10',
                'due_date' => '2026-11-20',
                'payment_type' => 'one_time',

                'taxes' => [
                    [
                        'tax_type_id' => $taxType->id,
                        'price_mode' => 'exclusive',
                    ],
                ],

                'items' => [
                    [
                        'product_name' => 'Jasa Konsultasi',
                        'quantity' => 1,
                        'unit_price' => 500000,
                    ],
                ],
            ]);

        $response->assertCreated();

        $invoiceId = $response->json('invoice.id');

        $this->assertNotNull($invoiceId);

        $invoice = Invoice::findOrFail($invoiceId);

        // Subtotal = Rp500.000
        $this->assertEquals(500000, (float) $invoice->subtotal);

        // PPN 11% = Rp55.000
        $this->assertEquals(55000, (float) $invoice->tax);

        // Total = Rp555.000
        $this->assertEquals(555000, (float) $invoice->total);

        // Pastikan snapshot pajak invoice tersimpan.
        $this->assertDatabaseHas('invoice_taxes', [
            'invoice_id' => $invoice->id,
            'tax_type_id' => $taxType->id,
            'name' => 'PPN',
            'rate' => 11,
            'calculation_type' => 'additive',
            'price_mode' => 'exclusive',
            'taxable_amount' => 500000,
            'tax_amount' => 55000,
        ]);
    }
    public function test_invoice_calculates_and_saves_item_level_tax(): void
{
    $taxType = TaxType::create([
        'user_id' => $this->user->id,
        'name' => 'PPN Jasa',
        'code' => 'PPN-JASA',
        'calculation_type' => 'additive',
        'is_active' => true,
    ]);

    TaxRate::create([
        'tax_type_id' => $taxType->id,
        'rate' => 11,
        'effective_from' => '2026-01-01',
        'effective_until' => '2026-12-31',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-ITEM-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',

            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                    'taxes' => [
                        [
                            'tax_type_id' => $taxType->id,
                            'price_mode' => 'exclusive',
                        ],
                    ],
                ],
            ],
        ]);

    $response->assertCreated();

    $invoiceId = $response->json('invoice.id');
    $this->assertNotNull($invoiceId);

    $invoice = Invoice::with('items')->findOrFail($invoiceId);

    // Subtotal = Rp500.000
    $this->assertEquals(500000, (float) $invoice->subtotal);

    // Pajak item = Rp55.000
    $this->assertEquals(55000, (float) $invoice->tax);

    // Total = Rp555.000
    $this->assertEquals(555000, (float) $invoice->total);

    $item = $invoice->items->first();

    $this->assertDatabaseHas('invoice_item_taxes', [
        'invoice_item_id' => $item->id,
        'tax_type_id' => $taxType->id,
        'name' => 'PPN Jasa',
        'rate' => 11,
        'calculation_type' => 'additive',
        'price_mode' => 'exclusive',
        'taxable_amount' => 500000,
        'tax_amount' => 55000,
    ]);
}
public function test_invoice_calculates_and_saves_additive_inclusive_tax(): void
{
    $taxType = TaxType::create([
        'user_id' => $this->user->id,
        'name' => 'PPN Inclusive',
        'code' => 'PPN-INC',
        'calculation_type' => 'additive',
        'is_active' => true,
    ]);

    TaxRate::create([
        'tax_type_id' => $taxType->id,
        'rate' => 11,
        'effective_from' => '2026-01-01',
        'effective_until' => '2026-12-31',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-INC-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',

            'taxes' => [
                [
                    'tax_type_id' => $taxType->id,
                    'price_mode' => 'inclusive',
                ],
            ],

            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                ],
            ],
        ]);

    $response->assertCreated();

    $invoiceId = $response->json('invoice.id');
    $this->assertNotNull($invoiceId);

    $invoice = Invoice::findOrFail($invoiceId);

    $this->assertEquals(500000, (float) $invoice->subtotal);
    $this->assertEquals(49549.55, (float) $invoice->tax);
    $this->assertEquals(500000, (float) $invoice->total);

    $this->assertDatabaseHas('invoice_taxes', [
        'invoice_id' => $invoice->id,
        'tax_type_id' => $taxType->id,
        'name' => 'PPN Inclusive',
        'rate' => 11,
        'calculation_type' => 'additive',
        'price_mode' => 'inclusive',
        'taxable_amount' => 500000,
        'tax_amount' => 49549.55,
    ]);
}
public function test_invoice_calculates_and_saves_withholding_tax(): void
{
    $taxType = TaxType::create([
        'user_id' => $this->user->id,
        'name' => 'PPh 23',
        'code' => 'PPH23',
        'calculation_type' => 'withholding',
        'is_active' => true,
    ]);

    TaxRate::create([
        'tax_type_id' => $taxType->id,
        'rate' => 2,
        'effective_from' => '2026-01-01',
        'effective_until' => '2026-12-31',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-WHT-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',

            'taxes' => [
                [
                    'tax_type_id' => $taxType->id,
                    'price_mode' => 'exclusive',
                ],
            ],

            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                ],
            ],
        ]);

    $response->assertCreated();

    $invoiceId = $response->json('invoice.id');
    $this->assertNotNull($invoiceId);

    $invoice = Invoice::findOrFail($invoiceId);

    // Subtotal = Rp500.000
    $this->assertEquals(500000, (float) $invoice->subtotal);

    // Withholding 2% = Rp10.000
    $this->assertEquals(10000, (float) $invoice->tax);

    // Total pembayaran = Rp490.000
    $this->assertEquals(490000, (float) $invoice->total);

    $this->assertDatabaseHas('invoice_taxes', [
        'invoice_id' => $invoice->id,
        'tax_type_id' => $taxType->id,
        'name' => 'PPh 23',
        'rate' => 2,
        'calculation_type' => 'withholding',
        'price_mode' => 'exclusive',
        'taxable_amount' => 500000,
        'tax_amount' => 10000,
    ]);
}
public function test_user_cannot_apply_another_users_tax_type_to_invoice(): void
{
    $otherUser = User::factory()->create();

    $taxType = TaxType::create([
        'user_id' => $otherUser->id,
        'name' => 'PPN Milik User Lain',
        'code' => 'PPN-OTHER',
        'calculation_type' => 'additive',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-SEC-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',

            'taxes' => [
                [
                    'tax_type_id' => $taxType->id,
                    'price_mode' => 'exclusive',
                ],
            ],

            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                ],
            ],
        ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors('taxes');

    $this->assertDatabaseMissing('invoices', [
        'invoice_number' => 'INV-TAX-SEC-001',
    ]);
}
public function test_user_cannot_apply_inactive_tax_type_to_invoice(): void
{
    $taxType = TaxType::create([
        'user_id' => $this->user->id,
        'name' => 'PPN Nonaktif',
        'code' => 'PPN-INACTIVE',
        'calculation_type' => 'additive',
        'is_active' => false,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-SEC-002',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',
            'taxes' => [
                [
                    'tax_type_id' => $taxType->id,
                    'price_mode' => 'exclusive',
                ],
            ],
            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                ],
            ],
        ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors('taxes');

    $this->assertDatabaseMissing('invoices', [
        'invoice_number' => 'INV-TAX-SEC-002',
    ]);
}
public function test_invoice_rejects_tax_rate_outside_effective_period(): void
{
    $taxType = TaxType::create([
        'user_id' => $this->user->id,
        'name' => 'PPN Tarif Lama',
        'code' => 'PPN-EXPIRED',
        'calculation_type' => 'additive',
        'is_active' => true,
    ]);

    TaxRate::create([
        'tax_type_id' => $taxType->id,
        'rate' => 10,
        'effective_from' => '2026-01-01',
        'effective_until' => '2026-10-31',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-SEC-003',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',

            'taxes' => [
                [
                    'tax_type_id' => $taxType->id,
                    'price_mode' => 'exclusive',
                ],
            ],

            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                ],
            ],
        ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors('taxes');

    $this->assertDatabaseMissing('invoices', [
        'invoice_number' => 'INV-TAX-SEC-003',
    ]);
}
public function test_invoice_rejects_same_tax_type_on_invoice_and_item(): void
{
    $taxType = TaxType::create([
        'user_id' => $this->user->id,
        'name' => 'PPN Duplikat',
        'code' => 'PPN-DUP',
        'calculation_type' => 'additive',
        'is_active' => true,
    ]);

    TaxRate::create([
        'tax_type_id' => $taxType->id,
        'rate' => 11,
        'effective_from' => '2026-01-01',
        'effective_until' => '2026-12-31',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-DUP-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',

            'taxes' => [
                [
                    'tax_type_id' => $taxType->id,
                    'price_mode' => 'exclusive',
                ],
            ],

            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                    'taxes' => [
                        [
                            'tax_type_id' => $taxType->id,
                            'price_mode' => 'exclusive',
                        ],
                    ],
                ],
            ],
        ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors('taxes');

    $this->assertDatabaseMissing('invoices', [
        'invoice_number' => 'INV-TAX-DUP-001',
    ]);
}
public function test_invoice_rejects_withholding_tax_with_inclusive_mode(): void
{
    $taxType = TaxType::create([
        'user_id' => $this->user->id,
        'name' => 'PPh 23',
        'code' => 'PPH23-INC',
        'calculation_type' => 'withholding',
        'is_active' => true,
    ]);

    TaxRate::create([
        'tax_type_id' => $taxType->id,
        'rate' => 2,
        'effective_from' => '2026-01-01',
        'effective_until' => '2026-12-31',
        'is_active' => true,
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-TAX-INC-SEC-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',
            'taxes' => [
                [
                    'tax_type_id' => $taxType->id,
                    'price_mode' => 'inclusive',
                ],
            ],
            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                ],
            ],
        ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors('taxes');

    $this->assertDatabaseMissing('invoices', [
        'invoice_number' => 'INV-TAX-INC-SEC-001',
    ]);
}
}
