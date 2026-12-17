<?php

namespace Tests\Feature;

use App\Models\TaxType;
use App\Models\TaxRate;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TaxManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
        ]);
    }

    public function test_user_can_create_tax_type(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/tax-types', [
                'name' => 'PPN',
                'code' => 'PPN',
                'description' => 'Pajak Pertambahan Nilai',
                'calculation_type' => 'additive',
                'is_active' => true,
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.name', 'PPN');

        $this->assertDatabaseHas('tax_types', [
            'user_id' => $user->id,
            'name' => 'PPN',
            'code' => 'PPN',
        ]);
    }

    public function test_user_cannot_access_another_users_tax_type(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $taxType = TaxType::create([
            'user_id' => $owner->id,
            'name' => 'PPN',
            'code' => 'PPN',
            'calculation_type' => 'additive',
            'is_active' => true,
        ]);

        $this->actingAs($otherUser, 'sanctum')
            ->getJson("/api/tax-types/{$taxType->id}")
            ->assertNotFound();
    }

    public function test_user_can_create_tax_rate(): void
    {
        $user = User::factory()->create();

        $taxType = TaxType::create([
            'user_id' => $user->id,
            'name' => 'PPN',
            'code' => 'PPN',
            'calculation_type' => 'additive',
            'is_active' => true,
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/tax-types/{$taxType->id}/rates", [
                'rate' => 11,
                'effective_from' => '2026-01-01',
                'effective_until' => '2026-12-31',
                'is_active' => true,
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.rate', '11.0000');

        $this->assertDatabaseHas('tax_rates', [
            'tax_type_id' => $taxType->id,
            'rate' => 11,
        ]);
    }

    public function test_overlapping_active_tax_rate_is_rejected(): void
    {
        $user = User::factory()->create();

        $taxType = TaxType::create([
            'user_id' => $user->id,
            'name' => 'PPN',
            'code' => 'PPN',
            'calculation_type' => 'additive',
            'is_active' => true,
        ]);

        TaxRate::create([
            'tax_type_id' => $taxType->id,
            'rate' => 11,
            'effective_from' => '2026-01-01',
            'effective_until' => '2026-06-30',
            'is_active' => true,
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/tax-types/{$taxType->id}/rates", [
                'rate' => 12,
                'effective_from' => '2026-06-01',
                'effective_until' => '2026-12-31',
                'is_active' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('effective_from');
    }

    public function test_update_rejects_invalid_date_range_using_existing_values(): void
    {
        $user = User::factory()->create();

        $taxType = TaxType::create([
            'user_id' => $user->id,
            'name' => 'PPN',
            'code' => 'PPN',
            'calculation_type' => 'additive',
            'is_active' => true,
        ]);

        $rate = TaxRate::create([
            'tax_type_id' => $taxType->id,
            'rate' => 11,
            'effective_from' => '2026-06-01',
            'effective_until' => '2026-12-31',
            'is_active' => true,
        ]);

        $this->actingAs($user, 'sanctum')
            ->putJson("/api/tax-types/{$taxType->id}/rates/{$rate->id}", [
                'effective_until' => '2026-05-31',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('effective_until');
    }

    public function test_user_cannot_manage_another_users_tax_rate(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $taxType = TaxType::create([
            'user_id' => $owner->id,
            'name' => 'PPN',
            'code' => 'PPN',
            'calculation_type' => 'additive',
            'is_active' => true,
        ]);

        $rate = TaxRate::create([
            'tax_type_id' => $taxType->id,
            'rate' => 11,
            'effective_from' => '2026-01-01',
            'effective_until' => '2026-12-31',
            'is_active' => true,
        ]);

        $this->actingAs($otherUser, 'sanctum')
            ->putJson("/api/tax-types/{$taxType->id}/rates/{$rate->id}", [
                'rate' => 12,
            ])
            ->assertNotFound();
    }
}
