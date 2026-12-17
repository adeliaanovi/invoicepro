<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminPlanController extends Controller
{
    /**
     * Menampilkan semua paket.
     */
    public function index(): JsonResponse
    {
        $plans = Plan::query()
            ->withCount('subscriptions')
            ->orderBy('price')
            ->get();

        return response()->json([
            'data' => $plans
        ]);
    }

    /**
     * Menambahkan paket baru.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['required', 'string', 'max:255', 'alpha_dash', 'unique:plans,slug'],
            'price' => ['required', 'numeric', 'min:0'],
            'billing_cycle' => ['nullable', Rule::in(['monthly', 'yearly'])],
            'max_invoices' => ['nullable', 'integer', 'min:0'],
            'max_products' => ['nullable', 'integer', 'min:0'],
            'max_customers' => ['nullable', 'integer', 'min:0'],
            'template_limit' => ['nullable', 'integer', 'min:0'],
            'features' => ['nullable', 'array'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $plan = Plan::create($validated);

        return response()->json([
            'message' => 'Paket berhasil ditambahkan.',
            'data' => $plan
        ], 201);
    }

    /**
     * Menampilkan detail paket.
     */
    public function show(Plan $plan): JsonResponse
    {
        return response()->json([
            'data' => $plan->loadCount('subscriptions')
        ]);
    }

    /**
     * Mengubah paket.
     */
    public function update(Request $request, Plan $plan): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                'alpha_dash',
                Rule::unique('plans', 'slug')->ignore($plan->id),
            ],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'billing_cycle' => ['nullable', Rule::in(['monthly', 'yearly'])],
            'max_invoices' => ['nullable', 'integer', 'min:0'],
            'max_products' => ['nullable', 'integer', 'min:0'],
            'max_customers' => ['nullable', 'integer', 'min:0'],
            'template_limit' => ['nullable', 'integer', 'min:0'],
            'features' => ['nullable', 'array'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        if (array_key_exists('features', $validated)) {
            $validated['features'] = array_merge(
                $plan->features ?? [],
                $validated['features'] ?? []
            );
        }

        $plan->update($validated);

        return response()->json([
            'message' => 'Paket berhasil diperbarui.',
            'data' => $plan->fresh()
        ]);
    }

    /**
     * Menghapus paket jika belum pernah digunakan.
     */
    public function destroy(Plan $plan): JsonResponse
    {
        if ($plan->subscriptions()->exists()) {
            return response()->json([
                'message' => 'Paket sudah digunakan oleh langganan dan tidak dapat dihapus. Nonaktifkan paket sebagai gantinya.'
            ], 422);
        }

        $plan->delete();

        return response()->json([
            'message' => 'Paket berhasil dihapus.'
        ]);
    }
}