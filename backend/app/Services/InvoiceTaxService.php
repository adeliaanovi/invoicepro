<?php

namespace App\Services;

use App\Models\Invoice;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InvoiceTaxService
{
    public function __construct(
        private TaxCalculationService $calculator
    ) {}

    /**
     * Sinkronisasi pajak invoice dan item.
     *
     * $itemSelections harus menggunakan ID item database:
     * [
     *     10 => [
     *         ['tax_type_id' => 1, 'price_mode' => 'exclusive']
     *     ]
     * ]
     */
    public function sync(
        Invoice $invoice,
        array $invoiceSelections = [],
        array $itemSelections = []
    ): array {
        return DB::transaction(function () use (
            $invoice,
            $invoiceSelections,
            $itemSelections
        ) {
            $items = $invoice->items()
                ->orderBy('id')
                ->get();

            if ($items->isEmpty()) {
                throw ValidationException::withMessages([
                    'items' => 'Invoice harus memiliki minimal satu item.',
                ]);
            }

            $subtotal = round(
                (float) $items->sum('subtotal'),
                2
            );

            $discount = min(
                round((float) $invoice->discount, 2),
                $subtotal
            );

            $totalBeforeTax = max(
                0,
                round($subtotal - $discount, 2)
            );

          $invoiceTaxTypeIds = array_map(
    fn ($selection) => (int) $selection['tax_type_id'],
    $invoiceSelections
);

$itemTaxTypeIds = [];

$itemTaxAdjustment = 0;
$itemTaxAmount = 0;
$itemTaxSnapshots = [];

            // Alokasi diskon invoice ke item secara proporsional.
            $remainingDiscount = $discount;
            $itemCount = $items->count();

            foreach ($items->values() as $index => $item) {
                $itemBase = round((float) $item->subtotal, 2);

                if ($index === $itemCount - 1) {
                    $allocatedDiscount = $remainingDiscount;
                } elseif ($subtotal > 0) {
                    $allocatedDiscount = min(
                        $remainingDiscount,
                        round($discount * ($itemBase / $subtotal), 2)
                    );
                } else {
                    $allocatedDiscount = 0;
                }

                $remainingDiscount = max(
                    0,
                    round($remainingDiscount - $allocatedDiscount, 2)
                );

                $taxableAmount = max(
                    0,
                    round($itemBase - $allocatedDiscount, 2)
                );

                $selections = $itemSelections[$item->id] ?? [];

                if (!is_array($selections)) {
                    throw ValidationException::withMessages([
                        'items' => 'Format pilihan pajak item tidak valid.',
                    ]);
                }

              $result = $this->calculator->calculate(
    $invoice->user_id,
    $selections,
    $taxableAmount,
    (string) $invoice->issue_date,
    $invoiceTaxTypeIds
);

$itemTaxTypeIds = array_unique(
    array_merge(
        $itemTaxTypeIds,
        $result['tax_type_ids']
    )
);
                $itemTaxAdjustment += $result['net_adjustment'];
                foreach ($result['snapshots'] as $snapshot) {
    $itemTaxAmount += (float) $snapshot['tax_amount'];
}

                foreach ($result['snapshots'] as $snapshot) {
                    $itemTaxSnapshots[] = [
                        'invoice_item_id' => $item->id,
                        ...$snapshot,
                    ];
                }
            }

            // Pajak tingkat invoice dihitung dari subtotal setelah diskon.
            $invoiceResult = $this->calculator->calculate(
    $invoice->user_id,
    $invoiceSelections,
    $totalBeforeTax,
    (string) $invoice->issue_date,
    $itemTaxTypeIds
);

            $netTax = round(
    $itemTaxAdjustment + $invoiceResult['net_adjustment'],
    2
);

$invoiceTaxAmount = array_sum(
    array_map(
        fn ($snapshot) => (float) $snapshot['tax_amount'],
        $invoiceResult['snapshots']
    )
);

$totalTaxAmount = round(
    $itemTaxAmount + $invoiceTaxAmount,
    2
);

            $total = max(
                0,
                round($totalBeforeTax + $netTax, 2)
            );

            // Hapus snapshot lama dan simpan hasil perhitungan terbaru.
            $invoice->taxes()->delete();

            foreach ($items as $item) {
                $item->taxes()->delete();
            }

            if (!empty($invoiceResult['snapshots'])) {
                $invoice->taxes()->createMany(
                    $invoiceResult['snapshots']
                );
            }

            foreach ($itemTaxSnapshots as $snapshot) {
                $itemId = $snapshot['invoice_item_id'];
                unset($snapshot['invoice_item_id']);

                $items->firstWhere('id', $itemId)
                    ->taxes()
                    ->create($snapshot);
            }

            $invoice->update([
    'subtotal' => $subtotal,
    'discount' => $discount,
    'tax' => $totalTaxAmount,
    'total' => $total,
]);

            return [
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $totalTaxAmount,
                'total' => $total,
            ];
        });
    }
}
