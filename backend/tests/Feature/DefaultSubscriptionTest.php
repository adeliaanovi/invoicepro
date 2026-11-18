<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DefaultSubscriptionTest extends TestCase
{
    use RefreshDatabase;

    private Plan $freePlan;
    private Plan $proPlan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->freePlan = Plan::create([
            'name' => 'Free',
            'slug' => 'free',
            'price' => 0,
            'billing_cycle' => null,
            'max_invoices' => 10,
            'max_products' => 10,
            'max_customers' => 10,
            'template_limit' => 2,
            'features' => [
                'basic_invoice' => true,
                'custom_template' => true,
                'pdf_export' => true,
            ],
            'is_active' => true,
        ]);

        $this->proPlan = Plan::create([
            'name' => 'Pro',
            'slug' => 'pro',
            'price' => 99000,
            'billing_cycle' => 'monthly',
            'max_invoices' => null,
            'max_products' => null,
            'max_customers' => null,
            'template_limit' => 30,
            'features' => [
                'basic_invoice' => true,
                'custom_template' => true,
                'pdf_export' => true,
                'all_templates' => true,
                'financial_report' => true,
            ],
            'is_active' => true,
        ]);
    }

    public function test_new_user_registration_automatically_gets_active_free_subscription(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Budi Santoso',
            'email' => 'budi@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertStatus(201);
        $response->assertJsonPath('user.subscription.status', 'active');
        $response->assertJsonPath('user.subscription.plan.slug', 'free');
        $response->assertJsonPath('user.subscription.plan.name', 'Free');

        $user = User::where('email', 'budi@example.com')->first();
        $this->assertNotNull($user);

        $subscriptions = Subscription::where('user_id', $user->id)->get();
        $this->assertCount(1, $subscriptions);
        $this->assertEquals('active', $subscriptions->first()->status);
        $this->assertEquals($this->freePlan->id, $subscriptions->first()->plan_id);
    }

    public function test_subscription_is_not_duplicated_on_subsequent_login(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Dewi Lestari',
            'email' => 'dewi@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $loginResponse = $this->postJson('/api/login', [
            'email' => 'dewi@example.com',
            'password' => 'password123',
        ]);

        $loginResponse->assertStatus(200);
        $loginResponse->assertJsonPath('user.subscription.status', 'active');
        $loginResponse->assertJsonPath('user.subscription.plan.slug', 'free');

        $user = User::where('email', 'dewi@example.com')->first();
        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());
    }

    public function test_existing_active_pro_subscription_is_preserved_on_login(): void
    {
        $user = User::factory()->create([
            'email' => 'pro_user@example.com',
            'password' => bcrypt('password123'),
        ]);

        Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $this->proPlan->id,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => now()->addMonth(),
        ]);

        $loginResponse = $this->postJson('/api/login', [
            'email' => 'pro_user@example.com',
            'password' => 'password123',
        ]);

        $loginResponse->assertStatus(200);
        $loginResponse->assertJsonPath('user.subscription.status', 'active');
        $loginResponse->assertJsonPath('user.subscription.plan.slug', 'pro');
        $loginResponse->assertJsonPath('user.subscription.plan.name', 'Pro');

        $subscriptions = Subscription::where('user_id', $user->id)->get();
        $this->assertCount(1, $subscriptions);
        $this->assertEquals($this->proPlan->id, $subscriptions->first()->plan_id);
    }

    public function test_subscription_show_assigns_free_plan_if_user_has_no_subscription(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/subscription');

        $response->assertStatus(200);
        $response->assertJsonPath('subscription.status', 'active');
        $response->assertJsonPath('subscription.plan.slug', 'free');
        $response->assertJsonPath('subscription.plan.name', 'Free');
        $response->assertJsonPath('subscription.plan_id', $this->freePlan->id);

        $this->assertEquals(1, Subscription::where('user_id', $user->id)->count());
    }
}