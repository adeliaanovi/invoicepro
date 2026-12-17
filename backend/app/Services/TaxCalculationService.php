<?php

namespace App\Services;

use App\Models\TaxType;
use Carbon\Carbon;
use Illuminate\Validation\ValidationException;

class TaxCalculationService
{
    /**
     * Resolve tax types and calculate immutable tax snapshots.
     *
     * Input:
     * [
     *   ['tax_type_id' => 1, 'price_mode' => 'exclusive']
     * ]
     */
    public function calculate(
        int $userId,
        array $selections,
        float $taxableAmount,
        string $issueDate,
        array $usedTaxTypeIds = []
    ): array {
        $snapshots = [];
        $netAdjustment = 0.0;
        $selectedIds = [];

        $date = Carbon::parse($issueDate)->toDateString();
        $taxableAmount = round(max(0, $taxableAmount), 2);

        foreach ($selections as $selection) {
            $taxTypeId = (int) ($selection['tax_type_id'] ?? 0);
            $priceMode = $selection['price_mode'] ?? 'exclusive';

            if (!$taxTypeId || in_array($taxTypeId, $selectedIds, true)) {
                throw ValidationException::withMessages([
                    'taxes' => 'Jenis pajak tidak valid atau dipilih lebih dari sekali.',
                ]);
            }

            if (in_array($taxTypeId, $usedTaxTypeIds, true)) {
                throw ValidationException::withMessages([
                    'taxes' => 'Jenis pajak yang sama tidak boleh diterapkan pada invoice dan item sekaligus.',
                ]);
            }

            if (!in_array($priceMode, ['exclusive', 'inclusive'], true)) {
                throw ValidationException::withMessages([
                    'taxes' => 'Metode harga pajak tidak valid.',
                ]);
            }

            $taxType = TaxType::query()
                ->where('user_id', $userId)
                ->where('is_active', true)
                ->with(['rates' => function ($query) use ($date) {
                    $query->where('is_active', true)
                        ->where(function ($q) use ($date) {
                            $q->whereNull('effective_from')
                                ->orWhereDate('effective_from', '<=', $date);
                        })
                        ->where(function ($q) use ($date) {
                            $q->whereNull('effective_until')
                                ->orWhereDate('effective_until', '>=', $date);
                        })
                        ->orderByDesc('effective_from')
                        ->orderByDesc('id');
                }])
                ->find($taxTypeId);

            if (!$taxType) {
                throw ValidationException::withMessages([
                    'taxes' => 'Jenis pajak tidak ditemukan atau tidak aktif.',
                ]);
            }

            $rateRecord = $taxType->rates->first();

            if (!$rateRecord) {
                throw ValidationException::withMessages([
                    'taxes' => "Tarif pajak {$taxType->name} tidak tersedia pada tanggal invoice.",
                ]);
            }

            $rate = (float) $rateRecord->rate;

            if ($rate < 0 || $rate > 100) {
                throw ValidationException::withMessages([
                    'taxes' => 'Tarif pajak harus antara 0 dan 100 persen.',
                ]);
            }

            $calculationType = $taxType->calculation_type;

            if (!in_array($calculationType, ['additive', 'withholding'], true)) {
                throw ValidationException::withMessages([
                    'taxes' => 'Tipe perhitungan pajak tidak valid.',
                ]);
            }

            if ($calculationType === 'withholding' && $priceMode === 'inclusive') {
                throw ValidationException::withMessages([
                    'taxes' => 'Pajak withholding harus menggunakan metode exclusive.',
                ]);
            }

            if ($priceMode === 'inclusive') {
                $taxAmount = $taxableAmount > 0
                    ? round(
                        $taxableAmount * $rate / (100 + $rate),
                        2
                    )
                    : 0;
            } else {
                $taxAmount = round(
                    $taxableAmount * $rate / 100,
                    2
                );
            }

            // Dampak terhadap total invoice.
            if ($calculationType === 'withholding') {
                $netAdjustment -= $taxAmount;
            } elseif ($priceMode === 'exclusive') {
                $netAdjustment += $taxAmount;
            }

            $snapshots[] = [
                'tax_type_id' => $taxType->id,
                'name' => $taxType->name,
                'code' => $taxType->code,
                'rate' => $rate,
                'calculation_type' => $calculationType,
                'price_mode' => $priceMode,
                'taxable_amount' => $taxableAmount,
                'tax_amount' => $taxAmount,
            ];

            $selectedIds[] = $taxTypeId;
        }

        return [
            'snapshots' => $snapshots,
            'net_adjustment' => round($netAdjustment, 2),
            'tax_type_ids' => $selectedIds,
        ];
    }
}
