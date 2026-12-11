import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    getPublicPayment,
    submitPublicPaymentProof,
} from "../api/publicPayments";

const formatCurrency = (amount, currency = "IDR") =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency,
        maximumFractionDigits: currency === "IDR" ? 0 : 2,
    }).format(Number(amount || 0));

const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

const localDate = () => {
    const date = new Date();
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000)
        .toISOString()
        .slice(0, 10);
};

const statusConfig = {
    paid: {
        label: "Berhasil",
        color: "text-green-700",
        bg: "bg-green-50",
    },
    pending: {
        label: "Menunggu",
        color: "text-amber-700",
        bg: "bg-amber-50",
    },
    expired: {
        label: "Kedaluwarsa",
        color: "text-red-700",
        bg: "bg-red-50",
    },
    failed: {
        label: "Gagal",
        color: "text-red-700",
        bg: "bg-red-50",
    },
    cancelled: {
        label: "Dibatalkan",
        color: "text-gray-600",
        bg: "bg-gray-100",
    },
};

const proofStatus = {
    pending_review: {
        label: "Menunggu Verifikasi",
        color: "text-amber-700",
        bg: "bg-amber-50",
    },
    approved: {
        label: "Disetujui",
        color: "text-green-700",
        bg: "bg-green-50",
    },
    rejected: {
        label: "Ditolak",
        color: "text-red-700",
        bg: "bg-red-50",
    },
};

const normalizeStatus = (status) => {
    const value = String(status || "").toLowerCase();

    if (["settlement", "capture", "paid"].includes(value)) {
        return "paid";
    }

    if (["expire", "expired"].includes(value)) {
        return "expired";
    }

    if (["deny", "failed"].includes(value)) {
        return "failed";
    }

    if (["cancel", "cancelled"].includes(value)) {
        return "cancelled";
    }

    return "pending";
};

const getStatus = (status) =>
    statusConfig[normalizeStatus(status)] || statusConfig.pending;

const formatMethod = (method, gateway) => {
    const value = String(method || gateway || "-")
        .replaceAll("_", " ")
        .toUpperCase();

    return value === "MIDTRANS" ? "Midtrans" : value;
};

export default function PaymentFinish() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");

    const [payment, setPayment] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [notes, setNotes] = useState("");
    const [proofFile, setProofFile] = useState(null);

    const [submitting, setSubmitting] = useState(false);
    const [uploadMessage, setUploadMessage] = useState("");
    const [uploadError, setUploadError] = useState("");

    const fetchPayment = useCallback(async () => {
        if (!token) return;

        try {
       const response = await getPublicPayment(token);
setPayment(response.data);
            setError("");
        } catch (err) {
            setError(
                err.response?.status === 404
                    ? "Data pembayaran tidak ditemukan atau tautan tidak valid."
                    : "Tidak dapat mengambil informasi pembayaran."
            );
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        if (!token) {
            setError("Tautan pembayaran tidak valid.");
            setLoading(false);
            return;
        }

        let active = true;

        const fetch = async () => {
            try {
                const response = await getPublicPayment(token);

if (active) {
   setPayment(response.data);
    setError("");
}
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.status === 404
                            ? "Data pembayaran tidak ditemukan atau tautan tidak valid."
                            : "Tidak dapat mengambil informasi pembayaran."
                    );
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        fetch();

        const interval = setInterval(fetch, 5000);

        return () => {
            active = false;
            clearInterval(interval);
        };
    }, [token]);

    const handleUpload = async (e) => {
        e.preventDefault();

        setUploadError("");
        setUploadMessage("");

        if (!proofFile) {
            setUploadError("Pilih file bukti transfer terlebih dahulu.");
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "application/pdf",
        ];

        if (!allowedTypes.includes(proofFile.type)) {
            setUploadError("Format file harus JPG, PNG, atau PDF.");
            return;
        }

        if (proofFile.size > 5 * 1024 * 1024) {
            setUploadError("Ukuran file maksimal 5 MB.");
            return;
        }

        const numericAmount = Number(
            payment?.summary?.balance_due ?? 0
        );

        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            setUploadError("Tidak ada sisa tagihan yang perlu dibayar.");
            return;
        }

        const formData = new FormData();
        formData.append("amount", numericAmount.toFixed(2));
        formData.append("proof", proofFile);
        formData.append("notes", notes);

        setSubmitting(true);

        try {
            const response = await submitPublicPaymentProof(
                token,
                formData
            );

            setUploadMessage(
                response.message ||
                "Bukti transfer berhasil dikirim."
            );

            setNotes("");
            setProofFile(null);

            await fetchPayment();
        } catch (err) {
            const errors = err.response?.data?.errors;

            setUploadError(
                errors
                    ? Object.values(errors).flat().join(" ")
                    : err.response?.data?.message ||
                      "Gagal mengunggah bukti transfer."
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 border-t-blue-600 mx-auto mb-4" />
                    <p className="text-gray-600">
                        Memeriksa status pembayaran...
                    </p>
                </div>
            </main>
        );
    }

    if (error || !payment) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
                <div className="bg-white rounded-2xl shadow-sm p-8 max-w-md w-full text-center">
                    <h1 className="text-xl font-bold text-gray-900 mb-3">
                        Informasi Pembayaran
                    </h1>
                    <p className="text-red-600 mb-6">{error}</p>
                    <Link to="/" className="text-blue-600 font-semibold hover:underline">
                        Kembali ke halaman utama
                    </Link>
                </div>
            </main>
        );
    }

    const currency = payment.currency || "IDR";
