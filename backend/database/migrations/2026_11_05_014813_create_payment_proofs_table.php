
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_proofs', function (Blueprint $table) {
            $table->id();

            // Relasi invoice
            $table->foreignId('invoice_id')
                ->constrained('invoices')
                ->cascadeOnDelete();

            // Relasi transaksi pembayaran
            $table->foreignId('payment_id')
                ->nullable()
                ->constrained('payments')
                ->nullOnDelete();

            // Informasi transfer customer
            $table->decimal('amount', 15, 2);
            $table->date('transfer_date');
            $table->string('proof_path');
            $table->text('notes')->nullable();

            // Status verifikasi bukti
            $table->string('status')
                ->default('pending_review');

            // Informasi penolakan
            $table->text('rejection_reason')->nullable();

            // Informasi verifikasi pemilik invoice
            $table->foreignId('reviewed_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->timestamp('reviewed_at')->nullable();

            $table->timestamps();

            $table->index(['invoice_id', 'status']);
            $table->index(['payment_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_proofs');
    }
};
