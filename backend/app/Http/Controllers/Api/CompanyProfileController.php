<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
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
                'message' =>
                    'Buat profil perusahaan terlebih dahulu sebelum mengunggah logo.',
            ], 404);
        }

        $request->validate([
            'logo' => [
                'required',
                'file',
                'image',
                'mimes:png,jpg,jpeg',
                'max:2048',
            ],
        ]);

        if ($companyProfile->logo_url) {
            $oldPath = str_replace(
                '/storage/',
                '',
                parse_url(
                    $companyProfile->logo_url,
                    PHP_URL_PATH
                ) ?? ''
            );

            if (
                $oldPath
                && Storage::disk('public')->exists($oldPath)
            ) {
                Storage::disk('public')->delete($oldPath);
            }
        }

        $path = $request->file('logo')->store(
            'company-logos',
            'public'
        );

        $companyProfile->update([
            'logo_url' => Storage::disk('public')->url($path),
        ]);

        return response()->json([
            'message' => 'Logo berhasil diunggah.',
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

        if ($companyProfile->logo_url) {
            $oldPath = str_replace(
                '/storage/',
                '',
                parse_url(
                    $companyProfile->logo_url,
                    PHP_URL_PATH
                ) ?? ''
            );

            if (
                $oldPath
                && Storage::disk('public')->exists($oldPath)
            ) {
                Storage::disk('public')->delete($oldPath);
            }
        }

        $companyProfile->delete();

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
        ];
    }
    
/**
 * Upload gambar tanda tangan perusahaan.
 */
public function uploadSignature(Request $request): JsonResponse
{
    $companyProfile = $request->user()->companyProfile;

    if (!$companyProfile) {
        return response()->json([
            'message' => 'Buat profil perusahaan terlebih dahulu.',
        ], 404);
    }

    $request->validate([
        'signature' => [
            'required',
            'file',
            'image',
            'mimes:png,jpg,jpeg',
            'max:2048',
        ],
    ]);

    // Hapus tanda tangan lama jika ada.
    if ($companyProfile->signature_url) {
        $oldPath = str_replace(
            '/storage/',
            '',
            parse_url(
                $companyProfile->signature_url,
                PHP_URL_PATH
            ) ?? ''
        );

        if (
            $oldPath &&
            Storage::disk('public')->exists($oldPath)
        ) {
            Storage::disk('public')->delete($oldPath);
        }
    }

    // Simpan gambar tanda tangan ke storage public.
    $path = $request->file('signature')->store(
        'company-signatures',
        'public'
    );

    $companyProfile->signature_url = Storage::disk('public')->url($path);
    $companyProfile->save();

    return response()->json([
        'message' => 'Tanda tangan berhasil diunggah.',
        'company_profile' => $this->safeProfile(
            $companyProfile->fresh()
        ),
    ]);
}

}
