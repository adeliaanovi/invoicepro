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
        Schema::create('invoice_items', function (Blueprint $table) {
            $table->id();

            // Invoice yang memiliki item ini
            $table->foreignId('invoice_id')
                ->constrained()
                ->cascadeOnDelete();

            // Produk dari daftar produk user.
            // Nullable karena item bisa dibuat secara custom.
            $table->foreignId('product_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();

            // Snapshot data produk saat invoice dibuat
            $table->string('product_name');
            $table->text('description')->nullable();

            // Jumlah dan satuan
            $table->decimal('quantity', 15, 2)->default(1);
            $table->string('unit')->default('unit');

            // Harga saat invoice dibuat
            $table->decimal('unit_price', 15, 2)->default(0);

            // Diskon item
            $table->decimal('discount', 15, 2)->default(0);

            // quantity × unit_price - discount
            $table->decimal('subtotal', 15, 2)->default(0);

            $table->timestamps();

            // Mempercepat pencarian item berdasarkan invoice
            $table->index('invoice_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('invoice_items');
    }
};