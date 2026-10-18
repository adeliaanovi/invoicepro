import { useEffect, useState } from "react";
import api from "../api/axios";
import * as Select from "@radix-ui/react-select";

const rupiah = (value) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);

const tanggal = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const tanggalWaktu = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const statusStyle = (status) => {
    const value = String(status || "").toLowerCase();

    switch (value) {
        case "paid":
        case "settlement":
            return "bg-emerald-100 text-emerald-700 dark:!bg-[#123D31] dark:!text-[#6EE7B7]";

        case "pending":
            return "bg-amber-100 text-amber-700 dark:!bg-[#4A3517] dark:!text-[#FCD34D]";

        case "sent":
            return "bg-blue-100 text-blue-700 dark:!bg-[#1E3A5F] dark:!text-[#93C5FD]";

        case "overdue":
        case "expired":
            return "bg-red-100 text-red-700 dark:!bg-[#57252D] dark:!text-[#FDA4AF]";

        case "cancelled":
            return "bg-purple-100 text-purple-700 dark:!bg-[#3B2B45] dark:!text-[#D8B4FE]";

        case "draft":
        default:
            return "bg-slate-100 text-slate-600 dark:!bg-[#334155] dark:!text-[#CBD5E1]";
    }
};

const labelStatus = (status) => {
    if (!status) return "-";

    const labels = {
        draft: "Draft",
        sent: "Sent",
        paid: "Paid",
        overdue: "Overdue",
        cancelled: "Cancelled",
        pending: "Pending",
        expired: "Expired",
        settlement: "Settlement",
    };

    return labels[String(status).toLowerCase()] || status;
};

