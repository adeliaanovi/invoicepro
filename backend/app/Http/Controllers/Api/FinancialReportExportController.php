<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class FinancialReportExportController extends Controller
{
    public function export(Request $request)
    {
        $validated = $request->validate([
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
        ]);

        $userId = $request->user()->id;
        $startDate = $validated['start_date'];
        $endDate = $validated['end_date'];

        // Invoice yang diterbitkan pada periode terpilih.
        $invoices = DB::table('invoices')
            ->where('user_id', $userId)
            ->whereNotIn('status', ['draft', 'cancelled'])
            ->whereBetween('issue_date', [$startDate, $endDate]);

        $totalInvoices = (clone $invoices)->count();
        $salesTotal = (float) (clone $invoices)->sum('total');

        $outstanding = (float) (clone $invoices)->sum(
            DB::raw(
                'CASE WHEN total > amount_paid THEN total - amount_paid ELSE 0 END'
            )
        );

        // Pembayaran invoice yang berhasil berdasarkan paid_at.
        $payments = DB::table('payments')
            ->join('invoices', 'payments.invoice_id', '=', 'invoices.id')
            ->where('payments.user_id', $userId)
            ->where('invoices.user_id', $userId)
            ->whereNull('payments.subscription_id')
            ->whereNotIn('invoices.status', ['draft', 'cancelled'])
            ->whereIn('payments.status', ['settlement', 'capture'])
            ->whereNotNull('payments.paid_at')
            ->whereBetween('payments.paid_at', [
                Carbon::parse($startDate)->startOfDay(),
                Carbon::parse($endDate)->endOfDay(),
            ]);

        $paymentsReceived = (float) (clone $payments)
            ->sum('payments.amount');

        // Rincian penjualan per invoice.
        $salesDetails = (clone $invoices)
            ->select(
                'invoice_number',
                'issue_date',
                'due_date',
                'status',
                'total',
                'amount_paid'
            )
            ->orderBy('issue_date')
            ->get();

        // Rincian penjualan per pelanggan.
        $customers = DB::table('invoices')
            ->join('customers', 'invoices.customer_id', '=', 'customers.id')
            ->where('invoices.user_id', $userId)
            ->where('customers.user_id', $userId)
            ->whereNotIn('invoices.status', ['draft', 'cancelled'])
            ->whereBetween('invoices.issue_date', [$startDate, $endDate])
            ->select(
                'customers.id',
                'customers.name',
                'customers.company_name',
                DB::raw('COUNT(invoices.id) as total_invoices'),
                DB::raw('SUM(invoices.total) as total_sales')
            )
            ->groupBy(
                'customers.id',
                'customers.name',
                'customers.company_name'
            )
            ->orderByDesc('total_sales')
            ->get();

        // Rincian penjualan item, termasuk item custom.
        $products = DB::table('invoice_items')
            ->join('invoices', 'invoice_items.invoice_id', '=', 'invoices.id')
            ->where('invoices.user_id', $userId)
            ->whereNotIn('invoices.status', ['draft', 'cancelled'])
            ->whereBetween('invoices.issue_date', [$startDate, $endDate])
            ->select(
                'invoice_items.product_id',
                'invoice_items.product_name',
                DB::raw('SUM(invoice_items.quantity) as total_quantity'),
                DB::raw('SUM(invoice_items.subtotal) as total_sales'),
                DB::raw('COUNT(DISTINCT invoices.id) as total_invoices')
            )
            ->groupBy(
                'invoice_items.product_id',
                'invoice_items.product_name'
            )
            ->orderByDesc('total_sales')
            ->get();

        $filename = 'laporan-bisnis-' . $startDate . '-sampai-' . $endDate . '.csv';

        return response()->streamDownload(function () use (
            $startDate,
            $endDate,
            $totalInvoices,
            $salesTotal,
            $paymentsReceived,
            $outstanding,
            $salesDetails,
            $customers,
            $products
        ) {
            $handle = fopen('php://output', 'w');

            // BOM agar karakter CSV terbaca dengan baik di Excel.
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, ['LAPORAN BISNIS INVOICEPRO']);
            fputcsv($handle, ['Periode', $startDate . ' sampai ' . $endDate]);
            fputcsv($handle, []);

            // Bagian 1: Ringkasan bisnis.
            fputcsv($handle, ['RINGKASAN BISNIS']);
            fputcsv($handle, ['Indikator', 'Nilai']);

            fputcsv($handle, ['Total Invoice', $totalInvoices]);
            fputcsv($handle, ['Nilai Penjualan', $salesTotal]);
            fputcsv($handle, ['Pembayaran Diterima', $paymentsReceived]);
            fputcsv($handle, ['Sisa Tagihan', $outstanding]);

            fputcsv($handle, []);
            fputcsv($handle, []);

            // Bagian 2: Penjualan per invoice.
            fputcsv($handle, ['RINCIAN PENJUALAN']);
            fputcsv($handle, [
                'Nomor Invoice',
                'Tanggal Terbit',
                'Jatuh Tempo',
                'Status',
                'Total Invoice',
                'Sudah Dibayar',
                'Sisa Tagihan',
            ]);

            foreach ($salesDetails as $invoice) {
                $balance = max(
                    0,
                    (float) $invoice->total - (float) $invoice->amount_paid
                );

                fputcsv($handle, [
                    $invoice->invoice_number,
                    $invoice->issue_date,
                    $invoice->due_date,
                    $invoice->status,
                    (float) $invoice->total,
                    (float) $invoice->amount_paid,
                    $balance,
                ]);
            }

            fputcsv($handle, []);
            fputcsv($handle, []);

            // Bagian 3: Penjualan per pelanggan.
            fputcsv($handle, ['LAPORAN PELANGGAN']);
            fputcsv($handle, [
                'Nama Pelanggan',
                'Nama Perusahaan',
                'Total Invoice',
                'Total Penjualan',
            ]);

            foreach ($customers as $customer) {
                fputcsv($handle, [
                    $customer->name,
                    $customer->company_name,
                    (int) $customer->total_invoices,
                    (float) $customer->total_sales,
                ]);
            }

            fputcsv($handle, []);
            fputcsv($handle, []);

            // Bagian 4: Penjualan per produk.
            fputcsv($handle, ['LAPORAN PRODUK']);
            fputcsv($handle, [
                'Nama Item',
                'Jenis Item',
                'Total Kuantitas',
                'Total Invoice',
                'Total Penjualan',
            ]);

            foreach ($products as $product) {
                fputcsv($handle, [
                    $product->product_name,
                    $product->product_id === null ? 'Custom' : 'Terdaftar',
                    (float) $product->total_quantity,
                    (int) $product->total_invoices,
                    (float) $product->total_sales,
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
