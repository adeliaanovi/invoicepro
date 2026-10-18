<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\PlanLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'price' => ['required', 'numeric', 'min:0'],
            'stock' => ['nullable', 'integer', 'min:0'],
            'unit' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();

        /*
         * Pastikan user masih berada dalam batas
         * jumlah product sesuai plan.
         */
        $planLimitService->ensureWithinLimit(
            $user,
            'max_products',
            $user->products()->count()
        );

        $product = $user
            ->products()
            ->create($validated);

        return response()->json([
            'message' => 'Product created successfully.',
            'product' => $product,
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
    'name' => [
        'sometimes',
        'required',
        'string',
        'max:255',
    ],

    'description' => [
        'nullable',
        'string',
    ],

    'price' => [
        'sometimes',
        'required',
        'numeric',
        'min:0',
    ],

    'stock' => [
        'nullable',
        'integer',
        'min:0',
    ],

    'unit' => [
        'nullable',
        'string',
        'max:255',
    ],
]);

  $product->update($validated);


    return response()->json([
        'message' => 'Product updated successfully.',
        'product' => $product->fresh(),
    ]);


return response()->json([
    'message' => 'Product updated successfully.',
    'product' => [
        'id' => $product->id,
        'user_id' => $product->user_id,
        'name' => $product->name,
        'description' => $product->description,
        'price' => $product->price,
        'stock' => $product->stock,
        'unit' => $product->unit,
        'created_at' => $product->created_at,
        'updated_at' => $product->updated_at,
    ],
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

        $product->delete();

        return response()->json([
            'message' => 'Product deleted successfully.',
        ]);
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
}