<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    /**
     * Dashboard admin
     */
    public function dashboard(): JsonResponse
    {
        return response()->json([
            'stats' => [
                'total_users' => User::count(),
                'total_invoices' => Invoice::count(),

                // Pendapatan dihitung dari pembayaran berhasil
                // agar sama dengan Laporan Pembayaran
                'total_revenue' => (float) Payment::where(
                    'status',
                    'settlement'
                )->sum('amount'),

                'total_admins' => User::where('role', 'admin')->count(),
            ],

            'recent_users' => User::latest()
                ->select('id', 'name', 'email', 'role', 'created_at')
                ->limit(10)
                ->get(),

            'recent_invoices' => Invoice::with(['customer', 'user'])
                ->latest()
                ->limit(10)
                ->get(),
        ]);
    }

    /**
     * Daftar pengguna
     */
    public function users(Request $request): JsonResponse
    {
        $query = User::latest()
            ->select('id', 'name', 'email', 'role', 'created_at');

        if ($request->filled('search')) {
            $search = $request->input('search');

            $query->where(function ($q) use ($search) {
                $q->where('name', 'ILIKE', "%{$search}%")
                    ->orWhere('email', 'ILIKE', "%{$search}%");
            });
        }

        return response()->json([
            'users' => $query->paginate(15),
        ]);
    }

    /**
     * Daftar invoice
     */
    public function invoices(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => [
                'nullable',
                Rule::in(['draft', 'sent', 'paid', 'overdue', 'cancelled']),
            ],
            'payment_status' => ['nullable', 'string', 'max:50'],
        ]);

        $query = Invoice::with([
            'user:id,name,email',
            'customer:id,name',
        ]);

        if (!empty($validated['search'])) {
            $search = $validated['search'];

            $query->where(function ($q) use ($search) {
                $q->where('invoice_number', 'ILIKE', "%{$search}%")
                    ->orWhereHas('customer', function ($customerQuery) use ($search) {
                        $customerQuery->where('name', 'ILIKE', "%{$search}%");
                    })
                    ->orWhereHas('user', function ($userQuery) use ($search) {
                        $userQuery->where('name', 'ILIKE', "%{$search}%")
                            ->orWhere('email', 'ILIKE', "%{$search}%");
                    });
            });
        }

        if (!empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        if (!empty($validated['payment_status'])) {
            $query->where('payment_status', $validated['payment_status']);
        }

        return response()->json([
            'invoices' => $query->latest()->paginate(15),
        ]);
    }

    /**
     * Detail invoice
     */
    public function invoiceDetail(Invoice $invoice): JsonResponse
    {
        $invoice->load([
            'user:id,name,email',
            'customer',
            'template',
            'items.product',
            'payments',
            'recurringPayment',
        ]);

        return response()->json([
            'invoice' => $invoice,
        ]);
    }

    /**
     * Laporan transaksi pembayaran admin
     */
    public function paymentReport(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => [
                'nullable',
                Rule::in([
                    'settlement',
                    'pending',
                    'expired',
                    'cancelled',
                ]),
            ],
        ]);

        $query = Payment::with([
            'user:id,name,email',
            'invoice',
            'subscription',
        ]);

        if (!empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        if (!empty($validated['search'])) {
            $search = $validated['search'];

            $query->where(function ($q) use ($search) {
                $q->where('transaction_id', 'ILIKE', "%{$search}%")
                    ->orWhereHas('user', function ($userQuery) use ($search) {
                        $userQuery->where('name', 'ILIKE', "%{$search}%")
                            ->orWhere('email', 'ILIKE', "%{$search}%");
                    });
            });
        }

        $stats = [
            'total_transactions' => Payment::count(),

            'total_success' => Payment::where(
                'status',
                'settlement'
            )->count(),

            'total_pending' => Payment::where(
                'status',
                'pending'
            )->count(),

            'total_expired' => Payment::where(
                'status',
                'expired'
            )->count(),

            'total_cancelled' => Payment::where(
                'status',
                'cancelled'
            )->count(),

            'total_revenue' => (float) Payment::where(
                'status',
                'settlement'
            )->sum('amount'),
        ];

        return response()->json([
            'stats' => $stats,
            'payments' => $query->latest()->paginate(15),
        ]);
    }

    /**
     * Edit pengguna
     */
    public function updateUser(Request $request, User $user): JsonResponse
    {
        if (
            $request->user()->id === $user->id &&
            $request->input('role') !== 'admin'
        ) {
            return response()->json([
                'message' => 'Admin tidak dapat mengubah role dirinya sendiri.',
            ], 422);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'role' => ['required', Rule::in(['admin', 'user'])],
        ]);

        if (array_key_exists('role', $validated)) {
            $user->role = $validated['role'];
            unset($validated['role']);
        }

        $user->fill($validated);
        $user->save();

        return response()->json([
            'message' => 'Pengguna berhasil diperbarui.',
            'user' => $user->only([
                'id',
                'name',
                'email',
                'role',
                'created_at',
            ]),
        ]);
    }

    /**
     * Hapus pengguna
     */
    public function deleteUser(Request $request, User $user): JsonResponse
    {
        if ($request->user()->id === $user->id) {
            return response()->json([
                'message' => 'Admin tidak dapat menghapus akun sendiri.',
            ], 422);
        }

        if ($user->invoices()->exists()) {
            return response()->json([
                'message' => 'Pengguna ini masih memiliki invoice. Akun tidak dihapus agar data transaksi tetap aman.',
            ], 422);
        }

        $user->delete();

        return response()->json([
            'message' => 'Pengguna berhasil dihapus.',
        ]);
    }
}
