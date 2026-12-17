<?php

namespace Tests\Feature;

use App\Models\CompanyProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CompanySignatureTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.supabase.url' => 'https://test.supabase.co',
            'services.supabase.service_role_key' => 'fake-key',
            'services.supabase.signature_bucket' => 'company-signatures',
            'services.supabase.logo_bucket' => 'company-logos',
        ]);
    }

    public function test_signature_returns_404_when_user_has_no_company_profile(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->getJson('/api/company-profile/signature/image');

        $response->assertStatus(404);
    }

    public function test_signature_returns_404_when_profile_has_no_signature(): void
    {
        $user = User::factory()->create();

        CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => null,
        ]);

        $response = $this->actingAs($user)->getJson('/api/company-profile/signature/image');

        $response->assertStatus(404);
    }

    public function test_signature_serves_valid_png_and_cleans_byte_offset(): void
    {
        $user = User::factory()->create();

        $uuid = '12345678-1234-1234-1234-123456789abc.png';

        CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => $uuid,
        ]);

        $pngPayload = "\x0A\x89PNG\r\n\x1A\nfake-png-content";

        Http::fake([
            'https://test.supabase.co/storage/v1/object/company-signatures/*' => Http::response(
                $pngPayload,
                200,
                ['Content-Type' => 'application/octet-stream']
            ),
        ]);

        $response = $this->actingAs($user)->get('/api/company-profile/signature/image');

        $response->assertStatus(200);

        $this->assertEquals(
            'image/png',
            $response->headers->get('Content-Type')
        );

        $this->assertStringStartsWith(
            "\x89PNG\r\n\x1A\n",
            $response->getContent()
        );
    }

    public function test_signature_serves_valid_jpeg(): void
    {
        $user = User::factory()->create();

        $uuid = 'abcdef01-1234-1234-1234-123456789abc.jpg';

        CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => $uuid,
        ]);

        $jpegPayload = "\xFF\xD8\xFF\xE0fake-jpeg-content";

        Http::fake([
            'https://test.supabase.co/storage/v1/object/company-signatures/*' => Http::response(
                $jpegPayload,
                200,
                ['Content-Type' => 'image/jpeg']
            ),
        ]);

        $response = $this->actingAs($user)->get('/api/company-profile/signature/image');

        $response->assertStatus(200);

        $this->assertEquals(
            'image/jpeg',
            $response->headers->get('Content-Type')
        );

        $this->assertStringStartsWith(
            "\xFF\xD8\xFF",
            $response->getContent()
        );
    }

    /**
     * Menguji upload tanda tangan baru ke Supabase.
     */
    public function test_upload_new_signature_successfully(): void
    {
        $user = User::factory()->create();

        $profile = CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => null,
        ]);

        Http::fake([
            'https://test.supabase.co/storage/v1/object/company-signatures/*' => Http::response([], 200),
        ]);

        $file = UploadedFile::fake()->image('signature.png');

        $response = $this->actingAs($user)->postJson(
            '/api/company-profile/signature',
            ['signature' => $file]
        );

        $response->assertOk()
            ->assertJsonPath(
                'message',
                'Tanda tangan berhasil diunggah.'
            );

        $profile->refresh();

        $this->assertNotNull($profile->signature_url);

        $this->assertMatchesRegularExpression(
            '/^[a-f0-9-]{36}\.png$/i',
            $profile->signature_url
        );

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && str_contains(
                    $request->url(),
                    '/storage/v1/object/company-signatures/'
                )
                && $request->hasHeader('Authorization', 'Bearer fake-key');
        });
    }

    /**
     * Menguji penggantian tanda tangan dan penghapusan file lama.
     */
    public function test_replace_old_signature_uploads_new_then_deletes_old(): void
    {
        $user = User::factory()->create();

        $oldPath = '11111111-1111-1111-1111-111111111111.png';

        $profile = CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => $oldPath,
        ]);

        Http::fake([
            'https://test.supabase.co/storage/v1/object/company-signatures/*' => Http::response([], 200),
        ]);

        $file = UploadedFile::fake()->image('new-signature.png');

        $response = $this->actingAs($user)->postJson(
            '/api/company-profile/signature',
            ['signature' => $file]
        );

        $response->assertOk();

        $profile->refresh();

        $this->assertNotEquals(
            $oldPath,
            $profile->signature_url
        );

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && str_contains($request->url(), '/company-signatures/');
        });

        Http::assertSent(function ($request) use ($oldPath) {
            return $request->method() === 'DELETE'
                && str_contains($request->url(), "/company-signatures/{$oldPath}");
        });
    }

    /**
     * Upload gagal tidak boleh menghilangkan tanda tangan lama.
     */
    public function test_failed_signature_upload_preserves_old_signature(): void
    {
        $user = User::factory()->create();

        $oldPath = '22222222-2222-2222-2222-222222222222.png';

        $profile = CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => $oldPath,
        ]);

        Http::fake([
            'https://test.supabase.co/storage/v1/object/company-signatures/*' => Http::response(
                'Server Error',
                500
            ),
        ]);

        $file = UploadedFile::fake()->image('failed-signature.png');

        $response = $this->actingAs($user)->postJson(
            '/api/company-profile/signature',
            ['signature' => $file]
        );

        $response->assertStatus(502);

        $profile->refresh();

        $this->assertEquals(
            $oldPath,
            $profile->signature_url
        );

        Http::assertNotSent(function ($request) {
            return $request->method() === 'DELETE';
        });
    }

    /**
     * Jika database gagal, file baru harus dihapus kembali.
     */
    public function test_failed_database_update_rolls_back_new_signature_upload(): void
    {
        $user = User::factory()->create();

        $oldPath = '33333333-3333-3333-3333-333333333333.png';

        $profile = CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => $oldPath,
        ]);

        Http::fake([
            'https://test.supabase.co/storage/v1/object/company-signatures/*' => Http::response([], 200),
        ]);

        CompanyProfile::updating(function () {
            throw new \RuntimeException(
                'Database connection lost.'
            );
        });

        $file = UploadedFile::fake()->image('rollback-signature.png');

        $response = $this->actingAs($user)->postJson(
            '/api/company-profile/signature',
            ['signature' => $file]
        );

        $response->assertStatus(500);

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && str_contains($request->url(), '/company-signatures/');
        });

        Http::assertSent(function ($request) {
            return $request->method() === 'DELETE'
                && str_contains($request->url(), '/company-signatures/');
        });

        $profile->refresh();

        $this->assertEquals(
            $oldPath,
            $profile->signature_url
        );
    }

    /**
     * Menghapus profil harus menghapus tanda tangan dari Supabase.
     */
    public function test_destroy_company_profile_removes_signature_from_supabase(): void
    {
        $user = User::factory()->create();

        $signaturePath = '44444444-4444-4444-4444-444444444444.png';

        $profile = CompanyProfile::create([
            'user_id' => $user->id,
            'company_name' => 'Acme Corp',
            'signature_url' => $signaturePath,
        ]);

        Http::fake([
            'https://test.supabase.co/storage/v1/object/company-signatures/*' => Http::response([], 200),
        ]);

        $response = $this->actingAs($user)->deleteJson(
            '/api/company-profile'
        );

        $response->assertOk();

        $this->assertDatabaseMissing('company_profiles', [
            'id' => $profile->id,
        ]);

        Http::assertSent(function ($request) use ($signaturePath) {
            return $request->method() === 'DELETE'
                && str_contains(
                    $request->url(),
                    "/company-signatures/{$signaturePath}"
                );
        });
    }


