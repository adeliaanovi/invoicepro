<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\RecurringPayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RecurringPaymentController extends Controller
{
    /**
     * Daftar recurring milik user yang login.
     */
    public function index(Request $request): JsonResponse
    {
        $schedules = RecurringPayment::query()
            ->whereHas('invoice', function ($query) use ($request) {
                $query->where('user_id', $request->user()->id);
            })
            ->with('invoice.customer')
            ->latest()
            ->get();

        return response()->json([
            'recurring_payments' => $schedules,
        ]);
    }

    /**
     * Menghentikan recurring tanpa menghapus invoice.
     */
    public function cancel(
        Request $request,
        RecurringPayment $recurringPayment
    ): JsonResponse {
        $schedule = DB::transaction(function () use (
            $request,
            $recurringPayment
        ) {
            $schedule = RecurringPayment::query()
                ->whereKey($recurringPayment->id)
                ->lockForUpdate()
                ->firstOrFail();

            $schedule->load('invoice');

            abort_unless(
                $schedule->invoice &&
                $schedule->invoice->user_id === $request->user()->id,
                404
            );

            if ($schedule->status !== 'active') {
                abort(422, 'Recurring schedule is not active.');
            }

            $schedule->update([
                'status' => 'inactive',
            ]);

            return $schedule->fresh()->load('invoice.customer');
        });

        return response()->json([
            'message' => 'Recurring schedule stopped successfully.',
            'recurring_payment' => $schedule,
        ]);
    }
}
