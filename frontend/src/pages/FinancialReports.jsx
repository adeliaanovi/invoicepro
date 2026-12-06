import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getReportSummary } from "../api/reports";
import { getSalesReport } from "../api/reports";
import PaymentHistory from "./PaymentHistory";
import { getCustomerReport } from "../api/reports";
import { getProductReport } from "../api/reports";
import { exportBusinessReport } from "../api/reports";

const tabs = [
    { id: "summary", label: "Ringkasan Bisnis" },
    { id: "sales", label: "Penjualan" },
    { id: "payments", label: "Pembayaran" },
    { id: "customers", label: "Pelanggan" },
    { id: "products", label: "Produk" },
    { id: "export", label: "Export Laporan" },
];

const money = (value) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const today = new Date();
const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

const cardClass =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800";

function SummaryCard({ title, value, helper, valueClass }) {
    return (
        <div className={cardClass}>
            <p className="text-sm text-slate-500 dark:text-slate-400">
                {title}
            </p>
            <p className={`mt-2 text-xl font-bold ${valueClass}`}>
                {value}
            </p>
            <p className="mt-1 text-xs text-slate-400">
                {helper}
            </p>
        </div>
    );
}


function BusinessSummary() {
    const [startDate, setStartDate] = useState(formatDate(firstDay));
    const [endDate, setEndDate] = useState(formatDate(today));
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadSummary = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const data = await getReportSummary({
                start_date: startDate,
                end_date: endDate,
            });

            setReport(data);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                "Gagal memuat ringkasan bisnis."
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate]);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Ringkasan Bisnis
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Gambaran umum aktivitas penjualan dan pembayaran invoice.
                </p>
            </div>

            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    loadSummary();
                }}
                className={`${cardClass} flex flex-wrap items-end gap-3`}
            >
                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Dari tanggal
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Sampai tanggal
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                    {loading ? "Memuat..." : "Tampilkan"}
                </button>
            </form>

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Memuat ringkasan bisnis...
                    </p>
                </div>
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            title="Total Invoice"
                            value={Number(report.total_invoices || 0).toLocaleString("id-ID")}
                            helper="Invoice diterbitkan"
                            valueClass="text-blue-600"
                        />

                        <SummaryCard
                            title="Nilai Penjualan"
                            value={money(report.sales_total)}
                            helper="Total nilai invoice diterbitkan"
                            valueClass="text-slate-900 dark:text-white"
                        />

                        <SummaryCard
                            title="Pembayaran Diterima"
                            value={money(report.payments_received)}
                            helper="Transaksi settlement / capture"
                            valueClass="text-emerald-600"
                        />

                        <SummaryCard
                            title="Sisa Tagihan"
                            value={money(report.outstanding)}
                            helper="Total tagihan yang belum dibayar"
                            valueClass="text-amber-600"
                        />
                    </div>

                    <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                        Periode penjualan dan invoice berdasarkan tanggal
                        penerbitan invoice. Pembayaran diterima berdasarkan
                        tanggal pembayaran berhasil (paid_at). Karena itu,
                        kedua indikator dapat memiliki periode transaksi
                        yang berbeda.
                    </div>
                </>
            ) : (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Data ringkasan belum tersedia.
                    </p>
                </div>
            )}
        </div>
    );
}

const invoiceStatusLabels = {
    draft: "Draft",
    sent: "Terkirim",
    paid: "Lunas",
    overdue: "Terlambat",
    cancelled: "Dibatalkan",
};

