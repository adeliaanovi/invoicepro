<?php

namespace Tests\Feature;

use App\Mail\InvoiceMail;
use App\Models\CompanyProfile;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\User;
use App\Services\InvoicePdfService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CompanyLogoTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private CompanyProfile $profile;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.supabase.url' => 'https://test-project.supabase.co',
            'services.supabase.service_role_key' => 'test-service-key',
            'services.supabase.logo_bucket' => 'company-logos',
            'services.supabase.signature_bucket' => 'company-signatures',
        ]);

        $this->user = User::factory()->create();

        $this->profile = CompanyProfile::create([
            'user_id' => $this->user->id,
            'company_name' => 'Acme Corporation',
            'email' => 'acme@example.com',
            'phone' => '08123456789',
            'logo_url' => null,
        ]);
    }

    public function test_upload_new_logo_successfully(): void
    {
        Http::fake([
            'https://test-project.supabase.co/storage/v1/object/company-logos/*' => Http::response([], 200),
        ]);

        $file = UploadedFile::fake()->image('logo.png', 200, 200);

        $response = $this->actingAs($this->user)->postJson('/api/company-profile/logo', [
            'logo' => $file,
        ]);

        $response->assertOk()
            ->assertJsonPath('message', 'Logo berhasil diunggah.');

        $this->profile->refresh();
        $this->assertNotNull($this->profile->logo_url);
        $this->assertStringStartsWith('https://test-project.supabase.co/storage/v1/object/public/company-logos/', $this->profile->logo_url);

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && str_contains($request->url(), '/storage/v1/object/company-logos/');
        });
    }

    public function test_replace_old_logo_uploads_new_first_then_deletes_old(): void
    {
        $oldPath = '11111111-1111-1111-1111-111111111111.png';
        $oldUrl = "https://test-project.supabase.co/storage/v1/object/public/company-logos/{$oldPath}";
        $this->profile->update(['logo_url' => $oldUrl]);

        Http::fake([
            'https://test-project.supabase.co/storage/v1/object/company-logos/*' => Http::response([], 200),
        ]);

        $file = UploadedFile::fake()->image('new-logo.png', 300, 300);

        $response = $this->actingAs($this->user)->postJson('/api/company-profile/logo', [
            'logo' => $file,
        ]);

        $response->assertOk();

        $this->profile->refresh();
        $this->assertNotEquals($oldUrl, $this->profile->logo_url);
        $this->assertStringStartsWith('https://test-project.supabase.co/storage/v1/object/public/company-logos/', $this->profile->logo_url);

        // Pastikan DELETE dipanggil untuk file lama
        Http::assertSent(function ($request) use ($oldPath) {
            return $request->method() === 'DELETE'
                && str_contains($request->url(), "/company-logos/{$oldPath}");
        });
    }

    public function test_failed_upload_preserves_old_logo(): void
    {
        $oldUrl = 'https://test-project.supabase.co/storage/v1/object/public/company-logos/existing-logo.png';
        $this->profile->update(['logo_url' => $oldUrl]);

        // Simulasikan kegagalan upload ke Supabase (500)
        Http::fake([
            'https://test-project.supabase.co/storage/v1/object/company-logos/*' => Http::response('Server Error', 500),
        ]);

        $file = UploadedFile::fake()->image('failing.png', 200, 200);

        $response = $this->actingAs($this->user)->postJson('/api/company-profile/logo', [
            'logo' => $file,
        ]);

        $response->assertStatus(502);

        $this->profile->refresh();
        $this->assertEquals($oldUrl, $this->profile->logo_url);

        // Pastikan tidak ada penghapusan logo lama saat upload gagal
        Http::assertNotSent(function ($request) {
            return $request->method() === 'DELETE';
        });
    }

    public function test_failed_database_update_rolls_back_new_supabase_upload(): void
    {
        $oldUrl = 'https://test-project.supabase.co/storage/v1/object/public/company-logos/keep-me.png';
        $this->profile->update(['logo_url' => $oldUrl]);

        Http::fake([
            'https://test-project.supabase.co/storage/v1/object/company-logos/*' => Http::response([], 200),
        ]);

        // Listen ke event updating pada CompanyProfile untuk memicu exception database
        CompanyProfile::updating(function () {
            throw new \RuntimeException('Database connection lost during update.');
        });

        $file = UploadedFile::fake()->image('rollback-test.png', 200, 200);

        $response = $this->actingAs($this->user)->postJson('/api/company-profile/logo', [
            'logo' => $file,
        ]);

        $response->assertStatus(500);

        // Verifikasi bahwa file baru yang sempat diupload segera di-rollback (DELETE) dari Supabase
        Http::assertSent(function ($request) {
            return $request->method() === 'DELETE';
        });

        $this->profile->refresh();
        $this->assertEquals($oldUrl, $this->profile->logo_url);
    }

    public function test_user_can_delete_logo_and_removes_from_supabase(): void
    {
        $logoPath = '22222222-2222-2222-2222-222222222222.png';
        $logoUrl = "https://test-project.supabase.co/storage/v1/object/public/company-logos/{$logoPath}";
        $this->profile->update(['logo_url' => $logoUrl]);

        Http::fake([
            'https://test-project.supabase.co/storage/v1/object/company-logos/*' => Http::response([], 200),
        ]);

        $response = $this->actingAs($this->user)->deleteJson('/api/company-profile/logo');

        $response->assertOk()
            ->assertJsonPath('message', 'Logo berhasil dihapus.')
            ->assertJsonPath('company_profile.logo_url', null);

        $this->profile->refresh();
        $this->assertNull($this->profile->logo_url);

        // Supabase DELETE dipanggil untuk file yang benar
        Http::assertSent(function ($request) use ($logoPath) {
            return $request->method() === 'DELETE'
                && str_contains($request->url(), "/company-logos/{$logoPath}");
        });

        // Verifikasi saat halaman dimuat ulang (GET /api/company-profile), logo tetap null
        $reloadResponse = $this->actingAs($this->user)->getJson('/api/company-profile');
        $reloadResponse->assertOk()
            ->assertJsonPath('company_profile.logo_url', null);
    }

    public function test_delete_logo_does_not_call_supabase_for_foreign_url(): void
    {
        $foreignUrl = 'https://external-storage.example.com/images/other-logo.png';
        $this->profile->update(['logo_url' => $foreignUrl]);

        Http::fake();

        $response = $this->actingAs($this->user)->deleteJson('/api/company-profile/logo');

        $response->assertOk();

        $this->profile->refresh();
        $this->assertNull($this->profile->logo_url);

        // Tidak boleh ada request HTTP DELETE ke Supabase karena bukan URL bucket aplikasi
        Http::assertNothingSent();
    }

    public function test_logo_remains_visible_on_reload(): void
    {
        $logoUrl = 'https://test-project.supabase.co/storage/v1/object/public/company-logos/persistent.png';
        $this->profile->update(['logo_url' => $logoUrl]);

        $response = $this->actingAs($this->user)->getJson('/api/company-profile');

        $response->assertOk()
            ->assertJsonPath('company_profile.logo_url', $logoUrl);
    }

    public function test_destroy_company_profile_removes_logo_from_supabase(): void
    {
        $logoPath = '33333333-3333-3333-3333-333333333333.png';
        $logoUrl = "https://test-project.supabase.co/storage/v1/object/public/company-logos/{$logoPath}";
        $this->profile->update(['logo_url' => $logoUrl]);

        Http::fake([
            'https://test-project.supabase.co/storage/v1/object/company-logos/*' => Http::response([], 200),
        ]);

        $response = $this->actingAs($this->user)->deleteJson('/api/company-profile');

        $response->assertOk();
        $this->assertDatabaseMissing('company_profiles', ['id' => $this->profile->id]);

        Http::assertSent(function ($request) use ($logoPath) {
            return $request->method() === 'DELETE'
                && str_contains($request->url(), "/company-logos/{$logoPath}");
        });
    }

    public function test_invoice_email_and_pdf_preserve_logo_rendering(): void
    {
        $logoUrl = 'https://test-project.supabase.co/storage/v1/object/public/company-logos/invoice-logo.png';
        $this->profile->update(['logo_url' => $logoUrl]);

        $customer = Customer::create([
            'user_id' => $this->user->id,
            'name' => 'Client Inc',
            'email' => 'client@example.com',
        ]);

        $invoice = Invoice::create([
            'user_id' => $this->user->id,
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-LOGO-01',
            'issue_date' => now(),
            'subtotal' => 100000,
            'total' => 100000,
            'payment_type' => 'one_time',
            'status' => 'draft',
            'company_snapshot' => [
                'company_name' => 'Acme Corporation',
                'logo_url' => $logoUrl,
            ],
        ]);

        // Verifikasi InvoiceMail me-resolve logo dengan benar
        $mail = new InvoiceMail($invoice);
        $this->assertEquals($logoUrl, $mail->resolveSafeLogoUrl());

        // Verifikasi konten HTML email memuat URL logo
        $html = view('emails.invoice', $mail->content()->with)->render();
        $this->assertStringContainsString($logoUrl, $html);

        // Verifikasi InvoicePdfService tetap dapat men-generate PDF tanpa error
        $pdfService = app(InvoicePdfService::class);
        $pdfBytes = $pdfService->generate($invoice);
        $this->assertStringStartsWith('%PDF-', $pdfBytes);
    }
}