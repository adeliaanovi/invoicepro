<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserGoogleAccount;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class GoogleMailConnectTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.google.client_id' => 'test-google-client-id',
            'services.google.client_secret' => 'test-google-client-secret',
            'services.google.mail_redirect' => 'http://localhost:8000/api/google-mail/callback',
            'services.frontend_url' => 'http://localhost:5173',
            'cache.default' => 'array',
        ]);
        Http::preventStrayRequests();
    }

    private function stateFor(User $user, ?int $timestamp = null): string
    {
        $nonce = Str::random(40);
        Cache::put('gmail_oauth_nonce:'.$nonce, (string) $user->id, now()->addMinutes(15));
        return Crypt::encryptString(json_encode([
            'user_id' => $user->id,
            'nonce' => $nonce,
            'time' => $timestamp ?? time(),
        ]));
    }

    private function fakeGoogle(?string $refreshToken = 'refresh_new', string $googleId = 'google-123'): void
    {
        $tokens = [
            'access_token' => 'access_new',
            'expires_in' => 3600,
            'token_type' => 'Bearer',
            'scope' => 'openid email https://www.googleapis.com/auth/gmail.send',
        ];
        if ($refreshToken !== null) {
            $tokens['refresh_token'] = $refreshToken;
        }
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response($tokens, 200),
            'https://www.googleapis.com/oauth2/v3/userinfo' => Http::response([
                'sub' => $googleId,
                'email' => 'billing@example.com',
                'email_verified' => true,
            ], 200),
        ]);
    }

    public function test_guest_is_not_allowed_to_connect_get_status_or_disconnect(): void
    {
        $this->getJson('/api/google-mail/connect')->assertUnauthorized();
        $this->getJson('/api/google-mail/status')->assertUnauthorized();
        $this->postJson('/api/google-mail/disconnect')->assertUnauthorized();
    }

    public function test_authenticated_user_receives_google_connect_url_with_state(): void
    {
        $user = User::factory()->create();
        $response = $this->actingAs($user, 'sanctum')->getJson('/api/google-mail/connect');
        $response->assertOk()->assertJsonStructure(['url']);
        $query = [];
        parse_str(parse_url($response->json('url'), PHP_URL_QUERY), $query);
        $this->assertSame('test-google-client-id', $query['client_id']);
        $this->assertSame('http://localhost:8000/api/google-mail/callback', $query['redirect_uri']);
        $this->assertSame('offline', $query['access_type']);
        $this->assertStringContainsString('https://www.googleapis.com/auth/gmail.send', $query['scope']);
        $state = json_decode(Crypt::decryptString($query['state']), true);
        $this->assertSame($user->id, $state['user_id']);
        $this->assertNotEmpty($state['nonce']);
    }

    public function test_callback_stores_encrypted_tokens_and_prevents_replay(): void
    {
        $user = User::factory()->create();
        $state = $this->stateFor($user);
        $this->fakeGoogle();
        $url = '/api/google-mail/callback?code=mock-code&state='.urlencode($state);
        $this->get($url)->assertRedirect();
        $account = $user->fresh()->googleMailAccount;
        $this->assertNotNull($account);
        $this->assertSame('billing@example.com', $account->email);
        $this->assertSame('access_new', $account->access_token);
        $this->assertSame('refresh_new', $account->refresh_token);
        $raw = DB::table('user_google_accounts')->where('user_id', $user->id)->first();
        $this->assertNotSame('access_new', $raw->access_token);
        $this->assertNotSame('refresh_new', $raw->refresh_token);
        $this->get($url)->assertRedirect();
        $this->assertStringContainsString('google_error=', $this->get($url)->headers->get('Location'));
    }

    public function test_reconnect_keeps_refresh_token_only_for_same_google_account(): void
    {
        $user = User::factory()->create();
        UserGoogleAccount::create([
            'user_id' => $user->id, 'google_id' => 'google-123',
            'email' => 'billing@example.com', 'access_token' => 'old-access',
            'refresh_token' => 'old-refresh', 'expires_at' => now()->subHour(),
        ]);
        $this->fakeGoogle(null, 'google-123');
        $this->get('/api/google-mail/callback?code=mock-code&state='.urlencode($this->stateFor($user)))
            ->assertRedirect();
        $this->assertSame('old-refresh', $user->fresh()->googleMailAccount->refresh_token);

        $this->fakeGoogle(null, 'DIFFERENT-google-account');
        $this->get('/api/google-mail/callback?code=mock-code&state='.urlencode($this->stateFor($user)))
            ->assertRedirect();
        $this->assertSame('google-123', $user->fresh()->googleMailAccount->google_id);
    }

    public function test_invalid_expired_or_missing_nonce_is_rejected(): void
    {
        $user = User::factory()->create();
        $this->get('/api/google-mail/callback?code=x&state=invalid')->assertRedirect();
        $expired = $this->stateFor($user, time() - 1000);
        $this->get('/api/google-mail/callback?code=x&state='.urlencode($expired))->assertRedirect();
        $nonceMissing = Crypt::encryptString(json_encode([
            'user_id' => $user->id, 'nonce' => Str::random(40), 'time' => time(),
        ]));
        $response = $this->get('/api/google-mail/callback?code=x&state='.urlencode($nonceMissing));
        $this->assertStringContainsString('google_error=', $response->headers->get('Location'));
        $this->assertDatabaseCount('user_google_accounts', 0);
    }

    public function test_status_disconnect_are_isolated_per_user(): void
    {
        $alice = User::factory()->create();
        $bob = User::factory()->create();
        foreach ([[$alice, 'alice@example.com'], [$bob, 'bob@example.com']] as [$user, $email]) {
            UserGoogleAccount::create([
                'user_id' => $user->id, 'google_id' => (string) $user->id,
                'email' => $email, 'access_token' => 'access',
                'refresh_token' => 'refresh', 'expires_at' => now()->addHour(),
            ]);
        }
        $this->actingAs($alice, 'sanctum')->getJson('/api/google-mail/status')
            ->assertOk()->assertJsonPath('email', 'alice@example.com')
            ->assertJsonMissingPath('access_token')->assertJsonMissingPath('refresh_token');
        $this->actingAs($bob, 'sanctum')->getJson('/api/google-mail/status')
            ->assertOk()->assertJsonPath('email', 'bob@example.com');
        Http::fake(['https://oauth2.googleapis.com/revoke' => Http::response([], 200)]);
        $this->actingAs($alice, 'sanctum')->postJson('/api/google-mail/disconnect')->assertOk();
        $this->assertDatabaseMissing('user_google_accounts', ['user_id' => $alice->id]);
        $this->assertDatabaseHas('user_google_accounts', ['user_id' => $bob->id]);
    }

    public function test_expired_token_can_be_refreshed(): void
    {
        $user = User::factory()->create();
        $account = UserGoogleAccount::create([
            'user_id' => $user->id, 'email' => 'billing@example.com',
            'access_token' => 'expired', 'refresh_token' => 'refresh',
            'expires_at' => now()->subMinute(),
        ]);
        Http::fake(['https://oauth2.googleapis.com/token' => Http::response([
            'access_token' => 'fresh-access', 'expires_in' => 3600,
        ], 200)]);
        $this->assertTrue($account->isExpired());
        $this->assertSame('fresh-access', $account->getFreshAccessToken());
        $this->assertSame('fresh-access', $account->fresh()->access_token);
        $this->assertFalse($account->fresh()->isExpired());
    }
}
