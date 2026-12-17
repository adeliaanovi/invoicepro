<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TaxType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TaxTypeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $taxTypes = $request->user()
            ->taxTypes()
            ->with(['rates' => function ($query) {
                $query->orderByDesc('effective_from')
                    ->orderByDesc('id');
            }])
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $taxTypes,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'code' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('tax_types', 'code')
                    ->where('user_id', $user->id),
            ],
            'description' => ['nullable', 'string'],
            'calculation_type' => [
                'required',
                Rule::in(['additive', 'withholding']),
            ],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $taxType = $user->taxTypes()->create($validated);

        return response()->json([
            'message' => 'Jenis pajak berhasil dibuat.',
            'data' => $taxType,
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $taxType = $request->user()
            ->taxTypes()
            ->with('rates')
            ->findOrFail($id);

        return response()->json([
            'data' => $taxType,
        ]);
    }

    public function update(
        Request $request,
        int $id
    ): JsonResponse {
        $user = $request->user();

        $taxType = $user->taxTypes()->findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'code' => [
                'sometimes',
                'nullable',
                'string',
                'max:50',
                Rule::unique('tax_types', 'code')
                    ->where('user_id', $user->id)
                    ->ignore($taxType->id),
            ],
            'description' => ['sometimes', 'nullable', 'string'],
            'calculation_type' => [
                'sometimes',
                'required',
                Rule::in(['additive', 'withholding']),
            ],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $taxType->update($validated);

        return response()->json([
            'message' => 'Jenis pajak berhasil diperbarui.',
            'data' => $taxType->fresh(),
        ]);
    }

    public function destroy(
        Request $request,
        int $id
    ): JsonResponse {
        $taxType = $request->user()
            ->taxTypes()
            ->findOrFail($id);

        $taxType->delete();

        return response()->json([
            'message' => 'Jenis pajak berhasil dihapus.',
        ]);
    }
}
