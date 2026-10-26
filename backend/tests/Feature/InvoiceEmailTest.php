<?php

namespace Tests\Feature;

use App\Mail\InvoiceMail;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceEmailLog;
use App\Models\InvoiceItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportException;
use Tests\TestCase;

class InvoiceEmailTest extends TestCase
{
    use RefreshDatabase;

    private function createTestInvoice(User $user, array $invoiceAttributes = [], ?Customer $customer = null): Invoice
    {
        if (!$customer) {
            $customer = Customer::create([
                'user_id' => $user->id,
                'name' => 'Budi Santoso',
                'company_name' => 'PT Pelanggan Maju',
                'email' => 'budi@example.com',
                'phone' => '081234567890',
            ]);
        }

        $invoice = Invoice::create(array_merge([
            'user_id' => $user->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-2026-0001',
            'issue_date' => '2026-10-20',
            'due_date' => '2026-11-20',
            'subtotal' => 1000000,
            'discount' => 50000,
            'tax' => 104500,
            'total' => 1054500,
            'currency' => 'IDR',
            'status' => 'draft',
            'payment_type' => 'one_time',
            'payment_status' => 'pending',
            'company_snapshot' => [
                'company_name' => 'PT Mitra Sejahtera',
                'email' => 'billing@mitra.com',
                'phone' => '021-9999999',
                'address' => 'Jakarta Selatan',
                'bank_name' => 'BCA',
                'bank_account_name' => 'PT Mitra Sejahtera',
                'bank_account_number' => '1234567890',
            ],
        ], $invoiceAttributes));

        InvoiceItem::create([
            'invoice_id' => $invoice->id,
            'product_name' => 'Jasa Pembuatan Software',
            'description' => 'Milestone 1',
            'quantity' => 1,
            'unit_price' => 1000000,
            'total_price' => 1000000,
        ]);

        return $invoice;
    }

