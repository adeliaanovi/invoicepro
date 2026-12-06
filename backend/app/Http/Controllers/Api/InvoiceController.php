<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\Template;
use App\Services\PlanLimitService;
use App\Services\InvoicePaymentLinkService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Mail\InvoiceMail;
use App\Models\InvoiceEmailLog;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use App\Services\InvoiceTaxService;

class InvoiceController extends Controller
{
    /**
     * Menampilkan semua invoice milik user yang sedang login.
     */
    public function index(Request $request): JsonResponse
    {
        $query = $request->user()
            ->invoices()
            ->with([
                'customer',
                'template',
                'items.product',
                'payments',
                'recurringPayment',
                'taxes',
'items.taxes',
            ]);

        if ($request->filled('status') && $request->input('status') !== 'all') {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('payment_status') && $request->input('payment_status') !== 'all') {
            $query->where('payment_status', $request->input('payment_status'));
        }

        $invoices = $query->latest()->get();

        return response()->json([
            'invoices' => $invoices,
        ]);
    }

    /**
     * Membuat invoice baru beserta items.
     */
    public function store(
    Request $request,
    PlanLimitService $planLimitService,
    InvoiceTaxService $invoiceTaxService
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

            'auto_reminder' => [
                'nullable',
                'boolean',
            ],

            'automatic_payment_reminder' => [
                'nullable',
                'boolean',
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
'taxes' => [
    'nullable',
    'array',
],

'taxes.*.tax_type_id' => [
    'required',
    'integer',
    'min:1',
],

'taxes.*.price_mode' => [
    'required',
    'in:inclusive,exclusive',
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
'items.*.taxes' => [
    'nullable',
    'array',
],
'items.*.taxes.*.tax_type_id' => [
    'required',
    'integer',
],
'items.*.taxes.*.price_mode' => [
    'required',
    'in:inclusive,exclusive',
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
| RECURRING INVOICE ACCESS — PRO ONLY
|--------------------------------------------------------------------------
*/

if (($validated['payment_type'] ?? 'one_time') === 'recurring') {

    $subscription = $planLimitService
        ->getActiveSubscription($user);

    if (
        !$subscription ||
        !$subscription->plan ||
        $subscription->plan->slug !== 'pro'
    ) {
        return response()->json([
            'message' => 'Recurring invoices are only available on the Pro plan.',
            'plan' => $subscription?->plan?->name ?? 'None',
            'feature' => 'recurring_invoice',
        ], 403);
    }
}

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
    $companyProfile,
    $request,
    $invoiceTaxService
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

                'auto_reminder' =>
                    $request->has('auto_reminder')
                        ? $request->boolean('auto_reminder')
                        : ($request->has('automatic_payment_reminder')
                            ? $request->boolean('automatic_payment_reminder')
                            : true),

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
            $itemSelections = [];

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

                $createdItem = $invoice->items()->create([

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
                $itemSelections[$createdItem->id] =
                    $itemData['taxes'] ?? [];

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

                        /*
            |--------------------------------------------------------------------------
            | TAX SELECTION
            |--------------------------------------------------------------------------
            */

            $invoiceTaxSelections =
                $validated['taxes'] ?? [];

            $hasItemTaxSelections = false;

            foreach ($itemSelections as $selections) {
                if (!empty($selections)) {
                    $hasItemTaxSelections = true;
                    break;
                }
            }

            $hasNewTaxSelections =
                !empty($invoiceTaxSelections)
                || $hasItemTaxSelections;

            /*
            |--------------------------------------------------------------------------
            | NEW TAX CALCULATION
            |--------------------------------------------------------------------------
            */

            if ($hasNewTaxSelections) {

                $invoiceTaxService->sync(
                    $invoice,
                    $invoiceTaxSelections,
                    $itemSelections
                );

            } else {

                /*
                |--------------------------------------------------------------------------
                | LEGACY TAX FALLBACK
                |--------------------------------------------------------------------------
                */

                $totalBeforeTax = max(
                    0,
                    $subtotal - $discount
                );

                if ($explicitTaxProvided) {

                    $tax = (float) $validated['tax'];

                } else {

                    $tax =
                        $totalBeforeTax
                        * ($defaultTaxRate / 100);
                }

                $total = $totalBeforeTax + $tax;

                $invoice->update([
                    'subtotal' => $subtotal,
                    'discount' => $discount,
                    'tax' => $tax,
                    'total' => $total,
                ]);
            }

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
                    'taxes',
'items.taxes',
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
                    'taxes',
'items.taxes',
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
    Invoice $invoice,
    PlanLimitService $planLimitService,
    InvoiceTaxService $invoiceTaxService
): JsonResponse {
        $this->authorizeInvoice(
            $request,
            $invoice
        );

        $validated = $request->validate([
            'taxes' => ['sometimes', 'array'],
'taxes.*.tax_type_id' => [
    'required',
    'integer',
    'min:1',
],
'taxes.*.price_mode' => [
    'required',
    'in:inclusive,exclusive',
],

'items.*.taxes' => ['nullable', 'array'],
'items.*.taxes.*.tax_type_id' => [
    'required',
    'integer',
    'min:1',
],
'items.*.taxes.*.price_mode' => [
    'required',
    'in:inclusive,exclusive',
],
            'due_date' => [
                'nullable',
                'date',
            ],
            'auto_reminder' => [
                'nullable',
                'boolean',
            ],
            'automatic_payment_reminder' => [
                'nullable',
                'boolean',
            ],
            'notes' => [
                'nullable',
                'string',
            ],
            'terms' => [
                'nullable',
                'string',
            ],
            'status' => [
    'nullable',
    'string',
    'in:draft,sent,overdue,cancelled',
],
            'discount' => [
                'nullable',
                'numeric',
                'min:0',
            ],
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
            'template_id' => [
                'nullable',
                'integer',
                'exists:templates,id',
            ],
            'template_config' => [
                'nullable',
                'array',
            ],
            'items' => [
                'nullable',
                'array',
            ],
            'items.*.product_id' => [
                'nullable',
                'integer',
            ],
            'items.*.product_name' => [
                'required_with:items',
                'string',
                'max:255',
            ],
            'items.*.description' => [
                'nullable',
                'string',
            ],
            'items.*.quantity' => [
                'required_with:items',
                'numeric',
                'gt:0',
            ],
            'items.*.unit' => [
                'nullable',
                'string',
                'max:255',
            ],
            'items.*.unit_price' => [
                'required_with:items',
                'numeric',
                'min:0',
            ],
        ]);

        $updates = [];

        if ($request->has('due_date')) {
            $updates['due_date'] = $validated['due_date'];
        }

        if ($request->has('auto_reminder')) {
            $updates['auto_reminder'] = $request->boolean('auto_reminder');
        } elseif ($request->has('automatic_payment_reminder')) {
            $updates['auto_reminder'] = $request->boolean('automatic_payment_reminder');
        }

        if ($request->has('notes')) {
            $updates['notes'] = $validated['notes'];
        }
        if ($request->has('terms')) {
            $updates['terms'] = $validated['terms'];
        }
        if ($request->has('status')) {
            $updates['status'] = $validated['status'];
        }
        if ($request->has('discount')) {
            $updates['discount'] = $validated['discount'];
        }
        if ($request->has('tax')) {
            $updates['tax'] = $validated['tax'];
        }
        if ($request->has('currency')) {
            $updates['currency'] = $validated['currency'];
        }
        if ($request->has('template_id')) {
            if (!empty($validated['template_id'])) {
                $template = Template::where('id', $validated['template_id'])
                    ->where(function ($query) {
                        $query->where('is_active', true)
                            ->orWhereNull('is_active');
                    })
                    ->first();

                if (!$template) {
                    throw ValidationException::withMessages([
                        'template_id' => [
                            'The selected template is not available.',
                        ],
                    ]);
                }

                if ($template->is_premium) {
                    $subscription = $planLimitService
                        ->getActiveSubscription($request->user());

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

                $updates['template_id'] = $validated['template_id'];
            } else {
                $updates['template_id'] = null;
            }
        }
        if ($request->has('template_config')) {
            $updates['template_config'] = $validated['template_config'];
        }


DB::transaction(function () use (
    $invoice,
    $request,
    &$updates,
    $invoiceTaxService,
    $validated
) {
    // Kunci invoice agar proses edit tidak bertabrakan
    // dengan pembuatan atau persetujuan pembayaran.
    $lockedInvoice = Invoice::whereKey($invoice->id)
        ->lockForUpdate()
        ->firstOrFail();

    // Periksa transaksi Midtrans yang masih pending.
    $hasPendingPayment = $lockedInvoice->payments()
        ->where('status', 'pending')
        ->exists();

    // Periksa bukti transfer yang menunggu verifikasi.
    $hasPendingProof = $lockedInvoice->paymentProofs()
        ->where('status', 'pending_review')
        ->exists();

    // Periksa pembayaran yang sudah berhasil.
    $hasSuccessfulPayment = $lockedInvoice->payments()
        ->whereIn('status', ['settlement', 'capture'])
        ->exists();

    if (
        $hasPendingPayment ||
        $hasPendingProof ||
        $hasSuccessfulPayment
    ) {
        throw ValidationException::withMessages([
            'invoice' => [
                'Invoice tidak dapat diedit karena memiliki pembayaran aktif, bukti transfer yang menunggu verifikasi, atau pembayaran yang sudah berhasil.',
            ],
        ]);
    }

    $itemSelections = [];
    $hasItemTaxSelections = false;

    // Perbarui item jika dikirim oleh frontend.
    if (
        $request->has('items') &&
        is_array($request->input('items'))
    ) {
        $subtotal = 0;
        $itemsData = [];
        $itemTaxSelectionsByIndex = [];

        foreach ($validated['items'] ?? [] as $index => $item) {
            $qty = (float) ($item['quantity'] ?? 1);
            $unitPrice = (float) ($item['unit_price'] ?? 0);

            $itemTotal = round($qty * $unitPrice, 2);

            $itemDiscount = min(
                (float) ($item['discount'] ?? 0),
                $itemTotal
            );

            $itemSubtotal = round(
                max(0, $itemTotal - $itemDiscount),
                2
            );

            $subtotal += $itemSubtotal;

            $itemsData[] = [
                'product_id' => $item['product_id'] ?? null,
                'product_name' => $item['product_name'] ?? 'Item',
                'description' => $item['description'] ?? null,
                'quantity' => $qty,
                'unit' => $item['unit'] ?? 'unit',
                'unit_price' => $unitPrice,
                'discount' => $itemDiscount,
                'subtotal' => $itemSubtotal,
            ];

            $itemTaxSelections = $item['taxes'] ?? [];

            $itemTaxSelectionsByIndex[$index] = $itemTaxSelections;

            if (!empty($itemTaxSelections)) {
                $hasItemTaxSelections = true;
            }
        }

        // Hitung nilai awal sebelum kalkulasi pajak.
        $discount = (float) (
            $updates['discount'] ?? $lockedInvoice->discount ?? 0
        );

        $tax = (float) (
            $updates['tax'] ?? $lockedInvoice->tax ?? 0
        );

        $total = max(0, $subtotal - min($discount, $subtotal) + $tax);

        $updates['subtotal'] = $subtotal;
        $updates['total'] = $total;

        // Hapus item lama. Snapshot pajak item ikut terhapus
        // melalui foreign key cascadeOnDelete().
        $lockedInvoice->items()->delete();

        // Buat item baru dan hubungkan pilihan pajak
        // dengan ID item yang baru dibuat.
        $createdItems = $lockedInvoice->items()->createMany($itemsData);

        foreach ($createdItems as $index => $createdItem) {
            $itemSelections[$createdItem->id] =
                $itemTaxSelectionsByIndex[$index] ?? [];
        }
    }

    // Simpan perubahan invoice terlebih dahulu agar
    // InvoiceTaxService membaca diskon dan subtotal terbaru.
    if (!empty($updates)) {
        $lockedInvoice->update($updates);
    }

    // Periksa apakah invoice sebelumnya memiliki snapshot pajak.
    $hasExistingTaxSnapshots =
        $lockedInvoice->taxes()->exists() ||
        $lockedInvoice->items()->whereHas('taxes')->exists();

    $invoiceTaxSelections = $validated['taxes'] ?? [];

    // Jalankan kalkulasi pajak jika:
    // 1. Ada pilihan pajak invoice baru.
    // 2. Ada pilihan pajak item baru.
    // 3. Snapshot pajak lama ada dan payload mengirim pilihan pajak.
    $hasTaxSelectionPayload =
        $request->has('taxes') ||
        $request->has('items');

    $shouldSyncTaxes =
        !empty($invoiceTaxSelections) ||
        $hasItemTaxSelections ||
        (
            $hasExistingTaxSnapshots &&
            $hasTaxSelectionPayload
        );

    if ($shouldSyncTaxes) {
        $invoiceTaxService->sync(
            $lockedInvoice,
            $invoiceTaxSelections,
            $itemSelections
        );
    }
});

        return response()->json([
            'message' => 'Invoice updated successfully.',
            'invoice' => $invoice->fresh()->load([
                'customer',
                'template',
                'items.product',
                'payments',
                'recurringPayment',
                'taxes',
'items.taxes',
            ]),
        ]);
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
        Invoice $invoice,
        InvoicePaymentLinkService $paymentLinks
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

            // Perbarui Document Status ke 'sent' hanya jika masih 'draft'.
            // Payment Status tidak mempengaruhi Document Status.
            if ($invoice->status === 'draft') {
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

    /**
     * Ekspor daftar invoice ke file CSV.
     * Fitur eksklusif paket Pro.
     */
    public function export(
        Request $request,
        PlanLimitService $planLimitService
    ) {
        $user = $request->user();

        if (!$user->isAdmin()) {
            $subscription = $planLimitService->getActiveSubscription($user);
            $isPro = false;
            if ($subscription && $subscription->plan) {
                $features = $subscription->plan->features;
                if (is_string($features)) {
                    $features = json_decode($features, true) ?? [];
                }
                $isPro = is_array($features)
                    && (($features['import_export'] ?? false) === true
                        || ($features['all_templates'] ?? false) === true
                        || in_array('all', $features, true)
                        || $subscription->plan->slug === 'pro');
            }

            if (!$isPro) {
                return response()->json([
                    'message' => 'Ekspor data invoice ke CSV hanya tersedia untuk pengguna paket Pro.',
                    'feature' => 'import_export',
                ], 403);
            }
        }

        $invoices = $user->invoices()
            ->with('customer')
            ->latest()
            ->get();

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="invoices-' . date('Y-m-d') . '.csv"',
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        $callback = function () use ($invoices) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF) . chr(0xBB) . chr(0xBF));
            fputcsv($handle, [
                'Invoice Number',
                'Customer Name',
                'Customer Email',
                'Issue Date',
                'Due Date',
                'Currency',
                'Total',
                'Amount Paid',
                'Payment Status',
                'Document Status',
            ]);

            foreach ($invoices as $inv) {
                fputcsv($handle, [
                    $inv->invoice_number,
                    $inv->customer?->name ?: $inv->customer?->company_name ?: '-',
                    $inv->customer?->email ?: '-',
                    $inv->issue_date,
                    $inv->due_date ?: '-',
                    $inv->currency ?: 'IDR',
                    (float) $inv->total,
                    (float) ($inv->amount_paid ?? 0),
                    $inv->payment_status ?: 'unpaid',
                    $inv->status ?: 'draft',
                ]);
            }

            fclose($handle);
        };

        return response()->stream($callback, 200, $headers);
    }
}
