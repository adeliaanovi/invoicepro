<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->foreignId('recurring_payment_id')
                ->nullable()
                ->constrained('recurring_payments')
                ->restrictOnDelete();

            $table->date('recurring_period_date')->nullable();

            $table->unique(
                ['recurring_payment_id', 'recurring_period_date'],
                'invoices_recurring_period_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique('invoices_recurring_period_unique');
            $table->dropConstrainedForeignId('recurring_payment_id');
            $table->dropColumn('recurring_period_date');
        });
    }
};
