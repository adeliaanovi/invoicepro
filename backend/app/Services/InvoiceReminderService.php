<?php

namespace App\Services;

use App\Mail\PaymentReminderMail;
use App\Models\Invoice;
use App\Models\InvoiceReminder;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class InvoiceReminderService
{
    /**
     * Jadwal reminder: H-3, H-1, hari H, H+3, H+7.
     */
    public const SCHEDULES = [
        InvoiceReminder::TYPE_H_MINUS_3 => -3,
        InvoiceReminder::TYPE_H_MINUS_1 => -1,
        InvoiceReminder::TYPE_H         => 0,
        InvoiceReminder::TYPE_H_PLUS_3  => 3,
        InvoiceReminder::TYPE_H_PLUS_7  => 7,
    ];

    public function __construct(
        private InvoicePdfService $pdfService,
        private GoogleGmailService $gmailService,
    ) {}

    /**
     * Menjadwalkan reminder pembayaran untuk sebuah invoice.
     * Menggunakan timezone perusahaan.
     * Reminder yang jadwalnya sudah lewat tidak dikirim (status = skipped).
     */
    public function scheduleReminders(Invoice $invoice): Collection
    {
        if (!$invoice->due_date || ! (bool) ($invoice->auto_reminder ?? true)) {
            $this->cancelPendingReminders($invoice, 'reminder_disabled');
            return collect();
        }

        if ($this->shouldStopReminders($invoice)) {
            $this->cancelPendingReminders($invoice);
            return collect();
        }

        $tz = $this->resolveCompanyTimezone($invoice);
        $today = Carbon::now($tz)->startOfDay();
        $dueDate = $this->parseDateInTimezone($invoice->due_date, $tz);
        $dueDateSnapshot = $dueDate->toDateString();

        $createdOrUpdated = collect();

        foreach (self::SCHEDULES as $type => $offsetDays) {
            $targetDate = $dueDate->copy()->addDays($offsetDays);
            $scheduledAt = $targetDate->copy()->startOfDay();

            // Cek apakah jadwal sudah terlewat (sebelum hari ini di timezone perusahaan)
            $isPast = $targetDate->lt($today);

            $existing = InvoiceReminder::query()
                ->where('invoice_id', $invoice->id)
                ->where('reminder_type', $type)
                ->whereDate('due_date_snapshot', $dueDateSnapshot)
                ->first();

            if ($existing) {
                // Jangan mengubah pengingat yang sudah terkirim atau dalam manual_review
                if (in_array($existing->status, [InvoiceReminder::STATUS_SENT, InvoiceReminder::STATUS_MANUAL_REVIEW], true)) {
                    $createdOrUpdated->push($existing);
                    continue;
                }

                if ($isPast && $existing->status === InvoiceReminder::STATUS_PENDING) {
                    $existing->update([
                        'status' => InvoiceReminder::STATUS_SKIPPED,
                        'error_category' => 'missed_schedule',
                    ]);
                }

                $createdOrUpdated->push($existing);
                continue;
            }

            $reminder = InvoiceReminder::create([
                'invoice_id' => $invoice->id,
                'reminder_type' => $type,
                'due_date_snapshot' => $dueDateSnapshot,
                'status' => $isPast ? InvoiceReminder::STATUS_SKIPPED : InvoiceReminder::STATUS_PENDING,
                'scheduled_at' => $scheduledAt,
                'error_category' => $isPast ? 'missed_schedule' : null,
            ]);

            $createdOrUpdated->push($reminder);
        }

        return $createdOrUpdated;
    }

    /**
     * Hitung ulang jadwal reminder jika due date berubah atau auto reminder diaktifkan.
     * Riwayat pengingat lama yang sudah terkirim tetap dipertahankan.
     * Reminder pending lama untuk due date sebelumnya dihapus/dibatalkan.
     */
    public function recalculateReminders(Invoice $invoice): Collection
    {
        if (! (bool) ($invoice->auto_reminder ?? true)) {
            $this->cancelPendingReminders($invoice, 'reminder_disabled');
            return collect();
        }

        $newDueDate = $invoice->due_date
            ? Carbon::parse($invoice->due_date)->toDateString()
            : null;

        if (!$newDueDate) {
            // Jika due_date dihapus, batalkan semua reminder pending
            $this->cancelPendingReminders($invoice, 'due_date_removed');
            return collect();
        }

        // Hapus reminder pending yang snapshot due date-nya tidak sesuai lagi
        InvoiceReminder::query()
            ->where('invoice_id', $invoice->id)
            ->where('status', InvoiceReminder::STATUS_PENDING)
            ->whereDate('due_date_snapshot', '!=', $newDueDate)
            ->delete();

        return $this->scheduleReminders($invoice);
    }

    /**
     * Hentikan reminder pending jika invoice lunas, dibatalkan, atau dinonaktifkan.
     */
    public function cancelPendingReminders(Invoice $invoice, ?string $reason = null): int
    {
        $category = $reason ?? ($invoice->status === 'cancelled' ? 'invoice_cancelled' : 'invoice_paid');

        return InvoiceReminder::query()
            ->where('invoice_id', $invoice->id)
            ->where('status', InvoiceReminder::STATUS_PENDING)
            ->update([
                'status' => InvoiceReminder::STATUS_CANCELLED,
                'error_category' => $category,
            ]);
    }

    /**
     * Memeriksa apakah invoice sudah tidak berhak menerima reminder
     * (lunas, dibatalkan, atau dinonaktifkan).
     */
    public function shouldStopReminders(?Invoice $invoice): bool
    {
        if (!$invoice) {
            return true;
        }

        return ! (bool) ($invoice->auto_reminder ?? true)
            || $invoice->status === 'cancelled'
            || $invoice->status === 'paid'
            || $invoice->payment_status === 'paid'
            || (float) $invoice->balance_due <= 0;
    }

    /**
     * Pastikan semua invoice yang memenuhi syarat sudah memiliki jadwal reminder.
     */
    public function ensureRemindersScheduled(): void
    {
        Invoice::query()
            ->where('auto_reminder', true)
            ->whereNotNull('due_date')
            ->whereNotIn('status', ['paid', 'cancelled'])
            ->where('payment_status', '!=', 'paid')
            ->whereDoesntHave('reminders')
            ->chunkById(100, function ($invoices) {
                foreach ($invoices as $invoice) {
                    if ($invoice->balance_due > 0) {
                        $this->scheduleReminders($invoice);
                    }
                }
            });
    }

    /**
     * Memproses semua reminder yang jatuh tempo pengirimannya.
     */
    public function sendDueReminders(?int $invoiceId = null): array
    {
        $this->ensureRemindersScheduled();

        $query = InvoiceReminder::query()
            ->where('status', InvoiceReminder::STATUS_PENDING)
            ->where('scheduled_at', '<=', now())
            ->orderBy('scheduled_at')
            ->orderBy('id');

        if ($invoiceId) {
            $query->where('invoice_id', $invoiceId);
        }

        $reminderIds = $query->pluck('id');

        $stats = [
            'total' => $reminderIds->count(),
            'sent' => 0,
            'skipped' => 0,
            'failed' => 0,
            'manual_review' => 0,
            'cancelled' => 0,
        ];

        foreach ($reminderIds as $reminderId) {
            $reminder = InvoiceReminder::find($reminderId);
            if (!$reminder || $reminder->status !== InvoiceReminder::STATUS_PENDING) {
                continue;
            }

            $status = $this->sendReminder($reminder);

            if (isset($stats[$status])) {
                $stats[$status]++;
            } else {
                $stats['skipped']++;
            }
        }

        return $stats;
    }

    /**
     * Mengirim satu reminder secara aman dan idempoten.
     */
    public function sendReminder(InvoiceReminder $reminder): string
    {
        // 1. Kunci reminder untuk mencegah duplikasi (race condition)
        try {
            $reservation = DB::transaction(function () use ($reminder) {
                $lockedReminder = InvoiceReminder::query()
                    ->whereKey($reminder->id)
                    ->lockForUpdate()
                    ->first();

                if (!$lockedReminder || $lockedReminder->status !== InvoiceReminder::STATUS_PENDING) {
                    return ['status' => 'skipped'];
                }

                $invoice = Invoice::query()
                    ->with([
                        'customer',
                        'items.product',
                        'payments',
                        'user.companyProfile',
                        'user.googleMailAccount',
                    ])
                    ->whereKey($lockedReminder->invoice_id)
                    ->lockForUpdate()
                    ->first();

                if (!$invoice) {
                    $lockedReminder->update([
                        'status' => InvoiceReminder::STATUS_SKIPPED,
                        'error_category' => 'invoice_not_found',
                    ]);
                    return ['status' => 'skipped'];
                }

                // Cek apakah invoice lunas, dibatalkan, atau reminder dinonaktifkan
                if ($this->shouldStopReminders($invoice)) {
                    $category = ! (bool) ($invoice->auto_reminder ?? true)
                        ? 'reminder_disabled'
                        : ($invoice->status === 'cancelled' ? 'invoice_cancelled' : 'invoice_paid');

                    $lockedReminder->update([
                        'status' => InvoiceReminder::STATUS_CANCELLED,
                        'error_category' => $category,
                    ]);
                    return ['status' => 'cancelled'];
                }

                // Cek timezone perusahaan dan tanggal reminder
                $tz = $this->resolveCompanyTimezone($invoice);
                $todayInTz = Carbon::now($tz)->startOfDay();
                $dueDateInTz = $this->parseDateInTimezone($lockedReminder->due_date_snapshot, $tz);
                $offset = self::SCHEDULES[$lockedReminder->reminder_type] ?? 0;
                $targetDate = $dueDateInTz->copy()->addDays($offset);

                // Jangan mengirim reminder yang jadwalnya sudah lewat
                if ($targetDate->lt($todayInTz)) {
                    $lockedReminder->update([
                        'status' => InvoiceReminder::STATUS_SKIPPED,
                        'error_category' => 'missed_schedule',
                    ]);
                    return ['status' => 'skipped'];
                }

                // Cek apakah tanggal jadwal belum tiba (di timezone perusahaan)
                if ($targetDate->gt($todayInTz)) {
                    return ['status' => 'not_yet_due'];
                }

                // Validasi email penerima
                $recipient = trim((string) ($invoice->customer?->email ?? ''));
                if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
                    $lockedReminder->update([
                        'status' => InvoiceReminder::STATUS_FAILED,
                        'recipient_email' => $recipient,
                        'error_category' => 'invalid_recipient',
                    ]);
                    return ['status' => 'failed'];
                }

                // Validasi akun Google pengirim
                $account = $invoice->user?->googleMailAccount;
                if (!$account) {
                    $lockedReminder->update([
                        'status' => InvoiceReminder::STATUS_FAILED,
                        'recipient_email' => $recipient,
                        'error_category' => 'gmail_not_connected',
                    ]);
                    return ['status' => 'failed'];
                }

                if (!str_contains((string) $account->scope, 'https://www.googleapis.com/auth/gmail.send')) {
                    $lockedReminder->update([
                        'status' => InvoiceReminder::STATUS_FAILED,
                        'recipient_email' => $recipient,
                        'error_category' => 'gmail_scope_missing',
                    ]);
                    return ['status' => 'failed'];
                }

                // Tandai reminder sedang diproses untuk mencegah eksekusi ganda
                $lockedReminder->update([
                    'status' => InvoiceReminder::STATUS_PROCESSING,
                    'recipient_email' => $recipient,
                ]);

                return [
                    'status' => 'reserved',
                    'reminder_id' => $lockedReminder->id,
                    'invoice_id' => $invoice->id,
                    'recipient' => $recipient,
                    'account_id' => $account->id,
                ];
            }, 3);
        } catch (Throwable $e) {
            Log::error('Could not reserve invoice reminder.', [
                'reminder_id' => $reminder->id,
                'exception_class' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            return 'failed';
        }

        if (($reservation['status'] ?? '') !== 'reserved') {
            return $reservation['status'] ?? 'skipped';
        }

        $freshReminder = InvoiceReminder::find($reservation['reminder_id']);
        $freshInvoice = Invoice::with([
            'customer',
            'items.product',
            'payments',
            'user.companyProfile',
            'user.googleMailAccount',
        ])->find($reservation['invoice_id']);

        $account = $freshInvoice->user->googleMailAccount;
        $recipient = $reservation['recipient'];

        // 2. Siapkan PDF dan konten email
        try {
            $mail = new PaymentReminderMail($freshInvoice, $freshReminder->reminder_type);
            $content = $mail->content();

            $htmlBody = view($content->view, $content->with)->render();
            $plainText = $mail->buildPlainText();
            $pdfBytes = $this->pdfService->generate($freshInvoice);

            $safeNumber = preg_replace(
                '/[^A-Za-z0-9._-]/',
                '_',
                (string) $freshInvoice->invoice_number
            );

            $filename = 'Invoice-' . $safeNumber . '.pdf';
        } catch (Throwable $e) {
            Log::error('Invoice reminder preparation failed.', [
                'reminder_id' => $freshReminder->id,
                'invoice_id' => $freshInvoice->id,
                'exception_class' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            $freshReminder->update([
                'status' => InvoiceReminder::STATUS_FAILED,
                'error_category' => 'preparation_failed',
            ]);

            return 'failed';
        }

        // 3. Kirim via Gmail. Tangani kegagalan dengan aman, jangan kirim ulang jika tidak pasti.
        try {
            $this->gmailService->sendInvoice(
                $account,
                $recipient,
                $mail->envelope()->subject,
                $htmlBody,
                $plainText,
                $pdfBytes,
                $filename,
            );
        } catch (Throwable $e) {
            Log::warning('Payment reminder email needs manual review.', [
                'reminder_id' => $freshReminder->id,
                'invoice_id' => $freshInvoice->id,
                'exception_class' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            $freshReminder->update([
                'status' => InvoiceReminder::STATUS_MANUAL_REVIEW,
                'error_category' => 'send_uncertain',
            ]);

            return 'manual_review';
        }

        // 4. Gmail berhasil, perbarui status menjadi sent
        try {
            $freshReminder->update([
                'status' => InvoiceReminder::STATUS_SENT,
                'sent_at' => now(),
                'error_category' => null,
            ]);
        } catch (Throwable $e) {
            Log::critical('Email sent but reminder status update failed.', [
                'reminder_id' => $freshReminder->id,
                'exception_class' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            return 'manual_review';
        }

        return 'sent';
    }

    /**
     * Menyelesaikan timezone perusahaan dari profil pengguna atau default Asia/Jakarta.
     */
    public function resolveCompanyTimezone(?Invoice $invoice): string
    {
        $tz = $invoice?->user?->companyProfile?->timezone;

        if (!empty($tz) && in_array($tz, \DateTimeZone::listIdentifiers(), true)) {
            return $tz;
        }

        return 'Asia/Jakarta';
    }

    /**
     * Parsing tanggal ke Carbon object pada awal hari dalam timezone yang ditentukan.
     */
    private function parseDateInTimezone(mixed $date, string $tz): Carbon
    {
        if ($date instanceof Carbon) {
            $str = $date->format('Y-m-d');
        } else {
            $str = substr((string) $date, 0, 10);
        }

        return Carbon::createFromFormat('Y-m-d', $str, $tz)->startOfDay();
    }
}