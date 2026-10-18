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
        Schema::create('user_templates', function (Blueprint $table) {
            $table->id();

            // User yang memiliki customization
            $table->foreignId('user_id')
                ->constrained()
                ->cascadeOnDelete();

            // Template bawaan yang digunakan
            $table->foreignId('template_id')
                ->constrained('templates')
                ->cascadeOnDelete();

            // Nama customization milik user
            $table->string('name');

            // Pengaturan tampilan template
            $table->jsonb('config')->nullable();

            $table->timestamps();

            // Satu user tidak boleh memiliki
            // customization dengan nama yang sama untuk template yang sama.
            $table->unique(['user_id', 'template_id', 'name']);

            $table->index('user_id');
            $table->index('template_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_templates');
    }
};