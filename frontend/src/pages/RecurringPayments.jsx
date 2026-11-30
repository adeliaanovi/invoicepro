import { useCallback, useEffect, useState } from "react";
import ConfirmModal from "../components/ConfirmModal";
import {
    getRecurringPayments,
    cancelRecurringPayment,
} from "../api/recurringPayments";

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const intervalLabels = {
    weekly: "Mingguan",
    monthly: "Bulanan",
    yearly: "Tahunan",
};

export default function RecurringPayments() {
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [target, setTarget] = useState(null);
    const [stopping, setStopping] = useState(false);
    const [notice, setNotice] = useState("");

    const loadSchedules = useCallback(async () => {
        try {
            setError("");
            const data = await getRecurringPayments();
            setSchedules(data.recurring_payments || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Gagal memuat daftar recurring."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadSchedules();
    }, [loadSchedules]);

    const handleStop = async () => {
        if (!target) return;

        try {
            setStopping(true);
            await cancelRecurringPayment(target.id);

            setTarget(null);
            setNotice("Recurring berhasil dihentikan.");
            await loadSchedules();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Gagal menghentikan recurring."
            );
        } finally {
            setStopping(false);
        }
    };

    const activeCount = schedules.filter(
        (item) => item.status === "active"
    ).length;

    const stoppedCount = schedules.filter(
        (item) => item.status !== "active"
    ).length;

    return (
        <div className="space-y-6">
            <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    Invoice Management
                </p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                    Recurring Invoices
                </h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Kelola jadwal invoice berulang dan pantau tanggal penerbitan berikutnya.
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <SummaryCard
                    label="Total Jadwal"
                    value={schedules.length}
                />
                <SummaryCard
                    label="Aktif"
                    value={activeCount}
                />
                <SummaryCard
                    label="Berhenti"
                    value={stoppedCount}
                />
            </div>

            {notice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    {notice}
                    <button
                        type="button"
                        onClick={() => setNotice("")}
                        className="ml-3 font-semibold"
                    >
                        Tutup
                    </button>
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                    <button
                        type="button"
                        onClick={() => {
                            setError("");
                            setLoading(true);
                            loadSchedules();
                        }}
                        className="ml-3 font-semibold underline"
                    >
                        Coba lagi
                    </button>
                </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-700">
                    <div>
                        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                            Daftar Recurring
                        </h2>
                        <p className="mt-1 text-xs text-slate-400">
                            Jadwal invoice berulang milik akun Anda
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setLoading(true);
                            loadSchedules();
                        }}
                        disabled={loading}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                        Muat ulang
                    </button>
                </div>

                {loading ? (
                    <div className="px-5 py-12 text-center text-sm text-slate-400">
                        Memuat jadwal recurring...
                    </div>
                ) : schedules.length === 0 ? (
                    <div className="px-5 py-14 text-center">
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                            Belum ada recurring invoice
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                            Jadwal recurring yang dibuat akan muncul di sini.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[760px] text-left">
                            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400 dark:bg-slate-800/70">
                                <tr>
                                    <th className="px-5 py-3">Invoice</th>
                                    <th className="px-5 py-3">Customer</th>
                                    <th className="px-5 py-3">Interval</th>
                                    <th className="px-5 py-3">Berikutnya</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {schedules.map((item) => {
                                    const invoice = item.invoice;
                                    const isActive = item.status === "active";

                                    return (
                                        <tr key={item.id}>
                                            <td className="px-5 py-4">
                                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                                    {invoice?.invoice_number ||
                                                        `Invoice #${invoice?.id || item.invoice_id}`}
                                                </p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Mulai {formatDate(item.start_date)}
                                                </p>
                                            </td>

                                            <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                                                {invoice?.customer?.name || "—"}
                                            </td>

                                            <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                                                {intervalLabels[item.interval] || item.interval}
                                            </td>

                                            <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                                                {isActive
                                                    ? formatDate(item.next_payment_date)
                                                    : "—"}
                                            </td>

                                            <td className="px-5 py-4">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                                        isActive
                                                            ? "bg-emerald-50 text-emerald-700"
                                                            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                                                    }`}
                                                >
                                                    {isActive ? "Aktif" : "Berhenti"}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4 text-right">
                                                {isActive ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => setTarget(item)}
                                                        className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                                                    >
                                                        Hentikan
                                                    </button>
                                                ) : (
                                                    <span className="text-xs text-slate-400">
                                                        Tidak ada aksi
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <ConfirmModal
                open={Boolean(target)}
                title="Hentikan Recurring?"
                message="Jadwal invoice berikutnya akan dihentikan. Invoice yang sudah terbit dan riwayat pembayarannya tidak akan dihapus."
                confirmText="Ya, Hentikan"
                cancelText="Batal"
                loading={stopping}
                loadingText="Menghentikan..."
                onConfirm={handleStop}
                onCancel={() => {
                    if (!stopping) setTarget(null);
                }}
            />
        </div>
    );
}

function SummaryCard({ label, value }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-400">
                {label}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
                {value}
            </p>
        </div>
    );
}
