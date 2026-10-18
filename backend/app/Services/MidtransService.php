<?php

namespace App\Services;

use Midtrans\Config;
use Midtrans\Snap;

class MidtransService
{
    public function __construct()
    {
        Config::$serverKey = config('midtrans.server_key');

        Config::$isProduction = config('midtrans.is_production');

        Config::$isSanitized = true;

        Config::$is3ds = true;
    }



    public function createTransaction(
        string $orderId,
        float $amount,
        array $customer,
        string $itemName = 'Payment'
    ) {

        $params = [

            'transaction_details' => [

                'order_id' => $orderId,

                'gross_amount' => $amount,

            ],


            'customer_details' => [

                'first_name' => $customer['name'],

                'email' => $customer['email'],

            ],


            'item_details' => [

                [

                    'id' => $orderId,

                    'price' => $amount,

                    'quantity' => 1,

                    'name' => $itemName,

                ]

            ],


            'enabled_payments' => [

                'bank_transfer',

                'gopay',

                'qris',

            ],

             'callbacks' => [

        'finish' => 'http://localhost:5173/subscription',

    ],

        ];


        return Snap::createTransaction($params);
    }
}