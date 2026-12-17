<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        // Statistik invoice dan pembayaran invoice customer.
        // Revenue dihitung dari pembayaran yang benar-benar terkonfirmasi,
        // termasuk pembayaran sebagian, bukan total invoice yang berstatus paid.
        $totalInvoices = $user->invoices()->count();

        $invoicePayments = Payment::query()
            ->where('user_id', $user->id)
            ->whereNotNull('invoice_id')
            ->whereNull('subscription_id')
            ->whereHas('invoice', function ($query) use ($user) {
                $query->where('user_id', $user->id);
            });

        $confirmedPayments = (clone $invoicePayments)
            ->whereIn('status', ['settlement', 'capture']);

        $revenue = (float) (clone $confirmedPayments)->sum('amount');
        $manualRevenue = (float) (clone $confirmedPayments)
            ->where('gateway', 'manual')
            ->sum('amount');
        $onlineRevenue = (float) (clone $confirmedPayments)
            ->where('gateway', 'midtrans')
            ->sum('amount');
        $pendingPayments = (clone $invoicePayments)
            ->where('status', 'pending');

        // Hitung piutang / sisa tagihan belum lunas (Outstanding)
        $activeInvoices = $user->invoices()
            ->where('status', '!=', 'cancelled')
            ->get(['id', 'total', 'amount_paid', 'payment_status']);

        $outstandingAmount = 0.0;
        $outstandingCount = 0;

        foreach ($activeInvoices as $inv) {
            $invTotal = (float) $inv->total;
            $invPaid = (float) ($inv->amount_paid ?? 0);
            if ($inv->payment_status === 'paid') {
                $invPaid = max($invPaid, $invTotal);
            }
            $balance = max(0.0, round($invTotal - $invPaid, 2));
            if ($balance > 0.0) {
                $outstandingAmount += $balance;
                $outstandingCount++;
            }
        }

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

                // Lima invoice terbaru dengan data minimal untuk Dashboard
        $recentInvoices = $user->invoices()
            ->select([
                'id',
                'customer_id',
                'invoice_number',
                'total',
                'status',
            ])
            ->with('customer:id,name')
            ->latest()
            ->limit(5)
            ->get();

        return response()->json([
            'stats' => [
                'total_invoices' => $totalInvoices,
                'total_customers' => $totalCustomers,
                'total_products' => $totalProducts,
                'revenue' => $revenue,
                'total_confirmed_payments' => $revenue,
                'manual_revenue' => $manualRevenue,
                'online_revenue' => $onlineRevenue,
                'pending_payment_count' => (int) (clone $pendingPayments)->count(),
                'pending_payment_amount' => (float) (clone $pendingPayments)->sum('amount'),
                'outstanding_amount' => round($outstandingAmount, 2),
                'outstanding_count' => $outstandingCount,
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