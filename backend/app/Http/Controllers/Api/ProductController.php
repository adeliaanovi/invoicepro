<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\PlanLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Http;



class ProductController extends Controller
{
    /**
     * Menampilkan semua product milik user yang sedang login.
     */
    public function index(Request $request): JsonResponse
    {
        $products = $request->user()
            ->products()
            ->latest()
            ->get();

        return response()->json([
            'products' => $products,
        ]);
    }

    /**
     * Menambahkan product baru.
     */

public function store(
    Request $request,
    PlanLimitService $planLimitService
): JsonResponse {
    $validated = $request->validate([
        'name'        => ['required', 'string', 'max:255'],
        'description' => ['nullable', 'string'],
        'price'       => ['required', 'numeric', 'min:0'],
        'stock'       => ['nullable', 'integer', 'min:0'],
        'unit'        => ['nullable', 'string', 'max:255'],
        'image'       => ['nullable', 'image', 'max:5120'],
    ]);

    $user = $request->user();

    $planLimitService->ensureWithinLimit(
        $user,
        'max_products',
        $user->products()->count()
    );

    $imageUrl = null;

    // Upload gambar ke Supabase.
    if ($request->hasFile('image') && $request->file('image')->isValid()) {
        try {
            $imageUrl = $this->uploadProductImage(
                $request->file('image'),
                (int) $user->id
            );
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Gagal mengunggah gambar produk.',
            ], 502);
        }
    }

    try {
        $product = $user->products()->create([
            'name'        => $validated['name'],
            'description' => $validated['description'] ?? null,
            'price'       => $validated['price'],
            'stock'       => $validated['stock'] ?? 0,
            'unit'        => $validated['unit'] ?? 'unit',
            'image_url'   => $imageUrl,
        ]);
    } catch (\Throwable $e) {
        if ($imageUrl) {
            $this->deleteProductImage($imageUrl);
        }

        report($e);

        return response()->json([
            'message' => 'Gagal menyimpan produk.',
        ], 500);
    }

    return response()->json([
        'message' => 'Product created successfully.',
        'product' => $product->fresh(),
    ], 201);
}

    /**
     * Menampilkan detail product milik user.
     */
    public function show(
        Request $request,
        Product $product
    ): JsonResponse {
        $this->authorizeProduct($request, $product);

        return response()->json([
            'product' => $product,
        ]);
    }

    /**
     * Mengubah product.
     */

public function update(
    Request $request,
    Product $product
): JsonResponse {
    $this->authorizeProduct($request, $product);

    $validated = $request->validate([
        'name'         => ['sometimes', 'required', 'string', 'max:255'],
        'description'  => ['nullable', 'string'],
        'price'        => ['sometimes', 'required', 'numeric', 'min:0'],
        'stock'        => ['nullable', 'integer', 'min:0'],
        'unit'         => ['nullable', 'string', 'max:255'],
        'image'        => ['nullable', 'image', 'max:5120'],
        'remove_image' => ['nullable', 'boolean'],
    ]);

    $data = array_filter([
        'name'        => $validated['name'] ?? null,
        'description' => array_key_exists('description', $validated)
            ? $validated['description'] : null,
        'price'       => $validated['price'] ?? null,
        'stock'       => $validated['stock'] ?? null,
        'unit'        => $validated['unit'] ?? null,
    ], fn ($value) => $value !== null);

    $oldImageUrl = $product->image_url;
    $newImageUrl = null;
    $shouldReplaceImage = false;

    // Upload gambar baru terlebih dahulu.
    if ($request->hasFile('image') && $request->file('image')->isValid()) {
        try {
            $newImageUrl = $this->uploadProductImage(
                $request->file('image'),
                (int) $product->user_id
            );

            $data['image_url'] = $newImageUrl;
            $shouldReplaceImage = true;

        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Gagal mengunggah gambar produk.',
            ], 502);
        }
    } elseif ($request->boolean('remove_image')) {
        $data['image_url'] = null;
        $shouldReplaceImage = true;
    }

    // Simpan perubahan database terlebih dahulu.
    try {
        $updated = $product->update($data);

        if (!$updated) {
            throw new \RuntimeException('Produk gagal diperbarui.');
        }

    } catch (\Throwable $e) {
        // Jika database gagal, hapus gambar baru.
        if ($newImageUrl) {
            $this->deleteProductImage($newImageUrl);
        }

        report($e);

        return response()->json([
            'message' => 'Gagal memperbarui produk.',
        ], 500);
    }

    // Hapus gambar lama setelah database berhasil diperbarui.
    if (
        $shouldReplaceImage &&
        $oldImageUrl &&
        $oldImageUrl !== $newImageUrl
    ) {
        $this->deleteProductImage($oldImageUrl);
    }

    return response()->json([
        'message' => 'Product updated successfully.',
        'product' => $product->fresh(),
    ]);
}


    /**
     * Menghapus product.
     */

public function destroy(
    Request $request,
    Product $product
): JsonResponse {
    $this->authorizeProduct($request, $product);

    $imageUrl = $product->image_url;

    try {
        $product->delete();
    } catch (\Throwable $e) {
        report($e);

        return response()->json([
            'message' => 'Gagal menghapus produk.',
        ], 500);
    }

    // Hapus gambar setelah produk berhasil dihapus.
    if ($imageUrl) {
        $this->deleteProductImage($imageUrl);
    }

    return response()->json([
        'message' => 'Product deleted successfully.',
    ]);
}

/**
 * Upload gambar produk ke Supabase Storage.
 */