/**
 * Menguji penggantian tanda tangan lama yang tersimpan sebagai URL lengkap.
 */
public function test_replace_old_signature_stored_as_full_supabase_url(): void
{
    $user = User::factory()->create();

    $oldPath = '55555555-5555-5555-5555-555555555555.png';

    $oldUrl = 'https://test.supabase.co/storage/v1/object/public/company-signatures/'
        . $oldPath;

    $profile = CompanyProfile::create([
        'user_id' => $user->id,
        'company_name' => 'Acme Corp',
        'signature_url' => $oldUrl,
    ]);

    Http::fake([
        'https://test.supabase.co/storage/v1/object/company-signatures/*' =>
            Http::response([], 200),
    ]);

    $file = UploadedFile::fake()->image('new-signature.png');

    $response = $this->actingAs($user)->postJson(
        '/api/company-profile/signature',
        ['signature' => $file]
    );

    $response->assertOk();

    $profile->refresh();

    // Database harus menyimpan referensi tanda tangan baru.
    $this->assertNotEquals($oldUrl, $profile->signature_url);

    // File lama harus dihapus menggunakan path yang benar.
    Http::assertSent(function ($request) use ($oldPath) {
        return $request->method() === 'DELETE'
            && str_contains(
                $request->url(),
                "/company-signatures/{$oldPath}"
            )
            && $request->hasHeader(
                'Authorization',
                'Bearer fake-key'
            );
    });
}


/**
 * Jika penghapusan profil gagal, file logo dan tanda tangan
 * tidak boleh ikut terhapus dari Supabase.
 */
public function test_failed_profile_deletion_preserves_logo_and_signature_files(): void
{
    $user = User::factory()->create();

    $logoPath = '66666666-6666-6666-6666-666666666666.png';
    $signaturePath = '77777777-7777-7777-7777-777777777777.png';

    $logoUrl = 'https://test.supabase.co/storage/v1/object/public/company-logos/'
        . $logoPath;

    $profile = CompanyProfile::create([
        'user_id' => $user->id,
        'company_name' => 'Acme Corp',
        'logo_url' => $logoUrl,
        'signature_url' => $signaturePath,
    ]);

    Http::fake();

    // Simulasikan kegagalan saat database menghapus profil.
    CompanyProfile::deleting(function () {
        throw new \RuntimeException(
            'Simulated database deletion failure.'
        );
    });

    $response = $this->actingAs($user)->deleteJson(
        '/api/company-profile'
    );

    $response->assertStatus(500)
        ->assertJson([
            'message' => 'Gagal menghapus profil perusahaan.',
        ]);

    // Profil harus tetap tersimpan.
    $this->assertDatabaseHas('company_profiles', [
        'id' => $profile->id,
        'logo_url' => $logoUrl,
        'signature_url' => $signaturePath,
    ]);

    // Tidak boleh ada file yang dihapus dari Supabase.
    Http::assertNotSent(function ($request) {
        return $request->method() === 'DELETE';
    });
}

}
