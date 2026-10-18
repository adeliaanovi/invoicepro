<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;

class AdminSubscriptionController extends Controller
{
    /**
     * Menampilkan seluruh data langganan.
     */
    public function index(): JsonResponse
    {
        $subscriptions = Subscription::with([
            'user:id,name,email',
            'plan:id,name,slug,price,billing_cycle'
        ])
            ->latest()
            ->get();

        return response()->json([
            'message' => 'Data langganan berhasil diambil.',
            'data' => $subscriptions
        ]);
    }

    /**
     * Menampilkan detail langganan.
     */
    public function show(Subscription $subscription): JsonResponse
    {
        $subscription->load([
            'user:id,name,email',
            'plan:id,name,slug,price,billing_cycle',
            'payments'
        ]);

        return response()->json([
            'message' => 'Detail langganan berhasil diambil.',
            'data' => $subscription
        ]);
    }
}