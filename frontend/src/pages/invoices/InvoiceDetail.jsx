import { useEffect, useMemo, useState } from "react";

import { Link, useNavigate, useParams } from "react-router-dom";

import { getInvoice } from "../../api/invoices";
import { InvoiceTemplatePreview, TEMPLATES, DEFAULT_CONFIG as TEMPLATE_DEFAULT_CONFIG } from "../../components/invoice/TemplateStep";



const DEFAULT_CONFIG = {

    accent_color: "#2563eb",

    background_color: "#eff6ff",

    business_name: "Your Business",

    invoice_title: "INVOICE",

    footer_text: "Thank you for your business.",

    show_logo: true,

    show_footer: true,

    logo_url: "",

    text_color: "#0f172a",

};



export default function InvoiceDetail() {

    const { id } = useParams();

    const navigate = useNavigate();



    const [invoice, setInvoice] = useState(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");



    useEffect(() => {

        loadInvoice();

    }, [id]);



    async function loadInvoice() {

        try {

            setLoading(true);

            setError("");



            const data = await getInvoice(id);



            setInvoice(data?.invoice ?? data ?? null);

        } catch (error) {

            console.error("Failed to load invoice:", error);



            setError(

                error?.response?.data?.message ||

                    "Failed to load invoice."

            );

        } finally {

            setLoading(false);

        }

    }



    const config = useMemo(() => {

        let templateConfig = invoice?.template_config;



        if (typeof templateConfig === "string") {

            try {

                templateConfig = JSON.parse(templateConfig);

            } catch {

                templateConfig = {};

            }

        }



        return {

            ...DEFAULT_CONFIG,

            ...(templateConfig || {}),

        };

    }, [invoice]);



    if (loading) {

        return <InvoiceDetailLoading />;

    }



    if (error || !invoice) {

        return (

            <div className="space-y-6">

                <button

                    type="button"

                    onClick={() => navigate("/invoices")}

                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-900"

                >

                    <ArrowLeftIcon />

                    Back to Invoices

                </button>



                <div className="rounded-2xl border border-red-200 bg-white p-10 text-center">

                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-500">

                        <AlertIcon />

                    </div>



                    <h2 className="mt-4 text-lg font-bold text-slate-900">

                        Invoice not found

                    </h2>



                    <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">

                        {error ||

                            "The invoice you're looking for could not be found."}

                    </p>



                    <button

                        type="button"

                        onClick={() => navigate("/invoices")}

                        className="mt-6 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"

                    >

                        Back to Invoices

                    </button>

                </div>

            </div>

        );

    }



    const items = invoice.items ?? [];



    const subtotal = items.reduce(

        (total, item) =>

            total +

            Number(item.quantity || 0) *

                Number(

                    item.unit_price ??

                        item.price ??

                        0

                ),

        0

    );



    const discount = Number(invoice.discount || 0);

    const tax = Number(invoice.tax || 0);



    const calculatedTotal =

        invoice.total !== undefined &&

        invoice.total !== null

            ? Number(invoice.total)

            : subtotal - discount + tax;



    const currency = invoice.currency || "IDR";



    return (

        <div className="space-y-6">

            {/* Header */}

            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

                <div>

                    <button

                        type="button"

                        onClick={() => navigate("/invoices")}

                        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900"

                    >

                        <ArrowLeftIcon />

                        Back to Invoices

                    </button>



                    <p className="text-sm font-medium text-slate-500">

                        Invoice Detail

                    </p>



                    <div className="mt-1 flex flex-wrap items-center gap-3">

                        <h1 className="text-3xl font-bold tracking-tight text-slate-900">

                            {invoice.invoice_number ||

                                "Invoice"}

                        </h1>



                        <StatusBadge

                            status={invoice.status}

                        />

                    </div>



                    <p className="mt-2 text-sm text-slate-500">

                        Review invoice information and

                        billing details.

                    </p>

                </div>



                <div className="flex flex-wrap gap-3">

                    <button

                        type="button"

                        disabled

                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-400"

                    >

                        <DownloadIcon />

                        Download PDF

                    </button>



                    <button

                        type="button"

                        disabled

                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white opacity-50"

                    >

                        Send Invoice

                    </button>

                </div>

            </div>



            {/* Main */}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">

                {/* Invoice Preview */}

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                    <InvoicePreview

                        invoice={invoice}

                        config={config}

                        items={items}

                        subtotal={subtotal}

                        discount={discount}

                        tax={tax}

                        total={calculatedTotal}

                        currency={currency}

                    />

                </div>



                {/* Sidebar */}

                <div className="space-y-4">

                    <DetailCard title="Invoice Information">

                        <DetailItem

                            label="Invoice Number"

                            value={

                                invoice.invoice_number ||

                                "—"

                            }

                        />



                        <DetailItem

                            label="Issue Date"

                            value={formatDate(

                                invoice.issue_date

                            )}

                        />



                        <DetailItem

                            label="Due Date"

                            value={formatDate(

                                invoice.due_date

                            )}

                        />



                        <DetailItem

                            label="Currency"

                            value={currency}

                        />



                        <DetailItem

                            label="Status"

                            value={

                                <StatusBadge

                                    status={

                                        invoice.status

                                    }

                                />

                            }

                        />

                    </DetailCard>



                    <DetailCard title="Customer">

                        <div>

                            <p className="text-sm font-bold text-slate-900">

                                {invoice.customer?.name ||

                                    "No customer"}

                            </p>



                            {invoice.customer?.email && (

                                <p className="mt-1 text-sm text-slate-500">

                                    {

                                        invoice.customer

                                            .email

                                    }

                                </p>

                            )}



                            {invoice.customer?.phone && (

                                <p className="mt-1 text-sm text-slate-500">

                                    {

                                        invoice.customer

                                            .phone

                                    }

                                </p>

                            )}



                            {invoice.customer?.address && (

                                <p className="mt-3 text-sm leading-5 text-slate-500">

                                    {

                                        invoice.customer

                                            .address

                                    }

                                </p>

                            )}

                        </div>

                    </DetailCard>



                    <DetailCard title="Template">

                        <div className="flex items-center gap-3">

                            {config.logo_url ? (

                                <img

                                    src={config.logo_url}

                                    alt="Business logo"

                                    className="h-11 w-11 rounded-xl border border-slate-200 object-contain p-1"

                                />

                            ) : (

                                <div

                                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white"

                                    style={{

                                        backgroundColor:

                                            config.accent_color,

                                    }}

                                >

                                    <InvoiceIcon />

                                </div>

                            )}



                            <div className="min-w-0">

                                <p className="truncate text-sm font-bold text-slate-900">

                                    {config.style ||

                                        "Custom Template"}

                                </p>



                                <p className="mt-1 text-xs text-slate-400">

                                    {config.business_name}

                                </p>

                            </div>

                        </div>

                    </DetailCard>



                    {invoice.notes && (

                        <DetailCard title="Notes">

                            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600">

                                {invoice.notes}

                            </p>

                        </DetailCard>

                    )}



                    {invoice.terms && (

                        <DetailCard title="Terms">

                            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600">

                                {invoice.terms}

                            </p>

                        </DetailCard>

                    )}

                </div>

            </div>

        </div>

    );

}





/* =========================================================

   INVOICE PREVIEW

\========================================================= */



function InvoicePreview({ invoice, config, items, subtotal, discount, tax, total, currency }) {
    // Gunakan renderer yang sama dengan halaman Create Invoice agar desain
    // detail identik dengan template yang dipilih dan disimpan saat dibuat.
    const saved = config || {};
    const templateId = Number(saved.template_id ?? invoice.template_id ?? 1);
    const template = TEMPLATES.find((entry) => entry.id === templateId)
        || TEMPLATES.find((entry) => entry.type === saved.template_type)
        || TEMPLATES.find((entry) => entry.name === saved.template_name)
        || TEMPLATES[0];

    const renderConfig = {
        ...TEMPLATE_DEFAULT_CONFIG,
        ...saved,
        template_id: template.id,
        template_name: saved.template_name || template.name,
        template_type: saved.template_type || template.type,
        invoice_number: invoice.invoice_number || saved.invoice_number || "—",
        invoice_title: saved.invoice_title || "INVOICE",
        business_name: saved.business_name || invoice.business?.name || invoice.company?.name || "Your Business",
        business_address: saved.business_address || invoice.business?.address || invoice.company?.address || "",
        business_phone: saved.business_phone || invoice.business?.phone || invoice.company?.phone || "",
        business_email: saved.business_email || invoice.business?.email || invoice.company?.email || "",
        business_website: saved.business_website || invoice.business?.website || invoice.company?.website || "",
        logo_url: saved.logo_url || invoice.business?.logo || invoice.company?.logo || "",
        customer_name: invoice.customer?.company_name || invoice.customer?.name || saved.customer_name || "—",
        customer_address: invoice.customer?.address || saved.customer_address || "",
        customer_email: invoice.customer?.email || saved.customer_email || "",
        issue_date: invoice.issue_date || saved.issue_date || "",
        due_date: invoice.due_date || saved.due_date || "",
        footer_text: saved.footer_text ?? TEMPLATE_DEFAULT_CONFIG.footer_text,
    };

    const renderItems = (items || []).map((item) => ({
        ...item,
        name: item.product_name || item.product?.name || item.name || item.description || "Item",
        description: item.description || "",
        quantity: Number(item.quantity || 0),
        price: Number(item.unit_price ?? item.price ?? 0),
        amount: Number(item.quantity || 0) * Number(item.unit_price ?? item.price ?? 0),
    }));

    const renderCustomer = invoice.customer || {
        name: renderConfig.customer_name,
        company_name: renderConfig.customer_name,
        address: renderConfig.customer_address,
        email: renderConfig.customer_email,
    };

    return (
        <section
            className="invoice-detail-template-isolated"
            style={{ colorScheme: "light", isolation: "isolate", background: "#ffffff", color: renderConfig.text_color || "#26364D" }}
        >
            <style>{`
                .invoice-detail-template-isolated { color-scheme: light !important; background: #fff !important; }
                .invoice-detail-template-isolated, .invoice-detail-template-isolated * { box-sizing: border-box; }
                .invoice-detail-template-isolated img { color-scheme: light; }
            `}</style>
            <InvoiceTemplatePreview
                template={template}
                config={renderConfig}
                items={renderItems}
                customer={renderCustomer}
            />
        </section>
    );
}


/* =========================================================

   COMPONENTS

\========================================================= */



function DetailCard({ title, children }) {

    return (

        <div className="rounded-2xl border border-slate-200 bg-white p-5">

            <h3 className="text-sm font-bold text-slate-900">

                {title}

            </h3>



            <div className="mt-4 space-y-4">

                {children}

            </div>

        </div>

    );

}



function DetailItem({ label, value }) {

    return (

        <div>

            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">

                {label}

            </p>



            <div className="mt-1 text-sm font-semibold text-slate-700">

                {value}

            </div>

        </div>

    );

}



function InvoiceDate({ label, value }) {

    return (

        <div className="mb-3">

            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">

                {label}

            </p>



            <p className="mt-1 text-sm font-semibold text-slate-700">

                {value}

            </p>

        </div>

    );

}



function TotalRow({ label, value }) {

    return (

        <div className="flex items-center justify-between gap-4">

            <span className="text-sm text-slate-500">

                {label}

            </span>



            <span className="text-sm font-semibold text-slate-700">

                {value}

            </span>

        </div>

    );

}



function StatusBadge({ status }) {

    const normalizedStatus =

        status?.toLowerCase() || "draft";



    const styles = {

        paid: "bg-emerald-50 text-emerald-700",

        sent: "bg-blue-50 text-blue-700",

        draft: "bg-slate-100 text-slate-600",

        overdue: "bg-red-50 text-red-700",

        cancelled: "bg-slate-100 text-slate-500",

    };



    const labels = {

        paid: "Paid",

        sent: "Sent",

        draft: "Draft",

        overdue: "Overdue",

        cancelled: "Cancelled",

    };



    return (

        <span

            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${

                styles[normalizedStatus] ||

                styles.draft

            }`}

        >

            {labels[normalizedStatus] ||

                normalizedStatus}

        </span>

    );

}





/* =========================================================

   LOADING

\========================================================= */



function InvoiceDetailLoading() {

    return (

        <div className="space-y-6">

            <div className="space-y-3">

                <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />

                <div className="h-9 w-64 animate-pulse rounded-lg bg-slate-200" />

                <div className="h-4 w-80 max-w-full animate-pulse rounded bg-slate-200" />

            </div>



            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">

                <div className="h-[700px] animate-pulse rounded-2xl border border-slate-200 bg-white" />



                <div className="space-y-4">

                    <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />

                    <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />

                    <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />

                </div>

            </div>

        </div>

    );

}





/* =========================================================

   HELPERS

\========================================================= */



function formatCurrency(value, currency = "IDR") {

    try {

        return new Intl.NumberFormat("id-ID", {

            style: "currency",

            currency,

            maximumFractionDigits: 0,

        }).format(Number(value || 0));

    } catch {

        return `${currency} ${Number(

            value || 0

        ).toLocaleString("id-ID")}`;

    }

}



function formatDate(value) {

    if (!value) {

        return "—";

    }



    const date = new Date(value);



    if (Number.isNaN(date.getTime())) {

        return "—";

    }



    return date.toLocaleDateString("id-ID", {

        day: "2-digit",

        month: "short",

        year: "numeric",

    });

}





/* =========================================================

   ICONS

\========================================================= */



function ArrowLeftIcon() {

    return (

        <svg

            width="17"

            height="17"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="2"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M19 12H5" />

            <path d="m12 19-7-7 7-7" />

        </svg>

    );

}



function InvoiceIcon() {

    return (

        <svg

            width="18"

            height="18"

            viewBox="0 0 24 24"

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



function DownloadIcon() {

    return (

        <svg

            width="16"

            height="16"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M12 3v12" />

            <path d="m7 10 5 5 5-5" />

            <path d="M5 21h14" />

        </svg>

    );

}



function AlertIcon() {

    return (

        <svg

            width="20"

            height="20"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M12 9v4" />

            <path d="M12 17h.01" />

            <path d="M10.3 3.8 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z" />

        </svg>

    );

}