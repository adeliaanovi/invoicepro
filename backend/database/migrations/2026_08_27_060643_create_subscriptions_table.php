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
        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();

            // User yang memiliki subscription
            $table->foreignId('user_id')
                ->constrained()
                ->cascadeOnDelete();

            // Paket yang digunakan
            $table->foreignId('plan_id')
                ->constrained('plans')
                ->restrictOnDelete();

            // active / cancelled / expired
            $table->string('status')->default('active');

            // Periode subscription
            $table->timestamp('starts_at');
            $table->timestamp('ends_at')->nullable();

            $table->timestamps();

            // Satu user hanya memiliki satu subscription aktif
            $table->index(['user_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('subscriptions');
    }
};