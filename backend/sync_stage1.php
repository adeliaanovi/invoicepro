<?php

require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

echo "====================================================================\n";
echo "INVOICEPRO — SINKRONISASI PEMBAYARAN TAHAP 1 (IDEMPOTENT & AUDITED)\n";
echo "TARGET: SUPABASE MANAGEMENT (zrresjplznffbwdgvgbc)\n";
echo "====================================================================\n\n";

// Helper normalisasi string desimal murni tanpa floating-point casting
function toExactDecimal(string|int|null $value): string {
    $raw = trim((string) ($value ?? '0'));
    return bcadd($raw, '0', 2);
}

// Helper serialisasi baris database untuk deteksi perubahan presisi per kolom
function serializeRecords(iterable $records, array $columns): array {
    $serialized = [];
    foreach ($records as $r) {
        $arr = (array) $r;
        $clean = [];
        foreach ($columns as $col) {
            $val = $arr[$col] ?? null;
            if (in_array($col, ['total', 'amount', 'amount_paid', 'subtotal', 'tax', 'discount'], true) && $val !== null) {
                $val = toExactDecimal((string) $val);
            }
            $clean[$col] = $val;
        }
        ksort($clean);
        $serialized[$arr['id']] = $clean;
    }
    ksort($serialized);

    $json = json_encode($serialized, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    return [
        'count'  => count($serialized),
        'sha256' => hash('sha256', $json),
        'data'   => $serialized,
    ];
}

// -------------------------------------------------------------------------
// 1. VALIDASI KONEKSI DATABASE TARGET
// -------------------------------------------------------------------------
$currentHost = config('database.connections.pgsql.host');
$currentUser = config('database.connections.pgsql.username');
$currentDb   = config('database.connections.pgsql.database');

$expectedHost = 'aws-0-ap-south-1.pooler.supabase.com';
$expectedUser = 'postgres.zrresjplznffbwdgvgbc';
$testingHost  = 'aws-0-ap-northeast-1.pooler.supabase.com';
$testingUser  = 'postgres.haablgxrxfhmejjqewbu';

echo "1. VALIDASI KONEKSI DATABASE:\n";
echo "   Host Terhubung     : $currentHost\n";
echo "   Username Terhubung : $currentUser\n";
echo "   Database           : $currentDb\n";

if ($currentHost === $testingHost || $currentUser === $testingUser) {
    echo "\n[FATAL ERROR] Terdeteksi koneksi merujuk ke database TESTING ($testingUser).\n";
    echo "Eksekusi dibatalkan seketika.\n";
    exit(1);
}

if ($currentHost !== $expectedHost || $currentUser !== $expectedUser) {
    echo "\n[FATAL ERROR] Koneksi database TIDAK cocok dengan Management resmi ($expectedUser).\n";
    exit(1);
}

echo "   [PASS] Koneksi terverifikasi 100% aman mengarah ke Management.\n\n";

// -------------------------------------------------------------------------
// 2. AUDIT AWAL & BASELINE LENGKAP SEBELUM TRANSAKSI
// -------------------------------------------------------------------------
$allPaymentColumns = Schema::getColumnListing('payments');
sort($allPaymentColumns);

$allInvoiceColumns = Schema::getColumnListing('invoices');
sort($allInvoiceColumns);

$targetIds = [1, 7, 8];

echo "2. AUDIT AWAL & BASELINE SEBELUM TRANSAKSI:\n";
echo "   - Kolom tabel payments terdaftar : " . count($allPaymentColumns) . " kolom\n";
echo "   - Kolom tabel invoices terdaftar : " . count($allInvoiceColumns) . " kolom\n";

// Baseline seluruh kolom untuk 28 invoice non-target
$nonTargetBaselineRows = DB::table('invoices')
    ->select($allInvoiceColumns)
    ->whereNotIn('id', $targetIds)
    ->orderBy('id', 'asc')
    ->get();

$nonTargetBaseline = serializeRecords($nonTargetBaselineRows, $allInvoiceColumns);
echo "   - Baseline 28 invoice non-target : {$nonTargetBaseline['count']} baris (SHA-256: {$nonTargetBaseline['sha256']})\n\n";

// -------------------------------------------------------------------------
// 3. DATABASE TRANSACTION DENGAN IDEMPOTENT SYNC & PRE-COMMIT BARRIER
// -------------------------------------------------------------------------
echo "3. MENJALANKAN DATABASE TRANSACTION:\n";

$preCommitAudit = [];
$inTxPaymentsBaseline = null;

DB::beginTransaction();

try {
    // ---------------------------------------------------------------------
    // A. LOCKING HIERARKI KONSISTEN & DETERMINISTIK
    // ---------------------------------------------------------------------
    // Langkah 1: Kunci baris payments terkait target invoice secara berurutan
    echo "   [LOCK 1/2] Mengunci baris payments target (FOR UPDATE, ORDER BY id ASC)...\n";
    $lockedPayments = DB::table('payments')
        ->select($allPaymentColumns)
        ->whereIn('invoice_id', $targetIds)
        ->orderBy('id', 'asc')
        ->lockForUpdate()
        ->get();

    // Langkah 2: Kunci baris invoices target secara berurutan
    echo "   [LOCK 2/2] Mengunci baris invoices target (FOR UPDATE, ORDER BY id ASC)...\n";
    $lockedInvoices = DB::table('invoices')
        ->select($allInvoiceColumns)
        ->whereIn('id', $targetIds)
        ->orderBy('id', 'asc')
        ->lockForUpdate()
        ->get()
        ->keyBy('id');

    // Ambil baseline SHA-256 seluruh tabel payments di dalam transaksi setelah lock aktif
    echo "   [FINGERPRINT] Menghitung baseline 21 kolom tabel payments di dalam transaksi...\n";
    $inTxPaymentsRows = DB::table('payments')->select($allPaymentColumns)->orderBy('id', 'asc')->get();
    $inTxPaymentsBaseline = serializeRecords($inTxPaymentsRows, $allPaymentColumns);
    echo "   * Total baris payments terkunci  : {$inTxPaymentsBaseline['count']} baris\n";
    echo "   * SHA-256 Fingerprint baseline   : {$inTxPaymentsBaseline['sha256']}\n\n";

    // ---------------------------------------------------------------------
    // B. VALIDASI NOMINAL & PEMBARUAN IDEMPOTENT TIAP TARGET INVOICE
    // ---------------------------------------------------------------------
    foreach ($targetIds as $id) {
        if (!isset($lockedInvoices[$id])) {
            throw new Exception("Invoice ID $id tidak ditemukan di tabel invoices.");
        }

        $inv = $lockedInvoices[$id];
        $lockedDocStatus = $inv->status;

        $invoicePayments = $lockedPayments->where('invoice_id', $id);

        $pendingPayments = $invoicePayments->whereIn('status', ['pending', 'challenge']);
        if ($pendingPayments->isNotEmpty()) {
            throw new Exception("Invoice ID $id memiliki {$pendingPayments->count()} transaksi pending/challenge. Sinkronisasi dibatalkan.");
        }

        $confirmedPayments = $invoicePayments->whereIn('status', ['settlement', 'capture', 'paid']);
        if ($confirmedPayments->isEmpty()) {
            throw new Exception("Tidak ditemukan pembayaran settlement/capture untuk Invoice ID $id.");
        }

        // Akumulasi nominal desimal murni tanpa floating-point casting
        $sumPaidBc = '0.00';
        $capturedPaymentIds = [];

        foreach ($confirmedPayments as $p) {
            $capturedPaymentIds[] = (int) $p->id;
            $amtExact = toExactDecimal((string) $p->amount);
            $sumPaidBc = bcadd($sumPaidBc, $amtExact, 2);
        }

        $invTotalBc = toExactDecimal((string) $inv->total);
        $currentAmountPaidBc = toExactDecimal((string) $inv->amount_paid);

        echo sprintf(
            "   [AUDIT OK] Invoice ID %-2d: Total = %s | SUM Valid Payments = %s (%d settlement: ID %s)\n",
            $id,
            $invTotalBc,
            $sumPaidBc,
            $confirmedPayments->count(),
            implode(',', $capturedPaymentIds)
        );

        // Validasi nominal desimal presisi tinggi
        if (bccomp($sumPaidBc, $invTotalBc, 2) !== 0) {
            throw new Exception(sprintf(
                "Ketidakcocokan nominal desimal pada Invoice ID %d: Total = %s, SUM Bayar = %s (Selisih = %s).",
                $id,
                $invTotalBc,
                $sumPaidBc,
                bcsub($invTotalBc, $sumPaidBc, 2)
            ));
        }

        if (bccomp($sumPaidBc, '0.00', 2) <= 0) {
            throw new Exception("Nominal pembayaran untuk Invoice ID $id tidak valid (<= 0).");
        }

        // -----------------------------------------------------------------
        // IDEMPOTENCY CHECK & UPDATE LOGIC
        // -----------------------------------------------------------------
        // Skenario A: Invoice SUDAH lunas dan tersinkronisasi (koneksi putus pasca-commit sebelumnya)
        if (bccomp($currentAmountPaidBc, $sumPaidBc, 2) === 0 && $inv->payment_status === 'paid') {
            echo "     -> [ALREADY SYNCHRONIZED] Invoice ID $id sudah berstatus paid dengan amount_paid = $sumPaidBc. Melewati update.\n";
        }
        // Skenario B: Invoice belum tersinkronisasi (amount_paid masih 0)
        elseif (bccomp($currentAmountPaidBc, '0.00', 2) === 0) {
            $affected = DB::table('invoices')
                ->where('id', $id)
                ->where('amount_paid', 0)
                ->update([
                    'amount_paid'    => $sumPaidBc,
                    'payment_status' => 'paid',
                    'updated_at'     => now(),
                ]);

            if ($affected !== 1) {
                throw new Exception("Gagal mengeksekusi UPDATE pada Invoice ID $id (affected: $affected).");
            }
            echo "     -> [UPDATE OK] amount_paid = $sumPaidBc, payment_status = 'paid'\n";
        }
        // Skenario C: Nilai amount_paid janggal (anomali)
        else {
            throw new Exception(sprintf(
                "Inkonsistensi data pada Invoice ID %d: amount_paid saat ini = %s (bukan 0 dan bukan %s). Operasi dibatalkan demi keamanan.",
                $id,
                $currentAmountPaidBc,
                $sumPaidBc
            ));
        }

        $preCommitAudit[$id] = [
            'expected_amount'     => $sumPaidBc,
            'expected_doc_status' => $lockedDocStatus,
            'payment_ids'         => $capturedPaymentIds,
        ];
    }

    // ---------------------------------------------------------------------
    // C. PRE-COMMIT ASSERTION KETAT SEBELUM COMMIT PERSISTEN
    // ---------------------------------------------------------------------
    echo "\n   [PRE-COMMIT ASSERTION] Menjalankan verifikasi kritis internal sebelum commit:\n";

    foreach ($preCommitAudit as $id => $expected) {
        $checkInv = DB::table('invoices')->where('id', $id)->first();

        $actualAmtBc = toExactDecimal((string) $checkInv->amount_paid);
        $actualTotBc = toExactDecimal((string) $checkInv->total);
        $actualBalBc = bcsub($actualTotBc, $actualAmtBc, 2);

        // 1. Validasi amount_paid
        if (bccomp($actualAmtBc, $expected['expected_amount'], 2) !== 0) {
            throw new Exception("Pre-commit Assertion Gagal: amount_paid Invoice ID $id tidak sesuai.");
        }

        // 2. Validasi balance_due = 0.00
        if (bccomp($actualBalBc, '0.00', 2) !== 0) {
            throw new Exception("Pre-commit Assertion Gagal: balance_due Invoice ID $id bukan 0.00.");
        }

        // 3. Validasi payment_status = paid
        if ($checkInv->payment_status !== 'paid') {
            throw new Exception("Pre-commit Assertion Gagal: payment_status Invoice ID $id bukan 'paid'.");
        }

        // 4. Validasi document status TIDAK berubah
        if ($checkInv->status !== $expected['expected_doc_status']) {
            throw new Exception("Pre-commit Assertion Gagal: Document status Invoice ID $id berubah.");
        }

        // 5. Validasi tidak ada phantom payment baru untuk target invoice
        $recheckPayments = DB::table('payments')
            ->where('invoice_id', $id)
            ->pluck('id')
            ->map(fn($val) => (int)$val)
            ->sort()
            ->values()
            ->all();

        $expectedIds = collect($expected['payment_ids'])->sort()->values()->all();
        if ($recheckPayments !== $expectedIds) {
            throw new Exception("Pre-commit Assertion Gagal: Terdeteksi perubahan atau penyisipan payment pada Invoice ID $id!");
        }

        echo "     * Invoice ID $id: Seluruh assertion atribut & payments [PASS]\n";
    }

    // 6. Pre-Commit Fingerprint Recheck di dalam transaksi:
    echo "   [PRE-COMMIT FINGERPRINT RECHECK] Memvalidasi keutuhan 21 kolom tabel payments...\n";
    $inTxRecheckRows = DB::table('payments')->select($allPaymentColumns)->orderBy('id', 'asc')->get();
    $inTxRecheckFingerprint = serializeRecords($inTxRecheckRows, $allPaymentColumns);

    if (
        $inTxRecheckFingerprint['count'] !== $inTxPaymentsBaseline['count'] ||
        $inTxRecheckFingerprint['sha256'] !== $inTxPaymentsBaseline['sha256']
    ) {
        throw new Exception("Pre-commit Assertion Gagal: Terdeteksi modifikasi pada tabel payments di dalam transaksi!");
    }
    echo "     * In-Transaction Fingerprint cocok persis ({$inTxRecheckFingerprint['sha256']}) [PASS]\n";

    // COMMIT transaksi setelah SELURUH assertion kritis 100% lulus
    DB::commit();
    echo "\n   [TRANSACTION COMMIT BERHASIL] Seluruh pembaruan telah diterapkan secara atomik.\n\n";

} catch (\Throwable $e) {
    DB::rollBack();
    echo "\n   [TRANSACTION ROLLBACK DIJALANKAN] Terjadi kesalahan: " . $e->getMessage() . "\n";
    echo "   Database dikembalikan ke kondisi semula. Tidak ada data yang berubah.\n";
    exit(1);
}

// -------------------------------------------------------------------------
// 4. VERIFIKASI AUDIT PASCA-COMMIT
// -------------------------------------------------------------------------
echo "4. VERIFIKASI AUDIT PASCA-COMMIT:\n";
$afterInvoices = DB::table('invoices')->whereIn('id', $targetIds)->get()->keyBy('id');
$auditFailed = false;

foreach ($targetIds as $id) {
    $inv = $afterInvoices[$id];
    $expectedAmt = $preCommitAudit[$id]['expected_amount'];
    $expectedDoc = $preCommitAudit[$id]['expected_doc_status'];

    $actualAmtBc   = toExactDecimal((string) $inv->amount_paid);
    $actualTotBc   = toExactDecimal((string) $inv->total);
    $actualBalBc   = bcsub($actualTotBc, $actualAmtBc, 2);

    echo sprintf(
        "   - Invoice ID %-2d (%-20s):\n" .
        "     * Total        : Rp%s\n" .
        "     * amount_paid  : Rp%s (Ekspektasi: Rp%s) -> %s\n" .
        "     * balance_due  : Rp%s (Ekspektasi: Rp0.00) -> %s\n" .
        "     * pay_status   : %s (Ekspektasi: 'paid') -> %s\n" .
        "     * doc_status   : %s (Ekspektasi: '%s') -> %s\n",
        $inv->id,
        $inv->invoice_number,
        number_format((float) $actualTotBc, 2, ',', '.'),
        number_format((float) $actualAmtBc, 2, ',', '.'),
        number_format((float) $expectedAmt, 2, ',', '.'),
        (bccomp($actualAmtBc, $expectedAmt, 2) === 0 ? '[OK]' : '[FAIL]'),
        number_format((float) $actualBalBc, 2, ',', '.'),
        (bccomp($actualBalBc, '0.00', 2) === 0 ? '[OK]' : '[FAIL]'),
        $inv->payment_status,
        ($inv->payment_status === 'paid' ? '[OK]' : '[FAIL]'),
        $inv->status,
        $expectedDoc,
        ($inv->status === $expectedDoc ? '[OK - TIDAK BERUBAH]' : '[FAIL - BERUBAH]')
    );

    if (
        bccomp($actualAmtBc, $expectedAmt, 2) !== 0 ||
        bccomp($actualBalBc, '0.00', 2) !== 0 ||
        $inv->payment_status !== 'paid' ||
        $inv->status !== $expectedDoc
    ) {
        $auditFailed = true;
    }
}

// -------------------------------------------------------------------------
// 5. AUDIT INTEGRITAS GLOBAL PASCA-COMMIT
// -------------------------------------------------------------------------
echo "\n5. AUDIT INTEGRITAS GLOBAL PASCA-COMMIT:\n";

// A. Verifikasi 28 invoice non-target: Bandingkan SELURUH kolom terhadap baseline sebelum transaksi
$nonTargetPostRows = DB::table('invoices')
    ->select($allInvoiceColumns)
    ->whereNotIn('id', $targetIds)
    ->orderBy('id', 'asc')
    ->get();

$nonTargetPost = serializeRecords($nonTargetPostRows, $allInvoiceColumns);
echo "   - Audit 28 Invoice Non-Target:\n";
echo "     * Hash Sebelum Transaksi : {$nonTargetBaseline['sha256']}\n";
echo "     * Hash Sesudah Transaksi : {$nonTargetPost['sha256']}\n";

if ($nonTargetPost['sha256'] !== $nonTargetBaseline['sha256']) {
    echo "     [FAIL] Terdeteksi perbedaan pada data invoice non-target!\n";
    foreach ($nonTargetBaseline['data'] as $bId => $bData) {
        $pData = $nonTargetPost['data'][$bId] ?? null;
        if ($bData !== $pData) {
            echo "       -> Anomali terdeteksi pada Invoice ID $bId!\n";
        }
    }
    $auditFailed = true;
} else {
    echo "     [PASS] Seluruh kolom pada 28 invoice non-target 100% identik dan tidak terpengaruh.\n";
}

// B. Verifikasi Keutuhan Data Payments Target Invoice Pasca-Commit
$targetPaymentsPost = DB::table('payments')
    ->select($allPaymentColumns)
    ->whereIn('invoice_id', $targetIds)
    ->orderBy('id', 'asc')
    ->get();

$targetPaymentsPostSerialized = serializeRecords($targetPaymentsPost, $allPaymentColumns);
$targetPaymentsExpectedRows = $lockedPayments;
$targetPaymentsExpectedSerialized = serializeRecords($targetPaymentsExpectedRows, $allPaymentColumns);

echo "\n   - Audit Payments Terkait Target Invoice:\n";
echo "     * Hash Expected : {$targetPaymentsExpectedSerialized['sha256']}\n";
echo "     * Hash Aktual   : {$targetPaymentsPostSerialized['sha256']}\n";

if ($targetPaymentsPostSerialized['sha256'] !== $targetPaymentsExpectedSerialized['sha256']) {
    echo "     [FAIL] Terdeteksi modifikasi pada payments terkait target invoice!\n";
    $auditFailed = true;
} else {
    echo "     [PASS] Seluruh baris payments terkait target invoice 100% utuh.\n";
}

// C. Laporan Status Tabel Payments Global
$postCommitAllPayments = DB::table('payments')->select($allPaymentColumns)->orderBy('id', 'asc')->get();
$postCommitAllFingerprint = serializeRecords($postCommitAllPayments, $allPaymentColumns);

echo "\n   - Status Tabel Payments Global:\n";
echo "     * Total Baris Terkini        : {$postCommitAllFingerprint['count']} baris\n";
echo "     * SHA-256 Fingerprint Global : {$postCommitAllFingerprint['sha256']}\n";
if ($postCommitAllFingerprint['sha256'] === $inTxPaymentsBaseline['sha256']) {
    echo "     * Status Global              : 100% identik dengan baseline transaksi.\n";
} else {
    echo "     * Status Global              : Terdapat aktivitas transaksi eksternal konkuren pasca-commit (Wajar/Non-blocking).\n";
}

echo "\n====================================================================\n";
if ($auditFailed) {
    echo "[PERINGATAN] SINKRONISASI TAHAP 1 SELESAI DENGAN ANOMALI AUDIT.\n";
    exit(1);
} else {
    echo "[SUKSES] SINKRONISASI TAHAP 1 TERVERIFIKASI PENUH & MEMENUHI SELURUH STANDAR.\n";
}
echo "====================================================================\n";
