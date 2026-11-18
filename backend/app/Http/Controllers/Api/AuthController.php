<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Memastikan user memiliki subscription aktif.
     * Jika belum ada, otomatis buatkan subscription paket Free secara idempotent di dalam transaction.
     */
    private function ensureActiveSubscription(User $user): Subscription
    {
        $existing = Subscription::where('user_id', $user->id)
            ->where('status', 'active')
            ->where(function ($query) {
                $query->whereNull('ends_at')
                    ->orWhere('ends_at', '>', now());
            })
            ->lockForUpdate()
            ->latest()
            ->first();

        if ($existing) {
            return $existing;
        }

        $freePlan = Plan::where('slug', 'free')
            ->where('is_active', true)
            ->firstOrFail();

        return Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $freePlan->id,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => null,
        ]);
    }

    /**
     * Mengambil data user beserta subscription aktif.
     */
    private function userWithSubscription(User $user): array
    {
        $subscription = $user->subscriptions()
            ->where('status', 'active')
            ->where(function ($query) {
                $query->whereNull('ends_at')
                    ->orWhere('ends_at', '>', now());
            })
            ->with('plan')
            ->latest()
            ->first();

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'avatar' => $user->avatar,

            'subscription' => $subscription ? [
                'status' => $subscription->status,
                'starts_at' => $subscription->starts_at,
                'ends_at' => $subscription->ends_at,

                'plan' => $subscription->plan ? [
                    'id' => $subscription->plan->id,
                    'name' => $subscription->plan->name,
                    'slug' => $subscription->plan->slug,
                    'price' => $subscription->plan->price,
                    'billing_cycle' => $subscription->plan->billing_cycle,
                    'max_invoices' => $subscription->plan->max_invoices,
                    'max_products' => $subscription->plan->max_products,
                    'max_customers' => $subscription->plan->max_customers,
                    'template_limit' => $subscription->plan->template_limit,
                    'features' => $subscription->plan->features,
                ] : null,
            ] : null,
        ];
    }

    /**
     * Register user baru.
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = DB::transaction(function () use ($validated) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
            ]);

            $this->ensureActiveSubscription($user);

            return $user;
        });

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'message' => 'Registration successful.',
            'user' => $this->userWithSubscription($user),
            'token' => $token,
        ], 201);
    }

    /**
     * Login user.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        // Pastikan user memiliki subscription aktif secara atomic
        DB::transaction(function () use ($user) {
            $this->ensureActiveSubscription($user);
        });

        $user->tokens()->delete();

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'message' => 'Login successful.',
            'user' => $this->userWithSubscription($user),
            'token' => $token,
        ]);
    }

    /**
     * Logout user.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Logout successful.',
        ]);
    }

    /**
     * Mendapatkan data user yang sedang login.
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->userWithSubscription(
                $request->user()
            ),
        ]);
    }

    /**
     * Redirect ke Google OAuth URL.
     */
    public function redirectToGoogle(Request $request)
    {
        $frontendUrl = rtrim(config('services.frontend_url', 'http://localhost:5173'), '/');
        $clientId = config('services.google.client_id');
        $clientSecret = config('services.google.client_secret');
        $redirectUri = config('services.google.redirect');

        if (!$clientId || !$clientSecret || !$redirectUri) {
            $errorMsg = urlencode('Konfigurasi Google OAuth belum lengkap.');
            return redirect()->away("{$frontendUrl}/login?error={$errorMsg}");
        }

        if (class_exists(\Laravel\Socialite\Facades\Socialite::class)) {
            return \Laravel\Socialite\Facades\Socialite::driver('google')->stateless()->redirect();
        }

        $query = http_build_query([
            'client_id' => $clientId,
            'redirect_uri' => $redirectUri,
            'response_type' => 'code',
            'scope' => 'openid profile email',
            'access_type' => 'offline',
            'prompt' => 'select_account',
        ]);

        return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?' . $query);
    }

    /**
     * Menangani callback autentikasi dari Google.
     */
    public function handleGoogleCallback(Request $request): RedirectResponse
    {
        $frontendUrl = rtrim(config('services.frontend_url', 'http://localhost:5173'), '/');

        try {
            $googleId = null;
            $email = null;
            $name = null;
            $avatar = null;

            if ($request->query('error')) {
                throw new \Exception($request->query('error_description') ?: $request->query('error'));
            }

            if (class_exists(\Laravel\Socialite\Facades\Socialite::class)) {
                $socialiteUser = \Laravel\Socialite\Facades\Socialite::driver('google')->stateless()->user();
                $googleId = $socialiteUser->getId();
                $email = $socialiteUser->getEmail();
                $name = $socialiteUser->getName() ?? ($socialiteUser->getEmail() ? explode('@', $socialiteUser->getEmail())[0] : 'User');
                $avatar = $socialiteUser->getAvatar();
            } else {
                $code = $request->query('code');
                if (!$code) {
                    throw new \Exception('Authorization code tidak ditemukan.');
                }

                $tokenResponse = Http::asForm()
                    ->connectTimeout(10)
                    ->timeout(20)
                    ->retry(2, 300)
                    ->post('https://oauth2.googleapis.com/token', [
                        'code' => $code,
                        'client_id' => config('services.google.client_id'),
                        'client_secret' => config('services.google.client_secret'),
                        'redirect_uri' => config('services.google.redirect'),
                        'grant_type' => 'authorization_code',
                    ]);

                if (!$tokenResponse->successful()) {
                    throw new \Exception('Gagal menukar authorization code: ' . $tokenResponse->body());
                }

                $accessToken = $tokenResponse->json('access_token');

                $userResponse = Http::withToken($accessToken)
                    ->connectTimeout(10)
                    ->timeout(20)
                    ->retry(2, 300)
                    ->get('https://www.googleapis.com/oauth2/v3/userinfo');

                if (!$userResponse->successful()) {
                    throw new \Exception('Gagal mengambil data user dari Google.');
                }

                $userData = $userResponse->json();
                $googleId = $userData['sub'] ?? null;
                $email = $userData['email'] ?? null;
                $name = $userData['name'] ?? ($email ? explode('@', $email)[0] : 'User');
                $avatar = $userData['picture'] ?? null;
            }

            if (!$email) {
                throw new \Exception('Google tidak mengembalikan alamat email.');
            }

            // Cari atau buat user secara atomic
            $user = DB::transaction(function () use ($googleId, $email, $name, $avatar) {
                $hasGoogleIdColumn = Schema::hasColumn('users', 'google_id');
                $hasAvatarColumn = Schema::hasColumn('users', 'avatar');

                $targetUser = null;

                // 1. Cek berdasarkan google_id
                if ($googleId && $hasGoogleIdColumn) {
                    $existingByGoogle = User::where('google_id', $googleId)->first();
                    if ($existingByGoogle) {
                        $updates = [
                            'name' => $name ?: $existingByGoogle->name,
                        ];

                        if ($hasAvatarColumn) {
                            $updates['avatar'] = $avatar ?: $existingByGoogle->avatar;
                        }

                        $existingByGoogle->update($updates);
                        $targetUser = $existingByGoogle;
                    }
                }

                // 2. Cek berdasarkan email
                if (!$targetUser) {
                    $existingByEmail = User::where('email', $email)->first();
                    if ($existingByEmail) {
                        $updates = [];

                        if ($hasGoogleIdColumn) {
                            $updates['google_id'] = $googleId ?: $existingByEmail->google_id;
                        }

                        if ($hasAvatarColumn) {
                            $updates['avatar'] = $avatar ?: $existingByEmail->avatar;
                        }

                        if ($updates) {
                            $existingByEmail->update($updates);
                        }

                        $targetUser = $existingByEmail;
                    }
                }

                // 3. User baru jika belum ditemukan
                if (!$targetUser) {
                    $newUserData = [
                        'name' => $name,
                        'email' => $email,
                        'password' => Hash::make(Str::random(32)),
                        'role' => 'user',
                        'email_verified_at' => now(),
                    ];

                    if ($hasGoogleIdColumn) {
                        $newUserData['google_id'] = $googleId;
                    }

                    if ($hasAvatarColumn) {
                        $newUserData['avatar'] = $avatar;
                    }

                    $targetUser = User::create($newUserData);
                }

                // Pastikan user memiliki subscription aktif secara atomic
                $this->ensureActiveSubscription($targetUser);

                return $targetUser;
            });

            // Hapus token lama agar tidak menumpuk
            $user->tokens()->delete();

            // Buat token Sanctum baru
            $token = $user->createToken('auth-token')->plainTextToken;

            // Data user untuk frontend
            $payload = urlencode(json_encode(
                $this->userWithSubscription($user)
            ));

            return redirect()->away("{$frontendUrl}/auth/google/callback?token={$token}&user={$payload}");

        } catch (\Throwable $e) {
            Log::error('Google OAuth Error: ' . $e->getMessage(), [
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => $e->getTraceAsString(),
            ]);

            $message = $e instanceof ConnectionException
                ? 'Tidak bisa terhubung ke server Google. Periksa koneksi internet backend/PHP lalu coba lagi.'
                : 'Gagal masuk dengan Google: ' . $e->getMessage();

            $errorMsg = urlencode($message);
            return redirect()->away("{$frontendUrl}/login?error={$errorMsg}");
        }
    }
}
