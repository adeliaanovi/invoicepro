<?php

namespace App\Services;

use Midtrans\Config;
use Midtrans\Snap;

/**
 * Service untuk membuat transaksi Midtrans Snap.
 *
 * enabled_payments untuk invoice customer:
 *
 *   bank_transfer  — Virtual Account (BCA, BNI, BRI, Mandiri, Permata).
 *                    Didukung penuh di Sandbox dan Production semua merchant.
 *
 *   gopay          — TERSEDIA di Sandbox secara default untuk semua akun.
 *                    Di Production memerlukan aktivasi GoPay di Dashboard Midtrans
 *                    (Settings › Payment Methods). Jika belum diaktifkan,
 *                    Midtrans mengabaikan entry ini tanpa error — tidak muncul di UI.
 *
 *   qris           — TERSEDIA di Sandbox.
 *                    Di Production memerlukan aktivasi QRIS secara terpisah dari GoPay.
 *                    Prasyarat: merchant memiliki NPWP dan sudah KYC di Midtrans.
 *
 * KESIMPULAN: Daftar ini aman untuk Sandbox. Di Production, aktifkan metode
 * yang diinginkan melalui Midtrans Dashboard sebelum go-live. Metode yang
 * belum diaktifkan akan otomatis disembunyikan oleh Snap, tidak menyebabkan error.
 */
class MidtransService
{
    public function __construct()
    {
        Config::$serverKey    = config('midtrans.server_key');
        Config::$isProduction = config('midtrans.is_production');
        Config::$isSanitized  = true;
        Config::$is3ds        = true;

        Config::$overrideNotifUrl = config('midtrans.notification_url');
    }

    public function createTransaction(
        string $orderId,
        float $amount,
        array $customer,
        string $itemName = 'Payment',
        ?string $finishUrl = null
    ) {
        $frontendUrl = rtrim(
            config('services.frontend_url', 'http://localhost:5173'),
            '/'
        );

        $isInvoice = str_starts_with($orderId, 'INV-');

        // Invoice payments have a separate webhook for VA details and confirmation.
        Config::$overrideNotifUrl = $isInvoice
            ? (config('midtrans.invoice_notification_url') ?: config('midtrans.notification_url'))
            : config('midtrans.notification_url');

        if (empty($finishUrl)) {
            if ($isInvoice) {
                $finishUrl = $frontendUrl
                    . '/payment/finish?order_id='
                    . urlencode($orderId);
            } else {
                $finishUrl = $frontendUrl
                    . '/subscription?status=success&order_id='
                    . urlencode($orderId);
            }
        }

        $hasToken = str_contains($finishUrl, 'token=');

        $unfinishUrl = $isInvoice
            ? ($hasToken
                ? $finishUrl . '&status=unfinish'
                : $frontendUrl . '/payment/finish?status=unfinish&order_id=' . urlencode($orderId))
            : $frontendUrl . '/subscription?status=unfinish&order_id=' . urlencode($orderId);

        $errorUrl = $isInvoice
            ? ($hasToken
                ? $finishUrl . '&status=error'
                : $frontendUrl . '/payment/finish?status=error&order_id=' . urlencode($orderId))
            : $frontendUrl . '/subscription?status=error&order_id=' . urlencode($orderId);
        // IDR tidak menggunakan pecahan sen.
        $amount = (int) round($amount);

        if ($amount <= 0) {
            throw new \InvalidArgumentException(
                'Nominal transaksi harus lebih besar dari nol.'
            );
        }

        $params = [
            'transaction_details' => [
                'order_id'     => $orderId,
                'gross_amount' => $amount,
            ],

            'customer_details' => [
                'first_name' => $customer['name']  ?? 'Customer',
                'email'      => $customer['email'] ?? '',
            ],

            'item_details' => [
                [
                    'id'       => $orderId,
                    'price'    => $amount,
                    'quantity' => 1,
                    'name'     => $itemName,
                ],
            ],

            /*
             * Metode pembayaran yang diaktifkan.
             * Lihat doc-block kelas ini untuk catatan aktivasi per metode.
             *
             * bank_transfer : VA — aktif default semua merchant.
             * gopay         : Sandbox OK; Production perlu aktivasi.
             * qris          : Sandbox OK; Production perlu aktivasi + KYC.
             */
            'enabled_payments' => $isInvoice
                ? $this->invoiceEnabledPayments()
                : [
                    'bank_transfer',
                    'gopay',
                    'qris',
                ],

            'callbacks' => [
                'finish'   => $finishUrl,
                'unfinish' => $unfinishUrl,
                'error'    => $errorUrl,
            ],
        ];

        return Snap::createTransaction($params);
    }

    /**
     * Metode invoice yang diizinkan konfigurasi merchant.
     * Fallback aman ke bank_transfer jika konfigurasi kosong/tidak valid.
     */
    private function invoiceEnabledPayments(): array
    {
        $allowed = ['bank_transfer', 'gopay', 'qris'];
        $configured = (array) config('midtrans.invoice_enabled_payments', ['bank_transfer']);
        $methods = array_values(array_unique(array_intersect($allowed, $configured)));

        return $methods !== [] ? $methods : ['bank_transfer'];
    }
}