function SalesReport() {
    const [startDate, setStartDate] = useState(formatDate(firstDay));
    const [endDate, setEndDate] = useState(formatDate(today));
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadReport = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const data = await getSalesReport({
                start_date: startDate,
                end_date: endDate,
            });

            setReport(data);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                "Gagal memuat laporan penjualan."
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate]);

    useEffect(() => {
        loadReport();
    }, [loadReport]);

    const monthlySales = report?.monthly_sales || [];
    const statusSummary = report?.status_summary || [];

    const maxSales = Math.max(
        ...monthlySales.map((item) => Number(item.total_sales || 0)),
        1
    );

    const formatMonth = (value) => {
        if (!value) return "-";

        const [year, month] = value.split("-").map(Number);

        return new Date(year, month - 1, 1).toLocaleDateString(
            "id-ID",
            { month: "short", year: "numeric" }
        );
    };

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Laporan Penjualan
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Pantau nilai penjualan, jumlah invoice, dan perkembangan
                    penjualan bisnis.
                </p>
            </div>

            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    loadReport();
                }}
                className={`${cardClass} flex flex-wrap items-end gap-3`}
            >
                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Dari tanggal
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Sampai tanggal
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                    {loading ? "Memuat..." : "Tampilkan"}
                </button>
            </form>

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Memuat laporan penjualan...
                    </p>
                </div>
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <SummaryCard
                            title="Total Invoice"
                            value={Number(report.total_invoices || 0).toLocaleString("id-ID")}
                            helper="Invoice diterbitkan pada periode ini"
                            valueClass="text-blue-600"
                        />

                        <SummaryCard
                            title="Total Penjualan"
                            value={money(report.total_sales)}
                            helper="Nilai invoice selain draft dan dibatalkan"
                            valueClass="text-emerald-600"
                        />
                    </div>

                    <section className={cardClass}>
                        <div className="mb-5">
                            <h3 className="font-semibold text-slate-900 dark:text-white">
                                Tren Penjualan Bulanan
                            </h3>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Nilai penjualan berdasarkan tanggal penerbitan invoice.
                            </p>
                        </div>

                        {monthlySales.length === 0 ? (
                            <p className="py-8 text-center text-sm text-slate-500">
                                Belum ada data penjualan pada periode ini.
                            </p>
                        ) : (
                            <div className="space-y-5">
                                {monthlySales.map((item) => {
                                    const sales = Number(item.total_sales || 0);
                                    const width = (sales / maxSales) * 100;

                                    return (
                                        <div key={item.month}>
                                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                                    {formatMonth(item.month)}
                                                </span>
                                                <span className="font-semibold text-slate-900 dark:text-white">
                                                    {money(sales)}
                                                </span>
                                            </div>

                                            <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                                                <div
                                                    className="h-full rounded-full bg-blue-600 transition-all"
                                                    style={{ width: `${width}%` }}
                                                />
                                            </div>

                                            <p className="mt-1 text-xs text-slate-400">
                                                {Number(item.total_invoices || 0).toLocaleString("id-ID")} invoice
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    <section className={cardClass}>
                        <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">
                            Distribusi Status Invoice
                        </h3>

                        {statusSummary.length === 0 ? (
                            <p className="py-6 text-center text-sm text-slate-500">
                                Belum ada data status invoice.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                                        <tr>
                                            <th className="py-3 pr-4">Status</th>
                                            <th className="py-3 text-right">Jumlah Invoice</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                        {statusSummary.map((item) => (
                                            <tr key={item.status}>
                                                <td className="py-3 pr-4 text-slate-700 dark:text-slate-200">
                                                    {invoiceStatusLabels[item.status] || item.status}
                                                </td>
                                                <td className="py-3 text-right font-semibold text-slate-900 dark:text-white">
                                                    {Number(item.total || 0).toLocaleString("id-ID")}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            ) : (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Data penjualan belum tersedia.
                    </p>
                </div>
            )}
        </div>
    );
}

function CustomerReport() {
    const [startDate, setStartDate] = useState(formatDate(firstDay));
    const [endDate, setEndDate] = useState(formatDate(today));
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadReport = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const data = await getCustomerReport({
                start_date: startDate,
                end_date: endDate,
            });

            setReport(data);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                "Gagal memuat laporan pelanggan."
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate]);

    useEffect(() => {
        loadReport();
    }, [loadReport]);

    const customers = report?.customers || [];

    const totalSales = customers.reduce(
        (sum, customer) => sum + Number(customer.total_sales || 0),
        0
    );

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Laporan Pelanggan
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Analisis kontribusi pelanggan terhadap penjualan bisnis.
                </p>
            </div>

            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    loadReport();
                }}
                className={`${cardClass} flex flex-wrap items-end gap-3`}
            >
                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Dari tanggal
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Sampai tanggal
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                    {loading ? "Memuat..." : "Tampilkan"}
                </button>
            </form>

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Memuat laporan pelanggan...
                    </p>
                </div>
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <SummaryCard
                            title="Total Pelanggan Aktif"
                            value={customers.length.toLocaleString("id-ID")}
                            helper="Pelanggan dengan invoice pada periode ini"
                            valueClass="text-blue-600"
                        />

                        <SummaryCard
                            title="Total Penjualan"
                            value={money(totalSales)}
                            helper="Akumulasi nilai invoice pelanggan"
                            valueClass="text-emerald-600"
                        />
                    </div>

                    <section className={cardClass}>
                        <div className="mb-4">
                            <h3 className="font-semibold text-slate-900 dark:text-white">
                                Peringkat Pelanggan
                            </h3>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Diurutkan berdasarkan nilai penjualan terbesar.
                            </p>
                        </div>

                        {customers.length === 0 ? (
                            <p className="py-8 text-center text-sm text-slate-500">
                                Belum ada transaksi pelanggan pada periode ini.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[650px] text-left text-sm">
                                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                                        <tr>
                                            <th className="py-3 pr-4">Peringkat</th>
                                            <th className="py-3 pr-4">Pelanggan</th>
                                            <th className="py-3 pr-4 text-right">Total Invoice</th>
                                            <th className="py-3 text-right">Total Penjualan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                        {customers.map((customer, index) => (
                                            <tr key={customer.id}>
                                                <td className="py-3 pr-4 font-semibold text-blue-600">
                                                    #{index + 1}
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <p className="font-medium text-slate-900 dark:text-white">
                                                        {customer.company_name || customer.name || "-"}
                                                    </p>
                                                    {customer.company_name && customer.name && (
                                                        <p className="mt-0.5 text-xs text-slate-500">
                                                            {customer.name}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-4 text-right text-slate-700 dark:text-slate-200">
                                                    {Number(customer.total_invoices || 0).toLocaleString("id-ID")}
                                                </td>
                                                <td className="py-3 text-right font-semibold text-slate-900 dark:text-white">
                                                    {money(customer.total_sales)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            ) : (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Data pelanggan belum tersedia.
                    </p>
                </div>
            )}
        </div>
    );
}

function ProductReport() {
    const [startDate, setStartDate] = useState(formatDate(firstDay));
    const [endDate, setEndDate] = useState(formatDate(today));
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadReport = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const data = await getProductReport({
                start_date: startDate,
                end_date: endDate,
            });

            setReport(data);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                "Gagal memuat laporan produk."
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate]);

    useEffect(() => {
        loadReport();
    }, [loadReport]);

    const products = report?.products || [];

    const totalQuantity = products.reduce(
        (sum, product) => sum + Number(product.total_quantity || 0),
        0
    );

    const totalSales = products.reduce(
        (sum, product) => sum + Number(product.total_sales || 0),
        0
    );

    const registeredProducts = products.filter(
        (product) => product.product_id !== null
    ).length;

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Laporan Produk
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Analisis jumlah item dan kontribusi penjualan setiap produk.
                </p>
            </div>

            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    loadReport();
                }}
                className={`${cardClass} flex flex-wrap items-end gap-3`}
            >
                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Dari tanggal
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                        Sampai tanggal
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                    {loading ? "Memuat..." : "Tampilkan"}
                </button>
            </form>

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Memuat laporan produk...
                    </p>
                </div>
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <SummaryCard
                            title="Total Item Terjual"
                            value={totalQuantity.toLocaleString("id-ID")}
                            helper="Akumulasi kuantitas seluruh item"
                            valueClass="text-blue-600"
                        />

                        <SummaryCard
                            title="Total Penjualan Produk"
                            value={money(totalSales)}
                            helper="Nilai subtotal seluruh item"
                            valueClass="text-emerald-600"
                        />

                        <SummaryCard
                            title="Jenis Produk Terdaftar"
                            value={registeredProducts.toLocaleString("id-ID")}
                            helper={`${products.length.toLocaleString("id-ID")} kelompok item termasuk item custom`}
                            valueClass="text-slate-900 dark:text-white"
                        />
                    </div>

                    <section className={cardClass}>
                        <div className="mb-4">
                            <h3 className="font-semibold text-slate-900 dark:text-white">
                                Peringkat Penjualan Produk
                            </h3>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Diurutkan berdasarkan nilai penjualan terbesar.
                            </p>
                        </div>

                        {products.length === 0 ? (
                            <p className="py-8 text-center text-sm text-slate-500">
                                Belum ada data produk pada periode ini.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[750px] text-left text-sm">
                                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                                        <tr>
                                            <th className="py-3 pr-4">Peringkat</th>
                                            <th className="py-3 pr-4">Nama Item</th>
                                            <th className="py-3 pr-4">Jenis</th>
                                            <th className="py-3 pr-4 text-right">Kuantitas</th>
                                            <th className="py-3 pr-4 text-right">Total Invoice</th>
                                            <th className="py-3 text-right">Total Penjualan</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                        {products.map((product, index) => (
                                            <tr
                                                key={`${product.product_id ?? "custom"}-${product.product_name}`}
                                            >
                                                <td className="py-3 pr-4 font-semibold text-blue-600">
                                                    #{index + 1}
                                                </td>

                                                <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                                                    {product.product_name || "Item tanpa nama"}
                                                </td>

                                                <td className="py-3 pr-4">
                                                    {product.product_id === null ? (
                                                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                                                            Custom
                                                        </span>
                                                    ) : (
                                                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                                                            Terdaftar
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3 pr-4 text-right text-slate-700 dark:text-slate-200">
                                                    {Number(product.total_quantity || 0).toLocaleString("id-ID")}
                                                </td>

                                                <td className="py-3 pr-4 text-right text-slate-700 dark:text-slate-200">
                                                    {Number(product.total_invoices || 0).toLocaleString("id-ID")}
                                                </td>

                                                <td className="py-3 text-right font-semibold text-slate-900 dark:text-white">
                                                    {money(product.total_sales)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            ) : (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-slate-500">
                        Data produk belum tersedia.
                    </p>
                </div>
            )}
        </div>
    );
}

function BusinessReportExport() {
    const [startDate, setStartDate] = useState(formatDate(firstDay));
    const [endDate, setEndDate] = useState(formatDate(today));
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const handleExport = async (event) => {

        event.preventDefault();

        setExporting(true);
        setError("");
        setSuccess("");

        try {
            const blob = await exportBusinessReport({
                start_date: startDate,
                end_date: endDate,
            });

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = `laporan-bisnis-${startDate}-sampai-${endDate}.csv`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(url);

            setSuccess("Laporan bisnis berhasil diekspor.");
       } catch (err) {
    console.error("EXPORT ERROR:", err);
    console.error("EXPORT STATUS:", err?.response?.status);
    console.error("EXPORT RESPONSE:", err?.response?.data);

    setError(
        err?.response?.data?.message ||
        "Gagal mengekspor laporan bisnis."
    );
} finally {
    setExporting(false);
}
    };

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Export Laporan Bisnis
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Unduh laporan bisnis InvoicePro dalam format CSV
                    berdasarkan periode yang dipilih.
                </p>
            </div>

            <section className={cardClass}>
                <h3 className="font-semibold text-slate-900 dark:text-white">
                    Pilih Periode Laporan
                </h3>

                <form
                    onSubmit={handleExport}
                    className="mt-4 flex flex-wrap items-end gap-3"
                >
                    <div>
                        <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                            Dari tanggal
                        </label>
                        <input
                            type="date"
                            required
                            value={startDate}
                            max={endDate}
                            onChange={(event) => setStartDate(event.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-sm text-slate-600 dark:text-slate-300">
                            Sampai tanggal
                        </label>
                        <input
                            type="date"
                            required
                            value={endDate}
                            min={startDate}
                            max={formatDate(today)}
                            onChange={(event) => setEndDate(event.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={exporting}
                        className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        {exporting ? "Mengekspor..." : "Unduh Laporan CSV"}
                    </button>
                </form>

                {error && (
                    <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                        {error}
                    </p>
                )}

                {success && (
                    <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                        {success}
                    </p>
                )}
            </section>

            <section className={cardClass}>
                <h3 className="font-semibold text-slate-900 dark:text-white">
                    Isi File Laporan
                </h3>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    File CSV berisi empat bagian laporan:
                </p>

                <ul className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-200">
                    <li>
                        <span className="font-semibold">1. Ringkasan Bisnis</span>
                        <p className="text-xs text-slate-500">
                            Total invoice, nilai penjualan, pembayaran diterima,
                            dan sisa tagihan.
                        </p>
                    </li>

                    <li>
                        <span className="font-semibold">2. Rincian Penjualan</span>
                        <p className="text-xs text-slate-500">
                            Nomor invoice, tanggal, status, total, pembayaran,
                            dan sisa tagihan.
                        </p>
                    </li>

                    <li>
                        <span className="font-semibold">3. Laporan Pelanggan</span>
                        <p className="text-xs text-slate-500">
                            Nama pelanggan, jumlah invoice, dan total penjualan.
                        </p>
                    </li>

                    <li>
                        <span className="font-semibold">4. Laporan Produk</span>
                        <p className="text-xs text-slate-500">
                            Nama item, jenis item, kuantitas, jumlah invoice,
                            dan total penjualan.
                        </p>
                    </li>
                </ul>
            </section>
        </div>
    );
}

export default function FinancialReports() {
    const [searchParams, setSearchParams] = useSearchParams();

    const requestedTab = searchParams.get("tab");

    // Arahkan URL tab lama ke tab baru yang paling relevan.
    const legacyTabRedirect = {
        "profit-loss": "sales",
        "cash-flow": "summary",
        "expense-analysis": "summary",
    };

    const resolvedTab = legacyTabRedirect[requestedTab] || requestedTab;

    const activeTab = tabs.some((tab) => tab.id === resolvedTab)
        ? resolvedTab
        : "summary";

    useEffect(() => {
        if (requestedTab !== activeTab) {
            setSearchParams({ tab: activeTab }, { replace: true });
        }
    }, [requestedTab, activeTab, setSearchParams]);

    const changeTab = (tab) => {
        setSearchParams({ tab });
    };

    return (
        <div className="space-y-6">
            <header>
                <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
                    InvoicePro
                </p>

                <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                    Laporan
                </h1>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Pantau performa bisnis melalui data penjualan, pembayaran,
                    pelanggan, dan produk.
                </p>
            </header>

            <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2 dark:border-slate-700">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => changeTab(tab.id)}
                        className={`shrink-0 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                            activeTab === tab.id
                                ? "bg-blue-600 text-white"
                                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {activeTab === "summary" && <BusinessSummary />}

            {activeTab === "sales" && <SalesReport />}

            {activeTab === "payments" && <PaymentHistory />}

            {activeTab === "customers" && <CustomerReport />}

            {activeTab === "products" && <ProductReport />}

            {activeTab === "export" && <BusinessReportExport />}
        </div>
    );
}