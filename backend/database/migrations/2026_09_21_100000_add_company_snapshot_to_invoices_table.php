<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Menyimpan salinan (snapshot) data company profile pada saat
     * invoice dibuat, supaya invoice yang sudah terbit tidak ikut
     * berubah kalau company profile diedit/dihapus di kemudian hari.
     * Konsisten dengan pola snapshot yang sudah dipakai di invoice_items
     * untuk product_name & unit_price.
     */
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->jsonb('company_snapshot')
                ->nullable()
                ->after('template_config');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn('company_snapshot');
        });
    }
};
