<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Services\ManualInvoicePaymentLinkService;
use App\Services\OnlineInvoicePaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Controller untuk membuat tautan pembayaran invoice customer.
 *
 * Menyediakan dua jenis pembayaran:
 * 1. Manual transfer (tersedia untuk semua paket)
 * 2. Online via Midtrans (hanya Pro)
 *
 * Tidak menyentuh sistem subscription sama sekali.
 */
class InvoicePaymentLinkController extends Controller
{
    public function __construct(
        private ManualInvoicePaymentLinkService $manualService,
        private OnlineInvoicePaymentService     $onlineService
    ) {}

    /**
     * Buat atau ambil kembali tautan pembayaran manual (bank transfer).
     * Tersedia untuk semua paket (Free & Pro).
     *
     * POST /api/invoices/{invoice}/payment-link/manual
     */
    public function manual(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorizeInvoice($request, $invoice);

        $payment = $this->manualService->createOrReuse($invoice);

        $frontendUrl = rtrim(
            config('services.frontend_url', 'http://localhost:5173'),
            '/'
        );

        $paymentUrl = $frontendUrl . '/payment/finish?token='
            . urlencode($payment->public_token);

        return response()->json([
            'message' => 'Tautan pembayaran manual berhasil dibuat.',
            'data'    => [
                'payment'     => $payment,
                'payment_url' => $paymentUrl,
                'token'       => $payment->public_token,
            ],
        ], 201);
    }

    /**
     * Buat atau ambil kembali tautan pembayaran online via Midtrans.
     * Hanya tersedia untuk paket Pro.
     *
     * POST /api/invoices/{invoice}/payment-link/online
     */
    public function online(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorizeInvoice($request, $invoice);

        $user    = $request->user();
        $payment = $this->onlineService->createOrReuse($invoice, $user);

        return response()->json([
            'message' => 'Transaksi pembayaran online berhasil dibuat.',
            'data'    => [
                'payment'      => $payment,
                'payment_url'  => $payment->payment_url,
                'snap_token'   => $payment->snap_token,
                'token'        => $payment->public_token,
                'redirect_url' => $payment->payment_url,
            ],
        ], 201);
    }

    /**
     * Cek ketersediaan fitur online payment untuk user saat ini.
     * Digunakan frontend untuk menampilkan/menyembunyikan tombol.
     *
     * GET /api/invoices/payment-link/feature-check
     */
    public function featureCheck(Request $request): JsonResponse
    {
        $canUse = $this->onlineService->canUseOnlinePayment($request->user());

        return response()->json([
            'can_use_online_payment' => $canUse,
            'message' => $canUse
                ? 'Pembayaran online tersedia.'
                : 'Pembayaran online hanya tersedia untuk paket Pro.',
        ]);
    }

    // -------------------------------------------------------------------------

    private function authorizeInvoice(Request $request, Invoice $invoice): void
    {
        if ($invoice->user_id !== $request->user()->id) {
            abort(404, 'Invoice not found.');
        }
    }
}