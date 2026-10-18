<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Default settings yang dipakai untuk mengisi awal (pre-fill)
     * form pembuatan invoice baru, supaya user tidak perlu mengisi
     * ulang currency/tax/terms/footer setiap kali membuat invoice.
     */
    public function up(): void
    {
        Schema::table('company_profiles', function (Blueprint $table) {
            $table->string('default_currency', 3)
                ->default('IDR')
                ->after('bank_account_number');

            $table->decimal('default_tax_rate', 5, 2)
                ->nullable()
                ->after('default_currency');

            $table->string('default_payment_terms')
                ->nullable()
                ->after('default_tax_rate');

            $table->text('invoice_footer')
                ->nullable()
                ->after('default_payment_terms');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('company_profiles', function (Blueprint $table) {
            $table->dropColumn([
                'default_currency',
                'default_tax_rate',
                'default_payment_terms',
                'invoice_footer',
            ]);
        });
    }
};
