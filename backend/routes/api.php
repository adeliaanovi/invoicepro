<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Controllers
|--------------------------------------------------------------------------
*/

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AdminPlanController;
use App\Http\Controllers\Api\CompanyProfileController;
use App\Http\Controllers\Api\RecurringPaymentController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ReportsController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PaymentReportController;
use App\Http\Controllers\Api\PaymentProofController;
use App\Http\Controllers\Api\PublicPaymentController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\SubscriptionPaymentController;
use App\Http\Controllers\Api\TemplateController;
use App\Http\Controllers\Api\UserTemplateController;
use App\Http\Controllers\Api\MidtransCallbackController;
use App\Http\Controllers\Api\InvoicePaymentWebhookController;
use App\Http\Controllers\Api\InvoicePaymentLinkController;
use App\Http\Controllers\Api\AdminSubscriptionController;
use App\Http\Controllers\Api\GoogleMailController;
use App\Http\Controllers\Api\GmailInvoiceSendController;
use App\Http\Controllers\Api\FinancialReportExportController;
use App\Http\Controllers\Api\TaxTypeController;
use App\Http\Controllers\Api\TaxRateController;


/*
|--------------------------------------------------------------------------
| PUBLIC ROUTES
|--------------------------------------------------------------------------
*/

Route::post('/register', [
    AuthController::class,
    'register'
]);

Route::post('/login', [
    AuthController::class,
    'login'
]);

/*
|--------------------------------------------------------------------------
| GOOGLE OAUTH
|--------------------------------------------------------------------------
*/

Route::get('/auth/google/redirect', [
    AuthController::class,
    'redirectToGoogle'
]);

Route::get('/auth/google/callback', [
    AuthController::class,
    'handleGoogleCallback'
]);

Route::get('/google-mail/callback', [
    GoogleMailController::class,
    'callback'
]);

/*
|--------------------------------------------------------------------------
| MIDTRANS CALLBACK
|--------------------------------------------------------------------------
*/

Route::post('/midtrans/callback', [
    MidtransCallbackController::class,
    'callback'
]);

Route::post('/midtrans/recurring', [
    MidtransCallbackController::class,
    'callback'
]);

Route::get('/midtrans/callback', function () {
    return response()->json([
        'status' => 'ok',
        'message' => 'Midtrans callback endpoint is active',
    ]);
});

Route::get('/midtrans/recurring', function () {
    return response()->json([
        'status' => 'ok',
        'message' => 'Midtrans recurring callback endpoint is active',
    ]);
});

/*
|--------------------------------------------------------------------------
| MIDTRANS WEBHOOK - Invoice Customer (terpisah dari subscription)
|--------------------------------------------------------------------------
*/

Route::post('/midtrans/invoice-callback', [
    InvoicePaymentWebhookController::class,
    'handle'
])->middleware('throttle:60,1');

Route::get('/midtrans/invoice-callback', function () {
    return response()->json([
        'status'  => 'ok',
        'message' => 'Midtrans invoice-callback endpoint aktif',
    ]);
});

Route::get('/public/payments/{token}', [
    PublicPaymentController::class,
    'show',
])->middleware('throttle:30,1');

Route::post('/public/payments/{token}/proofs', [
    PaymentProofController::class,
    'storePublic',
])->middleware('throttle:10,1');

/*
|--------------------------------------------------------------------------
| PROTECTED ROUTES
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->group(function () {
        /*
    |--------------------------------------------------------------------------
    | Tax Management
    |--------------------------------------------------------------------------
    */

    Route::apiResource('tax-types', TaxTypeController::class);

    Route::get('/tax-types/{taxTypeId}/rates', [
        TaxRateController::class,
        'index',
    ]);

    Route::post('/tax-types/{taxTypeId}/rates', [
        TaxRateController::class,
        'store',
    ]);

    Route::put('/tax-types/{taxTypeId}/rates/{rateId}', [
        TaxRateController::class,
        'update',
    ]);

    Route::delete('/tax-types/{taxTypeId}/rates/{rateId}', [
        TaxRateController::class,
        'destroy',
    ]);

    /*
|--------------------------------------------------------------------------
| Expenses
|--------------------------------------------------------------------------
*/

