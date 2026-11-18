import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPaymentReport } from "../api/payments";
import { API_BASE_URL } from "../api/axios";

const money = (value, currency = "IDR") =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: String(currency || "IDR").toUpperCase(),
        maximumFractionDigits: currency === "IDR" ? 0 : 2,
    }).format(Number(value || 0));

const dateTime = (value) => {
    if (!value) return "-";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "-"
        : date.toLocaleString("id-ID", {
            dateStyle: "medium",
            timeStyle: "short",
        });
};

const statusMeta = {
    settlement: ["Berhasil", "bg-emerald-50 text-emerald-700"],
    capture: ["Berhasil", "bg-emerald-50 text-emerald-700"],
    pending: ["Menunggu", "bg-amber-50 text-amber-700"],
    expired: ["Kedaluwarsa", "bg-rose-50 text-rose-700"],
    failed: ["Gagal", "bg-rose-50 text-rose-700"],
    cancelled: ["Dibatalkan", "bg-slate-100 text-slate-600"],
};

function SummaryCard({ label, value, helper }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
            <p className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">{value}</p>
            {helper && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{helper}</p>}
        </div>
    );
}

export default function PaymentHistory() {
    const [summary, setSummary] = useState({});
    const [payments, setPayments] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [filters, setFilters] = useState({
        search: "",
        status: "",
        method: "",
        from: "",
        to: "",
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isForbidden, setIsForbidden] = useState(false);
    const [exporting, setExporting] = useState(false);

    const handleExportCsv = async () => {
        try {
            setExporting(true);
            const token = localStorage.getItem("token");
           const baseUrl = API_BASE_URL;
            const response = await fetch(baseUrl + "/payments/report/export", {
                headers: {
                    Authorization: "Bearer " + token,
                },
            });
            if (!response.ok) {
                throw new Error("Gagal mengekspor laporan pembayaran.");
            }
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "payment-report-" + new Date().toISOString().slice(0, 10) + ".csv";
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (e) {
            alert(e.message || "Gagal mengunduh file CSV.");
        } finally {
            setExporting(false);
        }
    };

    const load = useCallback(async (page = 1, activeFilters = filters) => {
        setLoading(true);
        setError("");
        try {
            const params = Object.fromEntries(
                Object.entries({ ...activeFilters, page }).filter(([, value]) => value !== "")
            );
            const result = await getPaymentReport(params);
            setSummary(result?.summary || {});
            setPayments(result?.payments?.data || []);
            setMeta({
                current_page: result?.payments?.current_page || 1,
                last_page: result?.payments?.last_page || 1,
                total: result?.payments?.total || 0,
            });
        } catch (err) {
            if (err?.response?.status === 403) {
                setIsForbidden(true);
            }
            setError(err?.response?.data?.message || "Riwayat pembayaran gagal dimuat.");
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        load(1);
    }, []);

    const updateFilter = (key, value) =>
        setFilters((current) => ({ ...current, [key]: value }));

    const applyFilters = (event) => {
        event.preventDefault();
        load(1, filters);
    };

    return (
        <div className="space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">Keuangan</p>
                    <h1 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">Riwayat Pembayaran</h1>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Pantau pembayaran invoice yang berhasil, tertunda, dan gagal.
                    </p>
                </div>
                {!isForbidden && (
                    <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={exporting || loading}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        {exporting ? "Mengekspor..." : "Export CSV (Pro)"}
                    </button>
                )}
            </header>

            {isForbidden ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-8 text-center dark:border-amber-900/50 dark:bg-amber-950/20">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300 text-2xl">
                        👑
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Fitur Eksklusif Paket Pro</h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
                        Laporan keuangan lengkap dan riwayat pembayaran invoice customer hanya tersedia untuk pengguna paket Pro. Tingkatkan paket Anda untuk menikmati fitur ini.
                    </p>
                    <div className="mt-6 flex justify-center gap-3">
                        <Link
                            to="/subscription"
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition"
                        >
                            Upgrade ke Pro Sekarang
                        </Link>
                    </div>
                </div>
            ) : (<>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <SummaryCard
                    label="Total pembayaran terkonfirmasi"
                    value={money(summary.total_confirmed)}
                    helper={`${summary.successful_transactions || 0} transaksi berhasil`}
                />
                <SummaryCard
                    label="Pembayaran manual"
                    value={money(summary.manual_confirmed)}
                    helper="Transfer/cash yang dicatat"
                />
                <SummaryCard
                    label="Pembayaran online"
                    value={money(summary.online_confirmed)}
                    helper="Midtrans terverifikasi"
                />
                <SummaryCard
                    label="Pembayaran tertunda"
                    value={money(summary.pending_amount)}
                    helper={`${summary.pending_transactions || 0} transaksi pending`}
                />
            </section>

            <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                Total pembayaran terkonfirmasi adalah jumlah transaksi invoice berstatus settlement/capture.
                Angka ini merupakan catatan pembayaran di InvoicePro, bukan bukti bahwa dana settlement sudah masuk ke rekening bank.
            </div>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <form onSubmit={applyFilters} className="grid grid-cols-1 gap-3 md:grid-cols-6">
                    <input
                        value={filters.search}
                        onChange={(e) => updateFilter("search", e.target.value)}
                        placeholder="Cari invoice / customer / transaksi"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm md:col-span-2 dark:border-slate-600 dark:bg-slate-900"
                    />
                    <select
                        value={filters.status}
                        onChange={(e) => updateFilter("status", e.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    >
                        <option value="">Semua status</option>
                        <option value="settlement">Berhasil</option>
                        <option value="capture">Capture</option>
                        <option value="pending">Pending</option>
                        <option value="expired">Expired</option>
                        <option value="failed">Gagal</option>
                        <option value="cancelled">Dibatalkan</option>
                    </select>
                    <select
                        value={filters.method}
                        onChange={(e) => updateFilter("method", e.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    >
                        <option value="">Semua metode</option>
                        <option value="manual">Manual</option>
                        <option value="midtrans">Midtrans</option>
                    </select>
                    <input
                        type="date"
                        value={filters.from}
                        onChange={(e) => updateFilter("from", e.target.value)}
                        aria-label="Dari tanggal"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    />
                    <input
                        type="date"
                        value={filters.to}
                        onChange={(e) => updateFilter("to", e.target.value)}
                        aria-label="Sampai tanggal"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    />
                    <div className="flex gap-2 md:col-span-6">
                        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                            Terapkan Filter
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const cleared = { search: "", status: "", method: "", from: "", to: "" };
                                setFilters(cleared);
                                load(1, cleared);
                            }}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-600 dark:text-slate-200"
                        >
                            Reset
                        </button>
                    </div>
                </form>
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-700">
                    <div>
                        <h2 className="font-semibold text-slate-900 dark:text-white">Transaksi Pembayaran</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{meta.total} transaksi</p>
                    </div>
                </div>

                {error && <p className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-500">Memuat riwayat pembayaran...</div>
                ) : payments.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">Belum ada transaksi pembayaran.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900/60">
                                <tr>
                                    <th className="px-4 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Invoice / Customer</th>
                                    <th className="px-4 py-3">Metode</th>
                                    <th className="px-4 py-3">ID Transaksi</th>
                                    <th className="px-4 py-3 text-right">Nominal</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {payments.map((payment) => {
                                    const status = statusMeta[payment.status] || [payment.status || "-", "bg-slate-100 text-slate-600"];
                                    const invoice = payment.invoice;
                                    const customer = invoice?.customer?.name || invoice?.customer?.company_name || "-";
                                    const method = payment.gateway === "midtrans"
                                        ? `Midtrans${payment.payment_method ? ` · ${payment.payment_method}` : ""}`
                                        : payment.payment_method || "Manual";
                                    return (
                                        <tr key={payment.id} className="text-slate-700 dark:text-slate-200">
                                            <td className="whitespace-nowrap px-4 py-3">{dateTime(payment.paid_at || payment.created_at)}</td>
                                            <td className="px-4 py-3">
                                                {invoice ? (
                                                    <Link to={`/invoices/${invoice.id}`} className="font-semibold text-blue-600 hover:underline">
                                                        {invoice.invoice_number}
                                                    </Link>
                                                ) : "-"}
                                                <p className="mt-0.5 text-xs text-slate-500">{customer}</p>
                                            </td>
                                            <td className="px-4 py-3">{method}</td>
                                            <td className="max-w-[190px] truncate px-4 py-3 font-mono text-xs" title={payment.transaction_id || ""}>{payment.transaction_id || "-"}</td>
                                            <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{money(payment.amount, invoice?.currency)}</td>
                                            <td className="px-4 py-3">
                                                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${status[1]}`}>{status[0]}</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
                    <span className="text-slate-500">Halaman {meta.current_page} dari {meta.last_page}</span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={loading || meta.current_page <= 1}
                            onClick={() => load(meta.current_page - 1)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40 dark:border-slate-600"
                        >Sebelumnya</button>
                        <button
                            type="button"
                            disabled={loading || meta.current_page >= meta.last_page}
                            onClick={() => load(meta.current_page + 1)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40 dark:border-slate-600"
                        >Berikutnya</button>
                    </div>
                </div>
            </section>
            </>
        )}
        </div>
    );
}