private function uploadProductImage(
    \Illuminate\Http\UploadedFile $file,
    int $userId
): string {
    $baseUrl = rtrim(config('services.supabase.url'), '/');
    $key = config('services.supabase.service_role_key');
    $bucket = config('services.supabase.product_bucket');

    if (!$baseUrl || !$key || !$bucket) {
        throw new \RuntimeException(
            'Konfigurasi Supabase Storage belum lengkap.'
        );
    }

    $path = "user-{$userId}/" . Str::uuid() . '.' . $file->extension();

   $response = Http::withHeaders([
    'apikey' => $key,
    'Authorization' => 'Bearer ' . $key,
    'Content-Type' => $file->getMimeType(),
    'x-upsert' => 'false',
])->withBody(
    file_get_contents($file->getRealPath()),
    $file->getMimeType()
)->timeout(30)->post(
    "{$baseUrl}/storage/v1/object/{$bucket}/{$path}"
);

    if (!$response->successful()) {
    \Illuminate\Support\Facades\Log::error(
        'Supabase product image upload failed',
        [
            'status' => $response->status(),
            'response' => $response->body(),
            'bucket' => $bucket,
            'path' => $path,
            'content_type' => $file->getMimeType(),
        ]
    );

    throw new \RuntimeException(
        'Upload gambar produk ke Supabase gagal: ' .
        $response->status()
    );
}

    return "{$baseUrl}/storage/v1/object/public/{$bucket}/{$path}";
}


/**
 * Menghapus gambar produk dari penyimpanan.
 * Mendukung URL Supabase dan path local storage lama.
 */
private function deleteProductImage(?string $imageUrl): void
{
    if (!$imageUrl) {
        return;
    }

    // Gambar dari Supabase Storage.
    if (
        str_starts_with($imageUrl, 'http://') ||
        str_starts_with($imageUrl, 'https://')
    ) {
        $baseUrl = rtrim(config('services.supabase.url'), '/');
        $key = config('services.supabase.service_role_key');
        $bucket = config('services.supabase.product_bucket');

        $prefix = "{$baseUrl}/storage/v1/object/public/{$bucket}/";

        if (
            !$baseUrl ||
            !$key ||
            !$bucket ||
            !str_starts_with($imageUrl, $prefix)
        ) {
            return;
        }

        $path = rawurldecode(
            explode('?', substr($imageUrl, strlen($prefix)))[0]
        );

        $response = Http::withHeaders([
            'apikey' => $key,
            'Authorization' => 'Bearer ' . $key,
        ])->timeout(10)->delete(
            "{$baseUrl}/storage/v1/object/{$bucket}/{$path}"
        );

        if (!$response->successful() && $response->status() !== 404) {
            \Illuminate\Support\Facades\Log::error(
                'Supabase product image deletion failed',
                [
                    'status' => $response->status(),
                    'response' => $response->body(),
                    'path' => $path,
                ]
            );
        }

        return;
    }

    // Gambar lama dari local storage Laravel.
    Storage::disk('public')->delete($imageUrl);
}


    /**
     * Memastikan product memang milik user yang sedang login.
     */
    private function authorizeProduct(
        Request $request,
        Product $product
    ): void {
        abort_unless(
            $product->user_id === $request->user()->id,
            404
        );
    }

    /**
     * Impor produk dari file CSV.
     * Fitur eksklusif paket Pro.
     */
    public function import(
        Request $request,
        PlanLimitService $planLimitService
    ): JsonResponse {
        $user = $request->user();

        // Gating Pro untuk fitur Import
        if (!$user->isAdmin()) {
            $subscription = $planLimitService->getActiveSubscription($user);
            $isPro = false;
            if ($subscription && $subscription->plan) {
                $features = $subscription->plan->features;
                if (is_string($features)) {
                    $features = json_decode($features, true) ?? [];
                }
                $isPro = is_array($features)
                    && (($features['import_export'] ?? false) === true
                        || ($features['all_templates'] ?? false) === true
                        || in_array('all', $features, true)
                        || $subscription->plan->slug === 'pro');
            }

            if (!$isPro) {
                return response()->json([
                    'message' => 'Fitur impor produk dari CSV hanya tersedia untuk pengguna paket Pro.',
                    'feature' => 'import_export',
                ], 403);
            }
        }

        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:2048'],
        ]);

        $file = $request->file('file');
        $handle = fopen($file->getRealPath(), 'r');

        if (!$handle) {
            return response()->json([
                'message' => 'Gagal membaca file CSV.',
            ], 422);
        }

        $header = fgetcsv($handle);
        $imported = 0;
        $errors = [];
        $rowNum = 1;

        while (($row = fgetcsv($handle)) !== false) {
            $rowNum++;
            if (empty(array_filter($row))) {
                continue;
            }

            $name = trim($row[0] ?? '');
            $price = isset($row[1]) ? (float) trim($row[1]) : 0;
            $stock = isset($row[2]) && trim($row[2]) !== '' ? (int) trim($row[2]) : null;
            $description = trim($row[3] ?? '');

            if ($name === '') {
                $errors[] = "Baris {$rowNum}: Nama produk wajib diisi.";
                continue;
            }

            $currentCount = $user->products()->count();
            try {
                $planLimitService->ensureWithinLimit($user, 'max_products', $currentCount);
            } catch (Throwable $e) {
                $errors[] = "Baris {$rowNum}: Batas kuota produk tercapai ({$currentCount}).";
                break;
            }

            $user->products()->create([
                'name' => $name,
                'price' => $price,
                'stock' => $stock,
                'description' => $description ?: null,
            ]);

            $imported++;
        }

        fclose($handle);

        return response()->json([
            'message' => "Berhasil mengimpor {$imported} produk.",
            'imported_count' => $imported,
            'errors' => $errors,
        ]);
    }
}
