<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Services\PlanLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    /**
     * Menampilkan semua customer milik user yang sedang login.
     */
    public function index(Request $request): JsonResponse
    {
        $customers = $request->user()
            ->customers()
            ->latest()
            ->get();

        return response()->json([
            'customers' => $customers,
        ]);
    }

    /**
     * Menambahkan customer baru.
     */
    public function store(
        Request $request,
        PlanLimitService $planLimitService
    ): JsonResponse {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'company_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string'],
            'tax_number' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();

        /*
         * Pastikan jumlah customer belum mencapai
         * batas plan user.
         */
        $planLimitService->ensureWithinLimit(
            $user,
            'max_customers',
            $user->customers()->count()
        );

        $customer = $user
            ->customers()
            ->create($validated);

        return response()->json([
            'message' => 'Customer created successfully.',
            'customer' => $customer,
        ], 201);
    }

    /**
     * Menampilkan detail customer milik user.
     */
    public function show(
        Request $request,
        Customer $customer
    ): JsonResponse {
        $this->authorizeCustomer($request, $customer);

        return response()->json([
            'customer' => $customer,
        ]);
    }

    /**
     * Mengubah customer.
     */
    public function update(
        Request $request,
        Customer $customer
    ): JsonResponse {
        $this->authorizeCustomer($request, $customer);

        $validated = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
            ],
            'company_name' => [
                'nullable',
                'string',
                'max:255',
            ],
            'email' => [
                'nullable',
                'email',
                'max:255',
            ],
            'phone' => [
                'nullable',
                'string',
                'max:50',
            ],
            'address' => [
                'nullable',
                'string',
            ],
            'tax_number' => [
                'nullable',
                'string',
                'max:255',
            ],
        ]);

        $customer->update($validated);

        return response()->json([
            'message' => 'Customer updated successfully.',
            'customer' => $customer->fresh(),
        ]);
    }


/**
 * Menghapus customer.
 */
public function destroy(
    Request $request,
    Customer $customer
): JsonResponse {
    $this->authorizeCustomer($request, $customer);

    if ($customer->invoices()->exists()) {
        return response()->json([
            'message' => 'Customer tidak dapat dihapus karena masih memiliki invoice. Pertahankan data customer untuk menjaga riwayat transaksi.',
        ], 422);
    }

    $customer->delete();

    return response()->json([
        'message' => 'Customer berhasil dihapus.',
    ]);
}


    /**
     * Memastikan customer memang milik user yang sedang login.
     */
    private function authorizeCustomer(
        Request $request,
        Customer $customer
    ): void {
        abort_unless(
            $customer->user_id === $request->user()->id,
            404
        );
    }
}