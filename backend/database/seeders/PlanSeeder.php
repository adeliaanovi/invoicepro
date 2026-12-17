<?php

namespace Database\Seeders;

use App\Models\Plan;
use Illuminate\Database\Seeder;

class PlanSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        Plan::updateOrCreate(
            ['slug' => 'free'],
            [
                'name' => 'Free',
                'price' => 0,
                'billing_cycle' => null,
                'max_invoices' => 10,
                'max_products' => 10,
                'max_customers' => 10,
                'template_limit' => 2,
                'features' => [
                    'basic_invoice' => true,
                    'custom_template' => true,
                    'pdf_export' => true,
                ],
                'is_active' => true,
            ]
        );

        Plan::updateOrCreate(
            ['slug' => 'pro'],
            [
                'name' => 'Pro',
                'price' => 99000,
                'billing_cycle' => 'monthly',
                'max_invoices' => null,
                'max_products' => null,
                'max_customers' => null,
                'template_limit' => 30,
                'features' => [
                    'basic_invoice' => true,
                    'custom_template' => true,
                    'pdf_export' => true,
                    'all_templates' => true,
                    'financial_report' => true,
                    'online_payment' => true,
                ],
                'is_active' => true,
            ]
        );
    }
}
