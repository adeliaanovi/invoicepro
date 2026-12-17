<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CompanyProfileController extends Controller
{
    /**
     * Menampilkan profil perusahaan milik user yang login.
     */
    public function show(Request $request): JsonResponse
    {
        $companyProfile = $request->user()->companyProfile;

        if (!$companyProfile) {
            return response()->json([
                'company_profile' => [
                    'company_name' => '',
                    'address' => '',
                    'phone' => '',
                    'email' => '',
                    'website' => '',
                    'logo_url' => null,
                    'has_company_password' => false,
                ],
            ]);
        }

        $data = $companyProfile->toArray();

        // Jangan pernah mengirim hash password ke frontend.
        unset($data['company_password_hash']);

        $data['has_company_password'] = !empty(
            $companyProfile->company_password_hash
        );

        return response()->json([
            'company_profile' => $data,
        ]);
    }

    /**
     * Membuat profil perusahaan dan password khususnya.
     */
    public function store(Request $request): JsonResponse
    {
        if ($request->user()->companyProfile) {
            return response()->json([
                'message' => 'Profil perusahaan sudah tersedia.',
            ], 409);
        }

        $validated = $request->validate(array_merge(
            $this->rules(),
            [
                'company_password' => [
                    'required',
                    'string',
                    'min:8',
                    'confirmed',
                ],
            ]
        ));

        $password = $validated['company_password'];
        unset($validated['company_password']);

        $companyProfile = $request->user()
            ->companyProfile()
            ->create($validated);

        $companyProfile->company_password_hash = Hash::make($password);
        $companyProfile->save();

        return response()->json([
            'message' => 'Profil perusahaan berhasil dibuat.',
            'company_profile' => $this->safeProfile($companyProfile),
        ], 201);
    }

    /**
     * Memperbarui profil perusahaan.
     *
     * company_password digunakan untuk membuat password pertama kali.
     * current_company_password digunakan untuk memverifikasi password
     * yang sudah pernah dibuat ketika rekening bank diubah.
     */
    public function update(Request $request): JsonResponse
    {
        $companyProfile = $request->user()->companyProfile;

        if (!$companyProfile) {
            return response()->json([
                'message' => 'Profil perusahaan belum dibuat.',
            ], 404);
        }

        $validated = $request->validate(array_merge(
            $this->rules(sometimes: true),
            [
                'company_password' => [
                    'sometimes',
                    'required',
                    'string',
                    'min:8',
                    'confirmed',
                ],
                'current_company_password' => [
                    'sometimes',
                    'required',
                    'string',
                ],
            ]
        ));

        $bankFields = [
            'bank_name',
            'bank_account_name',
            'bank_account_number',
        ];

        $isChangingBankInfo = collect($bankFields)->contains(
            fn ($field) =>
                array_key_exists($field, $validated)
                && $validated[$field] !== $companyProfile->{$field}
        );

        $newPassword = $validated['company_password'] ?? null;
        $currentPassword = $validated['current_company_password'] ?? null;

        unset(
            $validated['company_password'],
            $validated['current_company_password']
        );

        $hasCompanyPassword = !empty(
            $companyProfile->company_password_hash
        );

        /*
         * Profil lama yang belum mempunyai password:
         * izinkan pengguna membuat password khusus.
         *
         * Jika rekening juga diubah pada permintaan yang sama,
         * password baru tersebut menjadi password perlindungan
         * pertama untuk perubahan itu.
         */
        if (!$hasCompanyPassword && $newPassword !== null) {
            $companyProfile->company_password_hash = Hash::make(
                $newPassword
            );
        }

        /*
         * Jika password sudah ada, setiap perubahan rekening
         * wajib diverifikasi dengan password Company Profile.
         */
        if ($isChangingBankInfo && $hasCompanyPassword) {
            if (
                !$currentPassword
                || !Hash::check(
                    $currentPassword,
                    $companyProfile->company_password_hash
                )
            ) {
                throw ValidationException::withMessages([
                    'current_company_password' => [
                        'Password Company Profile salah.',
                    ],
                ]);
            }
        }

        /*
         * Jangan mengizinkan perubahan rekening pada profil lama
         * jika pengguna belum membuat password khusus.
         */
        if ($isChangingBankInfo && !$hasCompanyPassword && !$newPassword) {
            throw ValidationException::withMessages([
                'company_password' => [
                    'Buat Password Company Profile terlebih dahulu.',
                ],
            ]);
        }

        $companyProfile->fill($validated);
        $companyProfile->save();

        return response()->json([
            'message' => 'Profil perusahaan berhasil diperbarui.',
            'company_profile' => $this->safeProfile(
                $companyProfile->fresh()
            ),
        ]);
    }

    /**
     * Upload logo perusahaan.
     */

public function uploadLogo(Request $request): JsonResponse
{
    $companyProfile = $request->user()->companyProfile;

    if (!$companyProfile) {
        return response()->json([
            'message' => 'Buat profil perusahaan terlebih dahulu sebelum mengunggah logo.',
        ], 404);
    }

    $validated = $request->validate([
        'logo' => [
            'required',
            'file',
            'image',
            'mimes:png,jpg,jpeg',
            'max:2048',
        ],
    ]);

    try {
        $bucket = config(
            'services.supabase.logo_bucket',
            'company-logos'
        );

        $newPath = $this->uploadToSupabase(
            $validated['logo'],
            $bucket
        );
    } catch (\Throwable $e) {
        report($e);

        return response()->json([
            'message' => 'Logo gagal diunggah ke penyimpanan online.',
        ], 502);
    }

    $oldUrl = $companyProfile->logo_url;

    try {
        $companyProfile->update([
            'logo_url' => $this->publicSupabaseUrl(
                $bucket,
                $newPath
            ),
        ]);
    } catch (\Throwable $e) {
        $this->deleteFromSupabase($bucket, $newPath);
        report($e);

        return response()->json([
            'message' => 'Logo berhasil diunggah tetapi profil gagal diperbarui.',
        ], 500);
    }

    // Hapus objek lama hanya jika URL lama berasal dari bucket kita.
    if ($oldUrl) {
        $oldPath = $this->extractSupabasePath(
            $oldUrl,
            $bucket
        );

        if ($oldPath && $oldPath !== $newPath) {
            $this->deleteFromSupabase($bucket, $oldPath);
        }
    }

    return response()->json([
        'message' => 'Logo berhasil diunggah.',
        'company_profile' => $this->safeProfile(
            $companyProfile->fresh()
        ),
    ]);
}


    /**
     * Menghapus logo perusahaan.
     */
    public function deleteLogo(Request $request): JsonResponse
    {
        $companyProfile = $request->user()->companyProfile;

        if (!$companyProfile) {
            return response()->json([
                'message' => 'Profil perusahaan tidak ditemukan.',
            ], 404);
        }

        $oldUrl = $companyProfile->logo_url;

        if (!$oldUrl) {
            return response()->json([
                'message' => 'Logo perusahaan tidak ditemukan.',
            ], 404);
        }

        $bucket = config(
            'services.supabase.logo_bucket',
            'company-logos'
        );

        $oldPath = $this->extractSupabasePath(
            $oldUrl,
            $bucket
        );

        try {
            $companyProfile->update([
                'logo_url' => null,
            ]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Gagal memperbarui profil perusahaan.',
            ], 500);
        }

        if ($oldPath) {
            $this->deleteFromSupabase($bucket, $oldPath);
        }

        return response()->json([
            'message' => 'Logo berhasil dihapus.',
            'company_profile' => $this->safeProfile(
                $companyProfile->fresh()
            ),
        ]);
    }


