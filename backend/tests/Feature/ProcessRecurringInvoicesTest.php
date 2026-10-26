<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\RecurringPayment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class ProcessRecurringInvoicesTest extends TestCase
{
    use RefreshDatabase;

    protected User $testUser;

    protected Customer $customer;

    protected Invoice $sourceInvoice;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2025-02-01 10:00:00'));

        $this->testUser = User::factory()->create();

        $this->customer = Customer::create([
            'user_id' => $this->testUser->id,
            'name' => 'Test Customer',
            'company_name' => 'Test Company',
            'email' => 'customer@example.com',
            'phone' => '081234567890',
            'address' => 'Test Address',
            'tax_number' => null,
        ]);

        $this->sourceInvoice = Invoice::create([
            'user_id' => $this->testUser->id,
            'customer_id' => $this->customer->id,
            'invoice_number' => 'TEST-001',
            'issue_date' => '2025-01-01',
            'due_date' => '2025-01-31',
            'subtotal' => 100000,
            'discount' => 0,
            'tax' => 0,
            'total' => 100000,
            'currency' => 'IDR',
            'status' => 'draft',
            'payment_type' => 'recurring',
            'payment_status' => 'pending',
        ]);

        InvoiceItem::create([
            'invoice_id' => $this->sourceInvoice->id,
            'product_name' => 'Test Product',
            'description' => 'Test item',
            'quantity' => 1,
            'unit_price' => 100000,
            'total' => 100000,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    protected function createSchedule(
        string $interval = 'monthly',
        string $nextPaymentDate = '2025-02-01',
        ?string $endDate = null
    ): RecurringPayment {
        return RecurringPayment::create([
            'invoice_id' => $this->sourceInvoice->id,
            'interval' => $interval,
            'start_date' => '2025-01-01',
            'end_date' => $endDate,
            'next_payment_date' => $nextPaymentDate,
            'status' => 'active',
        ]);
    }

    protected function assertScheduleDate(
        int $scheduleId,
        string $expectedDate
    ): void {
        $schedule = RecurringPayment::findOrFail($scheduleId);

        $actualDate = Carbon::parse(
            $schedule->next_payment_date
        )->toDateString();

        $this->assertSame($expectedDate, $actualDate);
    }

    public function test_dry_run_does_not_create_invoices_or_change_schedule(): void
    {
        $schedule = $this->createSchedule();

        $this->artisan('app:process-recurring-invoices', [
            '--dry-run' => true,
        ])->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 1);

        $this->assertScheduleDate($schedule->id, '2025-02-01');
    }

    public function test_creates_invoice_and_preserves_source_due_date_offset(): void
    {
        $schedule = $this->createSchedule();

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 2);

        $generated = Invoice::query()
            ->where('user_id', $this->testUser->id)
            ->where('recurring_payment_id', $schedule->id)
            ->firstOrFail();

        $this->assertSame(
            '2025-02-01',
            Carbon::parse($generated->issue_date)->toDateString()
        );

        $this->assertSame(
            '2025-03-03',
            Carbon::parse($generated->due_date)->toDateString()
        );

        $this->assertSame(
            '2025-02-01',
            Carbon::parse($generated->recurring_period_date)->toDateString()
        );

        $this->assertDatabaseHas('invoice_items', [
            'invoice_id' => $generated->id,
            'product_name' => 'Test Product',
            'description' => 'Test item',
        ]);

        $this->assertScheduleDate($schedule->id, '2025-03-01');
    }

    public function test_existing_recurring_period_is_not_created_twice(): void
    {
        $schedule = $this->createSchedule();

        Invoice::create([
            'user_id' => $this->testUser->id,
            'customer_id' => $this->customer->id,
            'invoice_number' => 'TEST-001-R20250201',
            'issue_date' => '2025-02-01',
            'due_date' => '2025-03-03',
            'subtotal' => 100000,
            'discount' => 0,
            'tax' => 0,
            'total' => 100000,
            'currency' => 'IDR',
            'status' => 'draft',
            'payment_type' => 'recurring',
            'payment_status' => 'pending',
            'recurring_payment_id' => $schedule->id,
            'recurring_period_date' => '2025-02-01',
        ]);

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 2);

        $this->assertDatabaseHas('invoices', [
            'user_id' => $this->testUser->id,
            'recurring_payment_id' => $schedule->id,
            'recurring_period_date' => '2025-02-01 00:00:00',
        ]);

        $this->assertScheduleDate($schedule->id, '2025-03-01');
    }

    public function test_invoice_without_source_due_date_remains_without_due_date(): void
    {
        $this->sourceInvoice->update([
            'due_date' => null,
        ]);

        $schedule = $this->createSchedule();

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $generated = Invoice::query()
            ->where('recurring_payment_id', $schedule->id)
            ->firstOrFail();

        $this->assertNull($generated->due_date);
    }

    public function test_processes_only_one_overdue_period_per_execution(): void
    {
        $schedule = $this->createSchedule(
            'monthly',
            '2024-12-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 2);
        $this->assertScheduleDate($schedule->id, '2025-01-01');

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 3);
        $this->assertScheduleDate($schedule->id, '2025-02-01');
    }

    public function test_weekly_schedule_advances_by_one_week(): void
    {
        $schedule = $this->createSchedule(
            'weekly',
            '2025-02-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertScheduleDate($schedule->id, '2025-02-08');
    }

    public function test_monthly_schedule_handles_end_of_month_without_overflow(): void
    {
        $schedule = $this->createSchedule(
            'monthly',
            '2025-01-31'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertScheduleDate($schedule->id, '2025-02-28');
    }

    public function test_yearly_schedule_advances_by_one_year(): void
    {
        $schedule = $this->createSchedule(
            'yearly',
            '2025-02-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertScheduleDate($schedule->id, '2026-02-01');
    }

    public function test_schedule_completes_after_last_allowed_period(): void
    {
        $schedule = $this->createSchedule(
            'monthly',
            '2025-02-01',
            '2025-02-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertDatabaseHas('invoices', [
            'user_id' => $this->testUser->id,
            'recurring_payment_id' => $schedule->id,
            'recurring_period_date' => '2025-02-01 00:00:00',
        ]);

        $this->assertDatabaseHas('recurring_payments', [
            'id' => $schedule->id,
            'status' => 'completed',
        ]);
    }
}
