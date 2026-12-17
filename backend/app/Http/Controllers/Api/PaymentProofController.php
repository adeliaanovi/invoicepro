<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PaymentProof;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class PaymentProofController extends Controller
{
    /**
     * Customer mengunggah bukti transfer melalui token publik.
     */
    public function storePublic(
        Request $request,
        string $token
    ): JsonResponse {
        if (!preg_match('/\A[a-f0-9]{64}\z/i', $token)) {
            abort(404, 'Payment not found.');
        }

        $payment = Payment::where('public_token', $token)
            ->whereNotNull('invoice_id')
            ->firstOrFail();

        $validated = $request->validate([
    'amount' => ['required', 'numeric', 'min:0.01'],
    'proof' => [
        'required',
        'file',
        'mimes:jpg,jpeg,png,webp,pdf',
        'max:10240',
    ],
    'notes' => ['nullable', 'string', 'max:1000'],
]);

        $invoice = Invoice::findOrFail($payment->invoice_id);

        if ($invoice->status === 'cancelled' ||
            $invoice->status === 'draft') {
            throw ValidationException::withMessages([
                'invoice' => ['Invoice tidak dapat menerima pembayaran.'],
            ]);
        }

        $amount = round((float) $validated['amount'], 2);

        // Upload file ke Supabase private storage.
        $path = $this->uploadProofToSupabase(
            $request->file('proof'),
            $invoice->id
        );

        try {
            $proof = DB::transaction(function () use (
                $invoice,
                $payment,
                $validated,
                $amount,
                $path
            ) {
                $lockedInvoice = Invoice::whereKey($invoice->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $paid = (float) $lockedInvoice->payments()
                    ->whereIn('status', ['settlement', 'capture'])
                    ->sum('amount');

                $pendingProofs = (float) $lockedInvoice
                    ->paymentProofs()
                    ->where('status', 'pending_review')
                    ->sum('amount');

                $remaining = max(
                    0,
                    round(
                        (float) $lockedInvoice->total
                        - $paid
                        - $pendingProofs,
                        2
                    )
                );

                if ($amount > $remaining) {
                    throw ValidationException::withMessages([
                        'amount' => [
                            'Nominal bukti transfer melebihi sisa tagihan yang tersedia.'
                        ],
                    ]);
                }

                return PaymentProof::create([
                    'invoice_id' => $lockedInvoice->id,

                    // Payment Midtrans tidak diubah menjadi manual.
                    // Payment baru dibuat setelah bukti disetujui.
                    'payment_id' => null,

                    'amount' => $amount,
                    'transfer_date' => now()->toDateString(),
                    'proof_path' => $path,
                    'notes' => $validated['notes'] ?? null,
                    'status' => 'pending_review',
                ]);
            });

            return response()->json([
                'message' => 'Bukti transfer berhasil diunggah dan menunggu verifikasi pemilik invoice.',
                'data' => [
                    'id' => $proof->id,
                    'amount' => (float) $proof->amount,
                    'status' => $proof->status,
                ],
            ], 201);

        } catch (Throwable $e) {
            $this->deleteStoredProof($path);
            throw $e;
        }
    }

    /**
     * Pemilik invoice melihat seluruh bukti transfer.
     */
    public function index(
        Request $request,
        Invoice $invoice
    ): JsonResponse {
        abort_unless(
            (int) $invoice->user_id === (int) $request->user()->id,
            404
        );

        $proofs = $invoice->paymentProofs()
            ->with([
                'payment',
                'reviewer:id,name',
            ])
            ->latest()
            ->get();

        return response()->json([
            'data' => $proofs,
        ]);
    }

    /**
     * Pemilik invoice mengunduh bukti transfer.
     */
    public function download(
    Request $request,
    Invoice $invoice,
    PaymentProof $proof
) {
    abort_unless(
        (int) $invoice->user_id === (int) $request->user()->id,
        404
    );

    abort_unless(
        (int) $proof->invoice_id === (int) $invoice->id,
        404
    );

    $path = $proof->proof_path;

    // File baru dari Supabase.
    if (str_starts_with($path, 'supabase:')) {
        $objectPath = substr($path, strlen('supabase:'));

        $baseUrl = rtrim(config('services.supabase.url'), '/');
        $key = config('services.supabase.service_role_key');
        $bucket = config('services.supabase.payment_proof_bucket');

        abort_unless($baseUrl && $key && $bucket, 500);

        $encodedPath = implode(
            '/',
            array_map('rawurlencode', explode('/', $objectPath))
        );

        $response = Http::withHeaders([
            'apikey' => $key,
            'Authorization' => 'Bearer ' . $key,
        ])->timeout(30)->get(
            "{$baseUrl}/storage/v1/object/{$bucket}/{$encodedPath}"
        );

        if (!$response->successful()) {
            abort(404, 'File bukti pembayaran tidak ditemukan.');
        }

        $extension = pathinfo(
            $objectPath,
            PATHINFO_EXTENSION
        );

        return response($response->body(), 200, [
            'Content-Type' => $response->header(
                'Content-Type',
                'application/octet-stream'
            ),
            'Content-Disposition' =>
    'inline; filename="Bukti-Pembayaran-' .
    $proof->id . '.' . $extension . '"',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    // Kompatibilitas file lama di local storage.
    abort_unless(
        Storage::disk('local')->exists($path),
        404,
        'File bukti pembayaran tidak ditemukan.'
    );

    return Storage::disk('local')->download(
        $path,
        'Bukti-Pembayaran-' . $proof->id . '.' .
        pathinfo($path, PATHINFO_EXTENSION)
    );
}

    /**
     * Pemilik invoice menyetujui bukti transfer.
     */
    public function approve(
        Request $request,
        Invoice $invoice,
        PaymentProof $proof
    ): JsonResponse {
        abort_unless(
            (int) $invoice->user_id === (int) $request->user()->id,
            404
        );

        abort_unless(
            (int) $proof->invoice_id === (int) $invoice->id,
            404
        );

        $result = DB::transaction(function () use (
            $request,
            $invoice,
            $proof
        ) {
            $lockedInvoice = Invoice::whereKey($invoice->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedProof = PaymentProof::whereKey($proof->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedProof->status !== 'pending_review') {
                throw ValidationException::withMessages([
                    'proof' => [
                        'Bukti transfer sudah pernah diproses.'
                    ],
                ]);
            }

            if ($lockedInvoice->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'invoice' => [
                        'Invoice yang dibatalkan tidak dapat menerima pembayaran.'
                    ],
                ]);
            }

            $currentPaid = (float) $lockedInvoice->payments()
                ->whereIn('status', ['settlement', 'capture'])
                ->sum('amount');

            $total = (float) $lockedInvoice->total;

            $amount = (float) $lockedProof->amount;

            $remaining = max(0, round($total - $currentPaid, 2));

            if ($amount > $remaining) {
                throw ValidationException::withMessages([
                    'proof' => [
                        'Nominal bukti melebihi sisa tagihan. Periksa pembayaran lainnya.'
                    ],
                ]);
            }

            // Buat transaksi pembayaran manual yang benar-benar terverifikasi.
            $payment = Payment::create([
                'user_id' => $lockedInvoice->user_id,
                'invoice_id' => $lockedInvoice->id,
                'subscription_id' => null,
                'payment_type' => 'one_time',
                'gateway' => 'manual',
                'payment_method' => 'bank_transfer',
                'transaction_id' => 'TRF-' .
                    $lockedInvoice->id . '-' .
                    Str::upper(Str::random(10)),
                'amount' => $amount,
                'status' => 'settlement',
                'paid_at' => $lockedProof->transfer_date
                    ? $lockedProof->transfer_date->copy()->startOfDay()
                    : now(),
                'notes' => 'Pembayaran dari bukti transfer #' .
                    $lockedProof->id,
            ]);

            $newTotalPaid = round($currentPaid + $amount, 2);

            $newStatus = $newTotalPaid >= $total
                ? 'paid'
                : 'partially_paid';

            // Update status pembayaran invoice.
            // Document Status tetap dipertahankan.
            $lockedInvoice->update([
                'amount_paid' => $newTotalPaid,
                'payment_status' => $newStatus,
            ]);

            // Tandai bukti telah disetujui.
            $lockedProof->update([
                'payment_id' => $payment->id,
                'status' => 'approved',
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'rejection_reason' => null,
            ]);

            return [
                'payment' => $payment->fresh(),
                'proof' => $lockedProof->fresh(),
                'invoice' => $lockedInvoice->fresh(),
            ];
        });

        return response()->json([
            'message' => 'Bukti transfer berhasil disetujui.',
            'data' => $result,
        ]);
    }

    /**
     * Pemilik invoice menolak bukti transfer.
     */
    public function reject(
        Request $request,
        Invoice $invoice,
        PaymentProof $proof
    ): JsonResponse {
        abort_unless(
            (int) $invoice->user_id === (int) $request->user()->id,
            404
        );

        abort_unless(
            (int) $proof->invoice_id === (int) $invoice->id,
            404
        );

        $validated = $request->validate([
            'rejection_reason' => [
                'required',
                'string',
                'max:1000',
            ],
        ]);

        $updated = DB::transaction(function () use (
            $request,
            $proof,
            $invoice,
            $validated
        ) {
            Invoice::whereKey($invoice->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedProof = PaymentProof::whereKey($proof->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedProof->status !== 'pending_review') {
                throw ValidationException::withMessages([
                    'proof' => [
                        'Bukti transfer sudah pernah diproses.'
                    ],
                ]);
            }

            $lockedProof->update([
                'status' => 'rejected',
                'rejection_reason' => $validated['rejection_reason'],
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);

            return $lockedProof->fresh();
        });

        return response()->json([
            'message' => 'Bukti transfer ditolak.',
            'data' => $updated,
        ]);
    }

    /**
 * Upload bukti pembayaran ke Supabase private storage.
 */
private function uploadProofToSupabase(
    $file,
    int $invoiceId
): string {
    $baseUrl = rtrim(config('services.supabase.url'), '/');
    $key = config('services.supabase.service_role_key');
    $bucket = config('services.supabase.payment_proof_bucket');

    if (!$baseUrl || !$key || !$bucket) {
        throw new \RuntimeException(
            'Konfigurasi Supabase belum lengkap.'
        );
    }

    $path = 'invoice-' . $invoiceId . '/' .
        Str::uuid() . '.' . $file->extension();

    $response = Http::withHeaders([
        'apikey' => $key,
        'Authorization' => 'Bearer ' . $key,
        'Content-Type' => $file->getMimeType(),
        'x-upsert' => 'false',
    ])->withBody(
        file_get_contents($file->getRealPath()),
        $file->getMimeType()
    )->timeout(30)->post(
        "{$baseUrl}/storage/v1/object/{$bucket}/{$path}"
    );

    if (!$response->successful()) {
        \Illuminate\Support\Facades\Log::error(
            'Payment proof Supabase upload failed',
            [
                'status' => $response->status(),
                'response' => $response->body(),
                'invoice_id' => $invoiceId,
            ]
        );

        throw new \RuntimeException(
            'Upload bukti pembayaran ke Supabase gagal.'
        );
    }

    return 'supabase:' . $path;
}


/**
 * Menghapus file, baik dari Supabase maupun local storage.
 */
private function deleteStoredProof(?string $path): void
{
    if (!$path) {
        return;
    }

    // File baru di Supabase.
    if (str_starts_with($path, 'supabase:')) {
        $objectPath = substr($path, strlen('supabase:'));

        $baseUrl = rtrim(config('services.supabase.url'), '/');
        $key = config('services.supabase.service_role_key');
        $bucket = config('services.supabase.payment_proof_bucket');

        if (!$baseUrl || !$key || !$bucket) {
            return;
        }

        $response = Http::withHeaders([
            'apikey' => $key,
            'Authorization' => 'Bearer ' . $key,
        ])->timeout(15)->delete(
            "{$baseUrl}/storage/v1/object/{$bucket}",
            [
                'prefixes' => [$objectPath],
            ]
        );

        if (!$response->successful()) {
            \Illuminate\Support\Facades\Log::error(
                'Payment proof Supabase deletion failed',
                [
                    'status' => $response->status(),
                    'path' => $objectPath,
                ]
            );
        }

        return;
    }

    // File lama di local storage.
    Storage::disk('local')->delete($path);
}

}