Route::get('/financial-reports/export', [
    FinancialReportExportController::class,
    'export'
]);

    /*
    |--------------------------------------------------------------------------
    | Authentication
    |--------------------------------------------------------------------------
    */

    Route::get('/me', [
        AuthController::class,
        'me'
    ]);

    Route::post('/logout', [
        AuthController::class,
        'logout'
    ]);

        Route::get('/recurring-payments', [
        RecurringPaymentController::class,
        'index',
    ]);

    Route::post('/recurring-payments/{recurringPayment}/cancel', [
        RecurringPaymentController::class,
        'cancel',
    ]);

    /*
    |--------------------------------------------------------------------------
    | Company Profile
    |--------------------------------------------------------------------------
    */

    Route::get('/company-profile', [
        CompanyProfileController::class,
        'show'
    ]);

    Route::post('/company-profile', [
        CompanyProfileController::class,
        'store'
    ]);

    Route::patch('/company-profile', [
        CompanyProfileController::class,
        'update'
    ]);

    Route::delete('/company-profile', [
        CompanyProfileController::class,
        'destroy'
    ]);

    // Upload logo perusahaan
    Route::post('/company-profile/logo', [
        CompanyProfileController::class,
        'uploadLogo'
    ]);

    // Hapus logo perusahaan
    Route::delete('/company-profile/logo', [
        CompanyProfileController::class,
        'deleteLogo'
    ]);

    // Upload gambar tanda tangan perusahaan
    Route::post('/company-profile/signature', [
        CompanyProfileController::class,
        'uploadSignature'
    ]);

    Route::get('/company-profile/signature/image', [
        CompanyProfileController::class,
        'showSignature'
    ]);

    /*
    |--------------------------------------------------------------------------
    | Google Mail (Gmail Connect per User)
    |--------------------------------------------------------------------------
    */
    Route::get('/google-mail/connect', [
        GoogleMailController::class,
        'connect'
    ]);
    Route::get('/google-mail/status', [
        GoogleMailController::class,
        'status'
    ]);
    Route::post('/google-mail/disconnect', [
        GoogleMailController::class,
        'disconnect'
    ]);

    /*
    |--------------------------------------------------------------------------
    | Customers
    |--------------------------------------------------------------------------
    */

    Route::apiResource('customers', CustomerController::class);

    /*
    |--------------------------------------------------------------------------
    | Products
    |--------------------------------------------------------------------------
    */

    Route::post('/products/import', [
        ProductController::class,
        'import'
    ]);

    Route::apiResource('products', ProductController::class);

    /*
    |--------------------------------------------------------------------------
    | Invoices
    |--------------------------------------------------------------------------
    */

    // Gmail per-user with a PDF attachment; separate from legacy SMTP send.
    Route::post('/invoices/{invoice}/send-gmail', [
        GmailInvoiceSendController::class,
        'send'
    ]);

    Route::post('/invoices/{invoice}/send', [
        InvoiceController::class,
        'send'
    ]);

    Route::get('/invoices/export', [
        InvoiceController::class,
        'export'
    ]);

    Route::apiResource('invoices', InvoiceController::class);

    /*
    |--------------------------------------------------------------------------
    | Invoice Payments
    |--------------------------------------------------------------------------
    */

    Route::post('/invoices/{invoice}/payments', [
        PaymentController::class,
        'store'
    ]);

    Route::post('/invoices/{invoice}/payments/manual', [
        PaymentController::class,
        'storeManual'
    ]);

    Route::get('/invoices/{invoice}/payments', [
        PaymentController::class,
        'index'
    ]);

    Route::get('/invoices/{invoice}/payments/{payment}', [
        PaymentController::class,
        'show'
    ]);

    /*
    |--------------------------------------------------------------------------
    | Invoice Payment Links (Manual & Online)
    |--------------------------------------------------------------------------
    */

    // Cek ketersediaan fitur online payment
    Route::get('/invoices/payment-link/feature-check', [
        InvoicePaymentLinkController::class,
        'featureCheck'
    ]);

    // Tautan pembayaran manual (bank transfer) - semua paket
    Route::post('/invoices/{invoice}/payment-link/manual', [
        InvoicePaymentLinkController::class,
        'manual'
    ]);

    // Tautan pembayaran online Midtrans - hanya Pro
    Route::post('/invoices/{invoice}/payment-link/online', [
        InvoicePaymentLinkController::class,
        'online'
    ]);

    // Payment Proof Management
    Route::get('/invoices/{invoice}/payment-proofs', [
        PaymentProofController::class,
        'index',
    ]);

    Route::get('/invoices/{invoice}/payment-proofs/{proof}/download', [
        PaymentProofController::class,
        'download',
    ])->name('payment-proofs.download');

    Route::post('/invoices/{invoice}/payment-proofs/{proof}/approve', [
        PaymentProofController::class,
        'approve',
    ]);

    Route::post('/invoices/{invoice}/payment-proofs/{proof}/reject', [
        PaymentProofController::class,
        'reject',
    ]);

    /*
    |--------------------------------------------------------------------------
    | Templates
    |--------------------------------------------------------------------------
    */

    Route::apiResource('templates', TemplateController::class)->only([
        'index',
        'show',
    ]);

    Route::middleware('admin')->group(function () {
        Route::post('/templates', [
            TemplateController::class,
            'store'
        ]);

        Route::match(['put', 'patch'], '/templates/{template}', [
            TemplateController::class,
            'update'
        ]);

        Route::delete('/templates/{template}', [
            TemplateController::class,
            'destroy'
        ]);
    });

    /*
    |--------------------------------------------------------------------------
    | Plans
    |--------------------------------------------------------------------------
    */

    Route::get('/plans', [
        PlanController::class,
        'index'
    ]);

    Route::get('/plans/{plan}', [
        PlanController::class,
        'show'
    ]);

    /*
    |--------------------------------------------------------------------------
    | Subscription
    |--------------------------------------------------------------------------
    */

    Route::get('/subscription', [
        SubscriptionController::class,
        'show'
    ]);

    Route::post('/subscription/checkout', [
        SubscriptionPaymentController::class,
        'checkout'
    ]);

    /*
    |--------------------------------------------------------------------------
    | User Templates
    |--------------------------------------------------------------------------
    */

    Route::apiResource('user-templates', UserTemplateController::class);

    /*
    |--------------------------------------------------------------------------
    | User Dashboard
    |--------------------------------------------------------------------------
    */

    Route::get('/dashboard', [
        DashboardController::class,
        'index'
    ]);
    /*
|--------------------------------------------------------------------------
| Business Reports
|--------------------------------------------------------------------------
*/

