
import { useEffect, useState } from "react";
import api from "../api/axios";

const formatRupiah = (value) => {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value || 0));
};

const formatDate = (value) => {
    if (!value) return "-";

    return new Date(value).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

const statusConfig = {
    settlement: {
        label: "Berhasil",
        className: "bg-emerald-50 text-emerald-700",
    },
    capture: {
        label: "Berhasil",
        className: "bg-emerald-50 text-emerald-700",
    },
    pending: {
        label: "Pending",
        className: "bg-amber-50 text-amber-700",
    },
    expire: {
        label: "Kedaluwarsa",
        className: "bg-slate-100 text-slate-600",
    },
    expired: {
        label: "Kedaluwarsa",
        className: "bg-slate-100 text-slate-600",
    },
    cancel: {
        label: "Dibatalkan",
        className: "bg-rose-50 text-rose-700",
    },
    cancelled: {
        label: "Dibatalkan",
        className: "bg-rose-50 text-rose-700",
    },
    deny: {
        label: "Ditolak",
        className: "bg-rose-50 text-rose-700",
    },
    failure: {
        label: "Gagal",
        className: "bg-rose-50 text-rose-700",
    },
};

export default function AdminPayments() {
    const [payments, setPayments] = useState([]);
    const [stats, setStats] = useState({});
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        fetchPayments();
    }, [search, status, page]);

    const fetchPayments = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/admin/payments/report", {
                params: {
                    search: search || undefined,
                    status: status || undefined,
                    page,
                },
            });

            setPayments(response.data.payments?.data || []);
            setStats(response.data.stats || {});
            setPagination(response.data.payments || {});
        } catch (err) {
            console.error("Gagal mengambil laporan pembayaran:", err);

            setError(
                err.response?.data?.message ||
                "Laporan pembayaran gagal dimuat."
            );
        } finally {
            setLoading(false);
        }
    };

    const statCards = [
        {
            label: "Total Transaksi",
            value: stats.total_transactions || 0,
            color: "text-slate-800",
        },
        {
            label: "Berhasil",
            value: stats.total_success || 0,
            color: "text-emerald-600",
        },
        {
            label: "Pending",
            value: stats.total_pending || 0,
            color: "text-amber-600",
        },
        {
            label: "Kedaluwarsa",
            value: stats.total_expired || 0,
            color: "text-slate-500",
        },
    ];

    return (
        <div className="space-y-7">

            {/* HEADER */}
            <div>
                <p className="text-sm font-medium text-blue-600">
                    Administration
                </p>

                <h1 className="mt-1 text-2xl font-bold text-slate-800 sm:text-3xl">
                    Laporan Pembayaran
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    Pantau transaksi dan pendapatan InvoicePro.
                </p>
            </div>

            {/* REVENUE */}
            <div className="rounded-2xl bg-[#17243A] p-6 text-white shadow-sm">
                <p className="text-sm text-slate-300">
                    Total Pendapatan Berhasil
                </p>

                <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
                    {formatRupiah(stats.total_revenue)}
                </h2>

                <p className="mt-2 text-xs text-slate-400">
                    Berdasarkan transaksi berstatus settlement.
                </p>
            </div>

            {/* STATISTICS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map((item) => (
                    <div
                        key={item.label}
                        className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
                    >
                        <p className="text-sm text-slate-500">
                            {item.label}
                        </p>

                        <h3 className={`mt-3 text-2xl font-bold ${item.color}`}>
                            {item.value}
                        </h3>
                    </div>
                ))}
            </div>

            {/* TABLE */}
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">

                <div className="border-b border-slate-100 p-5 sm:p-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

                        <div>
                            <h2 className="text-lg font-bold text-slate-800">
                                Riwayat Transaksi
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Daftar pembayaran pengguna.
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder="Cari nama atau transaksi..."
                                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:w-64"
                            />

                            <select
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    setPage(1);
                                }}
                                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-400"
                            >
                                <option value="">Semua Status</option>
                                <option value="settlement">Berhasil</option>
                                <option value="pending">Pending</option>
                                <option value="expire">Kedaluwarsa</option>
                                <option value="cancel">Dibatalkan</option>
                                <option value="deny">Ditolak</option>
                                <option value="failure">Gagal</option>
                            </select>
                        </div>
                    </div>
                </div>

                {error && (
                    <div className="m-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
                        {error}
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left text-sm">

                        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                            <tr>
                                <th className="px-5 py-4 font-semibold">
                                    Transaksi
                                </th>
                                <th className="px-5 py-4 font-semibold">
                                    Pengguna
                                </th>
                                <th className="px-5 py-4 font-semibold">
                                    Jenis
                                </th>
                                <th className="px-5 py-4 font-semibold">
                                    Jumlah
                                </th>
                                <th className="px-5 py-4 font-semibold">
                                    Status
                                </th>
                                <th className="px-5 py-4 font-semibold">
                                    Tanggal
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan="6"
                                        className="px-5 py-12 text-center text-slate-500"
                                    >
                                        Memuat data transaksi...
                                    </td>
                                </tr>
                            ) : payments.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan="6"
                                        className="px-5 py-12 text-center text-slate-500"
                                    >
                                        Belum ada transaksi pembayaran.
                                    </td>
                                </tr>
                            ) : (
                                payments.map((payment) => {
                                    const currentStatus =
                                        statusConfig[payment.status] || {
                                            label: payment.status || "Tidak diketahui",
                                            className: "bg-slate-100 text-slate-600",
                                        };

                                    return (
                                        <tr
                                            key={payment.id}
                                            className="transition hover:bg-slate-50/70"
                                        >
                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-slate-800">
                                                    {payment.transaction_id || `PAY-${payment.id}`}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-400">
                                                    ID #{payment.id}
                                                </p>
                                            </td>

                                            <td className="px-5 py-4">
                                                <p className="font-medium text-slate-700">
                                                    {payment.user?.name || "-"}
                                                </p>

                                                <p className="mt-1 text-xs text-slate-400">
                                                    {payment.user?.email || "-"}
                                                </p>
                                            </td>

                                            <td className="px-5 py-4 text-slate-600">
                                                {payment.payment_type || (
                                                    payment.invoice_id
                                                        ? "Invoice"
                                                        : payment.subscription_id
                                                            ? "Subscription"
                                                            : "-"
                                                )}
                                            </td>

                                            <td className="px-5 py-4 font-semibold text-slate-800">
                                                {formatRupiah(payment.amount)}
                                            </td>

                                            <td className="px-5 py-4">
                                                <span
                                                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${currentStatus.className}`}
                                                >
                                                    {currentStatus.label}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4 text-slate-500">
                                                {formatDate(payment.created_at)}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* PAGINATION */}
                <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">

                    <p className="text-sm text-slate-500">
                        Menampilkan {pagination.from || 0}–{pagination.to || 0} dari {pagination.total || 0} transaksi
                    </p>

                    <div className="flex items-center gap-2">
                        <button
                            disabled={!pagination.prev_page_url || loading}
                            onClick={() => setPage((current) => Math.max(1, current - 1))}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Sebelumnya
                        </button>

                        <span className="px-2 text-sm text-slate-600">
                            {pagination.current_page || 1} / {pagination.last_page || 1}
                        </span>

                        <button
                            disabled={!pagination.next_page_url || loading}
                            onClick={() => setPage((current) => current + 1)}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Berikutnya
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
