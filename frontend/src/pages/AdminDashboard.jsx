import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

const formatRupiah = (value) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);

const formatTanggal = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const parseDashboardResponse = (responseData) => {
    if (typeof responseData === "string") {
        let cleaned = responseData.trim();

        cleaned = cleaned
            .replace(/^```(?:json|php)?\s*/i, "")
            .replace(/\s*```$/, "")
            .trim();

        responseData = JSON.parse(cleaned);
    }

    if (
        !responseData ||
        typeof responseData !== "object" ||
        Array.isArray(responseData)
    ) {
        throw new Error("Format response dashboard tidak valid.");
    }

    return responseData;
};

const StatCard = ({ label, value, note, accent }) => (
    <article className="group relative overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-5 shadow-[0_3px_16px_rgba(40,75,130,0.035)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(40,75,130,0.07)] dark:!border-[#30435E] dark:!bg-[#17263B]">
        <div className={`mb-5 h-1 w-8 rounded-full ${accent}`} />

        <p className="text-sm font-medium text-slate-500 dark:!text-[#AFC1DA]">
            {label}
        </p>

        <p className="mt-3 break-words text-[27px] font-semibold leading-tight tracking-[-0.04em] text-[#1B2B45] dark:!text-white">
            {value}
        </p>

        <p className="mt-2 text-xs text-slate-400 dark:!text-[#94A3B8]">
            {note}
        </p>
    </article>
);

