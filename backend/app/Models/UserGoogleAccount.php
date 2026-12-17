<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class UserGoogleAccount extends Model
{
    protected $fillable = [
        'user_id', 'google_id', 'email', 'access_token', 'refresh_token',
        'token_type', 'scope', 'expires_at',
    ];

    protected $hidden = ['access_token', 'refresh_token'];

    protected function casts(): array
    {
        return [
            'access_token' => 'encrypted',
            'refresh_token' => 'encrypted',
            'expires_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isExpired(): bool
    {
        return $this->expires_at === null
            || $this->expires_at->lessThanOrEqualTo(now()->addMinute());
    }

    public function getFreshAccessToken(): string
    {
        if (! $this->isExpired() && ! empty($this->access_token)) {
            return $this->access_token;
        }

        if (empty($this->refresh_token)) {
            throw new RuntimeException('Refresh token tidak tersedia. Hubungkan kembali akun Gmail.');
        }

        $clientId = config('services.google.client_id');
        $clientSecret = config('services.google.client_secret');
        if (! $clientId || ! $clientSecret) {
            throw new RuntimeException('Konfigurasi Google OAuth belum lengkap.');
        }

        $response = Http::asForm()->timeout(15)->post('https://oauth2.googleapis.com/token', [
            'client_id' => $clientId,
            'client_secret' => $clientSecret,
            'refresh_token' => $this->refresh_token,
            'grant_type' => 'refresh_token',
        ]);

        // Jangan menyertakan body response/token Google dalam exception atau log.
        if (! $response->successful()) {
    \Illuminate\Support\Facades\Log::error('Google OAuth token refresh failed', [
        'http_status' => $response->status(),
        'error' => $response->json('error'),
        'error_description' => $response->json('error_description'),
    ]);

    throw new RuntimeException(
        'Gagal memperbarui token Gmail. Hubungkan kembali akun bila diperlukan.'
    );
}
        $data = $response->json();
        $accessToken = $data['access_token'] ?? null;
        if (! is_string($accessToken) || $accessToken === '') {
            throw new RuntimeException('Google tidak memberikan access token baru.');
        }

        $updates = [
            'access_token' => $accessToken,
            'expires_at' => now()->addSeconds(max(1, (int) ($data['expires_in'] ?? 3600))),
        ];
        if (! empty($data['refresh_token'])) {
            $updates['refresh_token'] = $data['refresh_token'];
        }
        $this->update($updates);

        return $accessToken;
    }
}
