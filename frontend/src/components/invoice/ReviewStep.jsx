import { useMemo } from "react";
import { calculateInvoiceTaxes } from "../../utils/invoiceTaxCalculation";
import {
    InvoiceTemplatePreview,
    findTemplate,
    buildTemplateConfig,
} from "./TemplateStep";

export default function ReviewStep({
    form,
    customers = [],
    taxTypes = [],
    onEditTemplate,
}) {
    const selectedCustomer = useMemo(() => {
        return (
            customers.find(
                (customer) =>
                    String(customer.id) === String(form?.customer_id)
            ) || null
        );
    }, [customers, form?.customer_id]);

    const selectedTemplate = useMemo(() => {
    let templateConfig = form?.template_config;

    if (typeof templateConfig === "string") {
        try {
            templateConfig = JSON.parse(templateConfig);
        } catch {
            templateConfig = {};
        }
    }

    return findTemplate(
        templateConfig?.template_id ??
        form?.template_id ??
        templateConfig?.template_type ??
        templateConfig?.template_name ??
        1
    );
}, [form?.template_config, form?.template_id]);

    const reviewConfig = useMemo(() => {
        let templateConfig = form?.template_config;
        if (typeof templateConfig === "string") {
            try {
                templateConfig = JSON.parse(templateConfig);
            } catch {
                templateConfig = {};
            }
        }

        const base = buildTemplateConfig(
            selectedTemplate,
            templateConfig,
            form?.company_profile
        );

        return {
            ...base,
            invoice_number: form?.invoice_number || "DRAFT",
            issue_date: form?.issue_date || "",
            due_date: form?.due_date || "",
            notes: form?.notes || base.notes,
            customer_name:
                selectedCustomer?.company_name ||
                selectedCustomer?.name ||
                form?.customer_name ||
                "Belum memilih customer",
            customer_address:
                selectedCustomer?.address ||
                form?.customer_address ||
                "",
            customer_email:
                selectedCustomer?.email ||
                form?.customer_email ||
                "",
            customer_phone:
                selectedCustomer?.phone ||
                form?.customer_phone ||
                "",
        };
    }, [form, selectedTemplate, selectedCustomer]);

    const items = useMemo(() => {
        return (form?.items || []).map((item) => ({
            ...item,
            name:
                item.product_name ||
                item.product?.name ||
                item.name ||
                item.description ||
                "Item",
            description: item.description || "",
            quantity: Number(item.quantity || 0),
            price: Number(item.unit_price ?? item.price ?? 0),
            amount:
                Number(item.quantity || 0) *
                Number(item.unit_price ?? item.price ?? 0),
        }));
    }, [form?.items]);

    const renderCustomer = useMemo(() => {
        if (selectedCustomer) return selectedCustomer;
        return {
            name: reviewConfig.customer_name,
            company_name: reviewConfig.customer_name,
            address: reviewConfig.customer_address,
            email: reviewConfig.customer_email,
            phone: reviewConfig.customer_phone,
        };
    }, [selectedCustomer, reviewConfig]);

const taxCalculation = useMemo(
    () =>
        calculateInvoiceTaxes({
            items,
            taxTypes,
            invoiceTaxes: form?.taxes || [],
            discount: form?.discount || 0,
            issueDate: form?.issue_date || "",
        }),
    [
        items,
        taxTypes,
        form?.taxes,
        form?.discount,
        form?.issue_date,
    ]
);
const {
    subtotal,
    discount,
    tax,
    netTaxAdjustment,
    total,
    taxBreakdown,
} = taxCalculation;

    const currency = form?.currency || "IDR";
    const invoiceNumber = form?.invoice_number || "DRAFT";
    const customerName =
        selectedCustomer?.company_name ||
        selectedCustomer?.name ||
        form?.customer_name ||
        "Belum memilih customer";

    const paymentType = form?.payment_type || "one_time";
    const recurringInterval = form?.recurring_interval || "monthly";

    return (
        <div className="space-y-5">
            {/* HEADER */}
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900">
                        Review Invoice
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Periksa kembali detail invoice sebelum disimpan atau dikirim.
                    </p>
                </div>

                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    <span className="text-[10px] font-semibold text-amber-700">
                        Draft
                    </span>
                </div>
            </div>

            {/* MAIN */}
            <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_285px]">
                {/* PREVIEW */}
                <section className="min-w-0">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">
                                Invoice Preview
                            </h3>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                                Tampilan akhir invoice.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={onEditTemplate}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                            Edit Template
                        </button>
                    </div>

                    <div className="overflow-auto rounded-2xl border border-slate-200 bg-[#F4F5F7] p-4">
                        <div className="mx-auto w-full max-w-[794px]">
                            <section
                                className="invoice-detail-template-isolated"
                                style={{
                                    colorScheme: "light",
                                    isolation: "isolate",
                                    background: "#ffffff",
                                    color: reviewConfig.text_color || "#26364D",
                                }}
                            >
                                <style>{`
                                    .invoice-detail-template-isolated { color-scheme: light !important; background: #fff !important; }
                                    .invoice-detail-template-isolated, .invoice-detail-template-isolated * { box-sizing: border-box; }
                                    .invoice-detail-template-isolated img { color-scheme: light; }
                                    .invoice-detail-template-isolated tr,
                                    .invoice-detail-template-isolated .invoice-item-row {
                                        break-inside: avoid !important;
                                        page-break-inside: avoid !important;
                                    }
                                `}</style>
                                <InvoiceTemplatePreview
    template={selectedTemplate}
    config={reviewConfig}
    items={items}
    customer={renderCustomer}
    subtotal={subtotal}
    discount={discount}
    tax={netTaxAdjustment}
    total={total}
    taxBreakdown={taxBreakdown}
/>
                            </section>
                        </div>
                    </div>
                </section>

                {/* SUMMARY */}
                <aside className="min-w-0 space-y-4">
                    <ReviewCard title="Invoice">
                        <SummaryRow label="Nomor" value={invoiceNumber} />
                        <SummaryRow label="Customer" value={customerName} />
                        <SummaryRow label="Tanggal" value={formatDate(form?.issue_date)} />
                        <SummaryRow label="Jatuh tempo" value={formatDate(form?.due_date)} />
                        <SummaryRow
                            label="Auto Reminder"
                            value={(form?.auto_reminder ?? true) ? "Aktif (ON)" : "Nonaktif (OFF)"}
                        />
                        <SummaryRow
                            label="Item"
                            value={`${items.length} ${items.length === 1 ? "item" : "items"}`}
                        />
                    </ReviewCard>

                    <ReviewCard title="Template">
                        <div className="flex items-center gap-3">
                            {reviewConfig.show_logo && reviewConfig.logo_url ? (
                                <img
                                    src={reviewConfig.logo_url}
                                    alt="Logo"
                                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                                />
                            ) : (
                                <div
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                                    style={{
                                        backgroundColor:
                                            reviewConfig.header_color || selectedTemplate.primary,
                                    }}
                                >
                                    <InvoiceIcon />
                                </div>
                            )}

                            <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-800">
                                    {selectedTemplate.name}
                                </p>
                                <p className="mt-0.5 truncate text-[10px] text-slate-400">
                                    {reviewConfig.business_name || "InvoicePro"}
                                </p>
                            </div>
                        </div>
                    </ReviewCard>

                    <ReviewCard title="Payment">
                        <SummaryRow label="Tipe" value={capitalize(paymentType)} />
                        <SummaryRow label="Status" value="Draft" />
                        {paymentType === "recurring" && (
                            <SummaryRow
                                label="Interval"
                                value={capitalize(recurringInterval)}
                            />
                        )}
                    </ReviewCard>

                    <ReviewCard title="Total">
                        <div className="space-y-1.5">
                            <AmountRow
                                label="Subtotal"
                                value={formatCurrency(subtotal, currency)}
                            />
                            {discount > 0 && (
                                <div className="flex items-center justify-between gap-4">
                                    <span className="text-[10px] text-slate-400">Diskon</span>
                                    <span className="text-[10px] font-semibold text-rose-600">
                                        -{formatCurrency(discount, currency)}
                                    </span>
                                </div>
                            )}
                           {taxBreakdown.map((entry) => {
    let value;

    if (entry.adjustment < 0) {
        value = `-${formatCurrency(
            Math.abs(entry.adjustment),
            currency
        )}`;
    } else if (entry.adjustment > 0) {
        value = `+${formatCurrency(
            entry.adjustment,
            currency
        )}`;
    } else {
        value = `${formatCurrency(
            entry.taxAmount,
            currency
        )} (termasuk harga)`;
    }

    return (
        <AmountRow
            key={entry.id}
            label={`${entry.name} (${entry.rate}%) · ${entry.scope}`}
            value={value}
        />
    );
})}
                            <div className="my-2 border-t border-slate-100" />
                            <div className="flex items-center justify-between gap-4">
                                <span className="text-xs font-bold text-slate-900">Total</span>
                                <span className="text-sm font-black text-slate-900">
                                    {formatCurrency(total, currency)}
                                </span>
                            </div>
                        </div>
                    </ReviewCard>
                </aside>
            </div>
        </div>
    );
}

