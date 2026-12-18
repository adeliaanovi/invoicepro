<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserGoogleAccount;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

class GoogleMailController extends Controller
{
    private const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

    public function connect(Request $request): JsonResponse
    {
        $clientId = config('services.google.client_id');
        $clientSecret = config('services.google.client_secret');
        $redirectUri = config('services.google.mail_redirect');
        if (! $clientId || ! $clientSecret || ! $redirectUri) {
            return response()->json(['message' => 'Konfigurasi Google OAuth Gmail belum lengkap.'], 500);
        }

        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $nonce = Str::random(40);
        Cache::put('gmail_oauth_nonce:'.$nonce, (string) $user->id, now()->addMinutes(15));
        $state = Crypt::encryptString(json_encode([
            'user_id' => $user->id,
            'nonce' => $nonce,
            'time' => time(),
        ], JSON_THROW_ON_ERROR));

        $params = [
            'client_id' => $clientId,
            'redirect_uri' => $redirectUri,
            'response_type' => 'code',
            'scope' => 'openid email '.self::GMAIL_SEND_SCOPE,
            'access_type' => 'offline',
            'prompt' => 'consent',
            'state' => $state,
        ];

        return response()->json([
            'url' => 'https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query($params),
        ]);
    }

    public function callback(Request $request): RedirectResponse
    {
        // URL frontend harus berasal dari konfigurasi server, bukan request pengguna.
        $frontend = rtrim((string) config('services.frontend_url', 'http://localhost:5173'), '/');
        $errorRedirect = static function (string $message) use ($frontend): RedirectResponse {
            return redirect()->away($frontend.'/company?google_error='.rawurlencode($message));
        };

        if ($request->query('error')) {
            return $errorRedirect('Izin Gmail dibatalkan atau ditolak.');
        }

        $state = $request->query('state');
        $code = $request->query('code');
        if (! is_string($state) || $state === '' || ! is_string($code) || $code === '') {
            return $errorRedirect('Parameter OAuth tidak lengkap.');
        }

        try {
            $payload = json_decode(Crypt::decryptString($state), true, 512, JSON_THROW_ON_ERROR);
        } catch (Throwable $e) {
            return $errorRedirect('State OAuth tidak valid.');
        }

        if (! is_array($payload)
            || ! isset($payload['user_id'], $payload['nonce'], $payload['time'])
            || ! is_numeric($payload['user_id'])
            || ! is_string($payload['nonce'])
            || ! is_numeric($payload['time'])
            || (int) $payload['time'] > time() + 60
            || (int) $payload['time'] < time() - 900) {
            return $errorRedirect('State OAuth telah kedaluwarsa atau tidak valid.');
        }

        // Nonce WAJIB ditemukan, sesuai user, dan sekali pakai. Cache harus shared/persisten.
        $cachedUserId = Cache::pull('gmail_oauth_nonce:'.$payload['nonce']);
        if ($cachedUserId === null || (string) $cachedUserId !== (string) $payload['user_id']) {
            return $errorRedirect('Validasi keamanan OAuth gagal. Coba hubungkan ulang.');
        }

        $user = User::find($payload['user_id']);
        if (! $user) {
            return $errorRedirect('Pengguna tidak ditemukan.');
        }

        $clientId = config('services.google.client_id');
        $clientSecret = config('services.google.client_secret');
        $redirectUri = config('services.google.mail_redirect');
        if (! $clientId || ! $clientSecret || ! $redirectUri) {
            return $errorRedirect('Konfigurasi Google OAuth belum lengkap.');
        }

        try {
            $tokenResponse = Http::asForm()->timeout(20)->post('https://oauth2.googleapis.com/token', [
                'code' => $code,
                'client_id' => $clientId,
                'client_secret' => $clientSecret,
                'redirect_uri' => $redirectUri,
                'grant_type' => 'authorization_code',
            ]);
            if (! $tokenResponse->successful()) {
                return $errorRedirect('Gagal memverifikasi kode otorisasi Google.');
            }

            $tokens = $tokenResponse->json();
            $accessToken = $tokens['access_token'] ?? null;
            if (! is_string($accessToken) || $accessToken === '') {
                return $errorRedirect('Token akses Gmail tidak ditemukan.');
            }

            $scopes = preg_split('/\s+/', trim((string) ($tokens['scope'] ?? '')));
            if (! in_array(self::GMAIL_SEND_SCOPE, $scopes, true)) {
                return $errorRedirect('Izin untuk mengirim Gmail belum diberikan.');
            }

            $profileResponse = Http::withToken($accessToken)->timeout(15)
                ->get('https://www.googleapis.com/oauth2/v3/userinfo');
            if (! $profileResponse->successful()) {
                return $errorRedirect('Gagal membaca identitas akun Google.');
            }

            $profile = $profileResponse->json();
            $email = $profile['email'] ?? null;
            $googleId = $profile['sub'] ?? null;
            if (! is_string($email) || ! filter_var($email, FILTER_VALIDATE_EMAIL)
                || ($profile['email_verified'] ?? false) !== true
                || ! is_string($googleId) || $googleId === '') {
                return $errorRedirect('Identitas atau email Google belum terverifikasi.');
            }

            $existing = $user->googleMailAccount;
            $refreshToken = $tokens['refresh_token'] ?? null;
            // Token lama hanya bisa dipakai jika Google account tetap sama.
            if (! $refreshToken && $existing && $existing->google_id === $googleId) {
                $refreshToken = $existing->refresh_token;
            }
            if (! $refreshToken) {
                return $errorRedirect('Refresh token tidak tersedia. Hubungkan ulang Gmail dan setujui akses.');
            }

            UserGoogleAccount::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'google_id' => $googleId,
                    'email' => $email,
                    'access_token' => $accessToken,
                    'refresh_token' => $refreshToken,
                    'token_type' => $tokens['token_type'] ?? 'Bearer',
                    'scope' => $tokens['scope'],
                    'expires_at' => now()->addSeconds(max(1, (int) ($tokens['expires_in'] ?? 3600))),
                ]
            );