Route::get('/reports/summary', [
    ReportsController::class,
    'summary'
]);

Route::get('/reports/sales', [
    ReportsController::class,
    'sales'
]);

Route::get('/reports/customers', [
    ReportsController::class,
    'customers'
]);

Route::get('/reports/products', [
    ReportsController::class,
    'products'
]);

    // Riwayat dan ringkasan pembayaran invoice milik user yang login.
    Route::get('/payments/report', [
        PaymentReportController::class,
        'index'
    ]);

    Route::get('/payments/report/export', [
        PaymentReportController::class,
        'export'
    ]);
});

/*
|--------------------------------------------------------------------------
| ADMIN ROUTES
|--------------------------------------------------------------------------
*/

Route::middleware(['auth:sanctum', 'admin'])
    ->prefix('admin')
    ->group(function () {

        /*
        |--------------------------------------------------------------------------
        | Admin Dashboard
        |--------------------------------------------------------------------------
        */

        Route::get('/dashboard', [
            AdminController::class,
            'dashboard'
        ]);

        /*
        |--------------------------------------------------------------------------
        | User Management
        |--------------------------------------------------------------------------
        */

        Route::get('/users', [
            AdminController::class,
            'users'
        ]);

        Route::put('/users/{user}', [
            AdminController::class,
            'updateUser'
        ]);

        Route::delete('/users/{user}', [
            AdminController::class,
            'deleteUser'
        ]);

        /*
        |--------------------------------------------------------------------------
        | Invoice Management
        |--------------------------------------------------------------------------
        */

        Route::get('/invoices', [
            AdminController::class,
            'invoices'
        ]);

        Route::get('/invoices/{invoice}', [
            AdminController::class,
            'invoiceDetail'
        ]);

        /*
        |--------------------------------------------------------------------------
        | Payment Report
        |--------------------------------------------------------------------------
        */

        Route::get('/payments/report', [
            AdminController::class,
            'paymentReport'
        ]);

        /*
        |--------------------------------------------------------------------------
        | Plan Management
        |--------------------------------------------------------------------------
        */

        Route::get('/plans', [
            AdminPlanController::class,
            'index'
        ]);

        Route::post('/plans', [
            AdminPlanController::class,
            'store'
        ]);

        Route::get('/plans/{plan}', [
            AdminPlanController::class,
            'show'
        ]);

        Route::put('/plans/{plan}', [
            AdminPlanController::class,
            'update'
        ]);

        Route::delete('/plans/{plan}', [
            AdminPlanController::class,
            'destroy'
        ]);

        /*
        |--------------------------------------------------------------------------
        | Subscription Management
        |--------------------------------------------------------------------------
        */

        Route::get('/subscriptions', [
            AdminSubscriptionController::class,
            'index'
        ]);

        Route::get('/subscriptions/{subscription}', [
            AdminSubscriptionController::class,
            'show'
        ]);

        /*
        |--------------------------------------------------------------------------
        | Template Management
        |--------------------------------------------------------------------------
        */

        Route::apiResource('templates', TemplateController::class);

    });