/**
 * Menghapus profil jika belum pernah digunakan pada invoice.
 */
public function destroy(Request $request): JsonResponse
{
    $companyProfile = $request->user()->companyProfile;

    if (!$companyProfile) {
        return response()->json([
            'message' => 'Profil perusahaan tidak ditemukan.',
        ], 404);
    }

    if ($request->user()->invoices()->exists()) {
        return response()->json([
            'message' =>
                'Profil tidak dapat dihapus karena sudah digunakan pada invoice.',
        ], 409);
    }

    // Simpan referensi file sebelum profil dihapus.
    $logoBucket = config(
        'services.supabase.logo_bucket',
        'company-logos'
    );

    $signatureBucket = config(
        'services.supabase.signature_bucket',
        'company-signatures'
    );

    $logoPath = $companyProfile->logo_url
        ? $this->extractSupabasePath(
            $companyProfile->logo_url,
            $logoBucket
        )
        : null;

    $signaturePath = $companyProfile->signature_url;

    // Pastikan referensi tanda tangan aman sebelum dihapus.
    if (
        !is_string($signaturePath) ||
        !preg_match(
            '/^[a-f0-9-]{36}\.(png|jpe?g)$/i',
            $signaturePath
        )
    ) {
        $signaturePath = null;
    }

    // Hapus profil dari database terlebih dahulu.
    try {
        if (!$companyProfile->delete()) {
            throw new \RuntimeException(
                'Profil perusahaan gagal dihapus.'
            );
        }
    } catch (\Throwable $e) {
        report($e);

        return response()->json([
            'message' => 'Gagal menghapus profil perusahaan.',
        ], 500);
    }

    // Hapus file Storage setelah database berhasil dihapus.
    if ($logoPath) {
        $this->deleteFromSupabase(
            $logoBucket,
            $logoPath
        );
    }

    if ($signaturePath) {
        $this->deleteFromSupabase(
            $signatureBucket,
            $signaturePath
        );
    }

    return response()->json([
        'message' => 'Profil perusahaan berhasil dihapus.',
    ]);
}


    /**
     * Menghapus field sensitif dari respons API.
     */
    private function safeProfile(CompanyProfile $companyProfile): array
    {
        $data = $companyProfile->toArray();

        unset($data['company_password_hash']);

        $data['has_company_password'] = !empty(
            $companyProfile->company_password_hash
        );

        return $data;
    }

    /**
     * Aturan validasi profil.
     */
    private function rules(bool $sometimes = false): array
    {
        $nameRule = $sometimes
            ? ['sometimes', 'required', 'string', 'max:255']
            : ['required', 'string', 'max:255'];

        return [
            'company_name' => $nameRule,
            'logo_url' => ['nullable', 'string', 'max:2048'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string'],
            'tax_number' => ['nullable', 'string', 'max:100'],
            'website' => ['nullable', 'string', 'max:255'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'bank_account_name' => ['nullable', 'string', 'max:255'],
            'bank_account_number' => ['nullable', 'string', 'max:100'],
            'default_currency' => ['nullable', 'string', 'size:3'],
            'default_tax_rate' => [
                'nullable',
                'numeric',
                'min:0',
                'max:100',
            ],
            'default_payment_terms' => [
                'nullable',
                'string',
                'max:255',
            ],
            'invoice_footer' => ['nullable', 'string'],

            'timezone' => [
                'sometimes',
                'required',
                'timezone',
            ],
        ];
    }


/**
 * Upload gambar tanda tangan ke private Supabase Storage.
 */
public function uploadSignature(Request $request): JsonResponse
{
    $companyProfile = $request->user()->companyProfile;

    if (!$companyProfile) {
        return response()->json([
            'message' => 'Buat profil perusahaan terlebih dahulu.',
        ], 404);
    }

    $validated = $request->validate([
        'signature' => [
            'required',
            'file',
            'image',
            'mimes:png,jpg,jpeg',
            'max:2048',
        ],
    ]);

    $bucket = config(
        'services.supabase.signature_bucket',
        'company-signatures'
    );

    try {
        $newPath = $this->uploadToSupabase(
            $validated['signature'],
            $bucket
        );
    } catch (\Throwable $e) {
        report($e);

        return response()->json([
            'message' => 'Tanda tangan gagal diunggah ke Supabase Storage.',
        ], 502);
    }

    $oldPath = $companyProfile->signature_url;

    try {
        $companyProfile->signature_url = $newPath;
        $companyProfile->save();
    } catch (\Throwable $e) {
        $this->deleteFromSupabase($bucket, $newPath);
        report($e);

        return response()->json([
            'message' => 'Tanda tangan terunggah, tetapi profil gagal diperbarui.',
        ], 500);
    }

    // Normalisasi referensi tanda tangan lama.
if (is_string($oldPath) && str_contains($oldPath, '://')) {
    $oldPath = $this->extractSupabasePath($oldPath, $bucket);
}

// Hapus file lama setelah database berhasil diperbarui.
if ($oldPath && $oldPath !== $newPath) {
    $this->deleteFromSupabase($bucket, $oldPath);
}

    return response()->json([
        'message' => 'Tanda tangan berhasil diunggah.',
        'company_profile' => $this->safeProfile(
            $companyProfile->fresh()
        ),
    ]);
}



public function showSignature(Request $request)
{
    $companyProfile = $request->user()->companyProfile;

    if (!$companyProfile || !$companyProfile->signature_url) {
        return response()->json([
            'message' => 'Tanda tangan belum tersedia.',
        ], 404);
    }

    $bucket = config(
        'services.supabase.signature_bucket',
        'company-signatures'
    );

    $path = $companyProfile->signature_url;

if (
    !is_string($path) ||
    !preg_match('/^[a-f0-9-]{36}\.(png|jpe?g)$/i', $path)
) {
    return response()->json([
        'message' => 'Referensi tanda tangan tidak valid.',
    ], 404);
}

    $baseUrl = rtrim(config('services.supabase.url'), '/');
    $key = config('services.supabase.service_role_key');

    try {
        $response = Http::withHeaders([
            'apikey' => $key,
            'Authorization' => 'Bearer ' . $key,
        ])->get(
            "{$baseUrl}/storage/v1/object/{$bucket}/{$path}"
        );

        if (!$response->successful()) {
            return response()->json([
                'message' => 'Gambar tanda tangan gagal diambil.',
            ], 502);
        }


$body = $response->body();

\Illuminate\Support\Facades\Log::info('Signature download diagnostic', [
    'size' => strlen($body),
    'sha256' => hash('sha256', $body),
    'first_bytes' => bin2hex(substr($body, 0, 8)),
]);

$pngHeader = "\x89PNG\r\n\x1A\n";
$jpegHeader = "\xFF\xD8\xFF";

$isPng = str_contains($body, $pngHeader);
$isJpeg = str_contains($body, $jpegHeader);

if ($isPng) {
    $imageOffset = strpos($body, $pngHeader);
    if ($imageOffset > 0) {
        $body = substr($body, $imageOffset);
    }
    $contentType = 'image/png';
} elseif ($isJpeg) {
    $imageOffset = strpos($body, $jpegHeader);
    if ($imageOffset > 0) {
        $body = substr($body, $imageOffset);
    }
    $contentType = 'image/jpeg';
} else {
    $rawCt = strtolower(trim(explode(';', $response->header('Content-Type', ''))[0]));
    if (in_array($rawCt, ['image/png', 'image/jpeg'], true)) {
        $contentType = $rawCt;
    } else {
        return response()->json([
            'message' => 'Format gambar tanda tangan tidak valid.',
        ], 502);
    }
}

$targetLevel = app()->runningUnitTests() ? 1 : 0;
while (ob_get_level() > $targetLevel) {
    ob_end_clean();
}

return response($body, 200, [
    'Content-Type' => $contentType,
    'Content-Length' => strlen($body),
    'X-Debug-Image-Header' => bin2hex(substr($body, 0, 8)),
    'X-Debug-Image-SHA256' => hash('sha256', $body),
    'Access-Control-Expose-Headers' =>
        'X-Debug-Image-SHA256, X-Debug-Image-Header',
    'Cache-Control' => 'private, no-store',
    'X-Content-Type-Options' => 'nosniff',
]);


    } catch (\Throwable $e) {
        report($e);

        return response()->json([
            'message' => 'Terjadi kesalahan saat mengambil tanda tangan.',
        ], 502);
    }
}


private function uploadToSupabase(
    \Illuminate\Http\UploadedFile $file,
    string $bucket
): string {
    $baseUrl = rtrim(config('services.supabase.url'), '/');
    $key = config('services.supabase.service_role_key');

    if (!$baseUrl || !$key) {
        throw new \RuntimeException(
            'Konfigurasi Supabase Storage belum lengkap.'
        );
    }


$path = Str::uuid() . '.' . $file->extension();

$contents = file_get_contents($file->getRealPath());

\Illuminate\Support\Facades\Log::info('Signature upload diagnostic', [
    'original_size' => $file->getSize(),
    'original_sha256' => hash('sha256', $contents),
    'first_bytes' => bin2hex(substr($contents, 0, 8)),
]);

$response = Http::withHeaders([
    'apikey' => $key,
    'Authorization' => 'Bearer ' . $key,
    'Content-Type' => $file->getMimeType(),
    'x-upsert' => 'false',
])->withBody(
    $contents,
    $file->getMimeType()
)->post(
    "{$baseUrl}/storage/v1/object/{$bucket}/{$path}"
);

    if (!$response->successful()) {
        throw new \RuntimeException(
            'Upload ke Supabase Storage gagal.'
        );
    }

    return $path;
}

private function deleteFromSupabase(
    string $bucket,
    string $path
): void {
    $baseUrl = rtrim(config('services.supabase.url') ?? '', '/');
    $key = config('services.supabase.service_role_key');

    if (!$baseUrl || !$key || !$path) {
        return;
    }

    try {
        $response = Http::withHeaders([
            'apikey' => $key,
            'Authorization' => 'Bearer ' . $key,
        ])->timeout(10)->delete(
            "{$baseUrl}/storage/v1/object/{$bucket}/{$path}"
        );

        if (!$response->successful()) {
            \Illuminate\Support\Facades\Log::warning('Supabase delete returned non-success', [
                'bucket' => $bucket,
                'path' => $path,
                'status' => $response->status(),
            ]);
        }
    } catch (\Throwable $e) {
        \Illuminate\Support\Facades\Log::warning('Supabase delete exception', [
            'bucket' => $bucket,
            'path' => $path,
            'error' => $e->getMessage(),
        ]);
    }
}

private function publicSupabaseUrl(
    string $bucket,
    string $path
): string {
    $baseUrl = rtrim(config('services.supabase.url'), '/');

    return "{$baseUrl}/storage/v1/object/public/{$bucket}/{$path}";
}


private function extractSupabasePath(
    string $url,
    string $bucket
): ?string {
    $baseUrl = rtrim(config('services.supabase.url') ?? '', '/');

    if (empty($baseUrl)) {
        return null;
    }

    $prefix = "{$baseUrl}/storage/v1/object/public/{$bucket}/";

    if (!str_starts_with($url, $prefix)) {
        return null;
    }

    $extracted = substr($url, strlen($prefix));
    $cleanPath = explode('?', $extracted)[0];
    $cleanPath = explode('#', $cleanPath)[0];
    $decoded = rawurldecode($cleanPath);

    if (empty($decoded) || str_contains($decoded, '..')) {
        return null;
    }

    return $decoded;
}

}
