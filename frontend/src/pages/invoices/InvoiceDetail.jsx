import { useEffect, useMemo, useRef, useState } from "react";
import { exportInvoiceToPdf, generateInvoicePdfBlob } from "../../utils/invoicePdf";

import { Link, useNavigate, useParams } from "react-router-dom";

import { createPortal } from "react-dom";
import { getInvoice, sendInvoiceViaGmail, getInvoicePayments } from "../../api/invoices";
import { getGoogleMailStatus } from "../../api/googleMail";
import { getCompanyProfile, getCompanySignatureImage } from "../../api/company";
import { InvoiceTemplatePreview, DEFAULT_CONFIG, findTemplate, buildTemplateConfig, resolveSignatureUrl, resolveLogoUrl } from "../../components/invoice/TemplateStep";
import ToastNotification from "../../components/ToastNotification";
import {
    getInvoicePaymentProofs,
    getInvoicePaymentProofFile,
    approvePaymentProof,
    rejectPaymentProof,
} from "../../api/paymentProofs";
import ConfirmModal from "../../components/ConfirmModal";







export default function InvoiceDetail() {

    const { id } = useParams();

    const navigate = useNavigate();



    const [invoice, setInvoice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [payments, setPayments] = useState([]);
    const [paymentSummary, setPaymentSummary] = useState(null);
    
    const [paymentProofs, setPaymentProofs] = useState([]);
    const [proofLoading, setProofLoading] = useState(false);
    const [proofProcessing, setProofProcessing] = useState(null);

    const refreshData = async () => {
    try {
        const [invRes, payRes, proofRes] = await Promise.allSettled([
            getInvoice(id),
            getInvoicePayments(id),
            getInvoicePaymentProofs(id),
        ]);

        if (invRes.status === "fulfilled") {
            const data = invRes.value;
            setInvoice(data?.invoice ?? data ?? null);
        }

        if (payRes.status === "fulfilled") {
            const pData = payRes.value;
            if (pData?.data) setPayments(pData.data);
            if (pData?.summary) setPaymentSummary(pData.summary);
        }

        if (proofRes.status === "fulfilled") {
            setPaymentProofs(proofRes.value?.data ?? []);
        } else {
            console.error(
                "Gagal mengambil bukti pembayaran:",
                proofRes.reason
            );
        }
    } catch (err) {
        console.warn("Failed to refresh data:", err);
    }
};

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

    const handleOpenSendModal = () => {
        setGmailStatus({ loading: true, connected: false, email: null, error: "" });
        setConfirmSendOpen(true);
    };

    useEffect(() => {
        if (!confirmSendOpen) return;
        let active = true;

        async function checkGmail() {
            try {
                const data = await getGoogleMailStatus();
                if (active) {
                    setGmailStatus({
                        loading: false,
                        connected: data?.connected === true,
                        email: data?.email || null,
                        error: "",
                    });
                }
            } catch {
                if (active) {
                    setGmailStatus({
                        loading: false,
                        connected: false,
                        email: null,
                        error: "Status Gmail tidak bisa dimuat. Coba buka ulang dialog.",
                    });
                }
            }
        }

        checkGmail();

        return () => {
            active = false;
        };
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

            await refreshData();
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
    let isMounted = true;

    async function fetchInitialData() {
        try {
            const [invRes, payRes, proofRes] = await Promise.allSettled([
                getInvoice(id),
                getInvoicePayments(id),
                getInvoicePaymentProofs(id),
            ]);

            if (!isMounted) return;

            // 1. Detail invoice
            if (invRes.status === "fulfilled") {
                const data = invRes.value;
                const inv = data?.invoice ?? data ?? null;

                setInvoice(inv);

                if (inv?.payments) {
                    setPayments(inv.payments);
                }
            } else {
                setError(
                    invRes.reason?.response?.data?.message ||
                    "Failed to load invoice."
                );
            }

            // 2. Riwayat pembayaran
            if (payRes.status === "fulfilled") {
                const pData = payRes.value;

                if (pData?.data) {
                    setPayments(pData.data);
                }

                if (pData?.summary) {
                    setPaymentSummary(pData.summary);
                }
            } else {
                console.error(
                    "Gagal mengambil riwayat pembayaran:",
                    payRes.reason
                );
            }

            // 3. Bukti transfer customer
            if (proofRes.status === "fulfilled") {
                const response = proofRes.value;

                const proofs = Array.isArray(response?.data)
                    ? response.data
                    : Array.isArray(response)
                    ? response
                    : [];

                setPaymentProofs(proofs);

                console.log(
                    "Bukti transfer berhasil dimuat:",
                    proofs
                );
            } else {
                setPaymentProofs([]);

                console.error(
                    "Gagal mengambil bukti transfer:",
                    proofRes.reason
                );
            }

        } catch (err) {
            if (isMounted) {
                setError(
                    err?.response?.data?.message ||
                    "Failed to load invoice."
                );
            }
        } finally {
            if (isMounted) {
                setLoading(false);
            }
        }
    }

    fetchInitialData();

    return () => {
        isMounted = false;
    };
}, [id]);




    const saved = useMemo(() => {
        let templateConfig = invoice?.template_config;
        if (typeof templateConfig === "string") {
            try {
                templateConfig = JSON.parse(templateConfig);
            } catch {
                templateConfig = {};
            }
        }
        return templateConfig || {};
    }, [invoice]);

    const template = useMemo(() => {
    const templateIdentifier =
        saved.template_id ||
        invoice?.template_id ||
        saved.template_type ||
        saved.template_name ||
        invoice?.template_type ||
        invoice?.template_name ||
        1;

    return findTemplate(templateIdentifier);
}, [saved, invoice]);

    const snapshot = useMemo(() => {
        if (!invoice?.company_snapshot) return {};
        if (typeof invoice.company_snapshot === "string") {
            try {
                return JSON.parse(invoice.company_snapshot);
            } catch {
                return {};
            }
        }
        return invoice.company_snapshot || {};
    }, [invoice]);

    const config = useMemo(() => {
        const companySource = {
            ...(companyProfile || {}),
            ...(snapshot || {}),
            signature_url: signatureBlobUrl || snapshot.signature_url || companyProfile?.signature_url,
            signature: signatureBlobUrl || snapshot.signature_url || companyProfile?.signature_url,
            logo_url: snapshot.logo_url || companyProfile?.logo_url,
            logo: snapshot.logo_url || companyProfile?.logo_url,
        };

        const base = buildTemplateConfig(
            template,
            saved,
            companySource
        );

        const resolvedSignature = resolveSignatureUrl(
            saved.signature_url,
            signatureBlobUrl || base.signature_url
        );

        const resolvedLogo = resolveLogoUrl(
            saved.logo_url,
            snapshot.logo_url || companyProfile?.logo_url || base.logo_url
        );

        return {
            ...base,
            logo_url: resolvedLogo,
            signature_url: resolvedSignature,
            customer_name:
                invoice?.customer?.company_name ||
                invoice?.customer?.name ||
                saved.customer_name ||
                base.customer_name,
            customer_address:
                invoice?.customer?.address ||
                saved.customer_address ||
                base.customer_address,
            customer_email:
                invoice?.customer?.email ||
                saved.customer_email ||
                base.customer_email,
            invoice_number:
                invoice?.invoice_number ||
                saved.invoice_number ||
                base.invoice_number,
            issue_date:
                invoice?.issue_date ||
                saved.issue_date ||
                base.issue_date,
            due_date:
                invoice?.due_date ||
                saved.due_date ||
                base.due_date,
        };
    }, [template, saved, snapshot, companyProfile, signatureBlobUrl, invoice]);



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

const taxBreakdown = [
    ...(items || []).flatMap((item, index) =>
        (item.taxes || []).map((entry, taxIndex) => {
            const calculationType = entry.calculation_type;
            const priceMode = entry.price_mode || "exclusive";
            const taxAmount = Number(entry.tax_amount || 0);

            return {
                id: `item-${item.id || index}-${taxIndex}`,
                name: entry.name || entry.code || "Pajak",
                rate: Number(entry.rate || 0),
                calculationType,
                priceMode,
                taxAmount,
                adjustment:
                    calculationType === "withholding"
                        ? -taxAmount
                        : priceMode === "exclusive"
                          ? taxAmount
                          : 0,
                scope:
                    item.product_name ||
                    item.product?.name ||
                    item.description ||
                    `Item ${index + 1}`,
            };
        })
    ),
    ...(invoice.taxes || []).map((entry, index) => {
        const calculationType = entry.calculation_type;
        const priceMode = entry.price_mode || "exclusive";
        const taxAmount = Number(entry.tax_amount || 0);

        return {
            id: `invoice-${entry.id || index}`,
            name: entry.name || entry.code || "Pajak",
            rate: Number(entry.rate || 0),
            calculationType,
            priceMode,
            taxAmount,
            adjustment:
                calculationType === "withholding"
                    ? -taxAmount
                    : priceMode === "exclusive"
                      ? taxAmount
                      : 0,
            scope: "Invoice",
        };
    }),
];

const taxAdjustment =
    taxBreakdown.length > 0
        ? taxBreakdown.reduce(
              (sum, entry) => sum + entry.adjustment,
              0
          )
        : tax;



    const calculatedTotal =

        invoice.total !== undefined &&

        invoice.total !== null

            ? Number(invoice.total)

            : subtotal - discount + tax;



    const currency = invoice.currency || "IDR";

    const amountPaid = (() => {
        if (paymentSummary?.amount_paid !== undefined) {
            return Number(paymentSummary.amount_paid);
        }
        if (invoice?.amount_paid !== undefined && invoice?.amount_paid !== null) {
            return Number(invoice.amount_paid);
        }
        const successful = (payments || []).filter((p) =>
            ["settlement", "capture", "paid", "success"].includes(
                (p.status || "").toLowerCase()
            )
        );
        return successful.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    })();

    const balanceDue = (() => {
        if (paymentSummary?.balance_due !== undefined) {
            return Number(paymentSummary.balance_due);
        }
        if (invoice?.balance_due !== undefined && invoice?.balance_due !== null) {
            return Number(invoice.balance_due);
        }
        return Math.max(0, calculatedTotal - amountPaid);
    })();

    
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
                                                            <Link
                        to={`/invoices/${invoice.id}/edit`}
                        title="Edit invoice ini"
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98]"
                    >
                        <span>Edit Invoice</span>
                    </Link>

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
                        onClick={handleOpenSendModal}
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

                <div className="space-y-6">
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div ref={invoicePdfRef}>
                            <InvoicePreview
                            invoice={invoice}
                            config={config}
                            items={items}
                            subtotal={subtotal}
                            discount={discount}
                            tax={taxAdjustment}
                            total={calculatedTotal}
                            taxBreakdown={taxBreakdown}
                            companyProfile={companyProfile}
                            signatureBlobUrl={signatureBlobUrl}
                        />
                        </div>
                    </div>

                    <PaymentHistorySection
                        payments={payments}
                        calculatedTotal={calculatedTotal}
                        amountPaid={amountPaid}
                        balanceDue={balanceDue}
                        currency={currency}
                                            />
                    <PaymentProofReviewSection
                        invoiceId={id}
                        proofs={paymentProofs}
                        onRefresh={refreshData}
                    />

                </div>



                {/* Sidebar */}

                <div className="space-y-4">

                    <DetailCard title="Invoice Information">

                        <DetailItem
                            label="Due Date"
                            value={formatDate(
                                invoice.due_date
                            )}
                        />

                        <DetailItem
                            label="Payment Reminder"
                            value={
                                (invoice.auto_reminder ?? true) ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                        Aktif (ON)
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                        Nonaktif (OFF)
                                    </span>
                                )
                            }
                        />



                        <DetailItem

                            label="Currency"

                            value={currency}

                        />



                        <DetailItem
                            label="Document Status"
                            value={
                                <StatusBadge
                                    status={invoice.status}
                                />
                            }
                        />

                        <DetailItem
                            label="Payment Status"
                            value={
                                <PaymentStatusBadge
                                    status={
                                        paymentSummary?.payment_status ||
                                        invoice.payment_status ||
                                        (balanceDue <= 0 ? "paid" : amountPaid > 0 ? "partially_paid" : "unpaid")
                                    }
                                />
                            }
                        />

                        <DetailItem
                            label="Total Tagihan"
                            value={formatCurrency(calculatedTotal, currency)}
                        />

                        <DetailItem
                            label="Total Dibayar"
                            value={formatCurrency(amountPaid, currency)}
                        />

                        <DetailItem
                            label="Sisa Tagihan"
                            value={formatCurrency(balanceDue, currency)}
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

                                            config.header_color || template?.primary || config.accent_color,

                                    }}

                                >

                                    <InvoiceIcon />

                                </div>

                            )}



                            <div className="min-w-0">

                                <p className="truncate text-sm font-bold text-slate-900">

                                    {config.template_name || template?.name || "Custom Template"}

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
    taxBreakdown = [],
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


    const templateIdentifier =
        saved.template_id ??
        invoice?.template_id ??
        saved.template_type ??
        saved.template_name ??
        invoice?.template_type ??
        invoice?.template_name ??
        1;

    const template = findTemplate(templateIdentifier);


    const companySource = {
        ...(companyProfile || {}),
        ...(snapshot || {}),
        signature_url: signatureBlobUrl || snapshot.signature_url || companyProfile?.signature_url,
        signature: signatureBlobUrl || snapshot.signature_url || companyProfile?.signature_url,
        logo_url: snapshot.logo_url || companyProfile?.logo_url,
        logo: snapshot.logo_url || companyProfile?.logo_url,
    };

    const baseConfig = buildTemplateConfig(
        template,
        saved,
        companySource
    );

    const resolvedSignature = resolveSignatureUrl(
        saved.signature_url,
        signatureBlobUrl || baseConfig.signature_url
    );

    const resolvedLogo = resolveLogoUrl(
        saved.logo_url,
        snapshot.logo_url || companyProfile?.logo_url || baseConfig.logo_url
    );

    const renderConfig = {
        ...baseConfig,
        ...saved,
        template_id: template.id,
        template_name: saved.template_name || template.name,
        template_type: saved.template_type || template.type,
        invoice_number: invoice?.invoice_number || saved.invoice_number || baseConfig.invoice_number || "Ã¯Â¿Â½",
        invoice_title: saved.invoice_title || baseConfig.invoice_title || "INVOICE",
        business_name: saved.business_name || snapshot.company_name || companyProfile?.company_name || baseConfig.business_name || "Your Business",
        business_address: saved.business_address || snapshot.address || companyProfile?.address || baseConfig.business_address || "",
        business_phone: saved.business_phone || snapshot.phone || companyProfile?.phone || baseConfig.business_phone || "",
        business_email: saved.business_email || snapshot.email || companyProfile?.email || baseConfig.business_email || "",
        business_website: saved.business_website || snapshot.website || companyProfile?.website || baseConfig.business_website || "",
        bank_name:
            snapshot.bank_name ||
            saved.bank_name ||
            "",

        bank_account_name:
            snapshot.bank_account_name ||
            saved.bank_account_name ||
            "",

        bank_account_number:
            snapshot.bank_account_number ||
            saved.bank_account_number ||
            "",
        logo_url: resolvedLogo,
        signature_url: resolvedSignature,
        signature_name: saved.signature_name || snapshot.bank_account_name || companyProfile?.bank_account_name || baseConfig.signature_name || DEFAULT_CONFIG.signature_name,
        signature_position: saved.signature_position || baseConfig.signature_position || DEFAULT_CONFIG.signature_position,
        customer_name: invoice?.customer?.company_name || invoice?.customer?.name || saved.customer_name || baseConfig.customer_name || "Ã¢â‚¬â€",
        customer_address: invoice?.customer?.address || saved.customer_address || baseConfig.customer_address || "",
        customer_email: invoice?.customer?.email || saved.customer_email || baseConfig.customer_email || "",
        issue_date: invoice?.issue_date || saved.issue_date || baseConfig.issue_date || "",
        due_date: invoice?.due_date || saved.due_date || baseConfig.due_date || "",
        footer_text: saved.footer_text ?? companyProfile?.invoice_footer ?? baseConfig.footer_text ?? DEFAULT_CONFIG.footer_text,

    };

        const renderItems = (items || []).map((item) => ({
        ...item,
        name: item.product_name || item.product?.name || item.name || item.description || "Item",
        description: item.description || "",
        quantity: Number(item.quantity || 0),
        price: Number(item.unit_price ?? item.price ?? 0),
        amount: Number(item.quantity || 0) * Number(item.unit_price ?? item.price ?? 0),
    }));

    const renderCustomer = invoice?.customer || {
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
    taxBreakdown={taxBreakdown}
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





/* =========================================================

   PAYMENT COMPONENTS

\========================================================= */



function CreditCardIcon({ className = "w-4 h-4" }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            <rect width="20" height="14" x="2" y="5" rx="2" />
            <path d="M2 10h20" />
        </svg>
    );
}



