<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        // Statistik invoice
        $invoiceStats = $user->invoices()
            ->selectRaw(
                'COUNT(*) as total_invoices,
                COALESCE(
                    SUM(CASE WHEN payment_status = ? THEN total ELSE 0 END),
                    0
                ) as revenue',
                ['paid']
            )
            ->first();

        // Total customer dan product
        $totalCustomers = $user->customers()->count();
        $totalProducts = $user->products()->count();

        // Subscription aktif
        $subscription = $user->subscriptions()
            ->where('status', 'active')
            ->where(function ($query) {
                $query->whereNull('ends_at')
                    ->orWhere('ends_at', '>', now());
            })
            ->with('plan')
            ->latest()
            ->first();

        // Lima invoice terbaru
        $recentInvoices = $user->invoices()
            ->with('customer')
            ->latest()
            ->limit(5)
            ->get();

        return response()->json([
            'stats' => [
                'total_invoices' => (int) ($invoiceStats->total_invoices ?? 0),
                'total_customers' => $totalCustomers,
                'total_products' => $totalProducts,
                'revenue' => (float) ($invoiceStats->revenue ?? 0),
            ],

            'subscription' => $subscription ? [
                'status' => $subscription->status,
                'ends_at' => $subscription->ends_at,

                'plan' => $subscription->plan ? [
                    'name' => $subscription->plan->name,
                    'price' => $subscription->plan->price,
                    'billing_cycle' => $subscription->plan->billing_cycle,
                    'features' => $subscription->plan->features,
                ] : null,
            ] : null,

            'recent_invoices' => $recentInvoices,
        ]);
    }
}