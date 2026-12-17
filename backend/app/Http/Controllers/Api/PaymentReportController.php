<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\PlanLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PaymentReportController extends Controller
{
    /**
     * Ringkasan dan riwayat pembayaran invoice milik user.
     * Pembayaran subscription tidak disertakan.
     */
    public function index(Request $request, PlanLimitService $planLimitService): JsonResponse
    {
        $user = $request->user();

        // Admin dibebaskan dari pembatasan paket
        if (!$user->isAdmin()) {
            $subscription = $planLimitService->getActiveSubscription($user);
            $isPro = false;

            if ($subscription && $subscription->plan) {
                $features = $subscription->plan->features;
                if (is_string($features)) {
                    $features = json_decode($features, true) ?? [];
                }
                if (is_array($features)) {
                    $isPro = ($features['financial_report'] ?? false) === true
                        || ($features['all_templates'] ?? false) === true
                        || in_array('all', $features, true)
                        || $subscription->plan->slug === 'pro';
                } else {
                    $isPro = $subscription->plan->slug === 'pro';
                }
            }

            if (!$isPro) {
                return response()->json([
                    'message' => 'Laporan keuangan dan riwayat pembayaran hanya tersedia untuk pengguna paket Pro.',
                    'feature' => 'financial_report',
                ], 403);
            }
        }

        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => [
                'nullable',
                Rule::in([
                    'settlement',
                    'capture',
                    'pending',
                    'expired',
                    'failed',
                    'cancelled'
                ]),
            ],
            'method' => [
                'nullable',
                Rule::in(['manual', 'midtrans'])
            ],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        if (
            !empty($validated['from']) &&
            !empty($validated['to']) &&
            $validated['to'] < $validated['from']
        ) {
            throw ValidationException::withMessages([
                'to' => 'Tanggal akhir harus sama dengan atau setelah tanggal awal.',
            ]);
        }

        $userId = $request->user()->id;

        $baseQuery = Payment::query()
            ->with([
                'invoice:id,user_id,invoice_number,customer_id,total,currency',
                'invoice.customer:id,name,company_name',
            ])
            ->where('payments.user_id', $userId)
            ->whereNotNull('payments.invoice_id')
            ->whereNull('payments.subscription_id')
            ->whereHas('invoice', function ($query) use ($userId) {
                $query->where('user_id', $userId);
            });

        if (!empty($validated['from'])) {
            $baseQuery->whereDate(
                'payments.created_at',
                '>=',
                $validated['from']
            );
        }

        if (!empty($validated['to'])) {
            $baseQuery->whereDate(
                'payments.created_at',
                '<=',
                $validated['to']
            );
        }

        if (!empty($validated['search'])) {
            $term = '%' . mb_strtolower(
                $validated['search'],
                'UTF-8'
            ) . '%';

            $baseQuery->where(function ($query) use ($term) {
                $query->whereRaw(
                    'LOWER(payments.transaction_id) LIKE ?',
                    [$term]
                )->orWhereHas('invoice', function ($invoiceQuery) use ($term) {
                    $invoiceQuery->whereRaw(
                        'LOWER(invoice_number) LIKE ?',
                        [$term]
                    )->orWhereHas('customer', function ($customerQuery) use ($term) {
                        $customerQuery->whereRaw(
                            'LOWER(name) LIKE ?',
                            [$term]
                        )->orWhereRaw(
                            'LOWER(company_name) LIKE ?',
                            [$term]
                        );
                    });
                });
            });
        }

        // Ringkasan tidak dipengaruhi filter status dan metode.
        $successful = (clone $baseQuery)
            ->whereIn('payments.status', ['settlement', 'capture']);

        $manualSuccessful = (clone $successful)
            ->where('payments.gateway', 'manual');

        $onlineSuccessful = (clone $successful)
            ->where('payments.gateway', 'midtrans');

        $pending = (clone $baseQuery)
            ->where('payments.status', 'pending');

        $summary = [
            'total_transactions' => (int) (clone $baseQuery)
                ->count('payments.id'),

            'successful_transactions' => (int) (clone $successful)
                ->count('payments.id'),

            'total_confirmed' => (float) (clone $successful)
                ->sum('payments.amount'),

            'manual_confirmed' => (float) (clone $manualSuccessful)
                ->sum('payments.amount'),

            'online_confirmed' => (float) (clone $onlineSuccessful)
                ->sum('payments.amount'),

            'pending_transactions' => (int) (clone $pending)
                ->count('payments.id'),

            'pending_amount' => (float) (clone $pending)
                ->sum('payments.amount'),

            'failed_transactions' => (int) (clone $baseQuery)
                ->where('payments.status', 'failed')
                ->count('payments.id'),

            'expired_transactions' => (int) (clone $baseQuery)
                ->where('payments.status', 'expired')
                ->count('payments.id'),
        ];

        $paymentsQuery = clone $baseQuery;

        if (!empty($validated['status'])) {
            $paymentsQuery->where(
                'payments.status',
                $validated['status']
            );
        }

        if (!empty($validated['method'])) {
            $paymentsQuery->where(
                'payments.gateway',
                $validated['method']
            );
        }

        $payments = $paymentsQuery
            ->orderByDesc('payments.created_at')
            ->orderByDesc('payments.id')
            ->paginate(15)
            ->withQueryString();

        return response()->json([
            'summary' => $summary,
            'payments' => $payments,
        ]);
    }

    /**
     * Ekspor laporan pembayaran ke CSV.
     * Fitur eksklusif paket Pro.
     */
    public function export(Request $request, PlanLimitService $planLimitService)
    {
        $user = $request->user();

        if (!$user->isAdmin()) {
            $subscription = $planLimitService->getActiveSubscription($user);
            $isPro = false;
            if ($subscription && $subscription->plan) {
                $features = $subscription->plan->features;
                if (is_string($features)) {
                    $features = json_decode($features, true) ?? [];
                }
                $isPro = is_array($features)
                    && (($features['financial_report'] ?? false) === true
                        || ($features['all_templates'] ?? false) === true
                        || in_array('all', $features, true)
                        || $subscription->plan->slug === 'pro');
            }

            if (!$isPro) {
                return response()->json([
                    'message' => 'Ekspor laporan pembayaran ke CSV hanya tersedia untuk pengguna paket Pro.',
                    'feature' => 'financial_report',
                ], 403);
            }
        }

        $payments = Payment::query()
            ->with([
                'invoice:id,user_id,invoice_number,customer_id,total,currency',
                'invoice.customer:id,name,company_name',
            ])
            ->where('payments.user_id', $user->id)
            ->whereNotNull('payments.invoice_id')
            ->whereNull('payments.subscription_id')
            ->whereHas('invoice', function ($query) use ($user) {
                $query->where('user_id', $user->id);
            })
            ->latest('payments.created_at')
            ->get();

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="payment-report-' . date('Y-m-d') . '.csv"',
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        $callback = function () use ($payments) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF) . chr(0xBB) . chr(0xBF));
            fputcsv($handle, [
                'Transaction ID',
                'Invoice Number',
                'Customer Name',
                'Payment Method',
                'Gateway',
                'Amount',
                'Status',
                'Paid At',
                'Created At',
            ]);

            foreach ($payments as $p) {
                fputcsv($handle, [
                    $p->transaction_id ?: '-',
                    $p->invoice?->invoice_number ?: '-',
                    $p->invoice?->customer?->name ?: $p->invoice?->customer?->company_name ?: '-',
                    $p->payment_method ?: '-',
                    $p->gateway ?: '-',
                    (float) $p->amount,
                    $p->status,
                    $p->paid_at ? $p->paid_at->toDateTimeString() : '-',
                    $p->created_at ? $p->created_at->toDateTimeString() : '-',
                ]);
            }

            fclose($handle);
        };

        return response()->stream($callback, 200, $headers);
    }
}
