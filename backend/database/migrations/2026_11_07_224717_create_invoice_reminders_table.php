
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoice_reminders', function (Blueprint $table) {
            $table->id();

            $table->foreignId('invoice_id')
                ->constrained('invoices')
                ->cascadeOnDelete();

            $table->string('reminder_type');

            $table->date('due_date_snapshot');

            $table->string('status')->default('pending');

            $table->timestamp('scheduled_at');

            $table->timestamp('sent_at')->nullable();

            $table->string('recipient_email')->nullable();

            $table->string('error_category')->nullable();

            $table->timestamps();

            // Mencegah reminder ganda untuk jenis
            // dan tanggal jatuh tempo yang sama.
            $table->unique(
                [
                    'invoice_id',
                    'reminder_type',
                    'due_date_snapshot',
                ],
                'invoice_reminders_unique'
            );

            $table->index([
                'status',
                'scheduled_at',
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_reminders');
    }
};
