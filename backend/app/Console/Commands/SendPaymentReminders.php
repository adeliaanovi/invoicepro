<?php

namespace App\Console\Commands;

use App\Models\Invoice;
use App\Models\InvoiceReminder;
use App\Services\InvoiceReminderService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class SendPaymentReminders extends Command
{
    protected $signature = 'app:send-payment-reminders
                            {--invoice= : Process only a specific invoice ID}
                            {--dry-run : Simulate without sending emails}';

    protected $description = 'Process and send due payment reminders via Gmail safely';

    protected $aliases = [
        'app:process-invoice-reminders',
        'invoices:send-reminders',
    ];

    public function handle(InvoiceReminderService $service): int
    {
        $invoiceId = $this->option('invoice') ? (int) $this->option('invoice') : null;

        if ($this->option('dry-run')) {
            $service->ensureRemindersScheduled();

            $query = InvoiceReminder::query()
                ->where('status', InvoiceReminder::STATUS_PENDING)
                ->where('scheduled_at', '<=', now());

            if ($invoiceId) {
                $query->where('invoice_id', $invoiceId);
            }

            $dueCount = $query->count();

            $this->info("DRY RUN: {$dueCount} payment reminder(s) are due for processing.");
            $this->info('No emails were sent and no database records were changed.');

            return self::SUCCESS;
        }

        $this->info('Starting automated payment reminder processing...');

        $stats = $service->sendDueReminders($invoiceId);

        $this->newLine();
        $this->info("Reminders processed: {$stats['total']}");
        $this->info("Emails sent: {$stats['sent']}");
        $this->info("Reminders skipped (missed/stopped): " . ($stats['skipped'] + $stats['cancelled']));
        $this->info("Emails failed: {$stats['failed']}");
        $this->info("Emails needing manual review: {$stats['manual_review']}");

        return $stats['failed'] > 0 ? self::FAILURE : self::SUCCESS;
    }
}
