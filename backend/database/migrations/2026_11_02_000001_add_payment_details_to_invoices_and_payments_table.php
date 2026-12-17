<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            if (!Schema::hasColumn('invoices', 'amount_paid')) {
                $table->decimal('amount_paid', 15, 2)->default(0)->after('total');
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            if (!Schema::hasColumn('payments', 'payment_method')) {
                $table->string('payment_method')->nullable()->after('gateway');
            }
            if (!Schema::hasColumn('payments', 'notes')) {
                $table->text('notes')->nullable()->after('payment_url');
            }
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            if (Schema::hasColumn('invoices', 'amount_paid')) {
                $table->dropColumn('amount_paid');
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            $cols = [];
            if (Schema::hasColumn('payments', 'payment_method')) {
                $cols[] = 'payment_method';
            }
            if (Schema::hasColumn('payments', 'notes')) {
                $cols[] = 'notes';
            }
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};