<?php

namespace App\Console\Commands;

use App\Models\Product;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SyncProductStockFromInvoices extends Command
{
    protected $signature = 'invoices:sync-stock {--dry-run : Simulasi saja tanpa mengubah database}';
    protected $description = 'Sesuaikan stok produk berdasarkan invoice yang sudah digunakan';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');

        // Hitung total qty produk pada invoice yang tidak dibatalkan (status != cancelled)
        $soldByProduct = DB::table('invoice_items')
            ->join('invoices', 'invoice_items.invoice_id', '=', 'invoices.id')
            ->whereNotNull('invoice_items.product_id')
            ->where('invoices.status', '!=', 'cancelled')
            ->select('invoice_items.product_id', DB::raw('SUM(invoice_items.quantity) as total_sold'))
            ->groupBy('invoice_items.product_id')
            ->pluck('total_sold', 'product_id');

        $products = Product::orderBy('id')->get();

        foreach ($products as $product) {
            $soldQty = (float) ($soldByProduct[$product->id] ?? 0);
            $currentStock = (float) ($product->stock ?? 0);

            // Stok saat ini dikurangi total qty yang sudah dipakai di invoice aktif
            $newStock = max(0, $currentStock - $soldQty);

            $this->line(sprintf(
                '[%s] #%d %s | Stok Awal DB: %s | Terpakai di Invoice: %s | Stok Baru: %s',
                $dryRun ? 'SIMULASI' : 'UPDATE',
                $product->id,
                $product->name,
                $currentStock,
                $soldQty,
                $newStock
            ));

            if (!$dryRun) {
                $product->update(['stock' => $newStock]);
            }
        }

        $this->info($dryRun
            ? 'Simulasi selesai. Database belum berubah.'
            : 'Stok produk berhasil disesuaikan dengan invoice yang sudah ada.'
        );

        return self::SUCCESS;
    }
}