function ReviewCard({ title, children }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
            {title && (
                <h3 className="mb-3 text-xs font-bold text-slate-900">{title}</h3>
            )}
            {children}
        </div>
    );
}

function SummaryRow({ label, value }) {
    return (
        <div className="flex items-center justify-between gap-4 py-1">
            <span className="shrink-0 text-[10px] text-slate-400">{label}</span>
            <span className="max-w-[165px] truncate text-right text-[10px] font-semibold text-slate-700">
                {value || "�"}
            </span>
        </div>
    );
}

function AmountRow({ label, value }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <span className="text-[10px] text-slate-400">{label}</span>
            <span className="text-[10px] font-semibold text-slate-700">{value}</span>
        </div>
    );
}

function InvoiceIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M6 3h12v18H6z" />
            <path d="M9 7h6" />
            <path d="M9 11h6" />
            <path d="M9 15h4" />
        </svg>
    );
}

function capitalize(value) {
    if (!value) return "�";
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatCurrency(value, currency = "IDR") {
    try {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency,
            maximumFractionDigits: 0,
        }).format(Number(value || 0));
    } catch {
        return `${currency} ${Number(value || 0).toLocaleString("id-ID")}`;
    }
}

function formatDate(value) {
    if (!value) return "�";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "�";
    return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}
