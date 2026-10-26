<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoice_email_logs', function (Blueprint $table) {
            $table->index(
                ['invoice_id', 'status'],
                'invoice_email_logs_invoice_status_idx'
            );
        });
    }

    public function down(): void
    {
        Schema::table('invoice_email_logs', function (Blueprint $table) {
            $table->dropIndex('invoice_email_logs_invoice_status_idx');
        });
    }
};
