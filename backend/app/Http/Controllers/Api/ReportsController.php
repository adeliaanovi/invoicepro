<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class ReportsController extends Controller
{
    private function getPeriod(Request $request): array
    {
        $validated = $request->validate([
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);

        return [
            $validated['start_date'] ?? now()->startOfMonth()->toDateString(),
            $validated['end_date'] ?? now()->endOfMonth()->toDateString(),
        ];
    }

    private function invoiceQuery(int $userId, string $startDate, string $endDate)
    {
        return DB::table('invoices')
            ->where('user_id', $userId)
            ->whereNotIn('status', ['draft', 'cancelled'])
            ->whereBetween('issue_date', [$startDate, $endDate]);
    }

    public function summary(Request $request): JsonResponse
    {
        [$startDate, $endDate] = $this->getPeriod($request);
        $userId = $request->user()->id;

        $invoices = $this->invoiceQuery($userId, $startDate, $endDate);

        $totalInvoices = (clone $invoices)->count();
        $salesTotal = (float) (clone $invoices)->sum('total');
        $outstanding = (float) (clone $invoices)->sum(
            DB::raw('CASE WHEN total > amount_paid THEN total - amount_paid ELSE 0 END')
        );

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

        $received = (float) (clone $payments)->sum('payments.amount');

        return response()->json([
            'period' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
            ],
            'total_invoices' => $totalInvoices,
            'sales_total' => round($salesTotal, 2),
            'payments_received' => round($received, 2),
            'outstanding' => round($outstanding, 2),
        ]);
    }

    public function sales(Request $request): JsonResponse
    {
        [$startDate, $endDate] = $this->getPeriod($request);
        $userId = $request->user()->id;

        $invoices = $this->invoiceQuery($userId, $startDate, $endDate);

        $statusSummary = (clone $invoices)
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->get();

        $monthlySales = (clone $invoices)
    ->selectRaw(
        "TO_CHAR(issue_date, 'YYYY-MM') as month, COUNT(*) as total_invoices, SUM(total) as total_sales"
    )
    ->groupByRaw("TO_CHAR(issue_date, 'YYYY-MM')")
    ->orderBy('month')
    ->get();

        return response()->json([
            'period' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
            ],
            'total_invoices' => (clone $invoices)->count(),
            'total_sales' => round((float) (clone $invoices)->sum('total'), 2),
            'status_summary' => $statusSummary,
            'monthly_sales' => $monthlySales,
        ]);
    }

    public function customers(Request $request): JsonResponse
    {
        [$startDate, $endDate] = $this->getPeriod($request);
        $userId = $request->user()->id;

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

        return response()->json([
            'period' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
            ],
            'customers' => $customers,
        ]);
    }

    public function products(Request $request): JsonResponse
    {
        [$startDate, $endDate] = $this->getPeriod($request);
        $userId = $request->user()->id;

        $products = DB::table('invoice_items')
            ->join('invoices', 'invoice_items.invoice_id', '=', 'invoices.id')
            ->leftJoin('products', 'invoice_items.product_id', '=', 'products.id')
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

        return response()->json([
            'period' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
            ],
            'products' => $products,
        ]);
    }
}
