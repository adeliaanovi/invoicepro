import { useEffect, useState } from "react";
import axios from "../api/axios";

export default function AdminSubscriptions() {
    const [subscriptions, setSubscriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");

    useEffect(() => {
        fetchSubscriptions();
    }, []);

    const fetchSubscriptions = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await axios.get("/admin/subscriptions");

            setSubscriptions(
                response.data.data || response.data.subscriptions || []
            );
        } catch (err) {
            console.error("Gagal mengambil langganan:", err);

            setError(
                err.response?.data?.message ||
                    "Gagal mengambil data langganan."
            );
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (date) => {
        if (!date) return "-";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "-";

        return parsedDate.toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const formatPrice = (price) => {
        if (price === null || price === undefined) return "-";

        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0,
        }).format(Number(price));
    };

    const getStatusStyle = (status) => {
        const normalized = String(status || "").toLowerCase();

        if (
            ["active", "aktif", "paid", "success"].includes(normalized)
        ) {
            return "bg-emerald-50 text-emerald-700 border border-emerald-100";
        }

        if (
            ["pending", "trial", "trialing"].includes(normalized)
        ) {
            return "bg-amber-50 text-amber-700 border border-amber-100";
        }

        if (
            [
                "expired",
                "cancelled",
                "canceled",
                "inactive",
                "failed",
            ].includes(normalized)
        ) {
            return "bg-red-50 text-red-600 border border-red-100";
        }

        return "bg-slate-100 text-slate-600 border border-slate-200";
    };

    const getStatusLabel = (status) => {
        if (!status) return "Tidak diketahui";

        const normalized = String(status).toLowerCase();

        const labels = {
            active: "Aktif",
            aktif: "Aktif",
            paid: "Berbayar",
            success: "Berhasil",
            pending: "Pending",
            trial: "Trial",
            trialing: "Trial",
            expired: "Expired",
            cancelled: "Dibatalkan",
            canceled: "Dibatalkan",
            inactive: "Tidak aktif",
            failed: "Gagal",
        };

        return labels[normalized] || status;
    };

    const filteredSubscriptions = subscriptions.filter((item) => {
        const keyword = search.toLowerCase().trim();

        if (!keyword) return true;

        const userName = item.user?.name || "";
        const userEmail = item.user?.email || "";
        const planName = item.plan?.name || "";
        const status = item.status || "";

        return [userName, userEmail, planName, status]
            .join(" ")
            .toLowerCase()
            .includes(keyword);
    });

    const activeCount = subscriptions.filter((item) =>
        ["active", "aktif"].includes(
            String(item.status || "").toLowerCase()
        )
    ).length;

    const pendingCount = subscriptions.filter((item) =>
        ["pending", "trial", "trialing"].includes(
            String(item.status || "").toLowerCase()
        )
    ).length;

    return (
        <div className="min-h-screen bg-[#F3F7FD] p-4 text-slate-800 sm:p-6 lg:p-8 dark:!bg-[#0B1220] dark:!text-[#F1F5F9]">
            {/* HEADER */}
            <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-[#3266B8]">
                            InvoicePro
                        </span>

                        <span className="text-slate-300">/</span>

                        <span className="text-slate-400">
                            Admin
                        </span>

                        <span className="text-slate-300">/</span>

                        <span className="text-slate-500">
                            Langganan
                        </span>
                    </div>

                    <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:!text-[#F1F5F9]">
                        Manajemen Langganan
                    </h1>

                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:!text-[#AFC1DA]">
                        Pantau paket dan status langganan seluruh
                        pengguna.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={fetchSubscriptions}
                    disabled={loading}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <span className="mr-2 text-base">
                        ↻
                    </span>

                    {loading ? "Memuat..." : "Refresh Data"}
                </button>
            </div>

            {/* SUMMARY */}
            <div className="mb-6 grid gap-4 sm:grid-cols-3">
                {/* TOTAL */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:!border-[#30435E] dark:!bg-[#17263B] dark:!shadow-none">
                    <div className="mb-4 h-1 w-10 rounded-full bg-[#5B8DEF]" />

                    <p className="text-sm font-medium text-slate-500">
                        Total Langganan
                    </p>

                    <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                        {subscriptions.length}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                        Seluruh data langganan
                    </p>
                </div>

                {/* ACTIVE */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 h-1 w-10 rounded-full bg-emerald-400" />

                    <p className="text-sm font-medium text-slate-500">
                        Langganan Aktif
                    </p>

                    <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-600">
                        {activeCount}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                        Status aktif
                    </p>
                </div>

                {/* PENDING */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 h-1 w-10 rounded-full bg-amber-400" />

                    <p className="text-sm font-medium text-slate-500">
                        Menunggu
                    </p>

                    <p className="mt-2 text-3xl font-bold tracking-tight text-amber-600">
                        {pendingCount}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                        Pending atau trial
                    </p>
                </div>
            </div>

            {/* MAIN TABLE PANEL */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:!border-[#30435E] dark:!bg-[#17263B] dark:!shadow-none">
                {/* PANEL HEADER */}
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#4D7FD1]">
                            Subscription Management
                        </p>

                        <h2 className="mt-1.5 text-lg font-semibold text-slate-900 dark:!text-[#F1F5F9]">
                            Daftar Langganan
                        </h2>

                        <p className="mt-1 text-sm text-slate-400">
                            Informasi pengguna, paket, dan masa
                            berlaku.
                        </p>
                    </div>

                    <div className="w-full sm:max-w-xs">
                        <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                                ⌕
                            </span>

                            <input
                                type="text"
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                                placeholder="Cari pengguna atau paket..."
                                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#6C9AEF] focus:ring-4 focus:ring-blue-50 dark:!border-[#30435E] dark:!bg-[#0F1B2D] dark:!text-[#F1F5F9] dark:placeholder:!text-[#94A3B8] dark:focus:!border-[#60A5FA] dark:focus:!ring-blue-500/20"
                            />
                        </div>
                    </div>
                </div>

                {/* LOADING */}
                {loading ? (
                    <div className="p-14 text-center">
                        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#4D7FD1]" />

                        <p className="text-sm font-medium text-slate-500">
                            Memuat data langganan...
                        </p>
                    </div>
                ) : error ? (
                    /* ERROR */
                    <div className="p-10 text-center">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-sm font-bold text-red-600">
                            !
                        </div>

                        <p className="mt-4 text-sm font-medium text-red-600">
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={fetchSubscriptions}
                            className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                        >
                            Coba Lagi
                        </button>
                    </div>
                ) : filteredSubscriptions.length === 0 ? (
                    /* EMPTY STATE */
                    <div className="p-14 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 text-lg text-slate-400">
                            ▤
                        </div>

                        <p className="mt-4 font-semibold text-slate-700">
                            {subscriptions.length === 0
                                ? "Belum ada data langganan"
                                : "Data tidak ditemukan"}
                        </p>

                        <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-400">
                            {subscriptions.length === 0
                                ? "Data langganan pengguna akan muncul di sini."
                                : "Coba gunakan kata kunci pencarian lain."}
                        </p>

                        {search && subscriptions.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                className="mt-4 text-sm font-semibold text-[#3266B8] hover:text-[#28579E]"
                            >
                                Hapus pencarian
                            </button>
                        )}
                    </div>
                ) : (
                    /* TABLE */
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px] text-left text-sm">
                            <thead className="border-b border-slate-100 bg-slate-50/80 dark:!border-[#30435E] dark:!bg-[#20344F]">
                                <tr>
                                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Pengguna
                                    </th>

                                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Paket
                                    </th>

                                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Harga
                                    </th>

                                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Status
                                    </th>

                                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Mulai
                                    </th>

                                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Berakhir
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100 dark:!divide-[#30435E]">
                                {filteredSubscriptions.map(
                                    (item) => (
                                        <tr
                                            key={item.id}
                                            className="bg-white transition-colors duration-200 hover:bg-[#F8FAFE] dark:!bg-[#17263B] dark:hover:!bg-[#243955]"
                                        >
                                            {/* USER */}
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FF] text-sm font-bold text-[#4D7FD1]">
                                                        {(
                                                            item.user
                                                                ?.name ||
                                                            "?"
                                                        )
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>

                                                    <div className="min-w-0">
                                                        <div className="truncate font-semibold text-slate-800">
                                                            {item.user
                                                                ?.name ||
                                                                "-"}
                                                        </div>

                                                        <div className="mt-0.5 truncate text-xs text-slate-400">
                                                            {item.user
                                                                ?.email ||
                                                                "-"}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* PLAN */}
                                            <td className="px-5 py-4">
                                                <span className="font-medium text-slate-700">
                                                    {item.plan
                                                        ?.name || "-"}
                                                </span>
                                            </td>

                                            {/* PRICE */}
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <span className="font-semibold text-slate-700">
                                                    {formatPrice(
                                                        item.plan
                                                            ?.price
                                                    )}
                                                </span>
                                            </td>

                                            {/* STATUS */}
                                            <td className="px-5 py-4">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(
                                                        item.status
                                                    )}`}
                                                >
                                                    <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current opacity-70" />

                                                    {getStatusLabel(
                                                        item.status
                                                    )}
                                                </span>
                                            </td>

                                            {/* START */}
                                            <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                                                {formatDate(
                                                    item.starts_at
                                                )}
                                            </td>

                                            {/* END */}
                                            <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                                                {item.ends_at
                                                    ? formatDate(
                                                          item.ends_at
                                                      )
                                                    : "Tidak terbatas"}
                                            </td>
                                        </tr>
                                    )
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* FOOTER */}
                {!loading &&
                    !error &&
                    filteredSubscriptions.length > 0 && (
                        <div className="flex flex-col justify-between gap-2 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center">
                            <p className="text-xs text-slate-400">
                                Menampilkan{" "}
                                <span className="font-medium text-slate-500">
                                    {filteredSubscriptions.length}
                                </span>{" "}
                                dari{" "}
                                <span className="font-medium text-slate-500">
                                    {subscriptions.length}
                                </span>{" "}
                                langganan
                            </p>

                            {search && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setSearch("")
                                    }
                                    className="text-xs font-semibold text-[#3266B8] hover:text-[#28579E]"
                                >
                                    Reset pencarian
                                </button>
                            )}
                        </div>
                    )}
            </div>
        </div>
    );
}