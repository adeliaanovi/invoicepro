<?php

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schedule;

/*
|--------------------------------------------------------------------------
| Console / Scheduler Routes
|--------------------------------------------------------------------------
*/

// Process recurring invoices every 2 minutes.
// Prevent overlapping executions and record output for troubleshooting.
Schedule::command('app:process-recurring-invoices')
    ->everyTwoMinutes()
    ->withoutOverlapping()
    ->appendOutputTo(storage_path('logs/scheduler-recurring.log'))
    ->onSuccess(function () {
        Log::info('[Scheduler] app:process-recurring-invoices finished successfully.');
    })
    ->onFailure(function () {
        Log::error('[Scheduler] app:process-recurring-invoices failed.');
    });

// Send automated payment reminders daily at 08:00.
// Prevent overlapping executions and record output for troubleshooting.
Schedule::command('app:send-payment-reminders')
    ->dailyAt('08:00')
    ->withoutOverlapping()
    ->appendOutputTo(storage_path('logs/scheduler-reminders.log'))
    ->onSuccess(function () {
        Log::info('[Scheduler] app:send-payment-reminders finished successfully.');
    })
    ->onFailure(function () {
        Log::error('[Scheduler] app:send-payment-reminders failed.');
    });
// Reconcile pending Midtrans subscription payments every 5 minutes.
Schedule::command('app:reconcile-midtrans-subscriptions --limit=50')
    ->everyFiveMinutes()
    ->withoutOverlapping()
    ->appendOutputTo(storage_path('logs/scheduler-midtrans.log'))
    ->onFailure(function () {
        Log::error('[Scheduler] Midtrans subscription reconciliation failed.');
    });