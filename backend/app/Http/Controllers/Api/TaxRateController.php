<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TaxType;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class TaxRateController extends Controller
{
    public function index(
        Request $request,
        int $taxTypeId
    ): JsonResponse {
        $taxType = $request->user()
            ->taxTypes()
            ->findOrFail($taxTypeId);

        return response()->json([
            'data' => $taxType->rates()
                ->orderByDesc('effective_from')
                ->orderByDesc('id')
                ->get(),
        ]);
    }

    public function store(
        Request $request,
        int $taxTypeId
    ): JsonResponse {
        $taxType = $request->user()
            ->taxTypes()
            ->findOrFail($taxTypeId);

        $validated = $request->validate([
            'rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'effective_from' => ['nullable', 'date'],
            'effective_until' => ['nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $validated['is_active'] = $validated['is_active'] ?? true;

        $this->validateDateRange($validated);

        if (
            $validated['is_active'] &&
            $this->hasOverlap($taxType, $validated)
        ) {
            throw ValidationException::withMessages([
                'effective_from' => 'Masa berlaku tarif pajak bertumpang tindih dengan tarif aktif lainnya.',
            ]);
        }

        $rate = $taxType->rates()->create($validated);

        return response()->json([
            'message' => 'Tarif pajak berhasil dibuat.',
            'data' => $rate,
        ], 201);
    }

    public function update(
        Request $request,
        int $taxTypeId,
        int $rateId
    ): JsonResponse {
        $taxType = $request->user()
            ->taxTypes()
            ->findOrFail($taxTypeId);

        $rate = $taxType->rates()->findOrFail($rateId);

        $validated = $request->validate([
            'rate' => ['sometimes', 'required', 'numeric', 'min:0', 'max:100'],
            'effective_from' => ['sometimes', 'nullable', 'date'],
            'effective_until' => ['sometimes', 'nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $merged = array_merge(
            $rate->only([
                'rate',
                'effective_from',
                'effective_until',
                'is_active',
            ]),
            $validated
        );

        $this->validateDateRange($merged);

        if (
            $merged['is_active'] &&
            $this->hasOverlap($taxType, $merged, $rate->id)
        ) {
            throw ValidationException::withMessages([
                'effective_from' => 'Masa berlaku tarif pajak bertumpang tindih dengan tarif aktif lainnya.',
            ]);
        }

        $rate->update($validated);

        return response()->json([
            'message' => 'Tarif pajak berhasil diperbarui.',
            'data' => $rate->fresh(),
        ]);
    }

    public function destroy(
        Request $request,
        int $taxTypeId,
        int $rateId
    ): JsonResponse {
        $taxType = $request->user()
            ->taxTypes()
            ->findOrFail($taxTypeId);

        $rate = $taxType->rates()->findOrFail($rateId);
        $rate->delete();

        return response()->json([
            'message' => 'Tarif pajak berhasil dihapus.',
        ]);
    }

    private function validateDateRange(array $data): void
    {
        $from = $data['effective_from'] ?? null;
        $until = $data['effective_until'] ?? null;

        if (
            $from !== null &&
            $until !== null &&
            Carbon::parse($until)->lt(Carbon::parse($from))
        ) {
            throw ValidationException::withMessages([
                'effective_until' => 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.',
            ]);
        }
    }

    private function hasOverlap(
        TaxType $taxType,
        array $data,
        ?int $ignoreId = null
    ): bool {
        $query = $taxType->rates()
            ->where('is_active', true)
            ->when(
                $ignoreId,
                fn ($query) => $query->where('id', '!=', $ignoreId)
            );

        $from = $data['effective_from'] ?? null;
        $until = $data['effective_until'] ?? null;

        if ($until !== null) {
            $query->where(function ($q) use ($until) {
                $q->whereNull('effective_from')
                    ->orWhereDate('effective_from', '<=', $until);
            });
        }

        if ($from !== null) {
            $query->where(function ($q) use ($from) {
                $q->whereNull('effective_until')
                    ->orWhereDate('effective_until', '>=', $from);
            });
        }

        return $query->exists();
    }
}
