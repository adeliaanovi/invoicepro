<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $table) {
            $table->id();

            // Nama paket
            $table->string('name');

            // Identifier paket, misalnya free / pro
            $table->string('slug')->unique();

            // Harga paket
            $table->decimal('price', 15, 2)->default(0);

            // Siklus pembayaran: monthly / yearly
            $table->string('billing_cycle')->nullable();

            // Batas penggunaan
            // NULL = unlimited
            $table->unsignedInteger('max_invoices')->nullable();
            $table->unsignedInteger('max_products')->nullable();
            $table->unsignedInteger('max_customers')->nullable();
            $table->unsignedInteger('template_limit')->nullable();

            // Fitur tambahan yang fleksibel
            $table->jsonb('features')->nullable();

            $table->boolean('is_active')->default(true);

            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('plans');
    }
};