    public function test_draft_invoice_changes_to_sent_after_successful_send(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user, ['status' => 'draft']);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Invoice sent successfully.',
                'data' => [
                    'invoice_id' => $invoice->id,
                    'recipient' => 'budi@example.com',
                    'status' => 'sent',
                ],
            ]);

        // Verifikasi Mail terkirim via Mail::fake
        Mail::assertSent(InvoiceMail::class, function (InvoiceMail $mail) use ($invoice) {
            return $mail->hasTo('budi@example.com')
                && $mail->invoice->id === $invoice->id;
        });

        // Verifikasi status invoice terupdate menjadi sent
        $this->assertEquals('sent', $invoice->fresh()->status);

        // Verifikasi log tercatat di database
        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $invoice->id,
            'recipient_email' => 'budi@example.com',
            'status' => 'success',
            'error_category' => null,
        ]);

        $log = InvoiceEmailLog::where('invoice_id', $invoice->id)->first();
        $this->assertNotNull($log->sent_at);
        $this->assertNotNull($log->attempted_at);
    }

    public function test_overdue_invoice_remains_overdue_after_resending(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user, [
            'status' => 'overdue',
            'payment_status' => 'pending',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Invoice sent successfully.',
                'data' => [
                    'invoice_id' => $invoice->id,
                    'status' => 'overdue',
                ],
            ]);

        Mail::assertSent(InvoiceMail::class);

        // Status invoice HARUS tetap overdue, tidak boleh berubah ke sent
        $this->assertEquals('overdue', $invoice->fresh()->status);
        $this->assertEquals('pending', $invoice->fresh()->payment_status);

        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $invoice->id,
            'status' => 'success',
        ]);
    }

    public function test_sent_invoice_remains_sent_after_resending(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user, [
            'status' => 'sent',
            'payment_status' => 'pending',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Invoice sent successfully.',
                'data' => [
                    'invoice_id' => $invoice->id,
                    'status' => 'sent',
                ],
            ]);

        Mail::assertSent(InvoiceMail::class);
        $this->assertEquals('sent', $invoice->fresh()->status);
    }

    public function test_viewed_invoice_remains_viewed_after_resending(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user, [
            'status' => 'viewed',
            'payment_status' => 'pending',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Invoice sent successfully.',
                'data' => [
                    'invoice_id' => $invoice->id,
                    'status' => 'viewed',
                ],
            ]);

        Mail::assertSent(InvoiceMail::class);
        $this->assertEquals('viewed', $invoice->fresh()->status);
    }

    public function test_paid_invoice_does_not_change_status_to_sent(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user, [
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(200);

        Mail::assertSent(InvoiceMail::class);

        // Status invoice tetap paid, tidak boleh turun ke sent
        $this->assertEquals('paid', $invoice->fresh()->status);
        $this->assertEquals('paid', $invoice->fresh()->payment_status);

        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $invoice->id,
            'status' => 'success',
        ]);
    }

    public function test_cannot_send_cancelled_invoice(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user, [
            'status' => 'cancelled',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Cancelled invoice cannot be sent.',
            ]);

        Mail::assertNothingSent();
        $this->assertEquals('cancelled', $invoice->fresh()->status);
    }

    public function test_cannot_send_invoice_if_customer_has_no_email(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $customerWithoutEmail = Customer::create([
            'user_id' => $user->id,
            'name' => 'Pelanggan Tanpa Email',
            'email' => null,
        ]);

        $invoice = $this->createTestInvoice($user, [], $customerWithoutEmail);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Customer does not have a valid email address.',
            ]);

        Mail::assertNothingSent();

        // Status invoice tetap draft
        $this->assertEquals('draft', $invoice->fresh()->status);
        $this->assertDatabaseCount('invoice_email_logs', 0);
    }

    public function test_cannot_send_invoice_belonging_to_another_user(): void
    {
        Mail::fake();

        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $invoice = $this->createTestInvoice($owner);

        $response = $this->actingAs($otherUser, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(404);
        Mail::assertNothingSent();
    }

    public function test_smtp_failure_is_handled_gracefully_and_logged_as_failed(): void
    {
        // Mock Mail facade agar melempar TransportException
        Mail::shouldReceive('to')
            ->once()
            ->with('budi@example.com')
            ->andReturnSelf();

        Mail::shouldReceive('send')
            ->once()
            ->andThrow(new TransportException('Failed to connect to smtp.gmail.com:587'));

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send");

        $response->assertStatus(500)
            ->assertJson([
                'message' => 'Failed to send invoice email. Please check your email configuration.',
                'error_category' => 'smtp_connection_failed',
            ]);

        // Status invoice TIDAK berubah (tetap draft)
        $this->assertEquals('draft', $invoice->fresh()->status);

        // Tercatat di tabel log sebagai failed dengan sent_at null
        $this->assertDatabaseHas('invoice_email_logs', [
            'invoice_id' => $invoice->id,
            'recipient_email' => 'budi@example.com',
            'status' => 'failed',
            'error_category' => 'smtp_connection_failed',
            'sent_at' => null,
        ]);
    }

    public function test_bank_details_block_is_hidden_when_bank_account_number_is_empty(): void
    {
        $user = User::factory()->create();

        // Invoice dengan bank_name terisi tapi nomor rekening kosong
        $invoiceWithoutAccountNumber = $this->createTestInvoice($user, [
            'company_snapshot' => [
                'company_name' => 'PT Mitra Sejahtera',
                'email' => 'billing@mitra.com',
                'bank_name' => 'BCA',
                'bank_account_name' => 'PT Mitra Sejahtera',
                'bank_account_number' => null, // kosong
            ],
        ]);

        $mailWithoutAccount = new InvoiceMail($invoiceWithoutAccountNumber);
        $this->assertNull($mailWithoutAccount->resolveBankDetails());

        $renderedHtml = $mailWithoutAccount->render();
        $this->assertStringNotContainsString('Informasi Transfer Bank', $renderedHtml);

        // Sebaliknya, jika bank_account_number terisi, blok bank harus muncul
        $invoiceWithAccountNumber = $this->createTestInvoice($user, [
            'invoice_number' => 'INV-2026-0002',
            'company_snapshot' => [
                'company_name' => 'PT Mitra Sejahtera',
                'email' => 'billing@mitra.com',
                'bank_name' => 'BCA',
                'bank_account_name' => 'PT Mitra Sejahtera',
                'bank_account_number' => '9876543210',
            ],
        ]);

        $mailWithAccount = new InvoiceMail($invoiceWithAccountNumber);
        $this->assertNotNull($mailWithAccount->resolveBankDetails());

        $renderedHtmlWithAccount = $mailWithAccount->render();
        $this->assertStringContainsString('Informasi Transfer Bank', $renderedHtmlWithAccount);
        $this->assertStringContainsString('9876543210', $renderedHtmlWithAccount);
    }

    public function test_email_delivery_history_is_recorded_correctly(): void
    {
        Mail::fake();

        $user = User::factory()->create();
        $invoice = $this->createTestInvoice($user);

        // Pengiriman pertama
        $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send")
            ->assertStatus(200);

        // Pengiriman kedua (misal: kirim ulang pengingat)
        $this->actingAs($user, 'sanctum')
            ->postJson("/api/invoices/{$invoice->id}/send")
            ->assertStatus(200);

        $this->assertCount(2, $invoice->fresh()->emailLogs);

        // Verifikasi detail endpoint show memuat emailLogs
        $detailResponse = $this->actingAs($user, 'sanctum')
            ->getJson("/api/invoices/{$invoice->id}");

        $detailResponse->assertStatus(200)
            ->assertJsonCount(2, 'invoice.email_logs');
    }

    public function test_email_renders_exact_subtotal_tax_and_total_from_invoice_matching_ppn(): void
    {
        $user = User::factory()->create();

        // Kasus persis seperti INV-2026-006: Subtotal 32.000, PPN 11% 3.520, Total 35.520
        $invoiceWithPpn = $this->createTestInvoice($user, [
            'invoice_number' => 'INV-2026-006',
            'subtotal' => 32000,
            'discount' => 0,
            'tax' => 3520,
            'total' => 35520,
        ]);

        $mail = new InvoiceMail($invoiceWithPpn);
        $renderedHtml = $mail->render();

        // Subtotal harus Rp 32.000
        $this->assertStringContainsString('Subtotal:', $renderedHtml);
        $this->assertStringContainsString('Rp 32.000', $renderedHtml);

        // Pajak harus tampil dengan nominal yang tersimpan: +Rp 3.520
        $this->assertStringContainsString('Pajak:', $renderedHtml);
        $this->assertStringContainsString('+Rp 3.520', $renderedHtml);

        // Total akhir harus Rp 35.520 (bukan Rp 32.000)
        $this->assertStringContainsString('Total:', $renderedHtml);
        $this->assertStringContainsString('Rp 35.520', $renderedHtml);
    }

    public function test_email_omits_tax_row_when_tax_is_zero_and_matches_subtotal(): void
    {
        $user = User::factory()->create();

        $invoiceZeroTax = $this->createTestInvoice($user, [
            'invoice_number' => 'INV-2026-007',
            'subtotal' => 32000,
            'discount' => 0,
            'tax' => 0,
            'total' => 32000,
        ]);

        $mail = new InvoiceMail($invoiceZeroTax);
        $renderedHtml = $mail->render();

        $this->assertStringContainsString('Subtotal:', $renderedHtml);
        $this->assertStringContainsString('Rp 32.000', $renderedHtml);

        // Baris pajak tidak boleh muncul jika pajak 0
        $this->assertStringNotContainsString('Pajak:', $renderedHtml);

        // Total akhir harus Rp 32.000
        $this->assertStringContainsString('Total:', $renderedHtml);
    }
}
