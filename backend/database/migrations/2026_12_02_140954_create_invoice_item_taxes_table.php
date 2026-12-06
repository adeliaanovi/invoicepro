<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoice_item_taxes', function (Blueprint $table) {
            $table->id();

            $table->foreignId('invoice_item_id')
                ->constrained('invoice_items')
                ->cascadeOnDelete();

            $table->foreignId('tax_type_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();

            // Snapshot master tax
            $table->string('name', 100);
            $table->string('code', 50)->nullable();

            $table->decimal('rate', 8, 4);

            $table->string('calculation_type', 20);
            $table->string('price_mode', 20);

            $table->decimal('taxable_amount', 15, 2)
                ->default(0);

            $table->decimal('tax_amount', 15, 2)
                ->default(0);

            $table->timestamps();

            $table->unique(['invoice_item_id', 'tax_type_id']);
            $table->index('invoice_item_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_item_taxes');
    }
};