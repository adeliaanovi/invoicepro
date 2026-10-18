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
    Schema::create('templates', function (Blueprint $table) {
        $table->id();

        $table->string('name');
        $table->string('slug')->unique();
        $table->text('description')->nullable();

        // Gambar preview template
        $table->text('preview_url')->nullable();

        // Nama component Svelte yang digunakan
        $table->string('component_name');

        // Template premium atau gratis
        $table->boolean('is_premium')->default(false);

        $table->boolean('is_active')->default(true);

        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('templates');
    }
};