            return redirect()->away($frontend.'/company?google_connected=true');
        } catch (Throwable $e) {
            // Jangan log exception mentah: respons HTTP bisa memuat data sensitif.
            return $errorRedirect('Koneksi Gmail gagal diproses. Silakan coba lagi.');
        }
    }

    public function status(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $account = $user->googleMailAccount;
        if (! $account) {
            return response()->json([
                'connected' => false, 'email' => null,
                'connected_at' => null, 'expires_at' => null,
            ]);
        }

        return response()->json([
            'connected' => true,
            'email' => $account->email,
            'connected_at' => $account->created_at?->toIso8601String(),
            'expires_at' => $account->expires_at?->toIso8601String(),
        ]);
    }

    public function disconnect(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        $account = $user->googleMailAccount;
        if (! $account) {
            return response()->json(['message' => 'Akun Gmail belum terhubung.'], 404);
        }

        $revocationConfirmed = false;
        try {
            // Token dari deployment lama mungkin tidak dapat didekripsi dengan APP_KEY saat ini.
            $token = $account->refresh_token ?: $account->access_token;
            if ($token) {
                $revocationConfirmed = Http::asForm()->timeout(5)
                    ->post('https://oauth2.googleapis.com/revoke', ['token' => $token])
                    ->successful();
            }
        } catch (\Illuminate\Contracts\Encryption\DecryptException $e) {
            // Pengguna tetap dapat memutus koneksi miliknya dan melakukan otorisasi ulang.
            // Jangan mencatat token, ciphertext, atau exception mentah.
            \Illuminate\Support\Facades\Log::warning('Gmail disconnect: stored credentials cannot be decrypted.');
        } catch (\Illuminate\Http\Client\ConnectionException $e) {
            \Illuminate\Support\Facades\Log::warning('Gmail disconnect: Google revocation unavailable.');
        }

        $account->delete();

        return response()->json([
            'message' => $revocationConfirmed
                ? 'Koneksi Gmail telah diputus.'
                : 'Koneksi Gmail di InvoicePro telah diputus. Izin di Google belum terkonfirmasi dicabut; periksa akses aplikasi di akun Google bila diperlukan.',
        ]);
    }
}
