<?php

namespace Tests\Feature;

use App\Mail\PaymentReminderMail;
use App\Models\CompanyProfile;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceReminder;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Models\UserGoogleAccount;
use App\Services\GoogleGmailService;
use App\Services\InvoicePdfService;
use App\Services\InvoiceReminderService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class InvoiceReminderTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected CompanyProfile $companyProfile;
    protected Customer $customer;
    protected UserGoogleAccount $googleAccount;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-11-10 08:00:00');

        $this->user = User::factory()->create();

        $this->companyProfile = CompanyProfile::create([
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

        $this->googleAccount = UserGoogleAccount::create([
            'user_id' => $this->user->id,
            'google_id' => 'test-google-id',
            'email' => 'sender@solusidigital.com',
            'access_token' => 'test-token',
            'refresh_token' => 'test-refresh',
            'token_type' => 'Bearer',
            'scope' => 'https://www.googleapis.com/auth/gmail.send',
            'expires_at' => now()->addHour(),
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

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function createTestInvoice(array $attributes = []): Invoice
    {
        return Invoice::create(array_merge([
            'user_id' => $this->user->id,
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-2026-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'subtotal' => 1000000,
            'discount' => 0,
            'tax' => 0,
            'total' => 1000000,
            'amount_paid' => 0,
            'currency' => 'IDR',
            'status' => 'sent',
            'payment_type' => 'one_time',
            'payment_status' => 'pending',
        ], $attributes));
    }

    public function test_schedules_reminders_on_invoice_creation(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-20',
        ]);

        $reminders = InvoiceReminder::where('invoice_id', $invoice->id)->get();

        $this->assertCount(5, $reminders);

        $types = $reminders->pluck('reminder_type')->all();
        $this->assertContains('H-3', $types);
        $this->assertContains('H-1', $types);
        $this->assertContains('hari_h', $types);
        $this->assertContains('H+3', $types);
        $this->assertContains('H+7', $types);

        foreach ($reminders as $rem) {
            $this->assertSame('2026-11-20', $rem->due_date_snapshot->toDateString());
            $this->assertSame('pending', $rem->status);
        }

        // Cek tanggal H-3 (2026-11-17), H-1 (2026-11-19), hari H (2026-11-20), H+3 (2026-11-23), H+7 (2026-11-27)
        $hMinus3 = $reminders->firstWhere('reminder_type', 'H-3');
        $this->assertSame('2026-11-17', $hMinus3->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        $hariH = $reminders->firstWhere('reminder_type', 'hari_h');
        $this->assertSame('2026-11-20', $hariH->scheduled_at->timezone('Asia/Jakarta')->toDateString());
    }

    public function test_respects_company_timezone(): void
    {
        $this->companyProfile->update(['timezone' => 'Asia/Makassar']);

        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-25',
        ]);

        $hMinus3 = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'H-3')
            ->first();

        $this->assertSame('2026-11-22', $hMinus3->scheduled_at->timezone('Asia/Makassar')->toDateString());
    }

    public function test_does_not_send_past_reminders_marks_them_skipped(): void
    {
        // Hari ini: 2026-11-10. Due date: 2026-11-11.
        // H-3 adalah 2026-11-08 (sudah lewat). H-1 adalah 2026-11-10 (hari ini).
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-11',
        ]);

        $hMinus3 = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'H-3')
            ->first();

        $this->assertSame('skipped', $hMinus3->status);
        $this->assertSame('missed_schedule', $hMinus3->error_category);

        $hMinus1 = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'H-1')
            ->first();

        $this->assertSame('pending', $hMinus1->status);
    }

    public function test_recalculates_schedule_when_due_date_changes_preserving_sent_history(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-15',
        ]);

        // Tandai H-3 sudah terkirim pada due date lama
        $oldHMinus3 = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'H-3')
            ->first();

        $oldHMinus3->update([
            'status' => 'sent',
            'sent_at' => now(),
        ]);

        // Ubah due date invoice menjadi 2026-11-25
        $invoice->update([
            'due_date' => '2026-11-25',
        ]);

        // Riwayat sent lama tidak boleh hilang
        $this->assertDatabaseHas('invoice_reminders', [
            'id' => $oldHMinus3->id,
            'invoice_id' => $invoice->id,
            'reminder_type' => 'H-3',
                        'status' => 'sent',
        ]);

        // Reminder baru untuk due date 2026-11-25 harus dibuat
        $newReminders = InvoiceReminder::where('invoice_id', $invoice->id)
            ->whereDate('due_date_snapshot', '2026-11-25')
            ->get();

        $this->assertCount(5, $newReminders);
        $this->assertContains('H-3', $newReminders->pluck('reminder_type')->all());
        $this->assertContains('hari_h', $newReminders->pluck('reminder_type')->all());
    }

    public function test_stops_and_cancels_reminders_when_invoice_is_paid(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-20',
        ]);

        $this->assertSame(5, InvoiceReminder::where('invoice_id', $invoice->id)->where('status', 'pending')->count());

        // Tandai lunas
        $invoice->update([
            'payment_status' => 'paid',
            'amount_paid' => 1000000,
        ]);

        $pendingCount = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('status', 'pending')
            ->count();

        $this->assertSame(0, $pendingCount);

        $cancelledCount = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('status', 'cancelled')
            ->count();

        $this->assertSame(5, $cancelledCount);
    }

    public function test_stops_and_cancels_reminders_when_invoice_is_cancelled(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-20',
        ]);

        $invoice->update([
            'status' => 'cancelled',
        ]);

        $this->assertSame(0, InvoiceReminder::where('invoice_id', $invoice->id)->where('status', 'pending')->count());
        $this->assertSame(5, InvoiceReminder::where('invoice_id', $invoice->id)->where('status', 'cancelled')->count());
    }

    public function test_displays_balance_due_including_partial_payment(): void
    {
        $invoice = $this->createTestInvoice([
            'total' => 1000000,
            'amount_paid' => 400000,
            'due_date' => '2026-11-10', // Hari H
        ]);

        $mail = new PaymentReminderMail($invoice, 'hari_h');
        $content = $mail->content();

        $this->assertSame('Rp 1.000.000', $content->with['formattedTotal']);
        $this->assertSame('Rp 400.000', $content->with['formattedAmountPaid']);
        $this->assertSame('Rp 600.000', $content->with['formattedBalanceDue']);
        $this->assertTrue($content->with['hasPartialPayment']);

        $rendered = view($content->view, $content->with)->render();
        $this->assertStringContainsString('Rp 1.000.000', $rendered);
        $this->assertStringContainsString('Rp 400.000', $rendered);
        $this->assertStringContainsString('Rp 600.000', $rendered);
        $this->assertStringContainsString('Sisa Tagihan', $rendered);

        $plain = $mail->buildPlainText();
        $this->assertStringContainsString('Sisa Tagihan: Rp 600.000', $plain);
        $this->assertStringContainsString('Sudah Dibayar: Rp 400.000', $plain);
    }

    public function test_successful_send_updates_reminder_without_real_gmail(): void
    {
        // Hari ini: 2026-11-10. Due date: 2026-11-10 (hari H)
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-10',
        ]);

        $pdfBytes = '%PDF-1.4 fake test PDF content';

        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $pdfMock->shouldReceive('generate')->once()->andReturn($pdfBytes);

        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $gmailMock->shouldReceive('sendInvoice')
            ->once()
            ->with(
                Mockery::type(UserGoogleAccount::class),
                'budi@majulancar.com',
                Mockery::type('string'),
                Mockery::type('string'),
                Mockery::type('string'),
                $pdfBytes,
                Mockery::type('string'),
            )
            ->andReturn('gmail-msg-12345');

        $service = new InvoiceReminderService($pdfMock, $gmailMock);

        $hariHReminder = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'hari_h')
            ->first();

        $status = $service->sendReminder($hariHReminder);

        $this->assertSame('sent', $status);
        $this->assertDatabaseHas('invoice_reminders', [
            'id' => $hariHReminder->id,
            'status' => 'sent',
            'recipient_email' => 'budi@majulancar.com',
            'error_category' => null,
        ]);
        $this->assertNotNull($hariHReminder->fresh()->sent_at);
    }

    public function test_uncertain_gmail_failure_sets_manual_review_and_does_not_auto_retry(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-10',
        ]);

        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $pdfMock->shouldReceive('generate')->once()->andReturn('%PDF-1.4 fake');

        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $gmailMock->shouldReceive('sendInvoice')
            ->once()
            ->andThrow(new RuntimeException('Gmail network timeout'));

        $service = new InvoiceReminderService($pdfMock, $gmailMock);

        $hariHReminder = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'hari_h')
            ->first();

        $status = $service->sendReminder($hariHReminder);

        $this->assertSame('manual_review', $status);
        $this->assertDatabaseHas('invoice_reminders', [
            'id' => $hariHReminder->id,
            'status' => 'manual_review',
            'error_category' => 'send_uncertain',
        ]);

        // Pastikan tidak dikirim ulang secara otomatis saat sendDueReminders dipanggil lagi
        $pdfMock->shouldNotReceive('generate');
        $gmailMock->shouldNotReceive('sendInvoice');

        $stats = $service->sendDueReminders();
        $this->assertSame(0, $stats['sent']);
    }

    public function test_invalid_recipient_is_marked_failed(): void
    {
        $this->customer->update(['email' => 'email-tidak-valid']);

        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-10',
        ]);

        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $gmailMock = Mockery::mock(GoogleGmailService::class);

        $pdfMock->shouldNotReceive('generate');
        $gmailMock->shouldNotReceive('sendInvoice');

        $service = new InvoiceReminderService($pdfMock, $gmailMock);

        $hariHReminder = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'hari_h')
            ->first();

        $status = $service->sendReminder($hariHReminder);

        $this->assertSame('failed', $status);
        $this->assertDatabaseHas('invoice_reminders', [
            'id' => $hariHReminder->id,
            'status' => 'failed',
            'error_category' => 'invalid_recipient',
        ]);
    }

    public function test_artisan_command_dry_run_does_not_send_emails(): void
    {
        $this->createTestInvoice([
            'due_date' => '2026-11-10',
        ]);

        $this->artisan('app:send-payment-reminders', ['--dry-run' => true])
            ->expectsOutputToContain('DRY RUN:')
            ->expectsOutputToContain('No emails were sent')
            ->assertExitCode(0);

        // Reminder hari H tetap pending
        $this->assertDatabaseHas('invoice_reminders', [
            'reminder_type' => 'hari_h',
            'status' => 'pending',
            'sent_at' => null,
        ]);
    }

    public function test_artisan_command_processes_due_reminders(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-10',
        ]);

        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $pdfMock->shouldReceive('generate')->andReturn('%PDF-1.4 fake PDF');
        $this->app->instance(InvoicePdfService::class, $pdfMock);

        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $gmailMock->shouldReceive('sendInvoice')->andReturn('gmail-id-999');
        $this->app->instance(GoogleGmailService::class, $gmailMock);

        $this->artisan('app:send-payment-reminders', ['--invoice' => $invoice->id])
            ->expectsOutputToContain('Emails sent: 1')
            ->assertExitCode(0);

        $this->assertDatabaseHas('invoice_reminders', [
            'invoice_id' => $invoice->id,
            'reminder_type' => 'hari_h',
            'status' => 'sent',
        ]);
    }
    public function test_prevents_duplicate_send_if_already_sent_or_processing(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-10',
        ]);

        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $gmailMock = Mockery::mock(GoogleGmailService::class);

        $pdfMock->shouldNotReceive('generate');
        $gmailMock->shouldNotReceive('sendInvoice');

        $service = new InvoiceReminderService($pdfMock, $gmailMock);

        $reminder = InvoiceReminder::where('invoice_id', $invoice->id)
            ->where('reminder_type', 'hari_h')
            ->first();

        // 1. Status sent
        $reminder->update(['status' => 'sent', 'sent_at' => now()]);
        $this->assertSame('skipped', $service->sendReminder($reminder));

        // 2. Status processing
        $reminder->update(['status' => 'processing']);
        $this->assertSame('skipped', $service->sendReminder($reminder));

        // 3. Status cancelled
        $reminder->update(['status' => 'cancelled']);
        $this->assertSame('skipped', $service->sendReminder($reminder));
    }

    public function test_invoice_without_due_date_does_not_create_reminders_until_set(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => null,
        ]);

        $this->assertSame(0, InvoiceReminder::where('invoice_id', $invoice->id)->count());

        $invoice->update(['due_date' => '2026-11-20']);

        $this->assertSame(5, InvoiceReminder::where('invoice_id', $invoice->id)->count());
    }
    public function test_auto_reminder_toggle_off_does_not_create_or_send_reminders(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-10',
            'auto_reminder' => false,
        ]);

        $this->assertFalse($invoice->auto_reminder);
        $this->assertFalse($invoice->automatic_payment_reminder);
        $this->assertSame(0, InvoiceReminder::where('invoice_id', $invoice->id)->count());

        $pdfMock = Mockery::mock(InvoicePdfService::class);
        $gmailMock = Mockery::mock(GoogleGmailService::class);
        $pdfMock->shouldNotReceive('generate');
        $gmailMock->shouldNotReceive('sendInvoice');

        $service = new InvoiceReminderService($pdfMock, $gmailMock);
        $stats = $service->sendDueReminders($invoice->id);

        $this->assertSame(0, $stats['sent']);
    }

    public function test_auto_reminder_toggled_from_on_to_off_cancels_pending_reminders(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-20',
            'auto_reminder' => true,
        ]);

        $this->assertSame(5, InvoiceReminder::where('invoice_id', $invoice->id)->where('status', 'pending')->count());

        $invoice->update(['auto_reminder' => false]);

        $this->assertSame(0, InvoiceReminder::where('invoice_id', $invoice->id)->where('status', 'pending')->count());
        $this->assertSame(5, InvoiceReminder::where('invoice_id', $invoice->id)->where('status', 'cancelled')->count());
        $this->assertSame('reminder_disabled', InvoiceReminder::where('invoice_id', $invoice->id)->first()->error_category);
    }

    public function test_auto_reminder_toggled_from_off_to_on_schedules_reminders(): void
    {
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-20',
            'auto_reminder' => false,
        ]);

        $this->assertSame(0, InvoiceReminder::where('invoice_id', $invoice->id)->count());

        $invoice->update(['auto_reminder' => true]);

        $this->assertSame(5, InvoiceReminder::where('invoice_id', $invoice->id)->where('status', 'pending')->count());
    }

    public function test_invoice_with_1_day_deadline_includes_due_date_information_in_initial_email(): void
    {
        $invoice = $this->createTestInvoice([
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-11',
        ]);

        $mail = new \App\Mail\InvoiceMail($invoice);
        $content = $mail->content();

        $this->assertTrue($content->with['isOneDayDeadline']);
        $this->assertNotEmpty($content->with['formattedDueDate']);

        $rendered = view($content->view, $content->with)->render();
        $this->assertStringContainsString('Perhatian: Batas Waktu Pembayaran 1 Hari', $rendered);
        $this->assertStringContainsString('1 Hari', $rendered);
        $this->assertStringContainsString($content->with['formattedDueDate'], $rendered);
    }

    public function test_reminders_schedule_for_1_day_due_date(): void
    {
        // Hari ini: 2026-11-10. Due date: 2026-11-11 (1 hari).
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-11',
        ]);

        $reminders = InvoiceReminder::where('invoice_id', $invoice->id)->get();
        $this->assertCount(5, $reminders);

        // H-3 (2026-11-08) sudah terlewat -> skipped
        $hMinus3 = $reminders->firstWhere('reminder_type', 'H-3');
        $this->assertSame('skipped', $hMinus3->status);
        $this->assertSame('missed_schedule', $hMinus3->error_category);

        // H-1 (2026-11-10) tepat hari ini -> pending
        $hMinus1 = $reminders->firstWhere('reminder_type', 'H-1');
        $this->assertSame('pending', $hMinus1->status);
        $this->assertSame('2026-11-10', $hMinus1->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        // hari_h (2026-11-11) besok -> pending
        $hariH = $reminders->firstWhere('reminder_type', 'hari_h');
        $this->assertSame('pending', $hariH->status);
        $this->assertSame('2026-11-11', $hariH->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        // H+3 dan H+7 -> pending
        $this->assertSame('pending', $reminders->firstWhere('reminder_type', 'H+3')->status);
        $this->assertSame('pending', $reminders->firstWhere('reminder_type', 'H+7')->status);
    }

    public function test_reminders_schedule_for_2_days_due_date(): void
    {
        // Hari ini: 2026-11-10. Due date: 2026-11-12 (2 hari).
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-12',
        ]);

        $reminders = InvoiceReminder::where('invoice_id', $invoice->id)->get();
        $this->assertCount(5, $reminders);

        // H-3 (2026-11-09) sudah terlewat -> skipped
        $hMinus3 = $reminders->firstWhere('reminder_type', 'H-3');
        $this->assertSame('skipped', $hMinus3->status);

        // H-1 (2026-11-11) besok -> pending
        $hMinus1 = $reminders->firstWhere('reminder_type', 'H-1');
        $this->assertSame('pending', $hMinus1->status);
        $this->assertSame('2026-11-11', $hMinus1->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        // hari_h (2026-11-12) -> pending
        $hariH = $reminders->firstWhere('reminder_type', 'hari_h');
        $this->assertSame('pending', $hariH->status);
        $this->assertSame('2026-11-12', $hariH->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        $this->assertSame('pending', $reminders->firstWhere('reminder_type', 'H+3')->status);
        $this->assertSame('pending', $reminders->firstWhere('reminder_type', 'H+7')->status);
    }

    public function test_reminders_schedule_for_3_days_due_date(): void
    {
        // Hari ini: 2026-11-10. Due date: 2026-11-13 (3 hari).
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-13',
        ]);

        $reminders = InvoiceReminder::where('invoice_id', $invoice->id)->get();
        $this->assertCount(5, $reminders);

        // Tidak ada yang terlewat, semua 5 pending
        $this->assertSame(5, $reminders->where('status', 'pending')->count());

        // H-3 (2026-11-10) jatuh pada hari ini
        $hMinus3 = $reminders->firstWhere('reminder_type', 'H-3');
        $this->assertSame('pending', $hMinus3->status);
        $this->assertSame('2026-11-10', $hMinus3->scheduled_at->timezone('Asia/Jakarta')->toDateString());
    }

    public function test_reminders_schedule_for_7_days_due_date(): void
    {
        // Hari ini: 2026-11-10. Due date: 2026-11-17 (7 hari).
        $invoice = $this->createTestInvoice([
            'due_date' => '2026-11-17',
        ]);

        $reminders = InvoiceReminder::where('invoice_id', $invoice->id)->get();
        $this->assertCount(5, $reminders);
        $this->assertSame(5, $reminders->where('status', 'pending')->count());

        $hMinus3 = $reminders->firstWhere('reminder_type', 'H-3');
        $this->assertSame('2026-11-14', $hMinus3->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        $hMinus1 = $reminders->firstWhere('reminder_type', 'H-1');
        $this->assertSame('2026-11-16', $hMinus1->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        $hariH = $reminders->firstWhere('reminder_type', 'hari_h');
        $this->assertSame('2026-11-17', $hariH->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        $hPlus3 = $reminders->firstWhere('reminder_type', 'H+3');
        $this->assertSame('2026-11-20', $hPlus3->scheduled_at->timezone('Asia/Jakarta')->toDateString());

        $hPlus7 = $reminders->firstWhere('reminder_type', 'H+7');
        $this->assertSame('2026-11-24', $hPlus7->scheduled_at->timezone('Asia/Jakarta')->toDateString());
    }

    public function test_api_create_and_update_invoice_persists_auto_reminder_and_due_date(): void
    {
        $this->actingAs($this->user);

        // 1. Create invoice with auto_reminder = false
        $createResponse = $this->postJson('/api/invoices', [
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-API-001',
            'issue_date' => '2026-11-10',
            'due_date' => '2026-11-20',
            'payment_type' => 'one_time',
            'auto_reminder' => false,
            'items' => [
                [
                    'product_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit_price' => 500000,
                ],
            ],
        ]);

        $createResponse->assertStatus(201);
        $invoiceId = $createResponse->json('invoice.id');
        $this->assertFalse($createResponse->json('invoice.auto_reminder'));
        $this->assertSame(0, InvoiceReminder::where('invoice_id', $invoiceId)->count());

        // 2. Update invoice with auto_reminder = true and new due_date = 2026-11-25
        $updateResponse = $this->putJson("/api/invoices/{$invoiceId}", [
            'auto_reminder' => true,
            'due_date' => '2026-11-25',
        ]);

        $updateResponse->assertOk();
        $this->assertTrue($updateResponse->json('invoice.auto_reminder'));
        $this->assertSame('2026-11-25', substr($updateResponse->json('invoice.due_date'), 0, 10));

        // Reminders must now be scheduled
        $this->assertSame(5, InvoiceReminder::where('invoice_id', $invoiceId)->where('status', 'pending')->count());
    }

    public function test_scheduler_configuration_includes_both_recurring_and_reminders(): void
    {
        $schedule = app(\Illuminate\Console\Scheduling\Schedule::class);
        $events = collect($schedule->events());

        $recurringEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:process-recurring-invoices'));
        $reminderEvent = $events->first(fn ($e) => str_contains($e->command ?? '', 'app:send-payment-reminders'));

        $this->assertNotNull($recurringEvent, 'Recurring invoice command is not scheduled');
        $this->assertNotNull($reminderEvent, 'Payment reminders command is not scheduled');

        $this->assertSame('*/2 * * * *', $recurringEvent->expression);
        $this->assertSame('0 8 * * *', $reminderEvent->expression);
    }
}