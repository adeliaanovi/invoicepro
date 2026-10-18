<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Exceptions\HttpResponseException;

class PlanLimitService
{
    /**
     * Mendapatkan subscription aktif user beserta plan.
     */
    public function getActiveSubscription(User $user)
    {
        return $user->subscriptions()
            ->where('status', 'active')
            ->where(function ($query) {
                $query->whereNull('ends_at')
                    ->orWhere('ends_at', '>', now());
            })
            ->with('plan')
            ->latest()
            ->first();
    }


    /**
     * Memastikan user memiliki subscription aktif.
     */
    public function ensureActiveSubscription(User $user): void
    {
        $subscription = $this->getActiveSubscription($user);

        if (!$subscription || !$subscription->plan) {
            throw new HttpResponseException(
                response()->json([
                    'message' => 'Active subscription not found.',
                ], 403)
            );
        }
    }


    /**
     * Memastikan user masih berada dalam batas plan.
     *
     * NULL berarti unlimited.
     */
    public function ensureWithinLimit(
        User $user,
        string $limit,
        int $currentCount
    ): void {
        $subscription = $this->getActiveSubscription($user);

        if (!$subscription || !$subscription->plan) {
            throw new HttpResponseException(
                response()->json([
                    'message' => 'Active subscription not found.',
                ], 403)
            );
        }


        /*
        |--------------------------------------------------------------------------
        | Pastikan nama limit tersedia di tabel plans
        |--------------------------------------------------------------------------
        */

        if (!array_key_exists(
            $limit,
            $subscription->plan->getAttributes()
        )) {
            throw new HttpResponseException(
                response()->json([
                    'message' => 'Invalid plan limit.',
                    'resource' => $limit,
                ], 500)
            );
        }


        /*
        |--------------------------------------------------------------------------
        | Ambil batas plan
        |--------------------------------------------------------------------------
        */

        $max = $subscription->plan->{$limit};


        /*
        |--------------------------------------------------------------------------
        | NULL berarti unlimited
        |--------------------------------------------------------------------------
        */

        if ($max === null) {
            return;
        }


        /*
        |--------------------------------------------------------------------------
        | Cek apakah limit sudah tercapai
        |--------------------------------------------------------------------------
        */

        if ($currentCount >= $max) {
            throw new HttpResponseException(
                response()->json([
                    'message' => 'Plan limit reached.',
                    'limit' => $max,
                    'current' => $currentCount,
                    'resource' => $limit,
                    'plan' => $subscription->plan->name,
                ], 403)
            );
        }
    }


    /**
     * Memastikan user memiliki akses ke template premium.
     *
     * Template premium hanya dapat digunakan oleh plan
     * yang memiliki fitur all_templates = true.
     */
    public function ensurePremiumTemplateAccess(
        User $user
    ): void {
        $subscription = $this->getActiveSubscription($user);

        if (!$subscription || !$subscription->plan) {
            throw new HttpResponseException(
                response()->json([
                    'message' => 'Active subscription not found.',
                ], 403)
            );
        }


        /*
        |--------------------------------------------------------------------------
        | Ambil features dari plan
        |--------------------------------------------------------------------------
        */

        $features = $subscription->plan->features;


        /*
        |--------------------------------------------------------------------------
        | Pastikan features berbentuk array
        |--------------------------------------------------------------------------
        |
        | Model Plan seharusnya sudah melakukan cast JSON menjadi array.
        | Bagian ini juga tetap aman jika nilainya masih berupa JSON string.
        |
        */

        if (is_string($features)) {
            $features = json_decode($features, true) ?? [];
        }


        if (!is_array($features)) {
            $features = [];
        }


        /*
        |--------------------------------------------------------------------------
        | Cek akses all_templates
        |--------------------------------------------------------------------------
        */

        if (($features['all_templates'] ?? false) !== true) {
            throw new HttpResponseException(
                response()->json([
                    'message' =>
                        'Premium templates are only available on the Pro plan.',
                    'plan' =>
                        $subscription->plan->name,
                ], 403)
            );
        }
    }
}