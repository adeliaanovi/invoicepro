import { useEffect, useMemo, useRef, useState } from "react";
import { exportInvoiceToPdf, generateInvoicePdfBlob } from "../../utils/invoicePdf";

import { useNavigate, useParams } from "react-router-dom";

import { createPortal } from "react-dom";
import { getInvoice, sendInvoiceViaGmail } from "../../api/invoices";
import { getGoogleMailStatus } from "../../api/googleMail";
import { getCompanyProfile, getCompanySignatureImage } from "../../api/company";
import { InvoiceTemplatePreview, TEMPLATES, DEFAULT_CONFIG as TEMPLATE_DEFAULT_CONFIG } from "../../components/invoice/TemplateStep";
import ToastNotification from "../../components/ToastNotification";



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


    const [companyProfile, setCompanyProfile] = useState(null);
    const [signatureBlobUrl, setSignatureBlobUrl] = useState(null);

    useEffect(() => {
        let isMounted = true;
        let createdBlobUrl = null;

        async function fetchCompanyBranding() {
            try {
                const res = await getCompanyProfile();
                if (!isMounted) return;
                const profile = res?.company_profile || null;
                setCompanyProfile(profile);

                if (profile?.signature_url) {
                    try {
                        createdBlobUrl = await getCompanySignatureImage();
                        if (isMounted && createdBlobUrl) {
                            setSignatureBlobUrl(createdBlobUrl);
                        }
                    } catch (sigErr) {
                        console.warn("Signature image could not be loaded:", sigErr);
                    }
                }
            } catch (err) {
                console.warn("Company profile could not be loaded:", err);
            }
        }

        fetchCompanyBranding();

        return () => {
            isMounted = false;
            if (createdBlobUrl) {
                URL.revokeObjectURL(createdBlobUrl);
            };
        };
    }, []);

    const [confirmSendOpen, setConfirmSendOpen] = useState(false);
    const [gmailStatus, setGmailStatus] = useState({ loading: false, connected: false, email: null, error: "" });

    useEffect(() => {
        if (!confirmSendOpen) return;
        let active = true;
        setGmailStatus({ loading: true, connected: false, email: null, error: "" });
        getGoogleMailStatus()
            .then((data) => {
                if (active) setGmailStatus({ loading: false, connected: data?.connected === true, email: data?.email || null, error: "" });
            })
            .catch(() => {
                if (active) setGmailStatus({ loading: false, connected: false, email: null, error: "Status Gmail tidak bisa dimuat. Coba buka ulang dialog." });
            });
        return () => { active = false; };
    }, [confirmSendOpen]);

    const [sending, setSending] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const invoicePdfRef = useRef(null);

    const [toast, setToast] = useState({
        open: false,
        type: "success",
        title: "",
        message: "",
    });

    const emailLogs = useMemo(() => {
        const logs = invoice?.email_logs || invoice?.emailLogs || [];
        return [...logs].sort(
            (a, b) =>
                new Date(b.attempted_at || b.created_at) -
                new Date(a.attempted_at || a.created_at)
        );
    }, [invoice]);

    const latestSentLog = useMemo(() => {
        return (
            emailLogs.find((l) => l.status === "success") ||
            emailLogs[0] ||
            null
        );
    }, [emailLogs]);

    async function handleDownloadPdf() {
        if (downloadingPdf || !invoice) return;

        if (!invoicePdfRef.current) {
            setToast({
                open: true,
                type: "error",
                title: "Gagal Mengunduh PDF",
                message: "Elemen preview invoice belum siap. Silakan tunggu beberapa saat.",
            });
            return;
        }

        try {
            setDownloadingPdf(true);
            await exportInvoiceToPdf(invoicePdfRef.current, invoice.invoice_number);
            setToast({
                open: true,
                type: "success",
                title: "PDF Berhasil Diunduh",
                message: `Invoice #${invoice.invoice_number || ""} berhasil diekspor sebagai dokumen PDF.`,
            });
        } catch (err) {
            console.error("Failed to download invoice PDF:", err);
            setToast({
                open: true,
                type: "error",
                title: "Gagal Mengunduh PDF",
                message:
                    err?.message ||
                    "Terjadi kesalahan saat memproses file PDF. Pastikan browser mendukung fitur ini.",
            });
        } finally {
            setDownloadingPdf(false);
        }
    }

    async function handleSendInvoice() {
        if (sending || !invoice || !gmailStatus.connected || !gmailStatus.email) return;

        const customerEmail = invoice.customer?.email?.trim();
        if (!customerEmail) {
            setToast({
                open: true,
                type: "error",
                title: "Email Tidak Tersedia",
                message:
                    "Customer ini belum memiliki alamat email. Silakan lengkapi email customer terlebih dahulu.",
            });
            setConfirmSendOpen(false);
            return;
        }

        try {
            setSending(true);
            if (!invoicePdfRef.current) throw new Error("Preview invoice belum siap untuk dijadikan PDF.");
            const pdfBlob = await generateInvoicePdfBlob(invoicePdfRef.current, invoice.invoice_number);
            if (!(pdfBlob instanceof Blob) || pdfBlob.size < 8 || pdfBlob.size > 10 * 1024 * 1024) {
                throw new Error("PDF tidak valid atau melebihi batas 10 MB.");
            }
            const response = await sendInvoiceViaGmail(invoice.id, pdfBlob, invoice.invoice_number);

            setConfirmSendOpen(false);
            setToast({
                open: true,
                type: "success",
                title: "Invoice Berhasil Dikirim",
                message:
                    response?.message ||
                    `Invoice #${invoice.invoice_number} telah berhasil dikirim ke ${customerEmail}.`,
            });

            await loadInvoice();
        } catch (err) {
            console.error("Failed to send invoice email:", err);
            const status = err?.response?.status;
            const backendMessage = err?.response?.data?.message;

            let errorMessage =
                "Gagal mengirim email invoice. Silakan coba lagi nanti.";

            if (status === 401) {
                errorMessage =
                    "Sesi login Anda telah berakhir. Silakan login kembali.";
            } else if (status === 403 || status === 404) {
                errorMessage =
                    "Invoice tidak ditemukan atau Anda tidak memiliki izin akses.";
            } else if (status === 422) {
                errorMessage =
                    backendMessage ||
                    "Data customer atau status invoice tidak valid untuk pengiriman email.";
            } else if (status === 409 || status === 413 || status === 502 || status === 500) {
                errorMessage = backendMessage || "Pengiriman Gmail gagal. Periksa koneksi Gmail dan coba lagi.";
            } else if (err?.message && !err?.response) {
                errorMessage = err.message;
            } else if (!err?.response) {
                errorMessage =
                    "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.";
            }

            setToast({
                open: true,
                type: "error",
                title: "Pengiriman Gagal",
                message: errorMessage,
            });
        } finally {
            setSending(false);
        }
    }



    useEffect(() => {

        loadInvoice();

    }, [id]);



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
                        onClick={handleDownloadPdf}
                        disabled={downloadingPdf || loading || !invoice}
                        title="Unduh invoice ini dalam format dokumen PDF"
                        className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold transition ${
                            downloadingPdf
                                ? "cursor-wait text-slate-400 opacity-80"
                                : "text-slate-700 shadow-sm hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98]"
                        }`}
                    >
                        {downloadingPdf ? (
                            <>
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
                                <span>Mendownload...</span>
                            </>
                        ) : (
                            <>
                                <DownloadIcon />
                                <span>Download PDF</span>
                            </>
                        )}
                    </button>



                    <button
                        type="button"
                        onClick={() => setConfirmSendOpen(true)}
                        disabled={invoice.status === "cancelled" || sending}
                        title={
                            invoice.status === "cancelled"
                                ? "Invoice yang dibatalkan tidak dapat dikirim"
                                : "Kirim invoice ini ke email customer"
                        }
                        className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
                            invoice.status === "cancelled"
                                ? "cursor-not-allowed bg-slate-200 text-slate-400 opacity-60"
                                : sending
                                ? "cursor-wait bg-slate-800 text-white opacity-80"
                                : "bg-slate-900 text-white shadow-sm hover:bg-slate-800 active:scale-[0.98]"
                        }`}
                    >
                        {sending ? (
                            <>
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                <span>Mengirim...</span>
                            </>
                        ) : (
                            <>
                                <SendIcon className="h-4 w-4" />
                                <span>
                                    {invoice.status === "draft"
                                        ? "Send Invoice"
                                        : "Resend Invoice"}
                                </span>
                            </>
                        )}
                    </button>

                </div>

            </div>



            {/* Main */}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">

                {/* Invoice Preview */}

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div ref={invoicePdfRef}>
                        <InvoicePreview
                        invoice={invoice}
                        config={config}
                        items={items}
                        subtotal={subtotal}
                        discount={discount}
                        tax={tax}
                        total={calculatedTotal}
                        currency={currency}
                        companyProfile={companyProfile}
                        signatureBlobUrl={signatureBlobUrl}
                    />
                    </div>
                </div>



                {/* Sidebar */}

                <div className="space-y-4">

                    <DetailCard title="Invoice Information">

                        <DetailItem

                            label="Invoice Number"

                            value={

                                invoice.invoice_number ||

                                "â€”"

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

                        {latestSentLog && (
                            <DetailItem
                                label="Last Sent"
                                value={formatDateTime(
                                    latestSentLog.sent_at ||
                                        latestSentLog.attempted_at
                                )}
                            />
                        )}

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

                    <DetailCard title="Email Delivery History">
                        {emailLogs.length === 0 ? (
                            <p className="text-xs text-slate-400">
                                Belum ada riwayat pengiriman email untuk invoice ini.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {emailLogs.map((log) => (
                                    <div
                                        key={log.id}
                                        className="rounded-xl border border-slate-100 bg-slate-50/75 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className="truncate font-medium text-slate-700 dark:text-slate-300"
                                                title={log.recipient_email}
                                            >
                                                {log.recipient_email}
                                            </span>
                                            <span
                                                className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                    log.status === "success"
                                                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                                                        : "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400"
                                                }`}
                                            >
                                                {log.status === "success"
                                                    ? "Terkirim"
                                                    : "Gagal"}
                                            </span>
                                        </div>
                                        <div className="mt-2 flex flex-col gap-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                            <span>
                                                Dicoba: {formatDateTime(log.attempted_at)}
                                            </span>
                                            {log.sent_at && (
                                                <span className="text-emerald-600 dark:text-emerald-400">
                                                    Sukses: {formatDateTime(log.sent_at)}
                                                </span>
                                            )}
                                            {log.error_category && (
                                                <span className="text-red-500 dark:text-red-400">
                                                    Info: {log.error_category.replace(/_/g, " ")}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </DetailCard>
                </div>
            </div>

            <SendInvoiceModal
                open={confirmSendOpen}
                invoice={invoice}
                loading={sending}
                gmailStatus={gmailStatus}
                onClose={() => {
                    if (!sending) setConfirmSendOpen(false);
                }}
                onConfirm={handleSendInvoice}
            />

            <ToastNotification
                open={toast.open}
                type={toast.type}
                title={toast.title}
                message={toast.message}
                onClose={() =>
                    setToast((prev) => ({
                        ...prev,
                        open: false,
                    }))
                }
            />
        </div>
    );

}





/* =========================================================

   INVOICE PREVIEW

\========================================================= */



function InvoicePreview({
    invoice,
    config,
    items,
    subtotal,
    discount,
    tax,
    total,
    currency,
    companyProfile,
    signatureBlobUrl,
}) {
    // Gunakan renderer yang sama dengan halaman Create Invoice agar desain
    // detail identik dengan template yang dipilih dan disimpan saat dibuat.
    const saved = config || {};
    const snapshot =
        (typeof invoice?.company_snapshot === "string"
            ? (() => {
                  try {
                      return JSON.parse(invoice.company_snapshot);
                  } catch {
                      return {};
                  }
              })()
            : invoice?.company_snapshot) || {};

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
        invoice_number: invoice.invoice_number || saved.invoice_number || "â€”",
        invoice_title: saved.invoice_title || "INVOICE",
        business_name: saved.business_name || snapshot.company_name || companyProfile?.company_name || invoice.business?.name || invoice.company?.name || "Your Business",
        business_address: saved.business_address || snapshot.address || companyProfile?.address || invoice.business?.address || invoice.company?.address || "",
        business_phone: saved.business_phone || snapshot.phone || companyProfile?.phone || invoice.business?.phone || invoice.company?.phone || "",
        business_email: saved.business_email || snapshot.email || companyProfile?.email || invoice.business?.email || invoice.company?.email || "",
        business_website: saved.business_website || snapshot.website || companyProfile?.website || invoice.business?.website || invoice.company?.website || "",
        logo_url: saved.logo_url || snapshot.logo_url || companyProfile?.logo_url || invoice.business?.logo || invoice.company?.logo || "",
        signature_url: saved.signature_url || signatureBlobUrl || "",
        signature_name: saved.signature_name || snapshot.bank_account_name || companyProfile?.bank_account_name || TEMPLATE_DEFAULT_CONFIG.signature_name,
        signature_position: saved.signature_position || TEMPLATE_DEFAULT_CONFIG.signature_position,
        customer_name: invoice.customer?.company_name || invoice.customer?.name || saved.customer_name || "â€”",
        customer_address: invoice.customer?.address || saved.customer_address || "",
        customer_email: invoice.customer?.email || saved.customer_email || "",
        issue_date: invoice.issue_date || saved.issue_date || "",
        due_date: invoice.due_date || saved.due_date || "",
        footer_text: saved.footer_text ?? companyProfile?.invoice_footer ?? TEMPLATE_DEFAULT_CONFIG.footer_text,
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
                .invoice-detail-template-isolated tr,
                .invoice-detail-template-isolated .invoice-item-row {
                    break-inside: avoid !important;
                    page-break-inside: avoid !important;
                }
            `}</style>
            <InvoiceTemplatePreview
                template={template}
                config={renderConfig}
                items={renderItems}
                customer={renderCustomer}
                subtotal={subtotal}
                discount={discount}
                tax={tax}
                total={total}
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

        return "â€”";

    }



    const date = new Date(value);



    if (Number.isNaN(date.getTime())) {

        return "â€”";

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
function formatDateTime(value) {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return date.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function SendIcon({ className = "w-4 h-4" }) {
    return (
        <svg
            className={className}
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="m22 2-7 20-4-9-9-4Z" />
            <path d="M22 2 11 13" />
        </svg>
    );
}

function SendInvoiceModal({
    open,
    invoice,
    loading,
    gmailStatus,
    onClose,
    onConfirm,
}) {
    if (!open || !invoice) return null;

    const customer = invoice.customer;
    const customerEmail = customer?.email?.trim();
    const hasEmail = Boolean(customerEmail);

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[4px]"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !loading) {
                    onClose?.();
                }
            }}
        >
            <div
                className="w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
                onMouseDown={(e) => e.stopPropagation()}
            >
                {/* Header with icon */}
                <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                        <SendIcon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                            Kirim Invoice via Email
                        </h2>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            PDF invoice akan dikirim melalui Gmail yang Anda hubungkan.
                        </p>
                    </div>
                </div>

                {/* Details Box */}
                <div className="mt-5 space-y-3 rounded-xl border border-slate-100 bg-slate-50/75 p-4 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">No. Invoice:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                            #{invoice.invoice_number}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Customer:</span>
                        <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                            {customer?.name || "-"}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Dari (Gmail):</span>
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {gmailStatus?.loading ? "Memeriksa koneksi..." : gmailStatus?.connected ? gmailStatus.email : "Belum terhubung"}
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Lampiran:</span>
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {`Invoice-${invoice.invoice_number || "invoice"}.pdf`}
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-slate-200/60 pt-2 dark:border-slate-700/60">
                        <span className="text-slate-500 dark:text-slate-400">Email Tujuan:</span>
                        {hasEmail ? (
                            <span className="truncate font-medium text-blue-600 dark:text-blue-400">
                                {customerEmail}
                            </span>
                        ) : (
                            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                                Belum ada email
                            </span>
                        )}
                    </div>
                </div>

                {!gmailStatus?.loading && !gmailStatus?.connected && (
                    <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                        {gmailStatus?.error || "Gmail belum terhubung. Buka Company Settings → Koneksi Gmail untuk menghubungkan akun sebelum mengirim."}
                    </p>
                )}
                {/* Warning if no email */}
                {!hasEmail ? (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-5 text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
                        <AlertIcon />
                        <div>
                            <strong>Email customer belum diisi.</strong>
                            <p className="mt-0.5">
                                Silakan lengkapi email customer pada menu <strong>Customers</strong> terlebih dahulu agar invoice dapat dikirimkan.
                            </p>
                        </div>
                    </div>
                ) : (
                    <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                        Pastikan email tujuan benar. Isi email memuat rincian tagihan dan lampiran PDF sesuai template invoice tersimpan.
                    </p>
                )}

                {/* Buttons */}
                <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                        Batal
                    </button>

                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={!hasEmail || loading || !gmailStatus?.connected || gmailStatus?.loading}
                        className="inline-flex h-10 min-w-[120px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? (
                            <>
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                <span>Mengirim...</span>
                            </>
                        ) : (
                            <>
                                <SendIcon className="h-4 w-4" />
                                <span>Kirim Sekarang</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
