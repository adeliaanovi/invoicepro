<?php

namespace Tests\Feature;

use App\Models\CompanyProfile;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\InvoiceReminder;
use App\Models\Plan;
use App\Models\RecurringPayment;
use App\Models\Subscription;
use App\Models\User;
use App\Models\UserGoogleAccount;
use App\Services\GoogleGmailService;
use App\Services\InvoicePdfService;
use Carbon\Carbon;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Mockery;
use Tests\TestCase;

class SchedulerRailwayTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-11-10 08:00:00');

        $this->user = User::factory()->create([
            'email' => 'scheduler-test@example.com',
            'name'  => 'Scheduler Test User',
        ]);

        CompanyProfile::create([
            'user_id'             => $this->user->id,
            'company_name'        => 'PT Scheduler Test',
            'email'               => 'finance@schedulertest.com',
            'phone'               => '08123456789',
            'address'             => 'Jakarta',
            'bank_name'           => 'Bank Mandiri',
            'bank_account_number' => '1234567890',
            'bank_account_name'   => 'PT Scheduler Test',
            'timezone'            => 'Asia/Jakarta',
        ]);

        UserGoogleAccount::create([
            'user_id'       => $this->user->id,
            'google_id'     => 'test-google-id',
            'email'         => 'scheduler-test@example.com',
            'access_token'  => 'test-token',
            'refresh_token' => 'test-refresh',
            'token_type'    => 'Bearer',
            'scope'         => 'https://www.googleapis.com/auth/gmail.send',
            'expires_at'    => now()->addHour(),
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_schedule_list_contains_both_tasks_with_correct_cron_expressions(): void
    {
        $schedule = app(Schedule::class);
        $events = collect($schedule->events());

        $recurringEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:process-recurring-invoices'));
        $reminderEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:send-payment-reminders'));

        $this->assertNotNull($recurringEvent, 'app:process-recurring-invoices is not registered in scheduler');
        $this->assertNotNull($reminderEvent, 'app:send-payment-reminders is not registered in scheduler');

        // Target 2: Recurring runs every 2 minutes
        $this->assertSame('*/2 * * * *', $recurringEvent->expression);

        // Target 3: Payment reminder runs daily at 08:00
        $this->assertSame('0 8 * * *', $reminderEvent->expression);
    }

    public function test_both_scheduled_commands_have_without_overlapping_enabled(): void
    {
        $schedule = app(Schedule::class);
        $events = collect($schedule->events());

        $recurringEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:process-recurring-invoices'));
        $reminderEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:send-payment-reminders'));

        // Target 8: Pastikan proses recurring dan reminder tidak bertumpuk
        $this->assertTrue($recurringEvent->withoutOverlapping, 'app:process-recurring-invoices must have withoutOverlapping');
        $this->assertTrue($reminderEvent->withoutOverlapping, 'app:send-payment-reminders must have withoutOverlapping');
    }

    public function test_both_scheduled_commands_have_logging_and_output_capture(): void
    {
        $schedule = app(Schedule::class);
        $events = collect($schedule->events());

        $recurringEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:process-recurring-invoices'));
        $reminderEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:send-payment-reminders'));

        // Target 10: Log eksekusi dan output dapat diperiksa untuk troubleshooting
        $this->assertStringContainsString('scheduler-recurring.log', $recurringEvent->output ?? $recurringEvent->command);
        $this->assertStringContainsString('scheduler-reminders.log', $reminderEvent->output ?? $reminderEvent->command);
    }

    public function test_schedule_run_executes_cleanly_via_artisan(): void
    {
        // Target 4 & 9: php artisan schedule:run berjalan tanpa error
        Carbon::setTestNow('2026-11-10 14:01:00'); // Di menit ganjil, task */2 dan 08:00 tidak due
        $exitCode = Artisan::call('schedule:run');
        $this->assertSame(0, $exitCode);
    }

    public function test_recurring_command_processes_safely_and_prevents_duplicate_invoices(): void
    {
        $proPlan = Plan::create([
            'name'          => 'Pro Plan',
            'slug'          => 'pro',
            'price'         => 99000,
            'is_active'     => true,
            'billing_cycle' => 'monthly',
        ]);

        Subscription::create([
            'user_id'   => $this->user->id,
            'plan_id'   => $proPlan->id,
            'status'    => 'active',
            'starts_at' => now()->subDays(5),
            'ends_at'   => now()->addDays(25),
        ]);

        $customer = Customer::create([
            'user_id' => $this->user->id,
            'name'    => 'Recurring Customer',
            'email'   => 'customer@example.com',
        ]);

        $sourceInvoice = Invoice::create([
            'user_id'        => $this->user->id,
            'customer_id'    => $customer->id,
            'invoice_number' => 'INV-REC-SRC-001',
            'issue_date'     => now()->subMonth()->toDateString(),
            'due_date'       => now()->subMonth()->addDays(7)->toDateString(),
            'subtotal'       => 100000,
            'total'          => 100000,
            'status'         => 'sent',
            'payment_status' => 'paid',
        ]);

        InvoiceItem::create([
            'invoice_id'   => $sourceInvoice->id,
            'product_name' => 'Monthly Retainer',
            'quantity'     => 1,
            'unit_price'   => 100000,
        ]);

        RecurringPayment::create([
            'invoice_id'        => $sourceInvoice->id,
            'frequency'         => 'monthly',
            'start_date'        => now()->subMonth()->toDateString(),
            'next_payment_date' => now()->toDateString(),
            'status'            => 'active',
        ]);

        // Mock GoogleGmailService agar tidak mengirim email riil
        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $gmailMock->shouldReceive('sendInvoiceEmail')->andReturn(true);
        $this->app->instance(GoogleGmailService::class, $gmailMock);

        // Eksekusi pertama: harus membuat 1 invoice baru
        $this->artisan('app:process-recurring-invoices')->assertExitCode(0);

        $initialInvoicesCount = Invoice::where('user_id', $this->user->id)->count();
        $this->assertSame(2, $initialInvoicesCount); // Source + 1 newly generated

        // Eksekusi kedua: next_payment_date sudah maju, TIDAK boleh membuat invoice duplikat
        $this->artisan('app:process-recurring-invoices')->assertExitCode(0);

        $afterSecondRunCount = Invoice::where('user_id', $this->user->id)->count();
        $this->assertSame(2, $afterSecondRunCount); // Tetap 2, tidak ada duplikasi
    }

    public function test_payment_reminder_command_processes_due_reminders_safely(): void
    {
        $customer = Customer::create([
            'user_id' => $this->user->id,
            'name'    => 'Reminder Customer',
            'email'   => 'reminder-cust@example.com',
            'phone'   => '08123456789',
            'address' => 'Jakarta',
        ]);

        $invoice = Invoice::create([
            'user_id'        => $this->user->id,
            'customer_id'    => $customer->id,
            'invoice_number' => 'INV-REM-001',
            'issue_date'     => '2026-11-10',
            'due_date'       => '2026-11-10',
            'subtotal'       => 250000,
            'discount'       => 0,
            'tax'            => 0,
            'total'          => 250000,
            'amount_paid'    => 0,
            'currency'       => 'IDR',
            'status'         => 'sent',
            'payment_type'   => 'one_time',
            'payment_status' => 'pending',
            'auto_reminder'  => true,
        ]);

        InvoiceItem::create([
            'invoice_id'   => $invoice->id,
            'product_name' => 'Consulting Service',
            'quantity'     => 1,
            'unit_price'   => 250000,
        ]);

        // Mock PDF
        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $pdfMock->shouldReceive('generate')->andReturn('%PDF-1.4 fake PDF');
        $this->app->instance(InvoicePdfService::class, $pdfMock);

        // Mock Gmail
        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $gmailMock->shouldReceive('sendInvoice')->andReturn('gmail-id-999');
        $this->app->instance(GoogleGmailService::class, $gmailMock);

        // Jalankan command
        $this->artisan('app:send-payment-reminders', ['--invoice' => $invoice->id])
            ->expectsOutputToContain('Emails sent: 1')
            ->assertExitCode(0);

        $reminder = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', InvoiceReminder::TYPE_H)
            ->first();

        $this->assertNotNull($reminder);
        $this->assertSame(InvoiceReminder::STATUS_SENT, $reminder->status);
        $this->assertNotNull($reminder->sent_at);

        // Jalankan lagi: tidak boleh dikirim ulang (anti-duplikasi)
        $this->artisan('app:send-payment-reminders', ['--invoice' => $invoice->id])
            ->assertExitCode(0);

        $reminder->refresh();
        $this->assertSame(InvoiceReminder::STATUS_SENT, $reminder->status);
    }
}
