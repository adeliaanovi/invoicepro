<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Product;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductLimitTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private Plan $freePlan;
    private Plan $proPlan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();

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
            'max_products' => null,
            'is_active' => true,
        ]);
    }

    public function test_free_user_can_create_up_to_10_products(): void
    {
        Subscription::create([
            'user_id' => $this->user->id,
            'plan_id' => $this->freePlan->id,
            'status' => 'active',
            'starts_at' => now(),
        ]);

        Sanctum::actingAs($this->user);

        // Buat 10 produk
        for ($i = 1; $i <= 10; $i++) {
            $response = $this->postJson('/api/products', [
                'name' => "Product {$i}",
                'price' => 10000 * $i,
            ]);
            $response->assertCreated();
        }

        $this->assertEquals(10, Product::where('user_id', $this->user->id)->count());

        // Produk ke-11 ditolak dengan 403
        $blockedResponse = $this->postJson('/api/products', [
            'name' => 'Product 11',
            'price' => 110000,
        ]);

        $blockedResponse->assertStatus(403)
            ->assertJsonPath('resource', 'max_products')
            ->assertJsonPath('limit', 10);
    }

    public function test_pro_user_can_create_more_than_10_products(): void
    {
        Subscription::create([
            'user_id' => $this->user->id,
            'plan_id' => $this->proPlan->id,
            'status' => 'active',
            'starts_at' => now(),
        ]);

        Sanctum::actingAs($this->user);

        // Buat 11 produk
        for ($i = 1; $i <= 11; $i++) {
            $response = $this->postJson('/api/products', [
                'name' => "Pro Product {$i}",
                'price' => 10000 * $i,
            ]);
            $response->assertCreated();
        }

        $this->assertEquals(11, Product::where('user_id', $this->user->id)->count());
    }
}
