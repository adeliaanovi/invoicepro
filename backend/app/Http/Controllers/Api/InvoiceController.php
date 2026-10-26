<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\Template;
use App\Services\PlanLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Mail\InvoiceMail;
use App\Models\InvoiceEmailLog;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class InvoiceController extends Controller
{
    /**
     * Menampilkan semua invoice milik user yang sedang login.
     */
    public function index(Request $request): JsonResponse
    {
        $invoices = $request->user()
            ->invoices()
            ->with([
                'customer',
                'template',
                'items.product',
                'payments',
                'recurringPayment',
            ])
            ->latest()
            ->get();

        return response()->json([
            'invoices' => $invoices,
        ]);
    }

    /**
     * Membuat invoice baru beserta items.
     */
    public function store(
        Request $request,
        PlanLimitService $planLimitService
    ): JsonResponse {
        $validated = $request->validate([
            'customer_id' => [
                'required',
                'integer',
                'exists:customers,id',
            ],

            'template_id' => [
                'nullable',
                'integer',
                'exists:templates,id',
            ],

            'invoice_number' => [
                'required',
                'string',
                'max:255',
            ],

            'issue_date' => [
                'required',
                'date',
            ],

            'due_date' => [
                'nullable',
                'date',
                'after_or_equal:issue_date',
            ],

            'discount' => [
                'nullable',
                'numeric',
                'min:0',
            ],

            /*
             * Tax yang dikirim langsung dianggap
             * sebagai nominal pajak.
             */
            'tax' => [
                'nullable',
                'numeric',
                'min:0',
            ],

            'currency' => [
                'nullable',
                'string',
                'size:3',
            ],

            'status' => [
                'nullable',
                'string',
                'in:draft,sent,paid,overdue,cancelled',
            ],

            /*
             * PAYMENT
             */
            'payment_type' => [
                'required',
                'string',
                'in:one_time,recurring',
            ],

            'payment_gateway' => [
                'nullable',
                'string',
                'in:midtrans',
            ],

            /*
             * RECURRING
             */
            'recurring_interval' => [
                'required_if:payment_type,recurring',
                'nullable',
                'string',
                'in:weekly,monthly,yearly',
            ],

            'recurring_start_date' => [
                'required_if:payment_type,recurring',
                'nullable',
                'date',
            ],

            'recurring_end_date' => [
                'nullable',
                'date',
                'after_or_equal:recurring_start_date',
            ],

            'notes' => [
                'nullable',
                'string',
            ],

            'terms' => [
                'nullable',
                'string',
            ],

            'template_config' => [
                'nullable',
                'array',
            ],

            /*
             * ITEMS
             */
            'items' => [
                'required',
                'array',
                'min:1',
            ],

            'items.*.product_id' => [
                'nullable',
                'integer',
                'exists:products,id',
            ],

            'items.*.product_name' => [
                'required',
                'string',
                'max:255',
            ],

            'items.*.description' => [
                'nullable',
                'string',
            ],

            'items.*.quantity' => [
                'required',
                'numeric',
                'gt:0',
            ],

            'items.*.unit' => [
                'nullable',
                'string',
                'max:255',
            ],

            'items.*.unit_price' => [
                'required',
                'numeric',
                'min:0',
            ],

            'items.*.discount' => [
                'nullable',
                'numeric',
                'min:0',
            ],
        ]);

        $user = $request->user();

        /*
        |--------------------------------------------------------------------------
        | PLAN LIMIT
        |--------------------------------------------------------------------------
        */

        $planLimitService->ensureWithinLimit(
            $user,
            'max_invoices',
            $user->invoices()->count()
        );

        /*
        |--------------------------------------------------------------------------
        | CUSTOMER OWNERSHIP
        |--------------------------------------------------------------------------
        */

        $customer = Customer::where(
            'id',
            $validated['customer_id']
        )
            ->where('user_id', $user->id)
            ->first();

        if (!$customer) {
            throw ValidationException::withMessages([
                'customer_id' => [
                    'The selected customer does not belong to you.',
                ],
            ]);
        }

        /*
        |--------------------------------------------------------------------------
        | TEMPLATE
        |--------------------------------------------------------------------------
        |
        | Template bersifat global.
        | Template premium hanya dapat digunakan oleh user Pro.
        |
        */

        $template = null;

        if (!empty($validated['template_id'])) {

            /*
            |--------------------------------------------------------------------------
            | Ambil template aktif
            |--------------------------------------------------------------------------
            */

            $template = Template::where(
                'id',
                $validated['template_id']
            )
                ->where(function ($query) {
                    $query->where('is_active', true)
                        ->orWhereNull('is_active');
                })
                ->first();

            /*
            |--------------------------------------------------------------------------
            | Template tidak tersedia
            |--------------------------------------------------------------------------
            */

            if (!$template) {
                throw ValidationException::withMessages([
                    'template_id' => [
                        'The selected template is not available.',
                    ],
                ]);
            }

            /*
            |--------------------------------------------------------------------------
            | Cek Premium Template
            |--------------------------------------------------------------------------
            */

            if ($template->is_premium) {

                $subscription = $planLimitService
                    ->getActiveSubscription($user);

                /*
                |--------------------------------------------------------------------------
                | Premium template hanya untuk Pro
                |--------------------------------------------------------------------------
                */

                if (
                    !$subscription ||
                    !$subscription->plan ||
                    $subscription->plan->slug !== 'pro'
                ) {
                    return response()->json([
                        'message' =>
                            'Premium templates are only available on the Pro plan.',
                        'plan' =>
                            $subscription?->plan?->name ?? 'None',
                    ], 403);
                }
            }
        }

        /*
        |--------------------------------------------------------------------------
        | PRODUCT OWNERSHIP
        |--------------------------------------------------------------------------
        */

        $productIds = collect($validated['items'])
            ->pluck('product_id')
            ->filter()
            ->unique()
            ->values();

        if ($productIds->isNotEmpty()) {

            $userProductCount = Product::where(
                'user_id',
                $user->id
            )
                ->whereIn('id', $productIds)
                ->count();

            if (
                $userProductCount !== $productIds->count()
            ) {
                throw ValidationException::withMessages([
                    'items' => [
                        'One or more selected products do not belong to you.',
                    ],
                ]);
            }
        }

        /*
        |--------------------------------------------------------------------------
        | INVOICE NUMBER
        |--------------------------------------------------------------------------
        */

        $invoiceExists = Invoice::where(
            'user_id',
            $user->id
        )
            ->where(
                'invoice_number',
                $validated['invoice_number']
            )
            ->exists();

        if ($invoiceExists) {
            throw ValidationException::withMessages([
                'invoice_number' => [
                    'This invoice number already exists.',
                ],
            ]);
        }

/*
|--------------------------------------------------------------------------
| COMPANY PROFILE
|--------------------------------------------------------------------------
*/

$companyProfile = $user->companyProfile;

if (!$companyProfile || empty(trim($companyProfile->company_name ?? ''))) {
    throw ValidationException::withMessages([
        'company_profile' => [
            'Lengkapi profil perusahaan terlebih dahulu sebelum membuat invoice.',
        ],
    ]);
}

/*
|--------------------------------------------------------------------------
| TRANSACTION
|--------------------------------------------------------------------------
*/
        $invoice = DB::transaction(function () use (
            $validated,
            $user,
            $companyProfile
        ) {

            $paymentType = $validated['payment_type'];

            /*
            |--------------------------------------------------------------------------
            | Currency fallback
            |--------------------------------------------------------------------------
            */

            $currency = strtoupper(
                $validated['currency']
                    ?? $companyProfile?->default_currency
                    ?? 'IDR'
            );

            /*
            |--------------------------------------------------------------------------
            | Payment terms fallback
            |--------------------------------------------------------------------------
            */

            $terms =
                $validated['terms']
                    ?? $companyProfile?->default_payment_terms
                    ?? null;

            /*
            |--------------------------------------------------------------------------
            | Tax
            |--------------------------------------------------------------------------
            */

            $explicitTaxProvided =
                array_key_exists(
                    'tax',
                    $validated
                ) &&
                $validated['tax'] !== null;

            $defaultTaxRate = (float) (
                $companyProfile?->default_tax_rate ?? 0
            );

            /*
            |--------------------------------------------------------------------------
            | Invoice status
            |--------------------------------------------------------------------------
            |
            | Invoice baru selalu dianggap belum dibayar.
            | Pembayaran akan mengubah status menjadi paid
            | melalui payment/callback.
            |
            */

            $invoiceStatus =
                $validated['status'] ?? 'draft';

            if ($invoiceStatus === 'paid') {
                $invoiceStatus = 'sent';
            }

            /*
            |--------------------------------------------------------------------------
            | Buat invoice
            |--------------------------------------------------------------------------
            */

            $invoice = $user->invoices()->create([

                'customer_id' =>
                    $validated['customer_id'],

                'template_id' =>
                    $validated['template_id'] ?? null,

                'invoice_number' =>
                    $validated['invoice_number'],

                'issue_date' =>
                    $validated['issue_date'],

                'due_date' =>
                    $validated['due_date'] ?? null,

                'subtotal' => 0,

                'discount' =>
                    $validated['discount'] ?? 0,

                'tax' => 0,

                'total' => 0,

                'currency' => $currency,

                'status' => $invoiceStatus,

                /*
                |--------------------------------------------------------------------------
                | PAYMENT
                |--------------------------------------------------------------------------
                */

                'payment_type' =>
                    $paymentType,

                'payment_status' =>
                    'pending',

                'payment_gateway' =>
                    $validated['payment_gateway']
                    ?? null,

                'notes' =>
                    $validated['notes'] ?? null,

                'terms' =>
                    $terms,

                'template_config' =>
                    $validated['template_config']
                    ?? null,

                /*
                |--------------------------------------------------------------------------
                | COMPANY SNAPSHOT
                |--------------------------------------------------------------------------
                */

                'company_snapshot' =>
                    $companyProfile
                        ? $companyProfile->only([
                            'company_name',
                            'logo_url',
                            'signature_url',
                            'email',
                            'phone',
                            'address',
                            'tax_number',
                            'website',
                            'bank_name',
                            'bank_account_name',
                            'bank_account_number',
                        ])
                        : null,
            ]);

            /*
            |--------------------------------------------------------------------------
            | INVOICE ITEMS
            |--------------------------------------------------------------------------
            */

            $subtotal = 0;

            foreach (
                $validated['items']
                as $itemData
            ) {

                $quantity =
                    (float) $itemData['quantity'];

                $unitPrice =
                    (float) $itemData['unit_price'];

                $itemDiscount =
                    (float) (
                        $itemData['discount'] ?? 0
                    );

                /*
                | Item discount tidak boleh
                | melebihi nilai item.
                */

                $grossItemTotal =
                    $quantity * $unitPrice;

                $itemDiscount =
                    min(
                        $itemDiscount,
                        $grossItemTotal
                    );

                $itemSubtotal = max(
                    0,
                    $grossItemTotal - $itemDiscount
                );

                $invoice->items()->create([

                    'product_id' =>
                        $itemData['product_id']
                        ?? null,

                    'product_name' =>
                        $itemData['product_name'],

                    'description' =>
                        $itemData['description']
                        ?? null,

                    'quantity' =>
                        $quantity,

                    'unit' =>
                        $itemData['unit']
                        ?? 'unit',

                    'unit_price' =>
                        $unitPrice,

                    'discount' =>
                        $itemDiscount,

                    'subtotal' =>
                        $itemSubtotal,
                ]);

                $subtotal += $itemSubtotal;
            }

            /*
            |--------------------------------------------------------------------------
            | DISCOUNT
            |--------------------------------------------------------------------------
            */

            $discount =
                (float) (
                    $validated['discount'] ?? 0
                );

            /*
            | Discount invoice tidak boleh
            | melebihi subtotal.
            */

            $discount = min(
                $discount,
                $subtotal
            );

            $totalBeforeTax = max(
                0,
                $subtotal - $discount
            );

            /*
            |--------------------------------------------------------------------------
            | TAX
            |--------------------------------------------------------------------------
            */

            if ($explicitTaxProvided) {

                $tax =
                    (float) $validated['tax'];

            } else {

                $tax =
                    $totalBeforeTax
                    * ($defaultTaxRate / 100);
            }

            /*
            |--------------------------------------------------------------------------
            | TOTAL
            |--------------------------------------------------------------------------
            */

            $total =
                $totalBeforeTax + $tax;

            $invoice->update([

                'subtotal' =>
                    $subtotal,

                'discount' =>
                    $discount,

                'tax' =>
                    $tax,

                'total' =>
                    $total,
            ]);

            /*
            |--------------------------------------------------------------------------
            | RECURRING PAYMENT
            |--------------------------------------------------------------------------
            */

            if (
                $paymentType === 'recurring'
            ) {

                $startDate =
                    $validated[
                        'recurring_start_date'
                    ];

                $invoice->recurringPayment()->create([

                    'interval' =>
                        $validated[
                            'recurring_interval'
                        ],

                    'start_date' =>
                        $startDate,

                    'end_date' =>
                        $validated[
                            'recurring_end_date'
                        ] ?? null,

                    'next_payment_date' =>
                        $startDate,

                    'status' =>
                        'active',
                ]);
            }

            return $invoice;
        });

        /*
        |--------------------------------------------------------------------------
        | RESPONSE
        |--------------------------------------------------------------------------
        */

        return response()->json([

            'message' =>
                'Invoice created successfully.',

            'invoice' =>
                $invoice->load([
                    'customer',
                    'template',
                    'items.product',
                    'payments',
                    'recurringPayment',
                    'emailLogs',
                ]),

        ], 201);
    }

    /**
     * Menampilkan detail invoice.
     */
    public function show(
        Request $request,
        Invoice $invoice
    ): JsonResponse {

        $this->authorizeInvoice(
            $request,
            $invoice
        );

        return response()->json([

            'invoice' =>
                $invoice->load([
                    'customer',
                    'template',
                    'items.product',
                    'payments',
                    'recurringPayment',
                    'emailLogs',
                ]),

        ]);
    }

    /**
     * Invoice tidak dapat diedit setelah dibuat.
     *
     * Perubahan payment/status dilakukan melalui
     * payment gateway dan callback.
     */
    public function update(
        Request $request,
        Invoice $invoice
    ): JsonResponse {

        $this->authorizeInvoice(
            $request,
            $invoice
        );

        return response()->json([

            'message' =>
                'Invoice cannot be edited after it has been created.',

        ], 405);
    }

    /**
     * Menghapus invoice.
     */
    public function destroy(
        Request $request,
        Invoice $invoice
    ): JsonResponse {

        $this->authorizeInvoice(
            $request,
            $invoice
        );

        /*
        |--------------------------------------------------------------------------
        | Jangan hapus invoice yang sudah dibayar.
        |--------------------------------------------------------------------------
        */

        if (
            $invoice->payment_status === 'paid'
        ) {

            return response()->json([

                'message' =>
                    'Paid invoice cannot be deleted.',

            ], 422);
        }

        /*
        |--------------------------------------------------------------------------
        | Jangan hapus invoice jika sudah ada
        | payment settlement.
        |--------------------------------------------------------------------------
        */

        $hasSuccessfulPayment =
            $invoice->payments()
                ->whereIn(
                    'status',
                    [
                        'settlement',
                        'capture',
                    ]
                )
                ->exists();

        if ($hasSuccessfulPayment) {

            return response()->json([

                'message' =>
                    'Invoice with successful payment cannot be deleted.',

            ], 422);
        }

        /*
        |--------------------------------------------------------------------------
        | Hapus invoice
        |--------------------------------------------------------------------------
        */

        $invoice->delete();

        return response()->json([

            'message' =>
                'Invoice deleted successfully.',

        ]);
    }

    /**
     * Mengirim invoice melalui email kepada customer.
     */
    public function send(
        Request $request,
        Invoice $invoice
    ): JsonResponse {
        $this->authorizeInvoice(
            $request,
            $invoice
        );

        $invoice->loadMissing([
            'customer',
            'items.product',
            'payments',
            'user.companyProfile',
        ]);

        $customer = $invoice->customer;

        if (!$customer || empty(trim($customer->email ?? '')) || !filter_var($customer->email, FILTER_VALIDATE_EMAIL)) {
            return response()->json([
                'message' => 'Customer does not have a valid email address.',
            ], 422);
        }

        if ($invoice->status === 'cancelled') {
            return response()->json([
                'message' => 'Cancelled invoice cannot be sent.',
            ], 422);
        }

        $recipientEmail = trim($customer->email);
        $attemptedAt = now();

        try {
            Mail::to($recipientEmail)->send(new InvoiceMail($invoice));

            InvoiceEmailLog::create([
                'invoice_id' => $invoice->id,
                'recipient_email' => $recipientEmail,
                'status' => 'success',
                'attempted_at' => $attemptedAt,
                'sent_at' => now(),
                'error_category' => null,
            ]);

            // Hanya perbarui status menjadi 'sent' jika invoice berstatus 'draft' dan belum lunas
            if ($invoice->status === 'draft' && $invoice->payment_status !== 'paid') {
                $invoice->update([
                    'status' => 'sent',
                ]);
            }

            return response()->json([
                'message' => 'Invoice sent successfully.',
                'data' => [
                    'invoice_id' => $invoice->id,
                    'recipient' => $recipientEmail,
                    'status' => $invoice->fresh()->status,
                    'sent_at' => now()->toIso8601String(),
                ],
            ]);
        } catch (\Throwable $e) {
            $errorCategory = 'smtp_error';

            if ($e instanceof TransportExceptionInterface) {
                $msg = strtolower($e->getMessage());
                if (str_contains($msg, 'auth') || str_contains($msg, 'password') || str_contains($msg, 'credential')) {
                    $errorCategory = 'smtp_authentication_failed';
                } elseif (str_contains($msg, 'connect') || str_contains($msg, 'timeout') || str_contains($msg, 'timed out') || str_contains($msg, 'reach')) {
                    $errorCategory = 'smtp_connection_failed';
                } else {
                    $errorCategory = 'smtp_transport_error';
                }
            } else {
                $errorCategory = 'general_email_error';
            }

            InvoiceEmailLog::create([
                'invoice_id' => $invoice->id,
                'recipient_email' => $recipientEmail,
                'status' => 'failed',
                'attempted_at' => $attemptedAt,
                'sent_at' => null,
                'error_category' => $errorCategory,
            ]);

            report($e);

            return response()->json([
                'message' => 'Failed to send invoice email. Please check your email configuration.',
                'error_category' => $errorCategory,
            ], 500);
        }
    }

    /**
     * Memastikan invoice memang milik user
     * yang sedang login.
     */
    private function authorizeInvoice(
        Request $request,
        Invoice $invoice
    ): void {

        abort_unless(
            $invoice->user_id ===
            $request->user()->id,
            404
        );
    }
}