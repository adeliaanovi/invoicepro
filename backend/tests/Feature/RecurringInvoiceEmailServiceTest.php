<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceEmailLog;
use App\Models\User;
use App\Models\UserGoogleAccount;
use App\Services\GoogleGmailService;
use App\Services\InvoicePdfService;
use App\Services\RecurringInvoiceEmailService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class RecurringInvoiceEmailServiceTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected Customer $customer;
    protected Invoice $invoice;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();

        $this->customer = Customer::create([
            'user_id' => $this->user->id,
            'name' => 'Test Customer',
            'company_name' => 'Test Company',
            'email' => 'customer@example.com',
            'phone' => '081234567890',
            'address' => 'Test Address',
            'tax_number' => null,
        ]);

        $this->invoice = Invoice::create([
            'user_id' => $this->user->id,
            'customer_id' => $this->customer->id,
            'invoice_number' => 'TEST-EMAIL-001',
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(30)->toDateString(),
            'subtotal' => 100000,
            'discount' => 0,
            'tax' => 0,
            'total' => 100000,
            'currency' => 'IDR',
            'status' => 'draft',
            'payment_type' => 'recurring',
            'payment_status' => 'pending',
        ]);
    }

    private function connectFakeGmail(): UserGoogleAccount
    {
        return UserGoogleAccount::create([
            'user_id' => $this->user->id,
            'google_id' => 'test-google-id',
            'email' => 'sender@example.com',
            'access_token' => 'fake-access-token',
            'refresh_token' => 'fake-refresh-token',
            'token_type' => 'Bearer',
            'scope' => 'https://www.googleapis.com/auth/gmail.send',
            'expires_at' => now()->addHour(),
        ]);
    }

    public function test_invalid_recipient_does_not_call_gmail(): void
    {
        $this->customer->update([
            'email' => 'alamat-tidak-valid',
        ]);

        $pdf = Mockery::mock(InvoicePdfService::class);
        $gmail = Mockery::mock(GoogleGmailService::class);

        $pdf->shouldNotReceive('generate');
        $gmail->shouldNotReceive('sendInvoice');

        $service = new RecurringInvoiceEmailService($pdf, $gmail);

        $this->assertSame('failed', $service->send($this->invoice));

        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $this->invoice->id,
            'status' => 'failed',
            'error_category' => 'invalid_recipient',
        ]);
    }

    public function test_invoice_already_sent_is_not_sent_again(): void
    {
        $this->connectFakeGmail();

        InvoiceEmailLog::create([
            'invoice_id' => $this->invoice->id,
            'recipient_email' => 'customer@example.com',
            'status' => 'success',
            'attempted_at' => now(),
            'sent_at' => now(),
            'error_category' => null,
        ]);

        $pdf = Mockery::mock(InvoicePdfService::class);
        $gmail = Mockery::mock(GoogleGmailService::class);

        $pdf->shouldNotReceive('generate');
        $gmail->shouldNotReceive('sendInvoice');

        $service = new RecurringInvoiceEmailService($pdf, $gmail);

        $this->assertSame(
            'already_sent',
            $service->send($this->invoice)
        );

        $this->assertDatabaseCount('invoice_email_logs', 1);
    }

    public function test_pending_email_is_not_sent_again(): void
    {
        $this->connectFakeGmail();

        InvoiceEmailLog::create([
            'invoice_id' => $this->invoice->id,
            'recipient_email' => 'customer@example.com',
            'status' => 'pending',
            'attempted_at' => now(),
            'sent_at' => null,
            'error_category' => null,
        ]);

        $pdf = Mockery::mock(InvoicePdfService::class);
        $gmail = Mockery::mock(GoogleGmailService::class);

        $pdf->shouldNotReceive('generate');
        $gmail->shouldNotReceive('sendInvoice');

        $service = new RecurringInvoiceEmailService($pdf, $gmail);

        $this->assertSame(
            'manual_review',
            $service->send($this->invoice)
        );

        $this->assertDatabaseCount('invoice_email_logs', 1);
    }

    public function test_pdf_failure_does_not_create_pending_log(): void
    {
        $this->connectFakeGmail();

        $pdf = Mockery::mock(InvoicePdfService::class);
        $gmail = Mockery::mock(GoogleGmailService::class);

        $pdf->shouldReceive('generate')
            ->once()
            ->with(Mockery::on(
                fn ($invoice) => $invoice->id === $this->invoice->id
            ))
            ->andThrow(new RuntimeException('PDF test failure'));

        $gmail->shouldNotReceive('sendInvoice');

        $service = new RecurringInvoiceEmailService($pdf, $gmail);

        $this->assertSame('failed', $service->send($this->invoice));

        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $this->invoice->id,
            'status' => 'failed',
            'error_category' => 'preparation_failed',
        ]);

        $this->assertDatabaseMissing('invoice_email_logs', [
            'invoice_id' => $this->invoice->id,
            'status' => 'pending',
        ]);

        $this->assertSame('draft', $this->invoice->fresh()->status);
    }

    public function test_successful_send_updates_log_and_invoice_without_real_gmail(): void
    {
        $this->connectFakeGmail();

        $pdfBytes = "%PDF-1.4 fake test PDF";

        $pdf = Mockery::mock(InvoicePdfService::class);
        $gmail = Mockery::mock(GoogleGmailService::class);

        $pdf->shouldReceive('generate')
            ->once()
            ->andReturn($pdfBytes);

        $gmail->shouldReceive('sendInvoice')
            ->once()
            ->with(
                Mockery::type(UserGoogleAccount::class),
                'customer@example.com',
                Mockery::type('string'),
                Mockery::type('string'),
                Mockery::type('string'),
                $pdfBytes,
                Mockery::type('string'),
            )
            ->andReturn('fake-gmail-message-id');

        $service = new RecurringInvoiceEmailService($pdf, $gmail);

        $this->assertSame('sent', $service->send($this->invoice));

        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $this->invoice->id,
            'recipient_email' => 'customer@example.com',
            'status' => 'success',
            'error_category' => null,
        ]);

        $this->assertSame('sent', $this->invoice->fresh()->status);
    }

    public function test_gmail_exception_leaves_pending_for_manual_review(): void
    {
        $this->connectFakeGmail();

        $pdf = Mockery::mock(InvoicePdfService::class);
        $gmail = Mockery::mock(GoogleGmailService::class);

        $pdf->shouldReceive('generate')
            ->once()
            ->andReturn('%PDF-1.4 fake test PDF');

        $gmail->shouldReceive('sendInvoice')
            ->once()
            ->andThrow(new RuntimeException('Simulated Gmail failure'));

        $service = new RecurringInvoiceEmailService($pdf, $gmail);

        $this->assertSame(
            'manual_review',
            $service->send($this->invoice)
        );

        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $this->invoice->id,
            'status' => 'pending',
        ]);

        $this->assertSame('draft', $this->invoice->fresh()->status);
    }
}
