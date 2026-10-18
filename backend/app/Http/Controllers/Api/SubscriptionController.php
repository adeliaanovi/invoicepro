<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
        | Subscription tidak ditemukan
        |--------------------------------------------------------------------------
        */

        if (!$subscription) {
            return response()->json([
                'message' => 'Subscription not found.',
            ], 404);
        }


        /*
        |--------------------------------------------------------------------------
        | Ambil plan
        |--------------------------------------------------------------------------
        */

        $plan = $subscription->plan;


        /*
        |--------------------------------------------------------------------------
        | Pastikan subscription memiliki plan
        |--------------------------------------------------------------------------
        */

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

            /*
            |--------------------------------------------------------------------------
            | Subscription
            |--------------------------------------------------------------------------
            */

            'subscription' => [

                'id' =>
                    $subscription->id,

                'status' =>
                    $subscription->status,

                'starts_at' =>
                    $subscription->starts_at,

                'ends_at' =>
                    $subscription->ends_at,


                /*
                |--------------------------------------------------------------------------
                | Plan
                |--------------------------------------------------------------------------
                */

                'plan' => [

                    'id' =>
                        $plan->id,

                    'name' =>
                        $plan->name,

                    'slug' =>
                        $plan->slug,

                    'price' =>
                        $plan->price,

                    'billing_cycle' =>
                        $plan->billing_cycle,

                    'features' =>
                        $plan->features,

                ],
            ],


            /*
            |--------------------------------------------------------------------------
            | Usage
            |--------------------------------------------------------------------------
            */

            'usage' => [

                'invoices' =>
                    $user->invoices()->count(),

                'customers' =>
                    $user->customers()->count(),

                'products' =>
                    $user->products()->count(),

                'templates' =>
                    $user->userTemplates()->count(),

            ],


            /*
            |--------------------------------------------------------------------------
            | Limits
            |--------------------------------------------------------------------------
            |
            | null = unlimited
            |
            */

            'limits' => [

                'invoices' =>
                    $plan->max_invoices,

                'customers' =>
                    $plan->max_customers,

                'products' =>
                    $plan->max_products,

                'templates' =>
                    $plan->template_limit,

            ],

        ]);
    }
}