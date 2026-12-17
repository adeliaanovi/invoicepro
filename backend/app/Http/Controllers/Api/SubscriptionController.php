<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SubscriptionController extends Controller
{
    /**
     * Menampilkan subscription aktif milik user
     * lengkap dengan penggunaan dan limit berdasarkan plan.
     */
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        /*
        |--------------------------------------------------------------------------
        | Ambil subscription aktif
        |--------------------------------------------------------------------------
        */
        $subscription = $user
            ->subscriptions()
            ->where('status', 'active')
            ->where(function ($query) {
                $query
                    ->whereNull('ends_at')
                    ->orWhere('ends_at', '>', now());
            })
            ->with('plan')
            ->latest()
            ->first();

        /*
        |--------------------------------------------------------------------------
        | Jika belum ada, otomatis berikan paket Free secara atomic
        |--------------------------------------------------------------------------
        */
        if (!$subscription) {
            $freePlan = Plan::where('slug', 'free')
                ->where('is_active', true)
                ->first();

            if ($freePlan) {
                $subscription = DB::transaction(function () use ($user, $freePlan) {
                    $existing = Subscription::where('user_id', $user->id)
                        ->where('status', 'active')
                        ->where(function ($query) {
                            $query->whereNull('ends_at')
                                ->orWhere('ends_at', '>', now());
                        })
                        ->lockForUpdate()
                        ->latest()
                        ->first();

                    if ($existing) {
                        return $existing;
                    }

                    return Subscription::create([
                        'user_id' => $user->id,
                        'plan_id' => $freePlan->id,
                        'status' => 'active',
                        'starts_at' => now(),
                        'ends_at' => null,
                    ]);
                });

                $subscription->load('plan');
            } else {
                return response()->json([
                    'message' => 'Subscription not found.',
                ], 404);
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Ambil plan
        |--------------------------------------------------------------------------
        */
        $plan = $subscription->plan;

        if (!$plan) {
            return response()->json([
                'message' => 'Subscription plan not found.',
            ], 404);
        }

        /*
        |--------------------------------------------------------------------------
        | Response
        |--------------------------------------------------------------------------
        */
        return response()->json([
            'subscription' => [
                'id' => $subscription->id,
                'plan_id' => $plan->id,
                'status' => $subscription->status,
                'starts_at' => $subscription->starts_at,
                'ends_at' => $subscription->ends_at,
                'plan' => [
                    'id' => $plan->id,
                    'name' => $plan->name,
                    'slug' => $plan->slug,
                    'price' => $plan->price,
                    'billing_cycle' => $plan->billing_cycle,
                    'features' => $plan->features,
                ],
            ],
            'usage' => [
                'invoices' => $user->invoices()->count(),
                'customers' => $user->customers()->count(),
                'products' => $user->products()->count(),
                'templates' => $user->userTemplates()->count(),
            ],
            'limits' => [
                'invoices' => $plan->max_invoices,
                'customers' => $plan->max_customers,
                'products' => $plan->max_products,
                'templates' => $plan->template_limit,
            ],
        ]);
    }
}