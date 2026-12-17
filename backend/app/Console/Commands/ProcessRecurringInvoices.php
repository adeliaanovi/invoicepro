<?php

namespace App\Console\Commands;

use App\Models\Invoice;
use App\Models\RecurringPayment;
use App\Models\Subscription;
use App\Services\RecurringInvoiceEmailService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class ProcessRecurringInvoices extends Command
{
    protected $signature = 'app:process-recurring-invoices
                            {--dry-run : Simulate without changing data}';

    protected $description =
        'Process due recurring invoice schedules safely';

    public function handle(
        RecurringInvoiceEmailService $emailService
    ): int {
        $today = Carbon::today();

        /*
         * DRY RUN tidak membuat invoice, mengubah jadwal,
         * atau mengirim email.
         */
        if ($this->option('dry-run')) {
            $dueCount = RecurringPayment::query()
                ->where('status', 'active')
                ->whereNotNull('next_payment_date')
                ->whereDate('next_payment_date', '<=', $today)
                ->count();

            $this->info(
                "DRY RUN: {$dueCount} recurring schedule(s) are due."
            );

            $this->info(
                'No invoices, schedules, or emails were changed.'
            );

            return self::SUCCESS;
        }

        $scheduleIds = RecurringPayment::query()
            ->where('status', 'active')
            ->whereNotNull('next_payment_date')
            ->whereDate('next_payment_date', '<=', $today)
            ->orderBy('id')
            ->pluck('id');

        $created = 0;
        $skipped = 0;
        $failed = 0;
        $emailsSent = 0;
        $emailsFailed = 0;
        $emailsReview = 0;

        foreach ($scheduleIds as $scheduleId) {
            try {
                /*
                 * Pembuatan invoice dan pemajuan jadwal berada
                 * dalam transaksi database.
                 *
                 * Transaksi mengembalikan ID invoice baru.
                 * Email dikirim setelah transaksi berhasil commit.
                 */
                $result = DB::transaction(
                    function () use ($scheduleId, $today): string|int {
                        $schedule = RecurringPayment::query()
                            ->whereKey($scheduleId)
                            ->lockForUpdate()
                            ->first();

                        if (
                            !$schedule ||
                            $schedule->status !== 'active' ||
                            !$schedule->next_payment_date ||
                            $schedule->next_payment_date->gt($today)
                        ) {
                            return 'skipped';
                        }

                        $source = Invoice::query()
                            ->with('items')
                            ->whereKey($schedule->invoice_id)
                            ->first();

                        if (!$source) {
                            $schedule->update([
                                'status' => 'inactive',
                            ]);

                            Log::warning(
                                'Recurring source invoice not found.',
                                [
                                    'recurring_payment_id' => $schedule->id,
                                ]
                            );

                            return 'skipped';
                        }

                        /*
|--------------------------------------------------------------------------
| PRO SUBSCRIPTION CHECK
|--------------------------------------------------------------------------
| Recurring hanya berjalan jika pemilik invoice memiliki
| subscription Pro yang masih aktif.
*/

$hasActivePro = Subscription::query()
    ->where('user_id', $source->user_id)
    ->where('status', 'active')
    ->where('starts_at', '<=', now())
    ->where(function ($query) {
        $query->whereNull('ends_at')
            ->orWhere('ends_at', '>', now());
    })
    ->whereHas('plan', function ($query) {
        $query->where('slug', 'pro')
            ->where('is_active', true);
    })
    ->exists();

if (!$hasActivePro) {
    $this->advancePastMissedPeriods(
        $schedule,
        $today
    );

    Log::info(
        'Recurring skipped because Pro subscription is inactive.',
        [
            'recurring_payment_id' => $schedule->id,
            'user_id' => $source->user_id,
        ]
    );

    return 'skipped';
}
                // Lewati periode yang sudah lewat, tetapi tetap proses jika jatuh tempo hari ini.
                $nextPaymentDate = $schedule->next_payment_date->copy();

                if ($nextPaymentDate->lt($today)) {
                    $anchorDate = $schedule->start_date->copy();

                    $periodNumber = $this->getNextPeriodNumber(
                        $anchorDate,
                        $nextPaymentDate,
                        $schedule->interval
                    );

                    $nextPaymentDate = $this->nextDate(
                        $anchorDate,
                        $schedule->interval,
                        $periodNumber
                    );

                    while ($nextPaymentDate->lt($today)) {
                        $periodNumber++;

                        $nextPaymentDate = $this->nextDate(
                            $anchorDate,
                            $schedule->interval,
                            $periodNumber
                        );
                    }

                    if (
                        $schedule->end_date &&
                        $nextPaymentDate->gt($schedule->end_date)
                    ) {
                        $schedule->update([
                            'status' => 'completed',
                        ]);

                        return 'skipped';
                    }

                    $schedule->update([
                        'next_payment_date' => $nextPaymentDate->toDateString(),
                    ]);
                }
                // Jangan membuat invoice jika jadwal berikutnya masih di masa depan.
                if ($schedule->next_payment_date->gt($today)) {
                    return 'skipped';
                }

                $issueDate = $schedule->next_payment_date->copy();

                // Jangan membuat invoice melewati end_date.
                if (
                    $schedule->end_date &&
                    $issueDate->gt($schedule->end_date)
                ) {
                    $schedule->update([
                        'status' => 'completed',
                    ]);

                    return 'skipped';
                }
                        /*
                         * Idempotensi: satu invoice per jadwal dan periode.
                         * Jika sudah ada, jangan membuat invoice kedua.
                         */
                        $existingInvoice = Invoice::query()
                            ->where('recurring_payment_id', $schedule->id)
                            ->whereDate(
                                'recurring_period_date',
                                $issueDate->toDateString()
                            )
                            ->exists();
                        if ($existingInvoice) {
                           $this->advanceSchedule(
                            $schedule,
                            $issueDate
                        );

                            Log::warning(
                                'Recurring period already has an invoice.',
                                [
                                    'recurring_payment_id' => $schedule->id,
                                    'recurring_period_date' =>
                                        $issueDate->toDateString(),
                                ]
                            );

                            return 'skipped';
                        }

                        /*
                         * Pertahankan selisih hari antara tanggal invoice
                         * sumber dan tanggal jatuh temponya.
                         */
                        $dueDate = null;

                        if ($source->due_date !== null) {
                            if ($source->issue_date === null) {
                                throw new RuntimeException(
                                    'Source invoice has a due date but no issue date.'
                                );
                            }

                            $sourceIssueDate = Carbon::parse(
                                $source->issue_date
                            )->startOfDay();

                            $sourceDueDate = Carbon::parse(
                                $source->due_date
                            )->startOfDay();

                            $dueOffsetDays = (int) $sourceIssueDate
                                ->diffInDays($sourceDueDate, false);

                            $dueDate = $issueDate->copy()
                                ->addDays($dueOffsetDays)
                                ->toDateString();
                        }

                        $invoiceNumber = $this->makeUniqueInvoiceNumber(
                            $source,
                            $issueDate
                        );

                        $newInvoice = Invoice::query()->create([
                            'user_id' => $source->user_id,
                            'customer_id' => $source->customer_id,
                            'template_id' => $source->template_id,

                            'invoice_number' => $invoiceNumber,
                            'issue_date' => $issueDate->toDateString(),
                            'due_date' => $dueDate,

                            'subtotal' => $source->subtotal,
                            'discount' => $source->discount,
                            'tax' => $source->tax,
                            'total' => $source->total,

                            'currency' => $source->currency,
                            'status' => 'draft',
                            'payment_type' => 'recurring',
                            'payment_status' => 'pending',
                            'payment_gateway' => $source->payment_gateway,

                            'notes' => $source->notes,
                            'terms' => $source->terms,
                            'template_config' => $source->template_config,
                            'company_snapshot' => $source->company_snapshot,

                            'recurring_payment_id' => $schedule->id,
                            'recurring_period_date' =>
                                $issueDate->toDateString(),
                        ]);

                        foreach ($source->items as $item) {
                            $newInvoice->items()->create([
                                'product_id' => $item->product_id,
                                'product_name' => $item->product_name,
                                'description' => $item->description,
                                'quantity' => $item->quantity,
                                'unit' => $item->unit,
                                'unit_price' => $item->unit_price,
                                'discount' => $item->discount,
                                'subtotal' => ($item->subtotal && (float) $item->subtotal > 0) ? $item->subtotal : ((float) $item->quantity * (float) $item->unit_price),
                            ]);
                        }

                        $this->advanceSchedule(
                            $schedule,
                            $issueDate
                        );

                        $this->line(
                            "Created invoice {$invoiceNumber} "
                            . "from recurring schedule {$schedule->id}."
                        );

                        return (int) $newInvoice->id;
                    },
                    3
                );

                if (!is_int($result)) {
                    $skipped++;
                    continue;
                }

                $created++;

                /*
                 * Penting: email hanya untuk invoice yang baru dibuat.
                 * Bagian ini berjalan di luar transaksi database.
                 */
                $newInvoice = Invoice::query()->find($result);

                if (!$newInvoice) {
                    $emailsFailed++;

                    Log::error(
                        'New recurring invoice not found for email.',
                        ['invoice_id' => $result]
                    );

                    continue;
                }

                try {
                    $emailStatus = $emailService->send($newInvoice);

                    $this->line(
                        "Invoice {$newInvoice->invoice_number}: "
                        . "email status = {$emailStatus}."
                    );

                    if ($emailStatus === 'sent') {
                        $emailsSent++;
                    } elseif ($emailStatus === 'failed') {
                        $emailsFailed++;
                    } elseif (
                        $emailStatus === 'manual_review' ||
                        $emailStatus === 'already_sent'
                    ) {
                        $emailsReview++;
                    } else {
                        $emailsReview++;
                    }
                } catch (Throwable $e) {
                    /*
                     * Invoice sudah tersimpan. Kegagalan email tidak boleh
                     * membatalkan invoice atau memundurkan jadwal.
                     */
                    $emailsFailed++;

                    Log::error(
                        'Recurring invoice email processing failed.',
                        [
                            'invoice_id' => $result,
                            'exception_class' => get_class($e),
                            'message' => $e->getMessage(),
                        ]
                    );

                    $this->warn(
                        "Email processing failed for invoice ID {$result}. "
                        . 'Check storage/logs/laravel.log.'
                    );
                }
            } catch (Throwable $e) {
                $failed++;

                Log::error('Recurring invoice processing failed.', [
                    'recurring_payment_id' => $scheduleId,
                    'exception_class' => get_class($e),
                    'message' => $e->getMessage(),
                ]);

                $this->error(
                    "Schedule {$scheduleId} failed. "
                    . 'Check storage/logs/laravel.log.'
                );
            }
        }

        $this->newLine();
        $this->info("Invoices created: {$created}");
        $this->info("Schedules skipped: {$skipped}");
        $this->info("Schedules failed: {$failed}");
        $this->info("Emails sent: {$emailsSent}");
        $this->info("Email failures: {$emailsFailed}");
        $this->info("Emails needing review: {$emailsReview}");

        return $failed > 0
            ? self::FAILURE
            : self::SUCCESS;
    }

  /**
 * Lewati seluruh periode yang terlewat ketika Pro tidak aktif.
 * Tidak membuat invoice susulan.
 */
private function advancePastMissedPeriods(
    RecurringPayment $schedule,
    Carbon $today
): void {
    $anchorDate = $schedule->start_date->copy();
    $currentDate = $schedule->next_payment_date->copy();

    $periodNumber = $this->getNextPeriodNumber(
        $anchorDate,
        $currentDate,
        $schedule->interval
    );

    $nextDate = $this->nextDate(
        $anchorDate,
        $schedule->interval,
        $periodNumber
    );

    // Pro tidak aktif: lewati tanggal hari ini dan semua tanggal sebelumnya.
    while ($nextDate->lte($today)) {
        $periodNumber++;

        $nextDate = $this->nextDate(
            $anchorDate,
            $schedule->interval,
            $periodNumber
        );
    }

    if (
        $schedule->end_date &&
        $nextDate->gt($schedule->end_date)
    ) {
        $schedule->update([
            'status' => 'completed',
        ]);

        return;
    }

    $schedule->update([
        'next_payment_date' => $nextDate->toDateString(),
    ]);
}
    /**
 * Majukan jadwal ke periode berikutnya berdasarkan start_date.
 */
private function advanceSchedule(
    RecurringPayment $schedule,
    Carbon $issueDate
): void {
    $anchorDate = $schedule->start_date->copy();

    $periodNumber = $this->getNextPeriodNumber(
        $anchorDate,
        $issueDate,
        $schedule->interval
    ) + 1;

    $nextDate = $this->nextDate(
        $anchorDate,
        $schedule->interval,
        $periodNumber
    );

    $schedule->update([
        'next_payment_date' => $nextDate->toDateString(),

        'status' => (
            $schedule->end_date &&
            $nextDate->gt($schedule->end_date)
        )
            ? 'completed'
            : 'active',
    ]);
}

    /**
     * Menghasilkan nomor invoice unik dalam lingkup user.
     */
    private function makeUniqueInvoiceNumber(
        Invoice $source,
        Carbon $date
    ): string {
        $base = $source->invoice_number
            . '-R'
            . $date->format('Ymd');

        $number = $base;
        $suffix = 1;

        while (
            Invoice::query()
                ->where('user_id', $source->user_id)
                ->where('invoice_number', $number)
                ->exists()
        ) {
            $number = $base . '-' . $suffix;
            $suffix++;
        }

        return $number;
    }

   /**
 * Menghitung tanggal berdasarkan start_date sebagai anchor.
 *
 * Contoh bulanan:
 * 31 Jan -> 28 Feb -> 31 Mar -> 30 Apr -> 31 Mei.
 */
private function nextDate(
    Carbon $date,
    string $interval,
    int $periodNumber
): Carbon {
    if ($periodNumber < 0) {
        throw new RuntimeException(
            'Recurring period number cannot be negative.'
        );
    }

    return match ($interval) {
        'weekly' => $date->copy()->addWeeks($periodNumber),

        'monthly' => (function () use ($date, $periodNumber) {
            $target = $date->copy()
                ->startOfMonth()
                ->addMonthsNoOverflow($periodNumber);

            $day = min(
                $date->day,
                $target->daysInMonth
            );

            return $target->day($day);
        })(),

        'yearly' => (function () use ($date, $periodNumber) {
            $target = $date->copy()
                ->startOfYear()
                ->addYears($periodNumber)
                ->month($date->month)
                ->startOfMonth();

            $day = min(
                $date->day,
                $target->daysInMonth
            );

            return $target->day($day);
        })(),

        default => throw new RuntimeException(
            "Unsupported recurring interval: {$interval}"
        ),
    };
}

/**
 * Menentukan nomor periode berdasarkan tanggal anchor.
 */
private function getNextPeriodNumber(
    Carbon $anchorDate,
    Carbon $currentDate,
    string $interval
): int {
    if ($currentDate->lt($anchorDate)) {
        return 0;
    }

    return match ($interval) {
        'weekly' => intdiv(
            (int) $anchorDate->diffInDays($currentDate),
            7
        ),

        'monthly' => max(
            0,
            (($currentDate->year - $anchorDate->year) * 12)
                + ($currentDate->month - $anchorDate->month)
        ),

        'yearly' => max(
            0,
            $currentDate->year - $anchorDate->year
        ),

        default => throw new RuntimeException(
            "Unsupported recurring interval: {$interval}"
        ),
    };
}
}
