import { useState, useEffect } from "react";
import {
    checkOnlinePaymentFeature,
    createManualPaymentLink,
    createOnlinePaymentLink,
} from "../../api/invoices";

/**
 * Modal untuk memilih dan membuat tautan pembayaran invoice.
 *
 * Menyediakan dua pilihan:
 * 1. Manual Transfer - rekening bank perusahaan (semua paket)
 * 2. Online Payment - Midtrans Snap (hanya Pro)
 *
 * Setelah tautan berhasil dibuat, URL disalin ke clipboard dan
 * invoice detail di-refresh untuk menampilkan status terkini.
 */
export default function SendPaymentLinkModal({
    open,
    invoice,
    onClose,
    onSuccess,
}) {
    const [step, setStep] = useState("choose"); // "choose" | "created"
    const [method, setMethod] = useState(null);  // "manual" | "online"
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [paymentUrl, setPaymentUrl] = useState("");
    const [copied, setCopied] = useState(false);
    const [canUseOnline, setCanUseOnline] = useState(false);
    const [checkingFeature, setCheckingFeature] = useState(true);

   useEffect(() => {
    if (!open) return;

    setCheckingFeature(true);

    checkOnlinePaymentFeature()
        .then((data) => {
            const canUse = data?.can_use_online_payment ?? false;
            setCanUseOnline(canUse);
            setMethod(canUse ? "online" : "manual");
        })
        .catch(() => {
            setCanUseOnline(false);
            setMethod("manual");
        })
        .finally(() => setCheckingFeature(false));
}, [open]);

    useEffect(() => {
        if (!open) return;
        setCheckingFeature(true);
        checkOnlinePaymentFeature()
            .then((data) => setCanUseOnline(data?.can_use_online_payment ?? false))
            .catch(() => setCanUseOnline(false))
            .finally(() => setCheckingFeature(false));
    }, [open]);

    if (!open || !invoice) return null;

    const hasBank = Boolean(
        invoice?.company_snapshot?.bank_account_number ||
        invoice?.bank_details?.bank_account_number
    );

    const currency = invoice?.currency || "IDR";
    const total    = Number(invoice?.total || 0);
    const balanceDue = Number(invoice?.balance_due ?? total);

    const formatCurrency = (amount) =>
        new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency,
            maximumFractionDigits: currency === "IDR" ? 0 : 2,
        }).format(amount);

    const handleCreate = async () => {
        if (!method) {
            setError("Pilih metode pembayaran terlebih dahulu.");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const data = method === "online"
                ? await createOnlinePaymentLink(invoice.id)
                : await createManualPaymentLink(invoice.id);

            const url = data?.data?.payment_url || data?.data?.redirect_url || "";
            setPaymentUrl(url);
            setStep("created");
            if (onSuccess) onSuccess();
        } catch (err) {
            const msg = err?.response?.data?.message
                || err?.response?.data?.errors?.invoice?.[0]
                || "Gagal membuat tautan pembayaran.";
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(paymentUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            /* ignore */
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">

                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <h2 className="text-base font-bold text-slate-800">
                        {step === "choose" ? "Kirim Tautan Pembayaran" : "Tautan Berhasil Dibuat"}
                    </h2>
                    <button
                        onClick={onClose}
                        className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                    >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div className="px-6 py-5 space-y-4">

                    {step === "choose" && (
                        <>
                            {/* Invoice summary */}
                            <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Invoice</span>
                                    <span className="font-semibold">#{invoice.invoice_number}</span>
                                </div>
                                <div className="flex justify-between mt-1">
                                    <span className="text-slate-500">Sisa Tagihan</span>
                                    <span className="font-bold text-slate-900">{formatCurrency(balanceDue)}</span>
                                </div>
                            </div>

                            {/* Method selection */}
                            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                                Pilih Metode Pembayaran
                            </p>

                            {/* Manual Transfer */}
                            <label
                                className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
                                    method === "manual"
                                        ? "border-blue-600 bg-blue-50"
                                        : "border-slate-200 hover:border-slate-300"
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="payment_method"
                                    value="manual"
                                    checked={method === "manual"}
                                    onChange={() => setMethod("manual")}
                                    className="mt-0.5 h-4 w-4 accent-blue-600"
                                />
                                <div className="flex-1">
                                    <p className="font-semibold text-slate-800">Transfer Manual</p>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {hasBank
                                            ? "Customer transfer ke rekening bank perusahaan, lalu upload bukti transfer."
                                            : "Kirim instruksi rekening ke customer. Tersedia untuk semua paket."}
                                    </p>
                                    <span className="mt-1 inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                                        Free & Pro
                                    </span>
                                </div>
                            </label>

                            {/* Online Payment */}
                            <label
                                className={`flex items-start gap-3 rounded-xl border-2 p-4 transition ${
                                    checkingFeature
                                        ? "cursor-not-allowed opacity-60 border-slate-200"
                                        : canUseOnline
                                        ? method === "online"
                                            ? "border-blue-600 bg-blue-50 cursor-pointer"
                                            : "border-slate-200 hover:border-slate-300 cursor-pointer"
                                        : "cursor-not-allowed opacity-60 border-slate-200"
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="payment_method"
                                    value="online"
                                    checked={method === "online"}
                                    onChange={() => canUseOnline && setMethod("online")}
                                    disabled={!canUseOnline || checkingFeature}
                                    className="mt-0.5 h-4 w-4 accent-blue-600"
                                />
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        <p className="font-semibold text-slate-800">Online Payment</p>
                                        {!canUseOnline && !checkingFeature && (
                                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                                                Pro Only
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {checkingFeature
                                            ? "Memeriksa paket..."
                                            : canUseOnline
                                            ? "Customer bayar via Midtrans (bank transfer, GoPay, QRIS, dsb). Konfirmasi otomatis."
                                            : "Upgrade ke paket Pro untuk mengaktifkan pembayaran online via Midtrans."}
                                    </p>
                                    {canUseOnline && (
                                        <span className="mt-1 inline-block rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                                            Midtrans · Auto-verified
                                        </span>
                                    )}
                                </div>
                            </label>

                            {error && (
                                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                                    {error}
                                </div>
                            )}

                            {/* Notice for online payment */}
                            {method === "online" && (
                                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                                    <strong>Catatan:</strong> Pembayaran online menggunakan Midtrans Sandbox.
                                    Dana tidak benar-benar berpindah. Konfirmasi melalui webhook otomatis.
                                </div>
                            )}
                        </>
                    )}

                    {step === "created" && (
                        <>
                            <div className="rounded-xl bg-green-50 border border-green-200 p-4 text-center">
                                <div className="text-3xl mb-2">✅</div>
                                <p className="font-semibold text-green-800">Tautan berhasil dibuat!</p>
                                <p className="text-xs text-green-700 mt-1">
                                    Bagikan tautan berikut ke customer untuk menyelesaikan pembayaran.
                                </p>
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                <p className="text-xs text-slate-500 mb-1">Tautan Pembayaran</p>
                                <p className="text-xs break-all text-slate-800 font-mono leading-relaxed">
                                    {paymentUrl}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleCopy}
                                className={`w-full rounded-xl py-2.5 text-sm font-semibold transition ${
                                    copied
                                        ? "bg-green-600 text-white"
                                        : "bg-slate-800 text-white hover:bg-slate-700"
                                }`}
                            >
                                {copied ? "✓ Tersalin!" : "Salin Tautan"}
                            </button>
                        </>
                    )}

                </div>

                {/* Footer actions */}
                {step === "choose" && (
                    <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={loading}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition disabled:opacity-50"
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={handleCreate}
                            disabled={loading || !method || checkingFeature}
                            className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? "Membuat..." : "Buat Tautan"}
                        </button>
                    </div>
                )}

                {step === "created" && (
                    <div className="flex justify-end border-t border-slate-100 px-6 py-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl bg-slate-800 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 transition"
                        >
                            Selesai
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