const SectionHeader = ({ eyebrow, title, description, action }) => (
    <div className="flex flex-wrap items-end justify-between gap-4 px-1 pb-4">
        <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-500">
                {eyebrow}
            </p>
            <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-[#1B2B45] dark:!text-[#F1F5F9]">
                {title}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:!text-[#AFC1DA]">
    {description}
</p>
        </div>

        {action}
    </div>
);

export default function AdminDashboard() {
    const navigate = useNavigate();

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboard = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get("/admin/dashboard");
            const payload = parseDashboardResponse(response.data);

            if (!payload.stats) {
                throw new Error("Data statistik tidak ditemukan.");
            }

            setData(payload);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    err.message ||
                    "Gagal mengambil data dashboard."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const stats = data?.stats;

    return (
        <main className="min-h-screen w-full bg-[#F3F7FD] px-5 py-7 text-slate-800 dark:!bg-[#0B1220] dark:!text-[#E8EEF8] sm:px-8 lg:px-10">
            <div className="mx-auto max-w-[1500px] space-y-8">

                {/* Header */}
                <header className="flex flex-wrap items-center justify-between gap-5">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                            <span className="text-blue-600">InvoicePro</span>
                            <span>/</span>
                            <span>Admin</span>
                        </div>

                        <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.045em] text-[#1B2B45] dark:!text-[#F1F5F9]">
                            Dashboard
                        </h1>

                        <p className="mt-1.5 text-sm text-slate-500">
                            Senang melihat perkembangan bisnismu hari ini.
                        </p>
                    </div>

                    <button
                        onClick={fetchDashboard}
                        disabled={loading}
                        className="inline-flex items-center gap-2 rounded-xl border border-white bg-white/80 px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700 disabled:opacity-50 dark:!border-[#30435E] dark:!bg-[#17263B] dark:!text-[#E8EEF8] dark:hover:!bg-[#243955]"
                    >
                        <span className={loading ? "animate-spin" : ""}>↻</span>
                        {loading ? "Memuat..." : "Refresh data"}
                    </button>
                </header>

                {error && (
                    <div className="rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-red-600">
                        {error}
                    </div>
                )}

                {loading && !data ? (
                    <div className="rounded-2xl border border-white bg-white/80 px-6 py-12 text-center text-sm text-slate-500 dark:!border-[#30435E] dark:!bg-[#17263B] dark:!text-[#AFC1DA]">
                        Memuat data dashboard...
                    </div>
                ) : (
                    <>
                        {/* Revenue Hero */}
                        <section className="relative overflow-hidden rounded-[22px] bg-[#203B62] px-7 py-7 text-white shadow-[0_12px_30px_rgba(31,58,96,0.10)] sm:px-9 sm:py-8">
                            <div className="relative z-10 flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="h-1.5 w-1.5 rounded-full bg-blue-300" />
                                        <p className="text-xs font-medium tracking-wide text-blue-100/80">
                                            TOTAL PENDAPATAN
                                        </p>
                                    </div>

                                    <h2 className="mt-5 break-words text-[34px] font-semibold leading-tight tracking-[-0.045em] sm:text-[44px]">
                                        {formatRupiah(stats?.total_revenue)}
                                    </h2>

                                    <p className="mt-3 text-sm text-blue-100/70">
                                        Akumulasi pendapatan dari transaksi invoice.
                                    </p>
                                </div>

                                <div className="w-fit rounded-xl border border-white/15 bg-white/[0.07] px-4 py-3">
                                    <p className="text-[10px] uppercase tracking-wider text-blue-100/60">
                                        Overview
                                    </p>
                                    <p className="mt-1 text-sm font-medium text-white">
                                        Financial Summary
                                    </p>
                                </div>
                            </div>

                            <div className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border border-white/[0.08]" />
                            <div className="pointer-events-none absolute -right-2 -top-16 h-52 w-52 rounded-full border border-white/[0.08]" />
                        </section>

                        {/* Statistics */}
                        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            <StatCard
                                label="Total Pengguna"
                                value={stats?.total_users ?? 0}
                                note="Pengguna terdaftar"
                                accent="bg-blue-400"
                            />

                            <StatCard
                                label="Total Invoice"
                                value={stats?.total_invoices ?? 0}
                                note="Invoice tercatat"
                                accent="bg-indigo-400"
                            />

                            <StatCard
                                label="Administrator"
                                value={stats?.total_admins ?? 0}
                                note="Akun administrator"
                                accent="bg-sky-400"
                            />
                        </section>

                        {/* Users */}
                        <section>
                            <SectionHeader
                                eyebrow="User Management"
                                title="Pengguna terbaru"
                                description="Aktivitas pendaftaran akun terbaru."
                                action={
                                    <button
                                        onClick={() => navigate("/admin/users")}
                                        className="rounded-lg px-3 py-2 text-sm font-semibold text-blue-600 transition hover:bg-blue-50"
                                    >
                                        Lihat semua →
                                    </button>
                                }
                            />

                            <div className="overflow-hidden rounded-2xl border border-white bg-white shadow-[0_3px_16px_rgba(40,75,130,0.035)] dark:!border-[#30435E] dark:!bg-[#17263B]">
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[620px] text-left text-sm">
                                        <thead className="bg-[#F8FAFE] text-xs font-semibold text-slate-500 dark:!bg-[#20344F] dark:!text-[#AFC1DA]">
                                            <tr>
                                                <th className="px-6 py-4">Nama</th>
                                                <th className="px-6 py-4">Email</th>
                                                <th className="px-6 py-4">Role</th>
                                                <th className="px-6 py-4">Tanggal Daftar</th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-slate-100 dark:!divide-[#30435E]">
                                            {data?.recent_users?.length ? (
                                                data.recent_users.map((item) => (
                                                    <tr
                                                        key={item.id}
                                                        className="bg-white transition-colors hover:bg-[#F8FAFE] dark:!bg-[#17263B] dark:hover:!bg-[#243955]"
                                                    >
                                                        <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-800">
                                                            {item.name}
                                                        </td>

                                                        <td className="px-6 py-4 text-slate-500">
                                                            {item.email}
                                                        </td>

                                                        <td className="px-6 py-4">
                                                            <span
                                                                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                                                                    item.role === "admin"
                                                                        ? "bg-purple-100 text-purple-700 dark:!bg-[#37265C] dark:!text-[#D8B4FE]"
                                                                        : "bg-blue-100 text-blue-700 dark:!bg-[#1E3A5F] dark:!text-[#93C5FD]"
                                                                }`}
                                                            >
                                                                {item.role}
                                                            </span>
                                                        </td>

                                                        <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                                                            {formatTanggal(item.created_at)}
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td
                                                        colSpan="4"
                                                        className="px-6 py-10 text-center text-sm text-slate-400"
                                                    >
                                                        Belum ada data pengguna.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>

                       {/* Invoices */}
<section>
    <SectionHeader
        eyebrow="Transaction Overview"
        title="Invoice terbaru"
        description="Pantau transaksi yang baru tercatat."
    />

    <div className="overflow-hidden rounded-2xl border border-white bg-white shadow-[0_3px_16px_rgba(40,75,130,0.035)] dark:!border-[#30435E] dark:!bg-[#17263B]">
        <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-[#F8FAFE] text-xs font-semibold text-slate-500 dark:!bg-[#20344F] dark:!text-[#AFC1DA]">
                    <tr>
                        <th className="px-6 py-4">Nomor Invoice</th>
                        <th className="px-6 py-4">Customer</th>
                        <th className="px-6 py-4">Total</th>
                        <th className="px-6 py-4">Status</th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:!divide-[#30435E]">
                    {data?.recent_invoices?.length ? (
                        data.recent_invoices.map((invoice) => (
                            <tr
                                key={invoice.id}
                                className="bg-white transition-colors hover:bg-[#F8FAFE] dark:!bg-[#17263B] dark:hover:!bg-[#243955]"
                            >
                                <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-800 dark:!text-[#F1F5F9]">
                                    {invoice.invoice_number || `INV-${invoice.id}`}
                                </td>

                                <td className="px-6 py-4 text-slate-500 dark:!text-[#AFC1DA]">
                                    {invoice.customer?.name || "-"}
                                </td>

                                <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-800 dark:!text-[#F1F5F9]">
                                    {formatRupiah(invoice.total)}
                                </td>

                                <td className="px-6 py-4">
                                    <span
                                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                                            String(invoice.payment_status || "").toLowerCase() === "paid"
                                                ? "bg-green-100 text-green-700 dark:!bg-[#123D31] dark:!text-[#6EE7B7]"
                                                : String(invoice.payment_status || "").toLowerCase() === "pending"
                                                ? "bg-amber-100 text-amber-700 dark:!bg-[#4A3517] dark:!text-[#FCD34D]"
                                                : "bg-slate-100 text-slate-600 dark:!bg-[#243955] dark:!text-[#C9D8ED]"
                                        }`}
                                    >
                                        {invoice.payment_status || "Belum diketahui"}
                                    </span>
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td
                                colSpan="4"
                                className="px-6 py-10 text-center text-sm text-slate-400 dark:!text-[#AFC1DA]"
                            >
                                Belum ada data invoice.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    </div>
</section>
                    </>
                )}
            </div>
        </main>
    );
}