export default function AdminInvoices() {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [paymentStatus, setPaymentStatus] = useState("");

    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);

    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState("");

    useEffect(() => {
    const isDetailOpen =
        detailLoading || selectedInvoice !== null || Boolean(detailError);

    if (!isDetailOpen) return;

    const previousHtmlOverflow =
        document.documentElement.style.overflow;
    const previousBodyOverflow =
        document.body.style.overflow;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    return () => {
        document.documentElement.style.overflow = previousHtmlOverflow;
        document.body.style.overflow = previousBodyOverflow;
    };
}, [detailLoading, selectedInvoice, detailError]);

    useEffect(() => {
        let mounted = true;

        const fetchInvoices = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await api.get("/admin/invoices", {
                    params: {
                        search: search.trim() || undefined,
                        status: status || undefined,
                        payment_status: paymentStatus || undefined,
                        page,
                    },
                });

                const result = response.data?.invoices;

                const list = Array.isArray(result)
                    ? result
                    : Array.isArray(result?.data)
                        ? result.data
                        : [];

                if (mounted) {
                    setInvoices(list);
                    setTotal(result?.total ?? list.length);
                    setLastPage(result?.last_page ?? 1);
                }
            } catch (err) {
                console.error("ADMIN INVOICES ERROR:", err);

                if (mounted) {
                    setError(
                        err.response?.data?.message ||
                        "Gagal mengambil data invoice."
                    );
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        fetchInvoices();

        return () => {
            mounted = false;
        };
    }, [search, status, paymentStatus, page]);

    const openDetail = async (invoiceId) => {
        try {
            setDetailLoading(true);
            setDetailError("");
            setSelectedInvoice(null);

            const response = await api.get(
                `/admin/invoices/${invoiceId}`
            );

            setSelectedInvoice(response.data?.invoice);
        } catch (err) {
            console.error("INVOICE DETAIL ERROR:", err);

            setDetailError(
                err.response?.data?.message ||
                "Gagal mengambil detail invoice."
            );
        } finally {
            setDetailLoading(false);
        }
    };

    const closeDetail = () => {
        setSelectedInvoice(null);
        setDetailError("");
    };

    const payments = Array.isArray(selectedInvoice?.payments)
        ? selectedInvoice.payments
        : [];

    return (
        <div className="w-full min-w-0 text-slate-800">
            <div className="mb-8">
                <p className="text-sm font-medium text-blue-700">
                    InvoicePro / Admin / Invoice
                </p>

                <h1 className="mt-2 text-3xl font-bold text-slate-900">
                    Manajemen Invoice
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    Kelola dan pantau invoice dari seluruh pengguna aplikasi.
                </p>
            </div>

            {error && (
                <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:!border-[#30435E] dark:!bg-[#17263B]">
                <div className="border-b border-slate-100 px-6 py-5">
                    <h2 className="font-bold text-slate-900">
                        Semua Invoice
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Total data: {total}
                    </p>
                </div>

                <div className="grid gap-3 border-b border-slate-100 p-5 md:grid-cols-3">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Cari nomor, customer, pemilik..."
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />

                    <Select.Root
    value={status || "all"}
    onValueChange={(value) => {
        setStatus(value === "all" ? "" : value);
        setPage(1);
    }}
>
    <Select.Trigger
        aria-label="Filter Status Invoice"
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 !text-[14px] !font-normal !tracking-normal !leading-normal text-slate-700 outline-none transition-all duration-200 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 dark:!border-[#30435E] dark:!bg-[#0F1B2D] dark:!text-[#F1F5F9] dark:focus:!border-[#60A5FA]"
    >
        <Select.Value placeholder="Semua Status Invoice" />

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
            avoidCollisions={false}
            className="z-[100] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:!border-[#30435E] dark:!bg-[#17263B]"
        >
            <Select.Viewport>
                {[
                    { value: "all", label: "Semua Status Invoice" },
                    { value: "draft", label: "Draft" },
                    { value: "sent", label: "Sent" },
                    { value: "paid", label: "Paid" },
                    { value: "overdue", label: "Overdue" },
                    { value: "cancelled", label: "Cancelled" },
                ].map((option) => (
                    <Select.Item
                        key={option.value}
                        value={option.value}
                        className="relative flex cursor-pointer select-none items-center rounded-lg px-4 py-3 font-[inherit] !text-[14px] !font-normal !tracking-normal !leading-normal text-slate-700 outline-none transition-colors data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 dark:!text-[#F1F5F9] dark:data-[highlighted]:!bg-[#23476C] dark:data-[highlighted]:!text-white"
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

                    <Select.Root
    value={paymentStatus || "all"}
    onValueChange={(value) => {
        setPaymentStatus(value === "all" ? "" : value);
        setPage(1);
    }}
>
    <Select.Trigger
        aria-label="Filter Status Pembayaran"
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 !text-[14px] !font-normal !tracking-normal !leading-normal text-slate-700 outline-none transition-all duration-200 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 dark:!border-[#30435E] dark:!bg-[#0F1B2D] dark:!text-[#F1F5F9] dark:focus:!border-[#60A5FA]"
    >
        <Select.Value placeholder="Semua Status Pembayaran" />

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
            avoidCollisions={false}
            className="z-[100] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:!border-[#30435E] dark:!bg-[#17263B]"
        >
            <Select.Viewport>
                {[
                    { value: "all", label: "Semua Status Pembayaran" },
                    { value: "pending", label: "Pending" },
                    { value: "paid", label: "Paid" },
                    { value: "expired", label: "Expired" },
                    { value: "cancelled", label: "Cancelled" },
                ].map((option) => (
                    <Select.Item
                        key={option.value}
                        value={option.value}
                        className="relative flex cursor-pointer select-none items-center rounded-lg px-4 py-3 font-[inherit] font-[inherit] !text-[14px] !font-normal !tracking-normal !leading-normal text-slate-700 outline-none transition-colors data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 dark:!text-[#F1F5F9] dark:data-[highlighted]:!bg-[#23476C] dark:data-[highlighted]:!text-white"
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

                {loading ? (
                    <div className="p-10 text-center text-slate-500">
                        Memuat data invoice...
                    </div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1000px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:!bg-[#20344F] dark:!text-[#AFC1DA]">
                                    <tr>
                                        <th className="px-6 py-4">Nomor Invoice</th>
                                        <th className="px-6 py-4">Pemilik</th>
                                        <th className="px-6 py-4">Customer</th>
                                        <th className="px-6 py-4">Tanggal</th>
                                        <th className="px-6 py-4">Total</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4">Pembayaran</th>
                                        <th className="px-6 py-4">Aksi</th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100 dark:!divide-[#30435E]">
                                    {invoices.length > 0 ? (
                                        invoices.map((invoice) => (
                                            <tr
                                                key={invoice.id}
                                                className="bg-white transition-colors duration-200 hover:bg-slate-50 dark:!bg-[#17263B] dark:hover:!bg-[#243955]"
                                            >
                                                <td className="px-6 py-4 font-semibold text-slate-800">
                                                    {invoice.invoice_number || `INV-${invoice.id}`}
                                                </td>

                                                <td className="px-6 py-4">
                                                    <p className="font-medium">
                                                        {invoice.user?.name || "-"}
                                                    </p>

                                                    <p className="text-xs text-slate-500">
                                                        {invoice.user?.email || "-"}
                                                    </p>
                                                </td>

                                                <td className="px-6 py-4">
                                                    {invoice.customer?.name || "-"}
                                                </td>

                                                <td className="px-6 py-4 text-slate-500">
                                                    {tanggal(invoice.issue_date)}
                                                </td>

                                                <td className="px-6 py-4 font-semibold">
                                                    {rupiah(invoice.total)}
                                                </td>

                                                <td className="px-6 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(invoice.status)}`}
                                                    >
                                                        {labelStatus(invoice.status)}
                                                    </span>
                                                </td>

                                                <td className="px-6 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(invoice.payment_status)}`}
                                                    >
                                                        {labelStatus(invoice.payment_status)}
                                                    </span>
                                                </td>

                                                <td className="px-6 py-4">
                                                    <button
                                                        onClick={() => openDetail(invoice.id)}
                                                        className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-all duration-200 ease-in-out hover:bg-blue-100 hover:shadow-md active:scale-95 dark:!bg-[#1E3A5F] dark:!text-[#93C5FD] dark:hover:!bg-[#2563EB] dark:hover:!text-white"
                                                    >
                                                        Detail
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="px-6 py-10 text-center text-slate-400"
                                            >
                                                {error
                                                    ? "Data invoice belum dapat dimuat."
                                                    : "Tidak ada invoice yang sesuai."}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex flex-col gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-slate-500">
                                Halaman {page} dari {lastPage}
                            </p>

                            <div className="flex gap-2">
                                <button
                                    disabled={page <= 1}
                                    onClick={() => setPage((current) => current - 1)}
                                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Sebelumnya
                                </button>

                                <button
                                    disabled={page >= lastPage}
                                    onClick={() => setPage((current) => current + 1)}
                                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Berikutnya
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </section>

            {(detailLoading || selectedInvoice || detailError) && (
                <div className="fixed inset-y-0 left-0 z-50 flex w-screen items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[6px]">
                    <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:!border-[#45617F] dark:!bg-[#1C304A] dark:!text-[#F1F5F9] dark:shadow-[0_25px_80px_rgba(0,0,0,0.50)]">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                            <h2 className="text-lg font-bold text-slate-900">
                                Detail Invoice
                            </h2>

                            <button
                                onClick={closeDetail}
                                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
                            >
                                ✕
                            </button>
                        </div>

                        {detailLoading ? (
                            <div className="p-10 text-center text-slate-500">
                                Memuat detail invoice...
                            </div>
                        ) : detailError ? (
                            <div className="p-6 text-sm text-red-600">
                                {detailError}
                            </div>
                        ) : selectedInvoice && (
                            <div className="space-y-6 p-6">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <p className="text-sm text-slate-500">
                                            Nomor Invoice
                                        </p>

                                        <h3 className="mt-1 text-xl font-bold">
                                            {selectedInvoice.invoice_number || `INV-${selectedInvoice.id}`}
                                        </h3>
                                    </div>

                                    <span
                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(selectedInvoice.status)}`}
                                    >
                                        {labelStatus(selectedInvoice.status)}
                                    </span>
                                </div>

                                <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                                    <div>
                                        <p className="text-xs text-slate-500">Pemilik</p>
                                        <p className="mt-1 font-semibold">
                                            {selectedInvoice.user?.name || "-"}
                                        </p>
                                        <p className="text-sm text-slate-500">
                                            {selectedInvoice.user?.email || "-"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Customer</p>
                                        <p className="mt-1 font-semibold">
                                            {selectedInvoice.customer?.name || "-"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Tanggal Invoice</p>
                                        <p className="mt-1 font-medium">
                                            {tanggal(selectedInvoice.issue_date)}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Jatuh Tempo</p>
                                        <p className="mt-1 font-medium">
                                            {tanggal(selectedInvoice.due_date)}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Status Pembayaran</p>
                                        <p className="mt-1 font-medium">
                                            {labelStatus(selectedInvoice.payment_status)}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Metode Pembayaran</p>
                                        <p className="mt-1 font-medium">
                                            {selectedInvoice.payment_type || "-"}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="mb-3 font-bold">Item Invoice</h4>

                                    <div className="overflow-x-auto rounded-xl border border-slate-100">
                                        <table className="w-full min-w-[400px] text-sm">
                                            <thead className="bg-slate-50 text-left text-xs text-slate-500">
                                                <tr>
                                                    <th className="px-4 py-3">Produk</th>
                                                    <th className="px-4 py-3 text-right">Qty</th>
                                                    <th className="px-4 py-3 text-right">Harga</th>
                                                    <th className="px-4 py-3 text-right">Subtotal</th>
                                                </tr>
                                            </thead>

                                            <tbody className="divide-y divide-slate-100">
                                                {(selectedInvoice.items || []).map((item) => (
                                                    <tr key={item.id}>
                                                        <td className="px-4 py-3">
                                                            {item.product?.name || item.description || "-"}
                                                        </td>

                                                        <td className="px-4 py-3 text-right">
                                                            {item.quantity ?? "-"}
                                                        </td>

                                                        <td className="px-4 py-3 text-right">
                                                            {rupiah(item.price)}
                                                        </td>

                                                        <td className="px-4 py-3 text-right font-medium">
                                                            {rupiah(item.subtotal)}
                                                        </td>
                                                    </tr>
                                                ))}

                                                {(selectedInvoice.items || []).length === 0 && (
                                                    <tr>
                                                        <td
                                                            colSpan={4}
                                                            className="px-4 py-5 text-center text-slate-400"
                                                        >
                                                            Tidak ada detail item.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="ml-auto max-w-xs space-y-2 border-t border-slate-100 pt-4 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Subtotal</span>
                                        <span>{rupiah(selectedInvoice.subtotal)}</span>
                                    </div>

                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Diskon</span>
                                        <span>{rupiah(selectedInvoice.discount)}</span>
                                    </div>

                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Pajak</span>
                                        <span>{rupiah(selectedInvoice.tax)}</span>
                                    </div>

                                    <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold">
                                        <span>Total</span>
                                        <span>{rupiah(selectedInvoice.total)}</span>
                                    </div>
                                </div>

                                {selectedInvoice.notes && (
                                    <div>
                                        <h4 className="font-bold">Catatan</h4>
                                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                                            {selectedInvoice.notes}
                                        </p>
                                    </div>
                                )}

                                {/* Riwayat Pembayaran */}
                                <div className="border-t border-slate-100 pt-5">
                                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h4 className="font-bold text-slate-900">
                                                Riwayat Pembayaran
                                            </h4>
                                            <p className="mt-1 text-xs text-slate-500">
                                                Catatan transaksi pembayaran invoice ini.
                                            </p>
                                        </div>

                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                                            {payments.length} transaksi
                                        </span>
                                    </div>

                                    {payments.length === 0 ? (
                                        <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
                                            Belum ada riwayat pembayaran.
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {payments.map((payment) => (
                                                <div
                                                    key={payment.id}
                                                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                                                >
                                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                                        <div>
                                                            <p className="font-semibold text-slate-800">
                                                                {payment.gateway || "Pembayaran"}
                                                            </p>

                                                            <p className="mt-1 break-all text-xs text-slate-500">
                                                                ID Transaksi: {payment.transaction_id || "-"}
                                                            </p>
                                                        </div>

                                                        <span
                                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(payment.status)}`}
                                                        >
                                                            {labelStatus(payment.status)}
                                                        </span>
                                                    </div>

                                                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                                        <div>
                                                            <p className="text-xs text-slate-500">
                                                                Nominal
                                                            </p>
                                                            <p className="mt-1 font-semibold text-slate-800">
                                                                {rupiah(payment.amount)}
                                                            </p>
                                                        </div>

                                                        <div>
                                                            <p className="text-xs text-slate-500">
                                                                Jenis Pembayaran
                                                            </p>
                                                            <p className="mt-1 text-sm text-slate-700">
                                                                {payment.payment_type || "-"}
                                                            </p>
                                                        </div>

                                                        <div>
                                                            <p className="text-xs text-slate-500">
                                                                Dibayar Pada
                                                            </p>
                                                            <p className="mt-1 text-sm text-slate-700">
                                                                {tanggalWaktu(payment.paid_at)}
                                                            </p>
                                                        </div>

                                                        <div>
                                                            <p className="text-xs text-slate-500">
                                                                Kedaluwarsa
                                                            </p>
                                                            <p className="mt-1 text-sm text-slate-700">
                                                                {tanggalWaktu(payment.expired_at)}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {payment.payment_url && payment.status === "pending" && (
                                                        <div className="mt-4 border-t border-slate-200 pt-3">
                                                            <a
                                                                href={payment.payment_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="text-sm font-semibold text-blue-700 hover:text-blue-800"
                                                            >
                                                                Buka halaman pembayaran
                                                            </a>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}