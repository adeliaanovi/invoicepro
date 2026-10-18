
import { useEffect, useState } from "react";
import api from "../api/axios";
import * as Select from "@radix-ui/react-select";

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
        className:
            "bg-emerald-100 text-emerald-700 dark:!bg-[#123D31] dark:!text-[#6EE7B7]",
    },
    pending: {
        label: "Pending",
        className:
            "bg-amber-100 text-amber-700 dark:!bg-[#4A3517] dark:!text-[#FCD34D]",
    },
    expired: {
        label: "Kedaluwarsa",
        className:
            "bg-red-100 text-red-700 dark:!bg-[#57252D] dark:!text-[#FDA4AF]",
    },
    cancelled: {
        label: "Dibatalkan",
        className:
            "bg-purple-100 text-purple-700 dark:!bg-[#3B2B45] dark:!text-[#D8B4FE]",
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
        color: "text-[#1B2B45] dark:!text-[#F1F5F9]",
    },
    {
        label: "Berhasil",
        value: stats.total_success || 0,
        color: "text-[#059669] dark:!text-[#6EE7B7]",
    },
    {
        label: "Pending",
        value: stats.total_pending || 0,
        color: "text-[#D97706] dark:!text-[#FCD34D]",
    },
    {
        label: "Kedaluwarsa",
        value: stats.total_expired || 0,
        color: "text-[#E11D48] dark:!text-[#FDA4AF]",
    },
    {
        label: "Dibatalkan",
        value: stats.total_cancelled || 0,
        color: "text-[#9333EA] dark:!text-[#D8B4FE]",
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
                    Pantau seluruh transaksi pembayaran InvoicePro.
                </p>
            </div>

            {/* TOTAL REVENUE */}
            <div className="rounded-2xl bg-[#17243A] p-6 text-white shadow-sm">
                <p className="text-sm text-slate-300">
                    Total Pendapatan Berhasil
                </p>

                <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
                    {formatRupiah(stats.total_revenue)}
                </h2>

                <p className="mt-2 text-xs text-slate-400">
                    Dihitung dari transaksi berstatus berhasil.
                </p>
            </div>

            {/* STATISTICS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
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

            {/* TRANSACTION TABLE */}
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

                            <Select.Root
    value={status || "all"}
    onValueChange={(value) => {
        setStatus(value === "all" ? "" : value);
        setPage(1);
    }}
>
    <Select.Trigger
        aria-label="Filter Status Pembayaran"
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-[inherit] text-sm font-normal text-slate-700 outline-none transition-all duration-200 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 sm:min-w-[190px] dark:!border-[#30435E] dark:!bg-[#0F1B2D] dark:!text-[#F1F5F9]"
    >
        <Select.Value placeholder="Semua Status" />

        <Select.Icon className="ml-3 shrink-0 text-slate-400 dark:text-[#AFC1DA]">
            <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="m6 9 6 6 6-6" />
            </svg>
        </Select.Icon>
    </Select.Trigger>

    <Select.Portal>
        <Select.Content
            position="popper"
            side="bottom"
            align="start"
            sideOffset={6}
            className="z-[100] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:!border-[#30435E] dark:!bg-[#17263B]"
        >
            <Select.Viewport>
                {[
                    { value: "all", label: "Semua Status" },
                    { value: "settlement", label: "Berhasil" },
                    { value: "pending", label: "Pending" },
                    { value: "expired", label: "Kedaluwarsa" },
                    { value: "cancelled", label: "Dibatalkan" },
                ].map((option) => (
                    <Select.Item
                        key={option.value}
                        value={option.value}
                        className="relative flex cursor-pointer select-none items-center rounded-lg px-4 py-3 font-[inherit] text-sm font-normal text-slate-700 outline-none transition-colors data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 dark:!text-[#F1F5F9] dark:data-[highlighted]:!bg-[#23476C] dark:data-[highlighted]:!text-white"
                    >
                        <Select.ItemText>
                            {option.label}
                        </Select.ItemText>
                    </Select.Item>
                ))}
            </Select.Viewport>
        </Select.Content>
    </Select.Portal>
</Select.Root>
                        </div>
                    </div>
                </div>

                {/* ERROR */}
                {error && (
                    <div className="m-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
                        {error}
                    </div>
                )}

                {/* TABLE */}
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

                        <tbody className="divide-y divide-slate-100 dark:!divide-[#30435E]">

                            {loading ? (
                                <tr>
                                    <td
                                        colSpan="6"
                                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition-all duration-200 ease-in-out hover:bg-slate-50 hover:shadow-md active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:!border-[#30435E] dark:!bg-[#17263B] dark:!text-[#AFC1DA] dark:hover:!bg-[#2563EB] dark:hover:!text-white"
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
                                            label: payment.status || "-",
                                            className: "bg-slate-100 text-slate-600",
                                        };

                                    return (
                                        <tr
                                            key={payment.id}
                                            className="bg-white transition-colors duration-200 hover:bg-slate-50 dark:!bg-[#17263B] dark:hover:!bg-[#243955]"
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
                            onClick={() => {
                                setPage((current) => Math.max(1, current - 1));
                            }}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Sebelumnya
                        </button>

                        <span className="px-2 text-sm text-slate-600">
                            {pagination.current_page || 1} / {pagination.last_page || 1}
                        </span>

                        <button
                            disabled={!pagination.next_page_url || loading}
                            onClick={() => {
                                setPage((current) => current + 1);
                            }}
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
