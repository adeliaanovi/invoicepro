<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {

            // hapus relasi invoice
            $table->dropForeign([
                'invoice_id'
            ]);

            $table->dropColumn(
                'invoice_id'
            );


            // tambah relasi user
            $table->foreignId('user_id')
                ->after('id')
                ->constrained()
                ->cascadeOnDelete();


            // tambah relasi subscription
            $table->foreignId('subscription_id')
                ->after('user_id')
                ->constrained()
                ->cascadeOnDelete();

        });
    }


    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {

            $table->dropForeign([
                'user_id'
            ]);

            $table->dropForeign([
                'subscription_id'
            ]);

            $table->dropColumn([
                'user_id',
                'subscription_id'
            ]);


            $table->foreignId('invoice_id')
                ->constrained('invoices')
                ->cascadeOnDelete();

        });
    }
};