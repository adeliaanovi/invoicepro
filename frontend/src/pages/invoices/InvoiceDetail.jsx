import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";

import { exportInvoiceToPdf, generateInvoicePdfBlob } from "../../utils/invoicePdf";
import {
    getInvoice,
    sendInvoiceViaGmail,
    getInvoicePayments,
} from "../../api/invoices";
import { getGoogleMailStatus } from "../../api/googleMail";
import {
    getCompanyProfile,
    getCompanySignatureImage,
} from "../../api/company";
import {
    InvoiceTemplatePreview,
    DEFAULT_CONFIG,
    findTemplate,
    buildTemplateConfig,
    resolveSignatureUrl,
    resolveLogoUrl,
} from "../../components/invoice/TemplateStep";
import {
    getInvoicePaymentProofs,
    getInvoicePaymentProofFile,
    approvePaymentProof,
    rejectPaymentProof,
} from "../../api/paymentProofs";
import ToastNotification from "../../components/ToastNotification";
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

    const [companyProfile, setCompanyProfile] = useState(null);
    const [signatureBlobUrl, setSignatureBlobUrl] = useState(null);

    const [confirmSendOpen, setConfirmSendOpen] = useState(false);
    const [gmailStatus, setGmailStatus] = useState({
        loading: false,
        connected: false,
        email: null,
        error: "",
    });

    const [sending, setSending] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const invoicePdfRef = useRef(null);

    const [toast, setToast] = useState({
        open: false,
        type: "success",
        title: "",
        message: "",
    });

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
                console.error("Gagal mengambil bukti pembayaran:", proofRes.reason);
            }
        } catch (err) {
            console.warn("Failed to refresh data:", err);
        }
    };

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
            }
        };
    }, []);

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
            if (!invoicePdfRef.current) {
                throw new Error("Preview invoice belum siap untuk dijadikan PDF.");
            }
            const pdfBlob = await generateInvoicePdfBlob(
                invoicePdfRef.current,
                invoice.invoice_number
            );
            if (!(pdfBlob instanceof Blob) || pdfBlob.size < 8 || pdfBlob.size > 10 * 1024 * 1024) {
                throw new Error("PDF tidak valid atau melebihi batas 10 MB.");
            }
            const response = await sendInvoiceViaGmail(
                invoice.id,
                pdfBlob,
                invoice.invoice_number
            );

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
                errorMessage = "Sesi login Anda telah berakhir. Silakan login kembali.";
            } else if (status === 403 || status === 404) {
                errorMessage =
                    "Invoice tidak ditemukan atau Anda tidak memiliki izin akses.";
            } else if (status === 422) {
                errorMessage =
                    backendMessage ||
                    "Data customer atau status invoice tidak valid untuk pengiriman email.";
            } else if (status === 409 || status === 413 || status === 502 || status === 500) {
                errorMessage =
                    backendMessage ||
                    "Pengiriman Gmail gagal. Periksa koneksi Gmail dan coba lagi.";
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

                if (payRes.status === "fulfilled") {
                    const pData = payRes.value;
                    if (pData?.data) setPayments(pData.data);
                    if (pData?.summary) setPaymentSummary(pData.summary);
                } else {
                    console.error("Gagal mengambil riwayat pembayaran:", payRes.reason);
                }

                if (proofRes.status === "fulfilled") {
                    const response = proofRes.value;
                    const proofs = Array.isArray(response?.data)
                        ? response.data
                        : Array.isArray(response)
                        ? response
                        : [];
                    setPaymentProofs(proofs);
                } else {
                    setPaymentProofs([]);
                    console.error("Gagal mengambil bukti transfer:", proofRes.reason);
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err?.response?.data?.message || "Failed to load invoice."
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
            signature_url:
                signatureBlobUrl ||
                snapshot.signature_url ||
                companyProfile?.signature_url,
            signature:
                signatureBlobUrl ||
                snapshot.signature_url ||
                companyProfile?.signature_url,
            logo_url: snapshot.logo_url || companyProfile?.logo_url,
            logo: snapshot.logo_url || companyProfile?.logo_url,
        };

        const base = buildTemplateConfig(template, saved, companySource);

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
                invoice?.issue_date || saved.issue_date || base.issue_date,
            due_date:
                invoice?.due_date || saved.due_date || base.due_date,
        };
    }, [template, saved, snapshot, companyProfile, signatureBlobUrl, invoice]);

    if (loading) {
        return <InvoiceDetailLoading />;
    }

    if (error || !invoice) {
        return (
            <div className="invoice-detail-page space-y-6">
                <button
                    type="button"
                    onClick={() => navigate("/invoices")}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:text-[var(--app-text)]"
                >
                    <ArrowLeftIcon />
                    Back to Invoices
                </button>

                <div className="rounded-3xl border border-rose-500/25 bg-[var(--app-surface)] p-10 text-center shadow-xs">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
                        <AlertIcon />
                    </div>

                    <h2 className="mt-4 text-lg font-bold text-[var(--app-text)]">
                        Invoice not found
                    </h2>

                    <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-sm">
                        {error ||
                            "The invoice you're looking for could not be found."}
                    </p>

                    <button
                        type="button"
                        onClick={() => navigate("/invoices")}
                        className="mt-6 rounded-xl bg-[var(--app-effective-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--app-accent-contrast)] transition hover:opacity-95"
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
                Number(item.unit_price ?? item.price ?? 0),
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
            ? taxBreakdown.reduce((sum, entry) => sum + entry.adjustment, 0)
            : tax;

    const calculatedTotal =
        invoice.total !== undefined && invoice.total !== null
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

    const pendingProofCount = paymentProofs.filter(
        (proof) => proof.status === "pending_review"
    ).length;

    const resolvedPaymentStatus =
        paymentSummary?.payment_status ||
        invoice.payment_status ||
        (balanceDue <= 0 ? "paid" : amountPaid > 0 ? "partially_paid" : "unpaid");

    return (
        <main className="invoice-detail-page space-y-6">
            {/* HERO HEADER — SELARAS DENGAN DASHBOARD & CUSTOMERS */}
            <section className="invoices-hero-banner rounded-3xl border border-[var(--app-border)] px-6 py-6 sm:px-7 sm:py-7">
                <button
                    type="button"
                    onClick={() => navigate("/invoices")}
                    className="mb-3 inline-flex items-center gap-2 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:text-[var(--app-text)]"
                >
                    <ArrowLeftIcon />
                    Back to Invoices
                </button>

                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="max-w-2xl">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--app-effective-accent)]">
                            INVOICE DETAIL
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                            <h1 className="text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-[28px]">
                                {invoice.invoice_number || "Invoice"}
                            </h1>

                            <StatusBadge status={invoice.status} />
                            <PaymentStatusBadge status={resolvedPaymentStatus} />
                        </div>

                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-[13px]">
                            {invoice.customer?.name || "No customer"} • Due{" "}
                            {formatDate(invoice.due_date)} •{" "}
                            {balanceDue <= 0
                                ? "Lunas"
                                : `Sisa ${formatCurrency(balanceDue, currency)}`}
                        </p>

                        <div className="mt-5 flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={handleOpenSendModal}
                                disabled={invoice.status === "cancelled" || sending}
                                title={
                                    invoice.status === "cancelled"
                                        ? "Invoice yang dibatalkan tidak dapat dikirim"
                                        : "Kirim invoice ini ke email customer"
                                }
                                className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition ${
                                    invoice.status === "cancelled"
                                        ? "cursor-not-allowed bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] opacity-60"
                                        : sending
                                        ? "cursor-wait bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)] opacity-80"
                                        : "bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)] shadow-xs hover:opacity-95 active:scale-[0.98]"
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

                            <button
                                type="button"
                                onClick={handleDownloadPdf}
                                disabled={downloadingPdf || loading || !invoice}
                                title="Unduh invoice ini dalam format dokumen PDF"
                                className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 text-xs font-semibold transition ${
                                    downloadingPdf
                                        ? "cursor-wait text-[var(--app-text-secondary)] opacity-75"
                                        : "text-[var(--app-text)] hover:bg-[var(--app-hover)] active:scale-[0.98]"
                                }`}
                            >
                                {downloadingPdf ? (
                                    <>
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--app-border)] border-t-[var(--app-effective-accent)]" />
                                        <span>Mendownload...</span>
                                    </>
                                ) : (
                                    <>
                                        <DownloadIcon />
                                        <span>Download PDF</span>
                                    </>
                                )}
                            </button>

                            <Link
                                to={`/invoices/${invoice.id}/edit`}
                                title="Edit invoice ini"
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] active:scale-[0.98]"
                            >
                                <EditIcon />
                                <span>Edit Invoice</span>
                            </Link>
                        </div>
                    </div>

                    {/* VISUAL RINGKAS DI KANAN — MIRIP CUSTOMERS/INVOICES */}
                    <div className="invoices-hero-visual hidden shrink-0 lg:flex">
                        <div className="invoices-doc-preview w-56 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-sm">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
                                TOTAL BILLING
                            </p>
                            <p className="mt-1.5 truncate text-lg font-bold text-[var(--app-text)] tabular-nums">
                                {formatCurrency(calculatedTotal, currency)}
                            </p>
                            <div className="mt-3 space-y-1.5 border-t border-[var(--app-border)] pt-2.5 text-[11px]">
                                <div className="flex items-center justify-between text-[var(--app-text-secondary)]">
                                    <span>Paid</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        {formatCurrency(amountPaid, currency)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-[var(--app-text-secondary)]">
                                    <span>Remaining</span>
                                    <span className="font-semibold text-[var(--app-text)] tabular-nums">
                                        {balanceDue <= 0
                                            ? "Lunas"
                                            : formatCurrency(balanceDue, currency)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* TATA LETAK UTAMA: DOKUMEN DI KIRI, RINGKASAN & INFO DI KANAN */}
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="space-y-6">
                    {/* PREVIEW DOKUMEN INVOICE */}
                    <div className="overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-xs">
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

                    {/* PEMBAYARAN & BUKTI TRANSFER (TANPA BUBBLE BERLEBIH) */}
                    <PaymentSection
                        invoiceId={id}
                        payments={payments}
                        proofs={paymentProofs}
                        pendingProofCount={pendingProofCount}
                        calculatedTotal={calculatedTotal}
                        amountPaid={amountPaid}
                        balanceDue={balanceDue}
                        currency={currency}
                        onRefresh={refreshData}
                    />
                </div>

                {/* PANEL SAMPING: SATU KARTU TERSTRUKTUR PER TOPIK */}
                <aside className="space-y-5">
                    <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                        <h2 className="text-sm font-bold text-[var(--app-text)]">
                            Invoice & Payment Summary
                        </h2>

                        <div className="mt-4 divide-y divide-[var(--app-border)] text-xs">
                            <div className="flex items-center justify-between py-2.5">
                                <span className="text-[var(--app-text-secondary)]">
                                    Total Tagihan
                                </span>
                                <span className="font-bold text-[var(--app-text)] tabular-nums">
                                    {formatCurrency(calculatedTotal, currency)}
                                </span>
                            </div>

                            <div className="flex items-center justify-between py-2.5">
                                <span className="text-[var(--app-text-secondary)]">
                                    Total Dibayar
                                </span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    {formatCurrency(amountPaid, currency)}
                                </span>
                            </div>

                            <div className="flex items-center justify-between py-2.5">
                                <span className="text-[var(--app-text-secondary)]">
                                    Sisa Tagihan
                                </span>
                                <span
                                    className={`font-bold tabular-nums ${
                                        balanceDue <= 0
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-rose-600 dark:text-rose-400"
                                    }`}
                                >
                                    {balanceDue <= 0
                                        ? "Lunas"
                                        : formatCurrency(balanceDue, currency)}
                                </span>
                            </div>

                            <div className="flex items-center justify-between py-2.5">
                                <span className="text-[var(--app-text-secondary)]">
                                    Due Date
                                </span>
                                <span className="font-semibold text-[var(--app-text)]">
                                    {formatDate(invoice.due_date)}
                                </span>
                            </div>

                            <div className="flex items-center justify-between py-2.5">
                                <span className="text-[var(--app-text-secondary)]">
                                    Payment Reminder
                                </span>
                                <span className="font-semibold text-[var(--app-text)]">
                                    {(invoice.auto_reminder ?? true)
                                        ? "Aktif (ON)"
                                        : "Nonaktif (OFF)"}
                                </span>
                            </div>

                            <div className="flex items-center justify-between py-2.5">
                                <span className="text-[var(--app-text-secondary)]">
                                    Template
                                </span>
                                <span className="max-w-[170px] truncate font-semibold text-[var(--app-text)]">
                                    {config.template_name ||
                                        template?.name ||
                                        "Custom Template"}
                                </span>
                            </div>

                            {latestSentLog && (
                                <div className="flex items-center justify-between gap-2 py-2.5">
                                    <span className="text-[var(--app-text-secondary)]">
                                        Last Sent
                                    </span>
                                    <span className="text-right font-medium text-[var(--app-text)]">
                                        {formatDateTime(
                                            latestSentLog.sent_at ||
                                                latestSentLog.attempted_at
                                        )}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                        <h2 className="text-sm font-bold text-[var(--app-text)]">
                            Customer
                        </h2>

                        <div className="mt-3 space-y-1 text-xs">
                            <p className="text-sm font-bold text-[var(--app-text)]">
                                {invoice.customer?.name || "No customer"}
                            </p>
                            {invoice.customer?.email && (
                                <p className="text-[var(--app-text-secondary)]">
                                    {invoice.customer.email}
                                </p>
                            )}
                            {invoice.customer?.phone && (
                                <p className="text-[var(--app-text-secondary)]">
                                    {invoice.customer.phone}
                                </p>
                            )}
                            {invoice.customer?.address && (
                                <p className="pt-2 leading-relaxed text-[var(--app-text-secondary)]">
                                    {invoice.customer.address}
                                </p>
                            )}
                        </div>
                    </div>

                    {(invoice.notes || invoice.terms) && (
                        <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                            <h2 className="text-sm font-bold text-[var(--app-text)]">
                                Notes & Terms
                            </h2>

                            <div className="mt-3 space-y-4 text-xs">
                                {invoice.notes && (
                                    <div>
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">
                                            Notes
                                        </p>
                                        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[var(--app-text)]">
                                            {invoice.notes}
                                        </p>
                                    </div>
                                )}

                                {invoice.terms && (
                                    <div>
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">
                                            Terms
                                        </p>
                                        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[var(--app-text)]">
                                            {invoice.terms}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-bold text-[var(--app-text)]">
                                Email Delivery History
                            </h2>
                            <span className="text-xs font-bold text-[var(--app-effective-accent)] tabular-nums">
                                {emailLogs.length}
                            </span>
                        </div>

                        {emailLogs.length === 0 ? (
                            <p className="mt-3 text-xs text-[var(--app-text-secondary)]">
                                Belum ada riwayat pengiriman email untuk invoice ini.
                            </p>
                        ) : (
                            <div className="mt-4 divide-y divide-[var(--app-border)] text-xs">
                                {emailLogs.map((log) => (
                                    <div key={log.id} className="py-3 first:pt-0 last:pb-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className="truncate font-semibold text-[var(--app-text)]"
                                                title={log.recipient_email}
                                            >
                                                {log.recipient_email}
                                            </span>
                                            <span
                                                className={`shrink-0 text-[11px] font-bold ${
                                                    log.status === "success"
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : "text-rose-600 dark:text-rose-400"
                                                }`}
                                            >
                                                {log.status === "success"
                                                    ? "Terkirim"
                                                    : "Gagal"}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-[11px] text-[var(--app-text-secondary)]">
                                            {log.sent_at
                                                ? `Terkirim: ${formatDateTime(log.sent_at)}`
                                                : `Dicoba: ${formatDateTime(log.attempted_at)}`}
                                        </p>
                                        {log.error_category && (
                                            <p className="mt-0.5 text-[11px] text-rose-600 dark:text-rose-400">
                                                {log.error_category.replace(/_/g, " ")}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </aside>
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
        </main>
    );
}

/* =========================================================
   INVOICE PREVIEW
========================================================= */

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
        signature_url:
            signatureBlobUrl ||
            snapshot.signature_url ||
            companyProfile?.signature_url,
        signature:
            signatureBlobUrl ||
            snapshot.signature_url ||
            companyProfile?.signature_url,
        logo_url: snapshot.logo_url || companyProfile?.logo_url,
        logo: snapshot.logo_url || companyProfile?.logo_url,
    };

    const baseConfig = buildTemplateConfig(template, saved, companySource);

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
        invoice_number:
            invoice?.invoice_number ||
            saved.invoice_number ||
            baseConfig.invoice_number ||
            "—",
        invoice_title:
            saved.invoice_title || baseConfig.invoice_title || "INVOICE",
        business_name:
            saved.business_name ||
            snapshot.company_name ||
            companyProfile?.company_name ||
            baseConfig.business_name ||
            "Your Business",
        business_address:
            saved.business_address ||
            snapshot.address ||
            companyProfile?.address ||
            baseConfig.business_address ||
            "",
        business_phone:
            saved.business_phone ||
            snapshot.phone ||
            companyProfile?.phone ||
            baseConfig.business_phone ||
            "",
        business_email:
            saved.business_email ||
            snapshot.email ||
            companyProfile?.email ||
            baseConfig.business_email ||
            "",
        business_website:
            saved.business_website ||
            snapshot.website ||
            companyProfile?.website ||
            baseConfig.business_website ||
            "",
        bank_name: snapshot.bank_name || saved.bank_name || "",
        bank_account_name:
            snapshot.bank_account_name || saved.bank_account_name || "",
        bank_account_number:
            snapshot.bank_account_number || saved.bank_account_number || "",
        logo_url: resolvedLogo,
        signature_url: resolvedSignature,
        signature_name:
            saved.signature_name ||
            snapshot.bank_account_name ||
            companyProfile?.bank_account_name ||
            baseConfig.signature_name ||
            DEFAULT_CONFIG.signature_name,
        signature_position:
            saved.signature_position ||
            baseConfig.signature_position ||
            DEFAULT_CONFIG.signature_position,
        customer_name:
            invoice?.customer?.company_name ||
            invoice?.customer?.name ||
            saved.customer_name ||
            baseConfig.customer_name ||
            "—",
        customer_address:
            invoice?.customer?.address ||
            saved.customer_address ||
            baseConfig.customer_address ||
            "",
        customer_email:
            invoice?.customer?.email ||
            saved.customer_email ||
            baseConfig.customer_email ||
            "",
        issue_date:
            invoice?.issue_date || saved.issue_date || baseConfig.issue_date || "",
        due_date:
            invoice?.due_date || saved.due_date || baseConfig.due_date || "",
        footer_text:
            saved.footer_text ??
            companyProfile?.invoice_footer ??
            baseConfig.footer_text ??
            DEFAULT_CONFIG.footer_text,
    };

    const renderItems = (items || []).map((item) => ({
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

    const renderCustomer = invoice?.customer || {
        name: renderConfig.customer_name,
        company_name: renderConfig.customer_name,
        address: renderConfig.customer_address,
        email: renderConfig.customer_email,
    };

    return (
        <section
            className="invoice-detail-template-isolated"
            style={{
                colorScheme: "light",
                isolation: "isolate",
                background: "#ffffff",
                color: renderConfig.text_color || "#26364D",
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
   PAYMENT & PROOF SECTION (TABS BERSIH, TANPA BUBBLE BERLEBIH)
========================================================= */

function PaymentSection({
    invoiceId,
    payments = [],
    proofs = [],
    pendingProofCount = 0,
    calculatedTotal,
    amountPaid,
    balanceDue,
    currency,
    onRefresh,
}) {
    const [activeTab, setActiveTab] = useState(
        pendingProofCount > 0 ? "proofs" : "history"
    );

    const [processing, setProcessing] = useState(null);
    const [preview, setPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [rejecting, setRejecting] = useState(null);
    const [reason, setReason] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [confirmApprove, setConfirmApprove] = useState(null);

    const fmt = (v) => formatCurrency(v, currency);
    const isPaid = balanceDue <= 0;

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

            const hasBOM =
                bytes.length >= 3 &&
                bytes[0] === 0xef &&
                bytes[1] === 0xbb &&
                bytes[2] === 0xbf;

            const cleanBlob = hasBOM
                ? new Blob([buffer.slice(3)], { type: originalBlob.type })
                : originalBlob;

            const url = URL.createObjectURL(cleanBlob);

            setPreview({
                url,
                type: cleanBlob.type,
                id: proof.id,
            });
        } catch (err) {
            console.error("Preview error:", err);
            setError(
                err.response?.data?.message || "Gagal membuka bukti transfer."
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
            await rejectPaymentProof(invoiceId, rejecting, reason.trim());
            setRejecting(null);
            setReason("");
            setSuccess("Bukti transfer berhasil ditolak.");
            await onRefresh();
        } catch (err) {
            setError(
                err.response?.data?.message || "Gagal menolak bukti transfer."
            );
        } finally {
            setProcessing(null);
        }
    };

    return (
        <section className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] pb-4">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setActiveTab("history")}
                        className={`invoices-filter-pill rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            activeTab === "history"
                                ? "bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)]"
                                : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                        }`}
                    >
                        Riwayat Pembayaran ({payments.length})
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab("proofs")}
                        className={`invoices-filter-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            activeTab === "proofs"
                                ? "bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)]"
                                : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                        }`}
                    >
                        <span>Bukti Transfer ({proofs.length})</span>
                        {pendingProofCount > 0 && (
                            <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                {pendingProofCount}
                            </span>
                        )}
                    </button>
                </div>

                <span
                    className={`text-xs font-bold tabular-nums ${
                        isPaid
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-[var(--app-text-secondary)]"
                    }`}
                >
                    {isPaid ? "Lunas" : `Sisa ${fmt(balanceDue)}`}
                </span>
            </div>

            {activeTab === "history" ? (
                <div className="mt-4 space-y-4">
                    <div className="grid gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 text-xs sm:grid-cols-3 sm:text-sm">
                        <div>
                            <p className="text-[11px] text-[var(--app-text-secondary)]">
                                Total Tagihan
                            </p>
                            <p className="mt-1 font-bold text-[var(--app-text)] tabular-nums">
                                {fmt(calculatedTotal)}
                            </p>
                        </div>
                        <div>
                            <p className="text-[11px] text-[var(--app-text-secondary)]">
                                Total Dibayar
                            </p>
                            <p className="mt-1 font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {fmt(amountPaid)}
                            </p>
                        </div>
                        <div>
                            <p className="text-[11px] text-[var(--app-text-secondary)]">
                                Sisa Tagihan
                            </p>
                            <p
                                className={`mt-1 font-bold tabular-nums ${
                                    isPaid
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-rose-600 dark:text-rose-400"
                                }`}
                            >
                                {isPaid ? "Lunas" : fmt(balanceDue)}
                            </p>
                        </div>
                    </div>

                    {payments.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[var(--app-text-secondary)]">
                            Belum ada pembayaran tercatat.
                        </p>
                    ) : (
                        <div className="divide-y divide-[var(--app-border)]">
                            {payments.map((p, idx) => {
                                const statusLower = (p.status || "").toLowerCase();
                                const isSuccess = [
                                    "settlement",
                                    "capture",
                                    "paid",
                                    "success",
                                ].includes(statusLower);
                                return (
                                    <div
                                        key={p.id ?? idx}
                                        className="flex items-center justify-between gap-3 py-3 text-xs first:pt-0 last:pb-0"
                                    >
                                        <div>
                                            <p className="font-semibold text-[var(--app-text)]">
                                                {p.payment_method || "Manual"}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                                                {p.paid_at
                                                    ? new Date(
                                                          p.paid_at
                                                      ).toLocaleDateString("id-ID", {
                                                          day: "numeric",
                                                          month: "short",
                                                          year: "numeric",
                                                      })
                                                    : p.created_at
                                                    ? new Date(
                                                          p.created_at
                                                      ).toLocaleDateString("id-ID", {
                                                          day: "numeric",
                                                          month: "short",
                                                          year: "numeric",
                                                      })
                                                    : "–"}
                                                {p.notes ? ` • ${p.notes}` : ""}
                                            </p>
                                        </div>

                                        <div className="text-right">
                                            <p
                                                className={`font-bold tabular-nums ${
                                                    isSuccess
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : "text-[var(--app-text-secondary)]"
                                                }`}
                                            >
                                                {fmt(p.amount)}
                                            </p>
                                            <span
                                                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                    isSuccess
                                                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                                        : "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
                                                }`}
                                            >
                                                {p.status || "unknown"}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            ) : (
                <div className="mt-4 space-y-4">
                    {error && (
                        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            {success}
                        </div>
                    )}

                    {proofs.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[var(--app-text-secondary)]">
                            Belum ada bukti transfer yang dikirim customer.
                        </p>
                    ) : (
                        <div className="divide-y divide-[var(--app-border)]">
                            {proofs.map((proof) => (
                                <div
                                    key={proof.id}
                                    className="py-3.5 first:pt-0 last:pb-0"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-bold text-[var(--app-text)] tabular-nums">
                                                {fmt(proof.amount)}
                                            </p>
                                            <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                                                Bukti #{proof.id} • Tanggal transfer:{" "}
                                                {proof.transfer_date}
                                            </p>
                                        </div>

                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                proof.status === "approved"
                                                    ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                                    : proof.status === "rejected"
                                                    ? "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                                                    : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                                            }`}
                                        >
                                            {proof.status === "approved"
                                                ? "Disetujui"
                                                : proof.status === "rejected"
                                                ? "Ditolak"
                                                : "Menunggu Verifikasi"}
                                        </span>
                                    </div>

                                    {proof.notes && (
                                        <p className="mt-2 text-xs text-[var(--app-text-secondary)]">
                                            Catatan: {proof.notes}
                                        </p>
                                    )}

                                    {proof.rejection_reason && (
                                        <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                                            Alasan penolakan: {proof.rejection_reason}
                                        </p>
                                    )}

                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handlePreview(proof)}
                                            disabled={previewLoading}
                                            className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:opacity-50"
                                        >
                                            Lihat Bukti
                                        </button>

                                        {proof.status === "pending_review" && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setConfirmApprove(proof)
                                                    }
                                                    disabled={processing !== null}
                                                    className="rounded-xl bg-[var(--app-effective-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--app-accent-contrast)] transition hover:opacity-95 disabled:opacity-50"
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
                                                    className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-400"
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
                        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4">
                            <h4 className="text-xs font-bold text-rose-700 dark:text-rose-300">
                                Alasan Penolakan
                            </h4>

                            <textarea
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                maxLength={1000}
                                rows={3}
                                placeholder="Contoh: Nominal transfer tidak sesuai dengan tagihan."
                                className="mt-2.5 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3 text-xs text-[var(--app-text)] outline-none focus:border-[var(--app-effective-accent)]"
                            />

                            <div className="mt-3 flex gap-2">
                                <button
                                    type="button"
                                    onClick={handleReject}
                                    disabled={processing !== null}
                                    className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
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
                                    className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)]"
                                >
                                    Batal
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {preview &&
                createPortal(
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                        <div className="invoices-dropdown-menu flex max-h-[90vh] w-full max-w-3xl flex-col rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-2xl">
                            <div className="mb-3 flex items-center justify-between">
                                <h4 className="text-sm font-bold text-[var(--app-text)]">
                                    Bukti Transfer #{preview.id}
                                </h4>

                                <button
                                    type="button"
                                    onClick={closePreview}
                                    className="rounded-xl border border-[var(--app-border)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                                >
                                    Tutup ✕
                                </button>
                            </div>

                            <div className="min-h-0 flex-1 overflow-auto">
                                {preview.type === "application/pdf" ? (
                                    <iframe
                                        src={preview.url}
                                        title="Bukti Transfer PDF"
                                        className="h-[70vh] w-full rounded-2xl border border-[var(--app-border)]"
                                    />
                                ) : preview.type?.startsWith("image/") ? (
                                    <img
                                        src={preview.url}
                                        alt="Bukti Transfer"
                                        className="mx-auto max-h-[70vh] max-w-full rounded-xl object-contain"
                                    />
                                ) : (
                                    <p className="p-6 text-center text-xs text-[var(--app-text-secondary)]">
                                        Format file tidak dapat ditampilkan.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            <ConfirmModal
                open={!!confirmApprove}
                type="success"
                variant="payment"
                title="Setujui Bukti Transfer?"
                message={
                    confirmApprove
                        ? `Apakah Anda yakin ingin menyetujui bukti transfer sebesar ${fmt(
                              confirmApprove.amount
                          )}? Setelah disetujui, status pembayaran invoice akan diperbarui.`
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

/* =========================================================
   BADGES & MODALS
========================================================= */

function StatusBadge({ status }) {
    const normalizedStatus = status?.toLowerCase() || "draft";

    const styles = {
        paid: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20",
        sent: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/20",
        draft: "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] border border-[var(--app-border)]",
        overdue: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/20",
        cancelled: "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] border border-[var(--app-border)]",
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
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                styles[normalizedStatus] || styles.draft
            }`}
        >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {labels[normalizedStatus] || normalizedStatus}
        </span>
    );
}

function PaymentStatusBadge({ status }) {
    const s = (status || "unpaid").toLowerCase();
    const map = {
        paid: {
            label: "Lunas",
            cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
        },
        partially_paid: {
            label: "Sebagian",
            cls: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
        },
        unpaid: {
            label: "Belum Dibayar",
            cls: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
        },
    };
    const { label, cls } = map[s] || map.unpaid;
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}
        >
            {label}
        </span>
    );
}

function InvoiceDetailLoading() {
    return (
        <div className="invoice-detail-page space-y-6">
            <div className="h-44 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="h-[640px] animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
                <div className="space-y-5">
                    <div className="h-64 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
                    <div className="h-44 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
                </div>
            </div>
        </div>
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
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !loading) {
                    onClose?.();
                }
            }}
        >
            <div
                className="invoices-dropdown-menu w-full max-w-[480px] rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-2xl"
                onMouseDown={(e) => e.stopPropagation()}
            >
                <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]">
                        <SendIcon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-bold text-[var(--app-text)]">
                            Kirim Invoice via Email
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-sm">
                            PDF invoice akan dikirim melalui Gmail yang Anda hubungkan.
                        </p>
                    </div>
                </div>

                <div className="mt-5 space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)]">
                            No. Invoice:
                        </span>
                        <span className="font-semibold text-[var(--app-text)]">
                            #{invoice.invoice_number}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)]">
                            Customer:
                        </span>
                        <span className="truncate font-semibold text-[var(--app-text)]">
                            {customer?.name || "-"}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)]">
                            Dari (Gmail):
                        </span>
                        <span className="truncate font-medium text-[var(--app-text)]">
                            {gmailStatus?.loading
                                ? "Memeriksa koneksi..."
                                : gmailStatus?.connected
                                ? gmailStatus.email
                                : "Belum terhubung"}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--app-text-secondary)]">
                            Lampiran:
                        </span>
                        <span className="truncate font-medium text-[var(--app-text)]">
                            {`Invoice-${invoice.invoice_number || "invoice"}.pdf`}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[var(--app-border)] pt-2.5">
                        <span className="text-[var(--app-text-secondary)]">
                            Email Tujuan:
                        </span>
                        {hasEmail ? (
                            <span className="truncate font-semibold text-[var(--app-effective-accent)]">
                                {customerEmail}
                            </span>
                        ) : (
                            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                Belum ada email
                            </span>
                        )}
                    </div>
                </div>

                {!gmailStatus?.loading && !gmailStatus?.connected && (
                    <p className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                        {gmailStatus?.error ||
                            "Gmail belum terhubung. Buka Company Settings → Koneksi Gmail untuk menghubungkan akun sebelum mengirim."}
                    </p>
                )}

                {!hasEmail ? (
                    <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs leading-5 text-amber-800 dark:text-amber-300">
                        <AlertIcon />
                        <div>
                            <strong>Email customer belum diisi.</strong>
                            <p className="mt-0.5">
                                Silakan lengkapi email customer pada menu{" "}
                                <strong>Customers</strong> terlebih dahulu agar
                                invoice dapat dikirimkan.
                            </p>
                        </div>
                    </div>
                ) : (
                    <p className="mt-4 text-xs text-[var(--app-text-secondary)]">
                        Pastikan email tujuan benar. Isi email memuat rincian tagihan
                        dan lampiran PDF sesuai template invoice tersimpan.
                    </p>
                )}

                <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Batal
                    </button>

                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={
                            !hasEmail ||
                            loading ||
                            !gmailStatus?.connected ||
                            gmailStatus?.loading
                        }
                        className="inline-flex h-10 min-w-[120px] items-center justify-center gap-2 rounded-xl bg-[var(--app-effective-accent)] px-5 text-xs font-semibold text-[var(--app-accent-contrast)] shadow-xs transition hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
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

/* =========================================================
   HELPERS & ICONS
========================================================= */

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
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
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

function EditIcon() {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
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