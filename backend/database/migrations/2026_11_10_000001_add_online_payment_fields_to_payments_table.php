<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            if (!Schema::hasColumn('payments', 'va_number')) {
                $table->string('va_number')->nullable()->after('payment_url');
            }
            if (!Schema::hasColumn('payments', 'va_bank')) {
                $table->string('va_bank')->nullable()->after('va_number');
            }
            if (!Schema::hasColumn('payments', 'snap_token')) {
                $table->string('snap_token')->nullable()->after('va_bank');
            }
            if (!Schema::hasColumn('payments', 'payment_category')) {
                $table->string('payment_category')->nullable()->after('payment_type');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $cols = [];
            foreach (['va_number', 'va_bank', 'snap_token', 'payment_category'] as $col) {
                if (Schema::hasColumn('payments', $col)) {
                    $cols[] = $col;
                }
            }
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};