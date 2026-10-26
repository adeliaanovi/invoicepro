<?php

use Illuminate\Support\Facades\Schedule;

// Process recurring invoices every 2 minutes.
// Prevent overlapping executions.
Schedule::command('app:process-recurring-invoices')
    ->everyTwoMinutes()
    ->withoutOverlapping();
