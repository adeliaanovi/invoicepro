<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceEmailLog;
use App\Models\InvoiceItem;
use App\Models\Plan;
use App\Models\RecurringPayment;
use App\Models\Subscription;
use App\Models\User;
use App\Models\UserGoogleAccount;
use App\Services\GoogleGmailService;
use App\Services\InvoicePdfService;
use App\Services\RecurringInvoiceEmailService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Mockery;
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

        // Buat Plan Pro untuk pengujian recurring.
        $proPlan = Plan::create([
            'name'           => 'Pro',
            'slug'           => 'pro',
            'price'          => 0,
            'billing_cycle'  => 'monthly',
            'max_invoices'   => null,
            'max_products'   => null,
            'max_customers'  => null,
            'template_limit' => null,
            'features'       => [
                'all_templates' => true,
            ],
            'is_active'      => true,
        ]);

        // Buat subscription Pro aktif.
        Subscription::create([
            'user_id'   => $this->testUser->id,
            'plan_id'   => $proPlan->id,
            'status'    => 'active',
            'starts_at' => now()->subDay(),
            'ends_at'   => now()->addYear(),
        ]);

        $this->customer = Customer::create([
            'user_id'      => $this->testUser->id,
            'name'         => 'Test Customer',
            'company_name' => 'Test Company',
            'email'        => 'customer@example.com',
            'phone'        => '081234567890',
            'address'      => 'Test Address',
            'tax_number'   => null,
        ]);

        $this->sourceInvoice = Invoice::create([
            'user_id'        => $this->testUser->id,
            'customer_id'    => $this->customer->id,
            'invoice_number' => 'TEST-001',
            'issue_date'     => '2025-01-01',
            'due_date'       => '2025-01-31',
            'subtotal'       => 100000,
            'discount'       => 0,
            'tax'            => 0,
            'total'          => 100000,
            'currency'       => 'IDR',
            'status'         => 'draft',
            'payment_type'   => 'recurring',
            'payment_status' => 'pending',
        ]);

        InvoiceItem::create([
            'invoice_id'   => $this->sourceInvoice->id,
            'product_name' => 'Test Product',
            'description'  => 'Test item',
            'quantity'     => 1,
            'unit_price'   => 100000,
            'subtotal'     => 100000,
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
    ?string $endDate = null,
    ?string $startDate = null
): RecurringPayment {
    return RecurringPayment::create([
        'invoice_id'        => $this->sourceInvoice->id,
        'interval'          => $interval,
        'start_date'        => $startDate ?? $nextPaymentDate,
        'end_date'          => $endDate,
        'next_payment_date' => $nextPaymentDate,
        'status'            => 'active',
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

    /**
     * Mock layanan email supaya test tidak mengirim email sungguhan.
     */
    protected function mockRecurringEmailService(
        string $status = 'failed'
    ): void {
        $emailService = Mockery::mock(
            RecurringInvoiceEmailService::class
        );

        $emailService->shouldReceive('send')
            ->zeroOrMoreTimes()
            ->with(Mockery::type(Invoice::class))
            ->andReturn($status);

        $this->app->instance(
            RecurringInvoiceEmailService::class,
            $emailService
        );
    }

    public function test_expired_pro_skips_recurring_and_advances_schedule(): void
    {
        $this->mockRecurringEmailService();

        Subscription::where('user_id', $this->testUser->id)
            ->update([
                'ends_at' => now()->subDay(),
            ]);

        $schedule = $this->createSchedule(
            'monthly',
            '2025-02-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        // Tidak ada invoice baru.
        $this->assertDatabaseCount('invoices', 1);

        // Jadwal tetap aktif.
        $this->assertDatabaseHas('recurring_payments', [
            'id' => $schedule->id,
            'status' => 'active',
        ]);

        // Periode Februari dilewati.
        $this->assertScheduleDate(
            $schedule->id,
            '2025-03-01'
        );
    }

    public function test_recurring_resumes_after_pro_subscription_is_renewed(): void
    {
        $this->mockRecurringEmailService();

        $subscription = Subscription::where('user_id', $this->testUser->id)->first();
        $subscription->update([
            'ends_at' => now()->subDay(),
        ]);

        $schedule = $this->createSchedule(
            'monthly',
            '2025-02-01'
        );

        // Lewati saat expired
        $this->artisan('app:process-recurring-invoices')->assertExitCode(0);
        $this->assertDatabaseCount('invoices', 1);

        // Perpanjang Pro
        $subscription->update([
            'ends_at' => now()->addYear(),
        ]);

        // Simulasi waktu tiba di jadwal berikutnya (Maret)
        Carbon::setTestNow(Carbon::parse('2025-03-01 10:00:00'));

        $this->artisan('app:process-recurring-invoices')->assertExitCode(0);
        $this->assertDatabaseCount('invoices', 2);
        $this->assertScheduleDate($schedule->id, '2025-04-01');
    }

    public function test_dry_run_does_not_create_invoices_or_change_schedule(): void
    {
        $this->mockRecurringEmailService();

        $schedule = $this->createSchedule();

        $this->artisan(
            'app:process-recurring-invoices',
            ['--dry-run' => true]
        )
            ->expectsOutputToContain('DRY RUN: 1 recurring schedule(s) are due.')
            ->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 1);

        $this->assertScheduleDate(
            $schedule->id,
            '2025-02-01'
        );
    }

    public function test_creates_invoice_and_preserves_source_due_date_offset(): void
    {
        $this->mockRecurringEmailService();

        $schedule = $this->createSchedule();

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 2);

        $generated = Invoice::query()
            ->where('user_id', $this->testUser->id)
            ->where('recurring_payment_id', $schedule->id)
            ->firstOrFail();

        $this->assertSame('TEST-001-R20250201', $generated->invoice_number);
        $this->assertSame('2025-02-01', $generated->issue_date->toDateString());
        $this->assertSame('2025-03-03', $generated->due_date->toDateString());
        $this->assertSame('2025-02-01', Carbon::parse($generated->recurring_period_date)->toDateString());

        $this->assertScheduleDate($schedule->id, '2025-03-01');
    }

    public function test_existing_recurring_period_is_not_created_twice(): void
    {
        $this->mockRecurringEmailService();

        $schedule = $this->createSchedule();

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        // Simulasi jadwal gagal maju tetapi invoice periode tersebut sudah terbentuk
        $schedule->update([
            'next_payment_date' => '2025-02-01',
        ]);

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $periodInvoices = Invoice::query()
            ->where('user_id', $this->testUser->id)
            ->where('recurring_payment_id', $schedule->id)
            ->whereDate('recurring_period_date', '2025-02-01')
            ->get();

        $this->assertCount(1, $periodInvoices);
        $this->assertScheduleDate($schedule->id, '2025-03-01');
    }

    public function test_invoice_without_source_due_date_remains_without_due_date(): void
    {
        $this->mockRecurringEmailService();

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

    public function test_cancelling_source_invoice_deactivates_recurring_schedule(): void
    {
        $schedule = $this->createSchedule();

        $this->sourceInvoice->update([
            'status' => 'cancelled',
        ]);

        $this->assertDatabaseHas('recurring_payments', [
            'id' => $schedule->id,
            'status' => 'inactive',
        ]);

        $this->mockRecurringEmailService();

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        // Invoice sumber tetap satu, tidak ada invoice recurring baru.
        $this->assertDatabaseCount('invoices', 1);
    }

    public function test_cancelling_generated_invoice_does_not_deactivate_recurring_schedule(): void
    {
        $this->mockRecurringEmailService();

        $schedule = $this->createSchedule();

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $generated = Invoice::query()
            ->where('recurring_payment_id', $schedule->id)
            ->firstOrFail();

        $generated->update([
            'status' => 'cancelled',
        ]);

        $this->assertDatabaseHas('recurring_payments', [
            'id' => $schedule->id,
            'status' => 'active',
        ]);
    }
public function test_missed_periods_are_skipped_without_backdated_invoices(): void
{
    $this->mockRecurringEmailService();

    $schedule = $this->createSchedule(
        'monthly',
        '2024-12-01',
        null,
        '2024-01-01'
    );

    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    $this->assertDatabaseCount('invoices', 2);

    $generated = Invoice::query()
        ->where('recurring_payment_id', $schedule->id)
        ->firstOrFail();

    $this->assertSame(
        '2025-02-01',
        $generated->issue_date->toDateString()
    );

    $this->assertScheduleDate($schedule->id, '2025-03-01');

    // Eksekusi kedua tidak boleh membuat invoice duplikat.
    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    $this->assertDatabaseCount('invoices', 2);
    $this->assertScheduleDate($schedule->id, '2025-03-01');
}
public function test_missed_weekly_periods_are_skipped_until_today(): void
{
    $this->mockRecurringEmailService();

    // Simulasi tanggal sekarang: 1 Februari 2025.
    Carbon::setTestNow(Carbon::parse('2025-02-01 10:00:00'));

    // Anchor 4 Januari, tetapi jadwal berikutnya sudah tertinggal.
    $schedule = $this->createSchedule(
        'weekly',
        '2025-01-18',
        null,
        '2025-01-04'
    );

    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    // Hanya invoice untuk 1 Februari yang dibuat.
    $this->assertDatabaseCount('invoices', 2);

    $generated = Invoice::query()
        ->where('recurring_payment_id', $schedule->id)
        ->firstOrFail();

    $this->assertSame(
        '2025-02-01',
        $generated->issue_date->toDateString()
    );

    $this->assertScheduleDate(
        $schedule->id,
        '2025-02-08'
    );
}
    public function test_weekly_schedule_advances_by_one_week(): void
    {
        $this->mockRecurringEmailService();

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
        $this->mockRecurringEmailService();

        $schedule = $this->createSchedule(
            'monthly',
            '2025-01-31'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertScheduleDate($schedule->id, '2025-02-28');
    }
public function test_monthly_schedule_preserves_end_of_month_anchor(): void
{
    $this->mockRecurringEmailService();

    Carbon::setTestNow(Carbon::parse('2025-01-31 10:00:00'));

    $schedule = $this->createSchedule('monthly', '2025-01-31');

    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    $this->assertScheduleDate($schedule->id, '2025-02-28');

    Carbon::setTestNow(Carbon::parse('2025-02-28 10:00:00'));

    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    $this->assertScheduleDate($schedule->id, '2025-03-31');

    $this->assertDatabaseCount('invoices', 3);
}
public function test_yearly_schedule_preserves_leap_day_anchor(): void
{
   $this->mockRecurringEmailService();

// Pastikan Pro aktif sepanjang periode pengujian.
Subscription::where('user_id', $this->testUser->id)
    ->update([
        'starts_at' => '2023-01-01',
        'ends_at' => '2030-12-31',
    ]);

Carbon::setTestNow(Carbon::parse('2024-02-29 10:00:00'));

    $schedule = $this->createSchedule('yearly', '2024-02-29');

    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    $this->assertScheduleDate($schedule->id, '2025-02-28');

    Carbon::setTestNow(Carbon::parse('2025-02-28 10:00:00'));

    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    $this->assertScheduleDate($schedule->id, '2026-02-28');

    Carbon::setTestNow(Carbon::parse('2028-02-29 10:00:00'));

    $this->artisan('app:process-recurring-invoices')
        ->assertExitCode(0);

    $this->assertScheduleDate($schedule->id, '2029-02-28');

    $this->assertDatabaseCount('invoices', 4);
}
    public function test_yearly_schedule_advances_by_one_year(): void
    {
        $this->mockRecurringEmailService();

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
        $this->mockRecurringEmailService();

        $schedule = $this->createSchedule(
            'monthly',
            '2025-02-01',
            '2025-02-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $periodInvoices = Invoice::query()
            ->where('user_id', $this->testUser->id)
            ->where('recurring_payment_id', $schedule->id)
            ->whereDate('recurring_period_date', '2025-02-01')
            ->get();

        $this->assertCount(1, $periodInvoices);

        $this->assertDatabaseHas('recurring_payments', [
            'id' => $schedule->id,
            'status' => 'completed',
        ]);
    }

    public function test_creates_recurring_invoice_without_sending_real_email(): void
    {
        $schedule = $this->createSchedule(
            'monthly',
            '2025-02-01'
        );

        $emailService = Mockery::mock(
            RecurringInvoiceEmailService::class
        );

        $emailService->shouldReceive('send')
            ->once()
            ->with(Mockery::on(
                fn ($invoice) =>
                    $invoice instanceof Invoice
                    && (int) $invoice->recurring_payment_id === $schedule->id
                    && Carbon::parse(
                        $invoice->recurring_period_date
                    )->toDateString() === '2025-02-01'
            ))
            ->andReturn('failed');

        $this->app->instance(
            RecurringInvoiceEmailService::class,
            $emailService
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $this->assertDatabaseCount('invoices', 2);

        $generated = Invoice::query()
            ->where('recurring_payment_id', $schedule->id)
            ->firstOrFail();

        $this->assertSame(
            '2025-02-01',
            Carbon::parse(
                $generated->recurring_period_date
            )->toDateString()
        );

        $this->assertScheduleDate(
            $schedule->id,
            '2025-03-01'
        );
    }

    public function test_user_without_pro_subscription_skips_recurring(): void
    {
        $this->mockRecurringEmailService();

        // Hapus subscription Pro
        Subscription::where('user_id', $this->testUser->id)->delete();

        $schedule = $this->createSchedule(
            'monthly',
            '2025-02-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        // Tidak ada invoice baru yang dibuat
        $this->assertDatabaseCount('invoices', 1);

        // Jadwal dimajukan melewati tanggal yang dilewati
        $this->assertScheduleDate(
            $schedule->id,
            '2025-03-01'
        );
    }

    public function test_generated_invoice_has_correct_number_customer_items_nominal_and_due_date(): void
    {
        $this->mockRecurringEmailService();

        $schedule = $this->createSchedule(
            'monthly',
            '2025-02-01'
        );

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $generated = Invoice::with('items')
            ->where('recurring_payment_id', $schedule->id)
            ->firstOrFail();

        // 1. Nomor invoice benar sesuai konvensi
        $this->assertSame('TEST-001-R20250201', $generated->invoice_number);

        // 2. Customer ID sama dengan source invoice
        $this->assertSame($this->customer->id, $generated->customer_id);
        $this->assertSame($this->testUser->id, $generated->user_id);

        // 3. Nominal benar
        $this->assertEquals(100000, $generated->subtotal);
        $this->assertEquals(100000, $generated->total);
        $this->assertSame('IDR', $generated->currency);

        // 4. Due date memiliki offset yang sama (source issue 2025-01-01, due 2025-01-31 = 30 hari)
        $this->assertSame('2025-02-01', $generated->issue_date->toDateString());
        $this->assertSame('2025-03-03', $generated->due_date->toDateString());

        // 5. Item invoice tersalin dengan tepat
        $this->assertCount(1, $generated->items);
        $item = $generated->items->first();
        $this->assertSame('Test Product', $item->product_name);
        $this->assertEquals(1, $item->quantity);
        $this->assertEquals(100000, $item->unit_price);
        $this->assertEquals(100000, $item->subtotal);
    }

    public function test_recurring_data_is_isolated_between_different_users(): void
    {
        $this->mockRecurringEmailService();

        // Buat User Kedua dengan subscription Pro
        $user2 = User::factory()->create();
        $proPlan = Plan::where('slug', 'pro')->first();
        Subscription::create([
            'user_id'   => $user2->id,
            'plan_id'   => $proPlan->id,
            'status'    => 'active',
            'starts_at' => now()->subDay(),
            'ends_at'   => now()->addYear(),
        ]);

        $customer2 = Customer::create([
            'user_id'      => $user2->id,
            'name'         => 'Customer User 2',
            'company_name' => 'Company 2',
            'email'        => 'customer2@example.com',
            'phone'        => '0811111111',
            'address'      => 'Address 2',
        ]);

        $sourceInvoice2 = Invoice::create([
            'user_id'        => $user2->id,
            'customer_id'    => $customer2->id,
            'invoice_number' => 'INV-USER2-001',
            'issue_date'     => '2025-01-01',
            'due_date'       => '2025-01-15',
            'subtotal'       => 500000,
            'discount'       => 0,
            'tax'            => 0,
            'total'          => 500000,
            'currency'       => 'IDR',
            'status'         => 'draft',
            'payment_type'   => 'recurring',
            'payment_status' => 'pending',
        ]);

        InvoiceItem::create([
            'invoice_id'   => $sourceInvoice2->id,
            'product_name' => 'User 2 Service',
            'quantity'     => 2,
            'unit_price'   => 250000,
            'total'        => 500000,
        ]);

        $schedule1 = $this->createSchedule('monthly', '2025-02-01');

        $schedule2 = RecurringPayment::create([
        'invoice_id'        => $sourceInvoice2->id,
        'interval'          => 'monthly',
        'start_date'        => '2025-02-01',
        'next_payment_date' => '2025-02-01',
        'status'            => 'active',
    ]);

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        // User 1 mendapatkan 1 invoice baru miliknya
        $invoicesUser1 = Invoice::where('user_id', $this->testUser->id)->get();
        $this->assertCount(2, $invoicesUser1);
        $newInvUser1 = $invoicesUser1->where('id', '!=', $this->sourceInvoice->id)->first();
        $this->assertSame($this->customer->id, $newInvUser1->customer_id);
        $this->assertEquals(100000, $newInvUser1->total);

        // User 2 mendapatkan 1 invoice baru miliknya
        $invoicesUser2 = Invoice::where('user_id', $user2->id)->get();
        $this->assertCount(2, $invoicesUser2);
        $newInvUser2 = $invoicesUser2->where('id', '!=', $sourceInvoice2->id)->first();
        $this->assertSame($customer2->id, $newInvUser2->customer_id);
        $this->assertEquals(500000, $newInvUser2->total);

        // Pastikan tidak ada data yang tertukar
        $this->assertNotEquals($newInvUser1->user_id, $newInvUser2->user_id);
        $this->assertNotEquals($newInvUser1->customer_id, $newInvUser2->customer_id);
    }

    public function test_end_to_end_command_sends_email_via_gmail_mock_and_updates_invoice_to_sent(): void
    {
        // Hubungkan akun Google fake untuk testUser
        UserGoogleAccount::create([
            'user_id'       => $this->testUser->id,
            'google_id'     => 'test-google-id',
            'email'         => 'sender@example.com',
            'access_token'  => 'fake-token',
            'refresh_token' => 'fake-refresh',
            'token_type'    => 'Bearer',
            'scope'         => 'https://www.googleapis.com/auth/gmail.send',
            'expires_at'    => now()->addHour(),
        ]);

        $schedule = $this->createSchedule('monthly', '2025-02-01');

        $pdfBytes = '%PDF-1.4 mock recurring invoice';
        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $pdfMock->shouldReceive('generate')->once()->andReturn($pdfBytes);
        $this->app->instance(InvoicePdfService::class, $pdfMock);

        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $gmailMock->shouldReceive('sendInvoice')
            ->once()
            ->with(
                Mockery::type(UserGoogleAccount::class),
                'customer@example.com',
                Mockery::type('string'),
                Mockery::type('string'),
                Mockery::type('string'),
                $pdfBytes,
                Mockery::type('string')
            )
            ->andReturn('gmail-message-id-12345');
        $this->app->instance(GoogleGmailService::class, $gmailMock);

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        $generated = Invoice::where('recurring_payment_id', $schedule->id)->firstOrFail();

        // Status invoice diperbarui menjadi 'sent'
        $this->assertSame('sent', $generated->status);

        // Email log berstatus 'success'
        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id'      => $generated->id,
            'recipient_email' => 'customer@example.com',
            'status'          => 'success',
        ]);
    }

    public function test_gmail_failure_keeps_invoice_created_and_advances_schedule(): void
    {
        // Hubungkan akun Google fake
        UserGoogleAccount::create([
            'user_id'       => $this->testUser->id,
            'google_id'     => 'test-google-id-fail',
            'email'         => 'sender-fail@example.com',
            'access_token'  => 'fake-token',
            'refresh_token' => 'fake-refresh',
            'token_type'    => 'Bearer',
            'scope'         => 'https://www.googleapis.com/auth/gmail.send',
            'expires_at'    => now()->addHour(),
        ]);

        $schedule = $this->createSchedule('monthly', '2025-02-01');

        $pdfBytes = '%PDF-1.4 mock recurring invoice';
        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $pdfMock->shouldReceive('generate')->once()->andReturn($pdfBytes);
        $this->app->instance(InvoicePdfService::class, $pdfMock);

        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $gmailMock->shouldReceive('sendInvoice')
            ->once()
            ->andThrow(new \RuntimeException('Gmail API Connection Timeout'));
        $this->app->instance(GoogleGmailService::class, $gmailMock);

        $this->artisan('app:process-recurring-invoices')
            ->assertExitCode(0);

        // Invoice tetap dibuat dan TIDAK dibatalkan
        $this->assertDatabaseCount('invoices', 2);
        $generated = Invoice::where('recurring_payment_id', $schedule->id)->firstOrFail();
        $this->assertSame('draft', $generated->status);

        // Jadwal tetap dimajukan ke bulan depan
        $this->assertScheduleDate($schedule->id, '2025-03-01');

        // Email log tercatat sebagai 'pending' (memerlukan manual review agar tidak auto retry)
        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id'      => $generated->id,
            'recipient_email' => 'customer@example.com',
            'status'          => 'pending',
        ]);
    }
}
