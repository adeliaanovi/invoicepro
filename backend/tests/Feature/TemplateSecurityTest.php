<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TemplateSecurityTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private User $admin;
    private Template $template;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create([
            'role' => 'user',
        ]);

        $this->admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $this->template = Template::create([
            'name' => 'Classic Modern',
            'slug' => 'classic-modern',
            'component_name' => 'ClassicModern',
            'is_premium' => false,
            'is_active' => true,
        ]);
    }

    public function test_regular_user_can_view_templates(): void
    {
        Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/templates');
        $response->assertOk()
            ->assertJsonStructure(['templates']);

        $showResponse = $this->getJson("/api/templates/{$this->template->id}");
        $showResponse->assertOk()
            ->assertJsonPath('template.id', $this->template->id);
    }

    public function test_regular_user_cannot_create_template(): void
    {
        Sanctum::actingAs($this->user);

        $response = $this->postJson('/api/templates', [
            'name' => 'Hacker Template',
            'slug' => 'hacker-template',
            'component_name' => 'HackerTemplate',
        ]);

        $response->assertForbidden();
    }

    public function test_regular_user_cannot_update_or_delete_template(): void
    {
        Sanctum::actingAs($this->user);

        $updateResponse = $this->putJson("/api/templates/{$this->template->id}", [
            'name' => 'Defaced Template',
        ]);
        $updateResponse->assertForbidden();

        $deleteResponse = $this->deleteJson("/api/templates/{$this->template->id}");
        $deleteResponse->assertForbidden();
    }

    public function test_admin_can_manage_templates(): void
    {
        Sanctum::actingAs($this->admin);

        $createResponse = $this->postJson('/api/templates', [
            'name' => 'Admin Special',
            'slug' => 'admin-special',
            'component_name' => 'AdminSpecial',
            'is_active' => true,
        ]);
        $createResponse->assertCreated();

        $createdId = $createResponse->json('template.id');

        $updateResponse = $this->putJson("/api/templates/{$createdId}", [
            'name' => 'Admin Special Updated',
        ]);
        $updateResponse->assertOk()
            ->assertJsonPath('template.name', 'Admin Special Updated');

        $deleteResponse = $this->deleteJson("/api/templates/{$createdId}");
        $deleteResponse->assertOk();
    }

    public function test_regular_user_can_still_create_user_template(): void
    {
        $plan = Plan::create([
            'name' => 'Free',
            'slug' => 'free',
            'price' => 0,
            'template_limit' => 5,
            'is_active' => true,
        ]);

        Subscription::create([
            'user_id' => $this->user->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now(),
        ]);

        Sanctum::actingAs($this->user);

        $response = $this->postJson('/api/user-templates', [
            'template_id' => $this->template->id,
            'name' => 'My Custom Template',
            'config' => ['color' => '#123456'],
        ]);

        $response->assertCreated()
            ->assertJsonPath('user_template.name', 'My Custom Template');
    }

    public function test_free_user_cannot_create_invoice_with_premium_template(): void
    {
        $freePlan = Plan::create([
            'name' => 'Free',
            'slug' => 'free',
            'price' => 0,
            'max_invoices' => 10,
            'is_active' => true,
        ]);

        Subscription::create([
            'user_id' => $this->user->id,
            'plan_id' => $freePlan->id,
            'status' => 'active',
            'starts_at' => now(),
        ]);

        $premiumTemplate = Template::create([
            'name' => 'Premium Elite',
            'slug' => 'premium-elite',
            'component_name' => 'PremiumElite',
            'is_premium' => true,
            'is_active' => true,
        ]);

        $customer = Customer::create([
            'user_id' => $this->user->id,
            'name' => 'Test Customer',
            'email' => 'cust@example.test',
        ]);

        Sanctum::actingAs($this->user);

        $response = $this->postJson('/api/invoices', [
            'customer_id' => $customer->id,
            'template_id' => $premiumTemplate->id,
            'payment_type' => 'one_time',
            'invoice_number' => 'INV-PREM-001',
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(7)->toDateString(),
            'items' => [
                [
                    'product_name' => 'Item 1',
                    'quantity' => 1,
                    'unit_price' => 100000,
                ],
            ],
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('message', 'Premium templates are only available on the Pro plan.');
    }

    public function test_free_user_cannot_update_invoice_to_premium_template(): void
    {
        $freePlan = Plan::create([
            'name' => 'Free',
            'slug' => 'free',
            'price' => 0,
            'max_invoices' => 10,
            'is_active' => true,
        ]);

        Subscription::create([
            'user_id' => $this->user->id,
            'plan_id' => $freePlan->id,
            'status' => 'active',
            'starts_at' => now(),
        ]);

        $freeTemplate = Template::create([
            'name' => 'Free Template',
            'slug' => 'free-template',
            'component_name' => 'FreeTemplate',
            'is_premium' => false,
            'is_active' => true,
        ]);

        $premiumTemplate = Template::create([
            'name' => 'Premium Template',
            'slug' => 'premium-template',
            'component_name' => 'PremiumTemplate',
            'is_premium' => true,
            'is_active' => true,
        ]);

        $customer = Customer::create([
            'user_id' => $this->user->id,
            'name' => 'Test Customer',
            'email' => 'cust@example.test',
        ]);

        $invoice = Invoice::create([
            'user_id' => $this->user->id,
            'customer_id' => $customer->id,
            'template_id' => $freeTemplate->id,
            'invoice_number' => 'INV-FREE-001',
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(7)->toDateString(),
            'subtotal' => 100000,
            'total' => 100000,
            'amount_paid' => 0,
            'status' => 'draft',
            'payment_status' => 'unpaid',
        ]);

        Sanctum::actingAs($this->user);

        $response = $this->putJson("/api/invoices/{$invoice->id}", [
            'template_id' => $premiumTemplate->id,
            'payment_type' => 'one_time',
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('message', 'Premium templates are only available on the Pro plan.');
    }
}
