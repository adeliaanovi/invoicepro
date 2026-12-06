<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tax_rates', function (Blueprint $table) {
            $table->id();

            $table->foreignId('tax_type_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->decimal('rate', 8, 4);

            $table->date('effective_from')->nullable();
            $table->date('effective_until')->nullable();

            $table->boolean('is_active')->default(true);

            $table->timestamps();

            $table->index([
                'tax_type_id',
                'is_active',
                'effective_from',
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tax_rates');
    }
};