function PaymentStatusBadge({ status }) {
    const s = (status || "unpaid").toLowerCase();
    const map = {
        paid: { label: "Lunas", cls: "bg-emerald-50 text-emerald-700" },
        partially_paid: { label: "Sebagian", cls: "bg-amber-50 text-amber-700" },
        unpaid: { label: "Belum Dibayar", cls: "bg-red-50 text-red-600" },
    };
    const { label, cls } = map[s] || map.unpaid;
    return (
        <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${cls}`}>
            {label}
        </span>
    );
}


function PaymentProofReviewSection({
    invoiceId,
    proofs = [],
    onRefresh,
}) {
    const [processing, setProcessing] = useState(null);
    const [preview, setPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [rejecting, setRejecting] = useState(null);
    const [reason, setReason] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [confirmApprove, setConfirmApprove] = useState(null);

    const pendingProofs = proofs.filter(
        (proof) => proof.status === "pending_review"
    );

   const handlePreview = async (proof) => {
    setPreviewLoading(true);
    setError("");

    try {
        const originalBlob = await getInvoicePaymentProofFile(
            invoiceId,
            proof.id
        );

        const buffer = await originalBlob.arrayBuffer();
        const bytes = new Uint8Array(buffer);

        // Hapus UTF-8 BOM jika ditemukan di awal file.
        const hasBOM =
            bytes.length >= 3 &&
            bytes[0] === 0xef &&
            bytes[1] === 0xbb &&
            bytes[2] === 0xbf;

        const cleanBlob = hasBOM
            ? new Blob(
                [buffer.slice(3)],
                { type: originalBlob.type }
            )
            : originalBlob;

        console.log("BOM ditemukan:", hasBOM);
        console.log("Blob type:", cleanBlob.type);
        console.log("Blob size:", cleanBlob.size);

        const url = URL.createObjectURL(cleanBlob);

        setPreview({
            url,
            type: cleanBlob.type,
            id: proof.id,
        });

    } catch (err) {
        console.error("Preview error:", err);

        setError(
            err.response?.data?.message ||
            "Gagal membuka bukti transfer."
        );
    } finally {
        setPreviewLoading(false);
    }
};
    

    const closePreview = () => {
        if (preview?.url) {
            URL.revokeObjectURL(preview.url);
        }
        setPreview(null);
    };

    const handleApprove = async () => {
    if (!confirmApprove) return;

    const proof = confirmApprove;

    setProcessing(proof.id);
    setError("");
    setSuccess("");

    try {
        await approvePaymentProof(invoiceId, proof.id);

        setConfirmApprove(null);
        setSuccess("Bukti transfer berhasil disetujui.");

        await onRefresh();
    } catch (err) {
        setError(
            err.response?.data?.message ||
            "Gagal menyetujui bukti transfer."
        );
    } finally {
        setProcessing(null);
    }
};

    const handleReject = async () => {
        if (!reason.trim()) {
            setError("Alasan penolakan wajib diisi.");
            return;
        }

        setProcessing(rejecting);
        setError("");
        setSuccess("");

        try {
            await rejectPaymentProof(
                invoiceId,
                rejecting,
                reason.trim()
            );

            setRejecting(null);
            setReason("");
            setSuccess("Bukti transfer berhasil ditolak.");

            await onRefresh();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Gagal menolak bukti transfer."
            );
        } finally {
            setProcessing(null);
        }
    };

    return (
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-sm font-bold text-slate-900">
                        Verifikasi Bukti Transfer
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                        Periksa bukti pembayaran yang dikirim customer.
                    </p>
                </div>

                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">
                    {pendingProofs.length} Menunggu
                </span>
            </div>

            {error && (
                <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {success && (
                <div className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                    {success}
                </div>
            )}

            {proofs.length === 0 ? (
                <div className="mt-5 rounded-xl bg-slate-50 p-6 text-center">
                    <p className="text-sm font-medium text-slate-600">
                        Belum ada bukti transfer.
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                        Bukti transfer customer akan muncul di sini.
                    </p>
                </div>
            ) : (
                <div className="mt-5 space-y-3">
                    {proofs.map((proof) => (
                        <div
                            key={proof.id}
                            className="rounded-xl border border-slate-200 p-4"
                        >
                            <div className="flex flex-wrap justify-between gap-3">
                                <div>
                                    <p className="font-bold text-slate-800">
                                        {formatCurrency(proof.amount, "IDR")}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Tanggal transfer: {proof.transfer_date}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Bukti #{proof.id}
                                    </p>
                                </div>

                                <span className={`h-fit rounded-full px-3 py-1 text-xs font-semibold ${
                                    proof.status === "approved"
                                        ? "bg-green-100 text-green-700"
                                        : proof.status === "rejected"
                                        ? "bg-red-100 text-red-700"
                                        : "bg-amber-100 text-amber-700"
                                }`}>
                                    {proof.status === "approved"
                                        ? "Disetujui"
                                        : proof.status === "rejected"
                                        ? "Ditolak"
                                        : "Menunggu Verifikasi"}
                                </span>
                            </div>

                            {proof.notes && (
                                <p className="mt-3 text-sm text-slate-600">
                                    Catatan: {proof.notes}
                                </p>
                            )}

                            {proof.rejection_reason && (
                                <p className="mt-2 text-sm text-red-600">
                                    Alasan penolakan: {proof.rejection_reason}
                                </p>
                            )}

                            <div className="mt-4 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => handlePreview(proof)}
                                    disabled={previewLoading}
                                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Lihat Bukti
                                </button>

                                {proof.status === "pending_review" && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmApprove(proof)}
                                            disabled={processing !== null}
                                            className="..."
                                        >
                                            Setujui
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setRejecting(proof.id);
                                                setReason("");
                                                setError("");
                                            }}
                                            disabled={processing !== null}
                                            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                        >
                                            Tolak
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {rejecting !== null && (
                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
                    <h4 className="text-sm font-bold text-red-800">
                        Alasan Penolakan
                    </h4>

                    <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        maxLength={1000}
                        rows={3}
                        placeholder="Contoh: Nominal transfer tidak sesuai dengan tagihan."
                        className="mt-3 w-full rounded-lg border border-red-200 bg-white p-3 text-sm"
                    />

                    <div className="mt-3 flex gap-2">
                        <button
                            type="button"
                            onClick={handleReject}
                            disabled={processing !== null}
                            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                            Kirim Penolakan
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setRejecting(null);
                                setReason("");
                                setError("");
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                        >
                            Batal
                        </button>
                    </div>
                </div>
            )}

            {preview && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
                    <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <h4 className="font-bold text-slate-800">
                                Bukti Transfer #{preview.id}
                            </h4>

                            <button
                                type="button"
                                onClick={closePreview}
                                className="rounded-lg px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100"
                            >
                                Tutup ✕
                            </button>
                        </div>

                        <div className="min-h-0 flex-1 overflow-auto">
                            {preview.type === "application/pdf" ? (
                                <iframe
                                    src={preview.url}
                                    title="Bukti Transfer PDF"
                                    className="h-[70vh] w-full rounded-lg border"
                                />
                            ) : preview.type?.startsWith("image/") ? (
                                <img
                                    src={preview.url}
                                    alt="Bukti Transfer"
                                    className="mx-auto max-h-[70vh] max-w-full object-contain"
                                />
                            ) : (
                                <p className="p-6 text-center text-sm text-slate-500">
                                    Format file tidak dapat ditampilkan.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <ConfirmModal
    open={!!confirmApprove}
    type="success"
    variant="payment"
    title="Setujui Bukti Transfer?"
    message={
        confirmApprove
            ? `Apakah Anda yakin ingin menyetujui bukti transfer sebesar ${formatCurrency(confirmApprove.amount, "IDR")}? Setelah disetujui, status pembayaran invoice akan diperbarui.`
            : ""
    }
    confirmText="Ya, Setujui"
    cancelText="Batal"
    loading={processing !== null}
    loadingText="Memproses..."
    onCancel={() => setConfirmApprove(null)}
    onConfirm={handleApprove}
/>

        </section>
    );
}


function PaymentHistorySection({
    payments = [],
    calculatedTotal,
    amountPaid,
    balanceDue,
    currency,
   }) {
    const fmt = (v) => formatCurrency(v, currency);
    const isPaid = balanceDue <= 0;

    return (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900">Riwayat Pembayaran</h3>
              
            </div>

            {/* Summary */}
            <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/75 p-3 text-sm">
                <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Total Tagihan</span>
                    <span className="font-semibold text-slate-700">{fmt(calculatedTotal)}</span>
                </div>
                <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Total Dibayar</span>
                    <span className="font-semibold text-emerald-600">{fmt(amountPaid)}</span>
                </div>
                <div className="flex justify-between gap-2 border-t border-slate-200 pt-2">
                    <span className="font-semibold text-slate-700">Sisa Tagihan</span>
                    <span className={`font-bold ${isPaid ? "text-emerald-600" : "text-red-500"}`}>
                        {isPaid ? "Lunas" : fmt(balanceDue)}
                    </span>
                </div>
            </div>

            {/* Payment list */}
            {payments.length === 0 ? (
                <p className="mt-4 text-center text-xs text-slate-400">Belum ada pembayaran tercatat.</p>
            ) : (
                <ul className="mt-4 space-y-2">
                    {payments.map((p, idx) => {
                        const statusLower = (p.status || "").toLowerCase();
                        const isSuccess = ["settlement", "capture", "paid", "success"].includes(statusLower);
                        return (
                            <li
                                key={p.id ?? idx}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-white px-3 py-2.5 text-xs shadow-sm"
                            >
                                <div className="flex flex-col gap-0.5">
                                    <span className="font-semibold text-slate-700">
                                        {p.payment_method || "Manual"}
                                    </span>
                                    <span className="text-slate-400">
                                        {p.paid_at
                                            ? new Date(p.paid_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
                                            : p.created_at
                                            ? new Date(p.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
                                            : "â€“"}
                                    </span>
                                    {p.notes && (
                                        <span className="text-slate-400 italic">{p.notes}</span>
                                    )}
                                </div>
                                <div className="flex flex-col items-end gap-1">
                                    <span className={`font-bold ${isSuccess ? "text-emerald-600" : "text-slate-500"}`}>
                                        {fmt(p.amount)}
                                    </span>
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                            isSuccess
                                                ? "bg-emerald-50 text-emerald-700"
                                                : "bg-slate-100 text-slate-500"
                                        }`}
                                    >
                                        {p.status || "unknown"}
                                    </span>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}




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

        return "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â";

    }



    const date = new Date(value);



    if (Number.isNaN(date.getTime())) {

        return "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â";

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
                        {gmailStatus?.error || "Gmail belum terhubung. Buka Company Settings Ã¢â€ â€™ Koneksi Gmail untuk menghubungkan akun sebelum mengirim."}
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