const currentStatus = normalizeStatus(payment.payment?.status);
const balanceDue = Number(payment.summary?.balance_due ?? 0);
const isCancelled = payment.invoice_status === "cancelled" || currentStatus === "cancelled";

const isPaid =
    balanceDue <= 0 ||
    payment.summary?.payment_status === "paid";

const isTransactionSuccessful = currentStatus === "paid";
const transactionAmount = Number(payment.payment?.amount ?? 0);

const effectiveStatus = isCancelled
    ? "cancelled"
    : currentStatus;

const status =
    statusConfig[effectiveStatus] || statusConfig.pending;
    const history = (payment.payments || []).filter((item) => {
        const isMidtrans = item.gateway === "midtrans" || item.payment_method === "midtrans";
        if (!isMidtrans) return true;
        const s = String(item.status || "").toLowerCase();
        return ["settlement", "capture", "expired", "failed", "cancelled"].includes(s);
    });

    const proofs = payment.proofs || [];

   const bank = payment.bank_details;
const va = payment.va_details;

const paymentGateway = String(
    payment.payment?.gateway || ""
).toLowerCase();

const isManualPayment = paymentGateway === "manual";
const isMidtransPayment = paymentGateway === "midtrans";

    const pendingProof = proofs.some(
        (proof) => proof.status === "pending_review"
    );

    const latestProof = proofs[0];

    const canUpload =
    isManualPayment &&
    Boolean(bank?.bank_account_number) &&
    balanceDue > 0 &&
    !isCancelled &&
    !isPaid &&
    effectiveStatus !== "expired" &&
    effectiveStatus !== "failed" &&
    !pendingProof;

    return (
        <main className="min-h-screen bg-gray-50 py-10 px-4">
            <div className="max-w-2xl mx-auto">

                {/* HEADER */}
                <div className="text-center mb-8">
                    <h1 className="text-2xl font-bold text-gray-900">
                        InvoicePro
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Payment Confirmation
                    </p>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">

                    {/* STATUS */}
                    <div className={`p-8 text-center ${status.bg}`}>
                        <div className={`text-4xl mb-3 ${status.color}`}>
                            {effectiveStatus === "paid" ? "✓" : effectiveStatus === "cancelled" ? "✕" : "○"}
                        </div>

                        <h2 className={`text-xl font-bold ${status.color}`}>
                            {effectiveStatus === "paid"
                                ? "Pembayaran Berhasil"
                                : effectiveStatus === "cancelled"
                                    ? "Invoice Dibatalkan"
                                    : status.label === "Menunggu"
                                        ? "Menunggu Pembayaran"
                                        : `Pembayaran ${status.label}`}
                        </h2>

                        <p className="text-sm text-gray-600 mt-2">
                            {effectiveStatus === "cancelled"
                                ? "Invoice ini telah dibatalkan oleh penerbit."
                                : effectiveStatus === "paid"
    ? (
        isPaid
            ? "Pembayaran berhasil. Tagihan invoice telah lunas."
            : "Pembayaran berhasil diterima. Masih terdapat sisa tagihan."
    )
                                    : effectiveStatus === "expired"
                                        ? "Transaksi ini telah kedaluwarsa. Hubungi penerbit invoice untuk meminta tautan pembayaran baru jika tagihan masih aktif."
                                        : effectiveStatus === "failed"
                                            ? "Transaksi gagal. Hubungi penerbit invoice untuk meminta metode atau tautan pembayaran baru."
                                            : "Status transaksi pembayaran Anda."}
                        </p>
                        {effectiveStatus === "expired" && payment.payment?.expired_at && (
                            <p className="text-xs text-red-600 mt-2 font-medium">
                                Kedaluwarsa: {formatDate(payment.payment.expired_at)}
                            </p>
                        )}
                        {effectiveStatus === "pending" && payment.payment?.expired_at && (
                            <p className="text-xs text-amber-700 mt-2 font-medium">
                                Bayar sebelum: {formatDate(payment.payment.expired_at)}
                            </p>
                        )}
                    </div>

                    <div className="p-6 space-y-8">

                        {/* INVOICE SUMMARY */}
                        <section>
                            <div className="text-center mb-6">
                                <p className="text-sm text-gray-500">
                                    Nominal Transaksi
                                </p>
                                <h3 className="text-3xl font-bold text-gray-900 mt-2">
                                    {formatCurrency(transactionAmount, currency)}
                                </h3>
                            </div>

                            <div className="border-t border-gray-100 pt-5 space-y-4">
                                <SummaryRow
                                    label="Nomor Invoice"
                                    value={payment.invoice_number}
                                />
                                <SummaryRow
                                    label="Total Invoice"
                                    value={formatCurrency(payment.summary.total, currency)}
                                />
                                <SummaryRow
                                    label="Total Dibayar"
                                    value={formatCurrency(payment.summary.amount_paid, currency)}
                                />
<SummaryRow
    label="Sisa Tagihan"
    value={formatCurrency(balanceDue, currency)}
    bold
/>
                                <SummaryRow
                                    label="Status Invoice"
                                    value={payment.summary.payment_status.replaceAll("_", " ")}
                                />
                                <SummaryRow
    label="ID Transaksi"
    value={payment.payment?.transaction_id || "-"}
/>

<SummaryRow
    label="Metode Pembayaran"
    value={formatMethod(
        payment.payment?.payment_method,
        payment.payment?.gateway
    )}
/>

<SummaryRow
    label="Tanggal Pembayaran"
    value={formatDate(payment.payment?.paid_at)}
/>

<SummaryRow
    label="Nominal Transaksi"
    value={formatCurrency(transactionAmount, currency)}
/>
                            </div>
                        </section>

                        {/* BANK DETAILS */}
                       {isManualPayment && bank && (
                            <section className="border-t border-gray-100 pt-6">
                                <h3 className="text-lg font-bold text-gray-900 mb-4">
                                    Informasi Rekening Pembayaran
                                </h3>

                                <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 space-y-3">
                                    <SummaryRow
                                        label="Bank"
                                        value={bank.bank_name || "-"}
                                    />
                                    <SummaryRow
                                        label="Nomor Rekening"
                                        value={bank.bank_account_number}
                                    />
                                    <SummaryRow
                                        label="Atas Nama"
                                        value={bank.bank_account_name || "-"}
                                    />
                                </div>

                                <p className="text-xs text-gray-500 mt-3">
                                    Silakan transfer sesuai nominal tagihan
                                    ke rekening perusahaan di atas.
                                </p>
                            </section>
                        )}

                        {/* VA DETAILS - Online Payment (Midtrans) */}
                        {isMidtransPayment && va && va.va_number && (
                            <section className="border-t border-gray-100 pt-6">
                                <h3 className="text-lg font-bold text-gray-900 mb-4">Informasi Virtual Account</h3>
                                <div className="bg-green-50 border border-green-100 rounded-xl p-5 space-y-3">
                                    <SummaryRow label="Bank" value={(va.va_bank || "-").toUpperCase()} />
                                    <div className="flex justify-between gap-4">
                                        <span className="text-gray-500 text-sm">Nomor VA</span>
                                        <span className="text-sm font-bold text-gray-900 font-mono">{va.va_number}</span>
                                    </div>
                                </div>
                                <p className="text-xs text-gray-500 mt-3">Transfer ke nomor VA di atas. Konfirmasi otomatis.</p>
                            </section>
                        )}

                        {/* UPLOAD PROOF */}
                        {canUpload && (
                            <section className="border-t border-gray-100 pt-6">
                                <h3 className="text-lg font-bold text-gray-900 mb-2">
                                    Upload Bukti Transfer
                                </h3>

                                <p className="text-sm text-gray-500 mb-5">
                                    Setelah melakukan transfer, unggah bukti
                                    pembayaran untuk diperiksa pemilik invoice.
                                </p>

                                <form onSubmit={handleUpload} className="space-y-4">

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Nominal Transfer
                                        </label>

                                        <input
                                            type="text"
                                            value={formatCurrency(balanceDue, currency)}
                                            readOnly
                                            className="w-full rounded-lg border border-gray-200 bg-gray-100 px-4 py-3 font-semibold text-gray-800 cursor-not-allowed"
                                        />

                                        <p className="text-xs text-gray-500 mt-1">
                                            Nominal otomatis mengikuti sisa tagihan invoice.
                                        </p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Tanggal Transfer
                                        </label>
                                        <input
                                            type="text"
                                            value={new Date(`${localDate()}T00:00:00`).toLocaleDateString("id-ID", {
                                                day: "2-digit",
                                                month: "2-digit",
                                                year: "numeric",
                                            })}
                                            readOnly
                                            aria-readonly="true"
                                            className="w-full rounded-lg border border-gray-300 bg-gray-100 px-4 py-3 text-gray-700 cursor-not-allowed"
                                        />
                                        <p className="text-xs text-gray-500 mt-1">
                                            Tanggal otomatis mengikuti tanggal saat bukti pembayaran dikirim.
                                        </p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Bukti Transfer
                                        </label>
                                        <input
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.pdf"
                                            required
                                            onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                                            className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                                        />
                                        <p className="text-xs text-gray-400 mt-1">
                                            JPG, PNG, PDF. Maksimal 5 MB.
                                        </p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Catatan (Opsional)
                                        </label>
                                        <textarea
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            rows={3}
                                            maxLength={1000}
                                            placeholder="Tambahkan catatan pembayaran..."
                                            className="w-full rounded-lg border border-gray-300 px-4 py-3"
                                        />
                                    </div>

                                    {uploadError && (
                                        <div className="bg-red-50 text-red-700 rounded-lg p-3 text-sm">
                                            {uploadError}
                                        </div>
                                    )}

                                    {uploadMessage && (
                                        <div className="bg-green-50 text-green-700 rounded-lg p-3 text-sm">
                                            {uploadMessage}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full rounded-lg bg-blue-600 text-white font-semibold py-3 hover:bg-blue-700 disabled:opacity-50"
                                    >
                                        {submitting
                                            ? "Mengunggah..."
                                            : "Kirim Bukti Pembayaran"}
                                    </button>
                                </form>
                            </section>
                        )}

                        {/* PROOF HISTORY */}
                        {proofs.length > 0 && (
                            <section className="border-t border-gray-100 pt-6">
                                <h3 className="text-lg font-bold text-gray-900 mb-4">
                                    Riwayat Bukti Transfer
                                </h3>

                                <div className="space-y-3">
                                    {proofs.map((proof) => {
                                        const config =
                                            proofStatus[proof.status] ||
                                            proofStatus.pending_review;

                                        return (
                                            <div
                                                key={proof.id}
                                                className="border border-gray-100 rounded-xl p-4"
                                            >
                                                <div className="flex justify-between gap-3">
                                                    <div>
                                                        <p className="font-semibold text-sm">
                                                            {formatCurrency(proof.amount, currency)}
                                                        </p>
                                                        <p className="text-xs text-gray-500 mt-1">
                                                            Tanggal transfer: {proof.transfer_date}
                                                        </p>
                                                    </div>

                                                    <span className={`h-fit px-2 py-1 rounded-md text-xs font-semibold ${config.color} ${config.bg}`}>
                                                        {config.label}
                                                    </span>
                                                </div>

                                                {proof.rejection_reason && (
                                                    <p className="text-sm text-red-600 mt-3">
                                                        Alasan penolakan: {proof.rejection_reason}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        )}

                        {/* WAITING REVIEW */}
                        {pendingProof && (
                            <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
                                <p className="font-semibold text-amber-800 text-sm">
                                    Bukti pembayaran sedang diverifikasi.
                                </p>
                                <p className="text-xs text-amber-700 mt-1">
                                    Pembayaran belum dianggap lunas sampai pemilik
                                    invoice menyetujui bukti transfer.
                                </p>
                            </div>
                        )}

                        {isCancelled && (
                            <div className="bg-gray-100 border border-gray-300 rounded-xl p-4 text-sm text-gray-700">
                                <p className="font-semibold mb-1">Invoice Dibatalkan</p>
                                <p className="text-xs text-gray-600">
                                    Invoice ini telah dibatalkan oleh penerbit. Pembayaran tidak lagi dapat dilakukan.
                                </p>
                            </div>
                        )}

                      {isPaid && !isCancelled && (
                            <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-sm text-green-800">
                                <p className="font-semibold mb-1">Invoice Lunas</p>
                                <p className="text-xs text-green-700">
                                    Tagihan untuk invoice ini sudah lunas sepenuhnya. Terima kasih atas pembayaran Anda.
                                </p>
                            </div>
                        )}

                        {effectiveStatus === "expired" && balanceDue > 0 && !isCancelled && (
                            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800">
                                <p className="font-semibold mb-1">Transaksi Ini Kedaluwarsa</p>
                                <p className="text-xs text-red-700">
                                    Batas waktu pembayaran telah lewat. Hubungi pemilik invoice untuk mendapatkan tautan baru.
                                </p>
                                {payment.payment?.expired_at && (
                                    <p className="text-xs text-red-600 mt-2 font-medium">
                                        Kedaluwarsa pada: {formatDate(payment.payment.expired_at)}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* NO BANK ACCOUNT */}
                        {!bank && balanceDue > 0 && !isCancelled && !isPaid && (
                            <div className="bg-amber-50 rounded-xl p-4 text-sm text-amber-800">
                                Informasi rekening transfer belum tersedia.
                                Silakan hubungi penerbit invoice.
                            </div>
                        )}

                        {/* PAYMENT HISTORY */}
                        <section className="border-t border-gray-100 pt-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-bold text-gray-900">
                                    Payment History
                                </h3>
                                <span className="text-xs text-gray-500">
                                    {history.length} transaksi
                                </span>
                            </div>

                            {history.length === 0 ? (
                                <p className="text-sm text-gray-500 text-center py-6">
                                    Belum ada riwayat pembayaran.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {history.map((item) => {
                                        const itemStatus = getStatus(item.status);

                                        return (
                                            <div
                                                key={item.id}
                                                className="border border-gray-100 rounded-xl p-4"
                                            >
                                                <div className="flex justify-between gap-3">
                                                    <div>
                                                        <p className="font-semibold text-sm">
                                                            {formatMethod(item.payment_method, item.gateway)}
                                                        </p>
                                                        <p className="text-xs text-gray-500 mt-1">
                                                            {item.transaction_id || "-"}
                                                        </p>
                                                        <p className="text-xs text-gray-400 mt-2">
                                                            {formatDate(item.paid_at || item.created_at)}
                                                        </p>
                                                    </div>

                                                    <div className="text-right">
                                                        <p className="font-bold text-sm">
                                                            {formatCurrency(item.amount, currency)}
                                                        </p>
                                                        <span className={`inline-block mt-2 px-2 py-1 rounded-md text-xs font-semibold ${itemStatus.color} ${itemStatus.bg}`}>
                                                            {itemStatus.label}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        <div className="bg-blue-50 rounded-xl p-4">
                            <p className="text-xs text-blue-700 text-center">
                                Status pembayaran akan diperbarui setelah
                                bukti transfer disetujui oleh pemilik invoice.
                            </p>
                        </div>

                    </div>
                </div>

                <p className="text-center text-xs text-gray-400 mt-6">
                    Powered by InvoicePro
                </p>
            </div>
        </main>
    );
}

function SummaryRow({ label, value, bold = false }) {
    return (
        <div className="flex justify-between gap-4">
            <span className="text-gray-500 text-sm">{label}</span>
            <span className={`text-sm text-right ${bold ? "font-bold text-gray-900" : "font-medium text-gray-800"}`}>
                {value}
            </span>
        </div>
    );
}
