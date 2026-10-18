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
        Schema::create('invoices', function (Blueprint $table) {
            $table->id();

            // Pemilik invoice
            $table->foreignId('user_id')
                ->constrained()
                ->cascadeOnDelete();

            // Customer yang menerima invoice
            $table->foreignId('customer_id')
                ->constrained()
                ->restrictOnDelete();

            // Template yang digunakan
            $table->foreignId('template_id')
                ->nullable()
                ->constrained('templates')
                ->nullOnDelete();

            // Informasi invoice
            $table->string('invoice_number');
            $table->date('issue_date');
            $table->date('due_date')->nullable();

            // Nilai invoice
            $table->decimal('subtotal', 15, 2)->default(0);
            $table->decimal('discount', 15, 2)->default(0);
            $table->decimal('tax', 15, 2)->default(0);
            $table->decimal('total', 15, 2)->default(0);

            // Mata uang
            $table->string('currency', 3)->default('IDR');

            // draft, sent, viewed, paid, overdue, cancelled
            $table->string('status')->default('draft');

            // Informasi tambahan
            $table->text('notes')->nullable();
            $table->text('terms')->nullable();

            // Snapshot konfigurasi template saat invoice dibuat
            $table->jsonb('template_config')->nullable();

            $table->timestamps();

            // Nomor invoice unik untuk setiap user
            $table->unique(['user_id', 'invoice_number']);

            // Mempercepat pencarian invoice berdasarkan user dan status
            $table->index(['user_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('invoices');
    }
};