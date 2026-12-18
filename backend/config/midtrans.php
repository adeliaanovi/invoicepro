<?php

return [

    'merchant_id' => env('MIDTRANS_MERCHANT_ID'),

    'client_key' => env('MIDTRANS_CLIENT_KEY'),

    'server_key' => env('MIDTRANS_SERVER_KEY'),

    'notification_url' => env('MIDTRANS_NOTIFICATION_URL'),
    'invoice_notification_url' => env('MIDTRANS_INVOICE_NOTIFICATION_URL'),

    'is_production' => env('MIDTRANS_IS_PRODUCTION', false),

    // Metode pembayaran khusus invoice customer.
    // Default aman: Virtual Account/bank transfer saja.
    // Tambahkan gopay atau qris hanya setelah diaktifkan dan diverifikasi
    // pada akun merchant Midtrans yang digunakan.
    'invoice_enabled_payments' => array_values(array_filter(array_map(
        'trim',
        explode(',', env('MIDTRANS_INVOICE_ENABLED_PAYMENTS', 'bank_transfer'))
    ))),

];
