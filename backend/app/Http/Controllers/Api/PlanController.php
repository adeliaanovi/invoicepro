<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use Illuminate\Http\JsonResponse;

class PlanController extends Controller
{
    /**
     * Menampilkan semua plan yang aktif.
     */
    public function index(): JsonResponse
    {
        $plans = Plan::query()
            ->where('is_active', true)
            ->orderBy('price')
            ->get();

        return response()->json([
            'data' => $plans,
        ]);
    }


    /**
     * Menampilkan detail plan yang aktif.
     */
    public function show(Plan $plan): JsonResponse
    {
        if (!$plan->is_active) {
            return response()->json([
                'message' => 'Plan not found.',
            ], 404);
        }

        return response()->json([
            'data' => $plan,
        ]);
    }
}