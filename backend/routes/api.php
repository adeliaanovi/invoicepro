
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
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\SubscriptionPaymentController;
use App\Http\Controllers\Api\TemplateController;
use App\Http\Controllers\Api\UserTemplateController;
use App\Http\Controllers\Api\MidtransCallbackController;
use App\Http\Controllers\Api\AdminSubscriptionController;
use App\Http\Controllers\Api\GoogleMailController;
use App\Http\Controllers\Api\GmailInvoiceSendController;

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

/*
|--------------------------------------------------------------------------
| PROTECTED ROUTES
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->group(function () {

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
    | Templates
    |--------------------------------------------------------------------------
    */

    Route::apiResource('templates', TemplateController::class);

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

    });
