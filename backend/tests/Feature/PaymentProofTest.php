<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PaymentProof;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class PaymentProofTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private User $otherUser;
    private Customer $customer;
    private Invoice $invoice;
    private Payment $payment;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->otherUser = User::factory()->create();

        $this->customer = Customer::create([
            'user_id' => $this->user->id,
            'name' => 'PT Mitra Usaha',
            'email' => 'finance@mitrausaha.com',
            'phone' => '08123456789',
        ]);

        $this->invoice = $this->createInvoice();

        $this->payment = $this->createPublicPayment();

        config([
            'services.supabase.url' => 'https://test.supabase.co',
            'services.supabase.service_role_key' => 'test-service-key',
            'services.supabase.payment_proof_bucket' => 'payment-proofs',
        ]);

        Http::fake([
            '*' => Http::response([], 200),
        ]);
    }

    private function createInvoice(array $attributes = []): Invoice
    {
        return Invoice::create(array_merge([
            'user_id' => $this->user->id,
            'customer_id' => $this->customer->id,
            'invoice_number' => 'INV-' . Str::random(10),
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(30)->toDateString(),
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

    private function createPublicPayment(): Payment
    {
        return Payment::create([
            'user_id' => $this->user->id,
            'invoice_id' => $this->invoice->id,
            'subscription_id' => null,
            'payment_type' => 'one_time',
            'gateway' => 'midtrans',
            'transaction_id' => 'TX-' . Str::random(12),
            'public_token' => bin2hex(random_bytes(32)),
            'amount' => 1000000,
            'status' => 'pending',
        ]);
    }

    private function createProof(array $attributes = []): PaymentProof
    {
        return PaymentProof::create(array_merge([
            'invoice_id' => $this->invoice->id,
            'payment_id' => null,
            'amount' => 400000,
            'transfer_date' => now()->toDateString(),
            'proof_path' => 'proofs/test.pdf',
            'notes' => 'Transfer BCA',
            'status' => 'pending_review',
        ], $attributes));
    }

    // =====================================================
    // PUBLIC UPLOAD
    // =====================================================

    public function test_customer_can_upload_payment_proof(): void
    {
        $response = $this->withHeaders([
            'Accept' => 'application/json',
        ])->post(
            "/api/public/payments/{$this->payment->public_token}/proofs",
            [
                'amount' => 400000,
                'transfer_date' => now()->toDateString(),
                'proof' => UploadedFile::fake()->create(
                    'transfer.pdf',
                    100,
                    'application/pdf'
                ),
                'notes' => 'Transfer BCA',
            ]
        );

        $response->assertCreated()
            ->assertJsonPath('data.status', 'pending_review')
            ->assertJsonPath('data.amount', 400000);

        $this->assertDatabaseHas('payment_proofs', [
            'invoice_id' => $this->invoice->id,
            'status' => 'pending_review',
            'payment_id' => null,
        ]);

        Http::assertSent(function (ClientRequest $request) {
            return $request->method() === 'POST'
                && str_contains(
                    $request->url(),
                    '/storage/v1/object/payment-proofs/'
                );
        });
    }

    public function test_upload_rejects_invalid_public_token(): void
    {
        $response = $this->postJson(
            '/api/public/payments/invalid-token/proofs',
            []
        );

        $response->assertNotFound();
    }

    public function test_upload_rejects_invalid_file(): void
    {
        $response = $this->withHeaders([
            'Accept' => 'application/json',
        ])->post(
            "/api/public/payments/{$this->payment->public_token}/proofs",
            [
                'amount' => 400000,
                'transfer_date' => now()->toDateString(),
                'proof' => UploadedFile::fake()->create(
                    'malware.exe',
                    100,
                    'application/octet-stream'
                ),
            ]
        );

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('proof');

        $this->assertDatabaseCount('payment_proofs', 0);
    }

    public function test_upload_rejects_amount_exceeding_remaining_balance(): void
    {
        $response = $this->withHeaders([
            'Accept' => 'application/json',
        ])->post(
            "/api/public/payments/{$this->payment->public_token}/proofs",
            [
                'amount' => 1500000,
                'transfer_date' => now()->toDateString(),
                'proof' => UploadedFile::fake()->create(
                    'transfer.pdf',
                    100,
                    'application/pdf'
                ),
            ]
        );

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('amount');

        $this->assertDatabaseCount('payment_proofs', 0);
    }

    // =====================================================
    // OWNER ACCESS
    // =====================================================

    public function test_invoice_owner_can_view_payment_proofs(): void
    {
        $this->createProof();

        $response = $this->actingAs($this->user)
            ->getJson(
                "/api/invoices/{$this->invoice->id}/payment-proofs"
            );

        $response->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_other_user_cannot_view_payment_proofs(): void
    {
        $response = $this->actingAs($this->otherUser)
            ->getJson(
                "/api/invoices/{$this->invoice->id}/payment-proofs"
            );

        $response->assertNotFound();
    }

    // =====================================================
    // APPROVAL
    // =====================================================

    public function test_invoice_owner_can_approve_payment_proof(): void
    {
        $proof = $this->createProof();

        $response = $this->actingAs($this->user)
            ->postJson(
                "/api/invoices/{$this->invoice->id}/payment-proofs/{$proof->id}/approve"
            );

        $response->assertOk()
            ->assertJsonPath('data.proof.status', 'approved');

        $this->assertDatabaseHas('payments', [
            'invoice_id' => $this->invoice->id,
            'gateway' => 'manual',
            'status' => 'settlement',
            'amount' => 400000,
        ]);

        $this->assertDatabaseHas('payment_proofs', [
            'id' => $proof->id,
            'status' => 'approved',
            'reviewed_by' => $this->user->id,
        ]);

        $this->assertDatabaseHas('invoices', [
            'id' => $this->invoice->id,
            'amount_paid' => 400000,
            'payment_status' => 'partially_paid',
            'status' => 'sent',
        ]);
    }


public function test_approved_proof_cannot_be_approved_again(): void
{
    $proof = $this->createProof();

    // Simpan jumlah pembayaran sebelum approval.
    $initialPaymentCount = Payment::count();

    // Approval pertama harus berhasil.
    $this->actingAs($this->user)
        ->postJson(
            "/api/invoices/{$this->invoice->id}/payment-proofs/{$proof->id}/approve"
        )->assertOk();

    // Pastikan hanya satu pembayaran baru yang dibuat.
    $this->assertDatabaseCount(
        'payments',
        $initialPaymentCount + 1
    );

    // Approval kedua harus ditolak.
    $this->actingAs($this->user)
        ->postJson(
            "/api/invoices/{$this->invoice->id}/payment-proofs/{$proof->id}/approve"
        )->assertUnprocessable();

    // Pastikan tidak ada pembayaran duplikat.
    $this->assertDatabaseCount(
        'payments',
        $initialPaymentCount + 1
    );
}


    // =====================================================
    // REJECTION
    // =====================================================

    public function test_invoice_owner_can_reject_payment_proof(): void
    {
        $proof = $this->createProof();

        $response = $this->actingAs($this->user)
            ->postJson(
                "/api/invoices/{$this->invoice->id}/payment-proofs/{$proof->id}/reject",
                [
                    'rejection_reason' => 'Bukti transfer tidak valid.',
                ]
            );

        $response->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath(
                'data.rejection_reason',
                'Bukti transfer tidak valid.'
            );

        $this->assertDatabaseHas('payment_proofs', [
            'id' => $proof->id,
            'status' => 'rejected',
            'reviewed_by' => $this->user->id,
        ]);

        $this->assertDatabaseCount('payments', 1);
    }

    // =====================================================
    // DOWNLOAD
    // =====================================================

    public function test_invoice_owner_can_download_local_payment_proof(): void
    {
        Storage::fake('local');

        Storage::disk('local')->put(
            'proofs/test.pdf',
            'PDF test content'
        );

        $proof = $this->createProof();

        $response = $this->actingAs($this->user)
            ->get(
                "/api/invoices/{$this->invoice->id}/payment-proofs/{$proof->id}/download"
            );

        $response->assertOk()
            ->assertHeader(
                'Content-Disposition',
                'attachment; filename=Bukti-Pembayaran-' . $proof->id . '.pdf'
            );
    }
}
