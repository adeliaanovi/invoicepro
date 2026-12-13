import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { getReportSummary } from "../api/reports";
import { getSalesReport } from "../api/reports";
import { getCustomerReport } from "../api/reports";
import { getProductReport } from "../api/reports";
import { exportBusinessReport } from "../api/reports";
import { getPaymentReport } from "../api/payments";
import { API_BASE_URL } from "../api/axios";

const tabs = [
    { id: "summary", label: "reportTabSummary" },
    { id: "sales", label: "reportTabSales" },
    { id: "payments", label: "reportTabPayments" },
    { id: "customers", label: "reportTabCustomers" },
    { id: "products", label: "reportTabProducts" },
    { id: "export", label: "reportTabExport" },
];

const money = (value, currency = "IDR", locale = "id-ID") => {
    const code = String(currency || "IDR").toUpperCase();

    return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: code,
        maximumFractionDigits: code === "IDR" ? 0 : 2,
    }).format(Number(value || 0));
};

const dateTime = (value, locale = "id-ID") => {
    if (!value) return "-";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "-"
        : date.toLocaleString(locale, {
              dateStyle: "medium",
              timeStyle: "short",
          });
};

const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const today = new Date();
const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

const cardClass =
    "rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs transition-colors";

const inputClass =
    "h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]";

function SelectArrow({ className = "h-4 w-4" }) {
    return (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[var(--app-text-secondary)]">
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={className}
                aria-hidden="true"
            >
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m6 9 6 6 6-6"
                />
            </svg>
        </span>
    );
}

function SummaryCard({ title, value, helper, valueClass, delay = 0 }) {
    return (
        <div
            style={{ animationDelay: `${delay}ms` }}
            className="fr-rise group relative overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--app-effective-accent)]/50 hover:shadow-md"
        >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-[var(--app-effective-accent)] transition-transform duration-300 group-hover:scale-x-100" />
            <p className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {title}
            </p>
            <p className={`mt-2 text-xl font-bold tabular-nums ${valueClass}`}>
                {value}
            </p>
            <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                {helper}
            </p>
        </div>
    );
}

function ReportSkeleton({ cards = 4 }) {
    return (
        <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: cards }).map((_, idx) => (
                    <div
                        key={idx}
                        className="fr-shimmer h-28 rounded-2xl border border-[var(--app-border)]"
                    />
                ))}
            </div>
            <div className="fr-shimmer h-48 rounded-3xl border border-[var(--app-border)]" />
        </div>
    );
}

function PaymentStatusBadge({ status }) {
    const { t } = useTranslation();

    const statusMap = {
        settlement: {
            label: t("paymentStatus.success"),
            className:
                "border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
            dotClass: "bg-emerald-500",
            pulse: false,
        },
        capture: {
            label: t("paymentStatus.success"),
            className:
                "border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
            dotClass: "bg-emerald-500",
            pulse: false,
        },
        pending: {
            label: t("paymentStatus.pending"),
            className:
                "border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
            dotClass: "bg-amber-500",
            pulse: true,
        },
        expired: {
            label: t("paymentStatus.expired"),
            className:
                "border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
            dotClass: "bg-rose-500",
            pulse: false,
        },
        failed: {
            label: t("paymentStatus.failed"),
            className:
                "border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
            dotClass: "bg-rose-500",
            pulse: false,
        },
        cancelled: {
            label: t("paymentStatus.cancelled"),
            className:
                "border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]",
            dotClass: "bg-slate-400",
            pulse: false,
        },
    };

    const selected = statusMap[status] || {
        label: status || "-",
        className:
            "border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]",
        dotClass: "bg-slate-400",
        pulse: false,
    };

    return (
        <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${selected.className}`}
        >
            <span className="relative flex h-2 w-2 items-center justify-center">
                {selected.pulse && (
                    <span className="fr-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                )}
                <span
                    className={`relative inline-flex h-1.5 w-1.5 rounded-full ${selected.dotClass}`}
                />
            </span>
            {selected.label}
        </span>
    );
}

function PaymentReportTab() {
    const { t, i18n } = useTranslation();
    const locale = i18n.language === "en" ? "en-US" : "id-ID";

    const [summary, setSummary] = useState({});
    const [payments, setPayments] = useState([]);
    const [meta, setMeta] = useState({
        current_page: 1,
        last_page: 1,
        total: 0,
    });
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

            const response = await fetch(
                API_BASE_URL + "/payments/report/export",
                {
                    headers: {
                        Authorization: "Bearer " + token,
                    },
                }
            );

            if (!response.ok) {
                throw new Error(t("paymentExportError"));
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download =
                "payment-report-" +
                new Date().toISOString().slice(0, 10) +
                ".csv";

            document.body.appendChild(a);
            a.click();
            a.remove();

            window.URL.revokeObjectURL(url);
        } catch (e) {
            window.alert(e.message || t("paymentDownloadError"));
        } finally {
            setExporting(false);
        }
    };

    const load = useCallback(
        async (page = 1, activeFilters = filters) => {
            setLoading(true);
            setError("");

            try {
                const params = Object.fromEntries(
                    Object.entries({
                        ...activeFilters,
                        page,
                    }).filter(([, value]) => value !== "")
                );

                const result = await getPaymentReport(params);

                setSummary(result?.summary || {});
                setPayments(result?.payments?.data || []);
                setMeta({
                    current_page: result?.payments?.current_page || 1,
                    last_page: result?.payments?.last_page || 1,
                    total: result?.payments?.total || 0,
                });
                setIsForbidden(false);
            } catch (err) {
                if (err?.response?.status === 403) {
                    setIsForbidden(true);
                }

                setError(
                    err?.response?.data?.message ||
                    t("paymentLoadError")
                );
            } finally {
                setLoading(false);
            }
        },
        [filters, t]
    );

    useEffect(() => {
        load(1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const updateFilter = (key, value) => {
        setFilters((current) => ({
            ...current,
            [key]: value,
        }));
    };

    const applyFilters = (event) => {
        event.preventDefault();
        load(1, filters);
    };

    const resetFilters = () => {
        const cleared = {
            search: "",
            status: "",
            method: "",
            from: "",
            to: "",
        };

        setFilters(cleared);
        load(1, cleared);
    };

    return (
        <div className="fr-tab-enter space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-lg font-bold text-[var(--app-text)]">
                        {t("paymentHistoryTitle")}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                        {t("paymentHistoryDescription")}
                    </p>
                </div>

                {!isForbidden && (
                    <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={exporting || loading}
                        className="group inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--app-text)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--app-effective-accent)]/50 hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="transition-transform duration-200 group-hover:translate-y-0.5"
                        >
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>

                        {exporting
                            ? t("paymentExporting")
                            : t("paymentExportCsv")}
                    </button>
                )}
            </div>

            {isForbidden ? (
                <div className={`${cardClass} text-center`}>
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-xl text-amber-600 dark:text-amber-300">
                        👑
                    </div>

                    <h3 className="mt-3 text-base font-bold text-[var(--app-text)]">
                        {t("paymentProTitle")}
                    </h3>

                    <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--app-text-secondary)]">
                        {t("paymentProDescription")}
                    </p>

                    <div className="mt-5 flex justify-center">
                        <Link
                            to="/subscription"
                            className="inline-flex items-center gap-2 rounded-xl bg-[var(--app-effective-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition hover:opacity-95"
                        >
                            {t("paymentUpgradePro")}
                        </Link>
                    </div>
                </div>
            ) : loading && payments.length === 0 && Object.keys(summary).length === 0 ? (
                <ReportSkeleton cards={4} />
            ) : (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            delay={50}
                            title={t("paymentTotalConfirmed")}
                            value={money(summary.total_confirmed, "IDR", locale)}
                            helper={t("paymentSuccessfulTransactions", {
                                count: summary.successful_transactions || 0,
                            })}
                            valueClass="text-emerald-600 dark:text-emerald-400"
                        />

                        <SummaryCard
                            delay={110}
                            title={t("paymentManual")}
                            value={money(summary.manual_confirmed, "IDR", locale)}
                            helper={t("paymentManualDescription")}
                            valueClass="text-[var(--app-effective-accent)]"
                        />

                        <SummaryCard
                            delay={170}
                            title={t("paymentOnline")}
                            value={money(summary.online_confirmed, "IDR", locale)}
                            helper={t("paymentOnlineDescription")}
                            valueClass="text-[var(--app-text)]"
                        />

                        <SummaryCard
                            delay={230}
                            title={t("paymentPending")}
                            value={money(summary.pending_amount, "IDR", locale)}
                            helper={t("paymentPendingTransactions", {
                                count: summary.pending_transactions || 0,
                            })}
                            valueClass="text-amber-600 dark:text-amber-400"
                        />
                    </div>

                    <div className="fr-rise rounded-2xl border border-[var(--app-effective-accent)]/25 bg-[var(--app-accent-soft)] px-4 py-3 text-sm text-[var(--app-text)]">
                        {t("paymentSettlementNotice")}
                    </div>

                    <form
                        onSubmit={applyFilters}
                        className={`${cardClass} fr-rise grid grid-cols-1 gap-3 md:grid-cols-6`}
                    >
                        <input
                            value={filters.search}
                            onChange={(e) =>
                                updateFilter("search", e.target.value)
                            }
                            placeholder={t("paymentSearchPlaceholder")}
                            className={`${inputClass} md:col-span-2`}
                        />

                        <div className="relative">
                            <select
                                value={filters.status}
                                onChange={(e) =>
                                    updateFilter("status", e.target.value)
                                }
                                className={`${inputClass} w-full cursor-pointer appearance-none pr-9`}
                            >
                                <option value="">
                                    {t("paymentAllStatuses")}
                                </option>
                                <option value="settlement">
                                    {t("paymentStatus.success")}
                                </option>
                                <option value="capture">
                                    {t("paymentStatus.capture")}
                                </option>
                                <option value="pending">
                                    {t("paymentStatus.pending")}
                                </option>
                                <option value="expired">
                                    {t("paymentStatus.expired")}
                                </option>
                                <option value="failed">
                                    {t("paymentStatus.failed")}
                                </option>
                                <option value="cancelled">
                                    {t("paymentStatus.cancelled")}
                                </option>
                            </select>
                            <SelectArrow />
                        </div>

                        <div className="relative">
                            <select
                                value={filters.method}
                                onChange={(e) =>
                                    updateFilter("method", e.target.value)
                                }
                                className={`${inputClass} w-full cursor-pointer appearance-none pr-9`}
                            >
                                <option value="">
                                    {t("paymentAllMethods")}
                                </option>
                                <option value="manual">
                                    {t("paymentMethod.manual")}
                                </option>
                                <option value="midtrans">
                                    {t("paymentMethod.midtrans")}
                                </option>
                            </select>
                            <SelectArrow />
                        </div>

                        <input
                            type="date"
                            value={filters.from}
                            onChange={(e) =>
                                updateFilter("from", e.target.value)
                            }
                            aria-label={t("paymentFromDate")}
                            className={`${inputClass} min-w-0`}
                        />

                        <input
                            type="date"
                            value={filters.to}
                            onChange={(e) =>
                                updateFilter("to", e.target.value)
                            }
                            aria-label={t("paymentToDate")}
                            className={`${inputClass} min-w-0`}
                        />

                        <div className="flex gap-2 md:col-span-6">
                            <button
                                type="submit"
                                disabled={loading}
                                className="h-10 cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {t("paymentApplyFilters")}
                            </button>

                            <button
                                type="button"
                                onClick={resetFilters}
                                disabled={loading}
                                className="h-10 cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {t("paymentResetFilters")}
                            </button>
                        </div>
                    </form>

                    <section className={`${cardClass} fr-rise overflow-hidden p-0`}>
                        <div className="flex items-center justify-between border-b border-[var(--app-border)] px-5 py-4">
                            <div>
                                <h3 className="font-bold text-[var(--app-text)]">
                                    {t("paymentTransactions")}
                                </h3>
                                <p className="mt-0.5 text-xs text-[var(--app-text-secondary)] tabular-nums">
                                    {t("paymentTransactionCount", {
                                        count: meta.total,
                                    })}
                                </p>
                            </div>
                        </div>

                        {error && (
                            <p className="m-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
                                {error}
                            </p>
                        )}

                        {loading ? (
                            <p className="py-8 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("paymentLoading")}
                            </p>
                        ) : payments.length === 0 ? (
                            <p className="py-8 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("paymentEmpty")}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[850px] text-left text-sm">
                                    <thead className="border-b border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-xs uppercase text-[var(--app-text-secondary)]">
                                        <tr>
                                            <th className="px-4 py-3">
                                                {t("paymentDate")}
                                            </th>
                                            <th className="px-4 py-3">
                                                {t("paymentInvoiceCustomer")}
                                            </th>
                                            <th className="px-4 py-3">
                                                {t("paymentMethodLabel")}
                                            </th>
                                            <th className="px-4 py-3">
                                                {t("paymentTransactionId")}
                                            </th>
                                            <th className="px-4 py-3 text-right">
                                                {t("paymentAmount")}
                                            </th>
                                            <th className="px-4 py-3">
                                                {t("paymentStatusLabel")}
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-[var(--app-border)]">
                                        {payments.map((payment, idx) => {
                                            const invoice = payment.invoice;
                                            const customer =
                                                invoice?.customer?.name ||
                                                invoice?.customer?.company_name ||
                                                "-";

                                            const method =
                                                payment.gateway === "midtrans"
                                                    ? `Midtrans${
                                                          payment.payment_method
                                                              ? ` · ${payment.payment_method}`
                                                              : ""
                                                      }`
                                                    : payment.payment_method ||
                                                      t("paymentMethod.manual");

                                            return (
                                                <tr
                                                    key={payment.id}
                                                    style={{
                                                        animationDelay: `${Math.min(idx, 10) * 35}ms`,
                                                    }}
                                                    className="fr-row-in text-[var(--app-text)] transition-colors hover:bg-[var(--app-hover)]/70"
                                                >
                                                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                                                        {dateTime(
                                                            payment.paid_at ||
                                                                payment.created_at,
                                                            locale
                                                        )}
                                                    </td>

                                                    <td className="px-4 py-3">
                                                        {invoice ? (
                                                            <Link
                                                                to={`/invoices/${invoice.id}`}
                                                                className="font-semibold text-[var(--app-effective-accent)] hover:underline"
                                                            >
                                                                {invoice.invoice_number}
                                                            </Link>
                                                        ) : (
                                                            "-"
                                                        )}

                                                        <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                                                            {customer}
                                                        </p>
                                                    </td>

                                                    <td className="px-4 py-3">
                                                        {method}
                                                    </td>

                                                    <td
                                                        className="max-w-[190px] truncate px-4 py-3 font-mono text-xs text-[var(--app-text-secondary)]"
                                                        title={
                                                            payment.transaction_id ||
                                                            ""
                                                        }
                                                    >
                                                        {payment.transaction_id ||
                                                            "-"}
                                                    </td>

                                                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                                                        {money(
                                                            payment.amount,
                                                            invoice?.currency,
                                                            locale
                                                        )}
                                                    </td>

                                                    <td className="px-4 py-3">
                                                        <PaymentStatusBadge
                                                            status={payment.status}
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="flex flex-col gap-3 border-t border-[var(--app-border)] px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                            <span className="text-[var(--app-text-secondary)] tabular-nums">
                                {t("paymentPageInfo", {
                                    current: meta.current_page,
                                    total: meta.last_page,
                                })}
                            </span>

                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={
                                        loading || meta.current_page <= 1
                                    }
                                    onClick={() =>
                                        load(meta.current_page - 1)
                                    }
                                    className="cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-1.5 text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {t("paymentPrevious")}
                                </button>

                                <button
                                    type="button"
                                    disabled={
                                        loading ||
                                        meta.current_page >= meta.last_page
                                    }
                                    onClick={() =>
                                        load(meta.current_page + 1)
                                    }
                                    className="cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-1.5 text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {t("paymentNext")}
                                </button>
                            </div>
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}

function BusinessSummary() {
    const { t } = useTranslation();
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
                t("reportLoadSummaryError")
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, t]);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    return (
        <div className="fr-tab-enter space-y-5">
            <div>
                <h2 className="text-lg font-bold text-[var(--app-text)]">
                    {t("reportSummaryTitle")}
                </h2>
                <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                    {t("reportSummaryDescription")}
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
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportFromDate")}
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportToDate")}
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="h-10 cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? t("reportLoading") : t("reportShow")}
                </button>
            </form>

            {error && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </div>
            )}

            {loading ? (
                <ReportSkeleton cards={4} />
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            delay={50}
                            title={t("reportTotalInvoices")}
                            value={Number(report.total_invoices || 0).toLocaleString("id-ID")}
                            helper={t("reportIssuedInvoices")}
                            valueClass="text-[var(--app-effective-accent)]"
                        />

                        <SummaryCard
                            delay={110}
                            title={t("reportSalesValue")}
                            value={money(report.sales_total)}
                            helper={t("reportTotalIssuedInvoices")}
                            valueClass="text-[var(--app-text)]"
                        />

                        <SummaryCard
                            delay={170}
                            title={t("reportPaymentsReceived")}
                            value={money(report.payments_received)}
                            helper={t("reportSettledTransactions")}
                            valueClass="text-emerald-600 dark:text-emerald-400"
                        />

                        <SummaryCard
                            delay={230}
                            title={t("reportOutstanding")}
                            value={money(report.outstanding)}
                            helper={t("reportUnpaidInvoices")}
                            valueClass="text-amber-600 dark:text-amber-400"
                        />
                    </div>

                    <div className="fr-rise rounded-2xl border border-[var(--app-effective-accent)]/25 bg-[var(--app-accent-soft)] px-4 py-3 text-sm text-[var(--app-text)]">
                        {t("reportPeriodNotice")}
                    </div>
                </>
            ) : (
                <div className={cardClass}>
                    <p className="py-6 text-center text-sm text-[var(--app-text-secondary)]">
                        {t("reportSummaryUnavailable")}
                    </p>
                </div>
            )}
        </div>
    );
}

const invoiceStatusLabels = {
    draft: "reportStatusDraft",
    sent: "reportStatusSent",
    paid: "reportStatusPaid",
    overdue: "reportStatusOverdue",
    cancelled: "reportStatusCancelled",
};

function SalesReport() {
    const { t } = useTranslation();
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
                t("reportLoadSalesError")
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, t]);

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
        <div className="fr-tab-enter space-y-5">
            <div>
                <h2 className="text-lg font-bold text-[var(--app-text)]">
                    {t("reportSalesTitle")}
                </h2>
                <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                    {t("reportSalesDescription")}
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
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportFromDate")}
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportToDate")}
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="h-10 cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? t("reportLoading") : t("reportShow")}
                </button>
            </form>

            {error && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </div>
            )}

            {loading ? (
                <ReportSkeleton cards={2} />
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <SummaryCard
                            delay={50}
                            title={t("reportTotalInvoices")}
                            value={Number(report.total_invoices || 0).toLocaleString("id-ID")}
                            helper={t("reportIssuedInvoices")}
                            valueClass="text-[var(--app-effective-accent)]"
                        />

                        <SummaryCard
                            delay={120}
                            title={t("reportSalesTotal")}
                            value={money(report.total_sales)}
                            helper={t("reportSalesHelper")}
                            valueClass="text-emerald-600 dark:text-emerald-400"
                        />
                    </div>

                    <section className={`${cardClass} fr-rise`} style={{ animationDelay: "160ms" }}>
                        <div className="mb-5">
                            <h3 className="font-bold text-[var(--app-text)]">
                                {t("reportMonthlyTrend")}
                            </h3>
                            <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                                {t("reportMonthlyDescription")}
                            </p>
                        </div>

                        {monthlySales.length === 0 ? (
                            <p className="py-8 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("reportNoSales")}
                            </p>
                        ) : (
                            <div className="space-y-5">
                                {monthlySales.map((item, idx) => {
                                    const sales = Number(item.total_sales || 0);
                                    const width = (sales / maxSales) * 100;

                                    return (
                                        <div
                                            key={item.month}
                                            style={{ animationDelay: `${idx * 60}ms` }}
                                            className="fr-row-in"
                                        >
                                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                                                <span className="font-medium text-[var(--app-text)]">
                                                    {formatMonth(item.month)}
                                                </span>
                                                <span className="font-bold text-[var(--app-text)] tabular-nums">
                                                    {money(sales)}
                                                </span>
                                            </div>

                                            <div className="h-3 overflow-hidden rounded-full bg-[var(--app-surface-secondary)]">
                                                <div
                                                    className="h-full rounded-full bg-[var(--app-effective-accent)] transition-all duration-700 ease-out"
                                                    style={{ width: `${width}%` }}
                                                />
                                            </div>

                                            <p className="mt-1 text-xs text-[var(--app-text-secondary)] tabular-nums">
                                                {Number(item.total_invoices || 0).toLocaleString("id-ID")} {t("reportInvoiceCount")}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    <section className={`${cardClass} fr-rise`} style={{ animationDelay: "220ms" }}>
                        <h3 className="mb-4 font-bold text-[var(--app-text)]">
                            {t("reportInvoiceStatus")}
                        </h3>

                        {statusSummary.length === 0 ? (
                            <p className="py-6 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("reportNoInvoiceStatus")}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-[var(--app-border)] text-xs uppercase text-[var(--app-text-secondary)]">
                                        <tr>
                                            <th className="py-3 pr-4">{t("reportStatus")}</th>
                                            <th className="py-3 text-right">{t("reportInvoiceQuantity")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--app-border)]">
                                        {statusSummary.map((item, idx) => (
                                            <tr
                                                key={item.status}
                                                style={{ animationDelay: `${idx * 40}ms` }}
                                                className="fr-row-in transition-colors hover:bg-[var(--app-hover)]/60"
                                            >
                                                <td className="py-3 pr-4 text-[var(--app-text)]">
                                                    {invoiceStatusLabels[item.status]
                                                        ? t(invoiceStatusLabels[item.status])
                                                        : item.status}
                                                </td>
                                                <td className="py-3 text-right font-semibold text-[var(--app-text)] tabular-nums">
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
                    <p className="py-6 text-center text-sm text-[var(--app-text-secondary)]">
                        {t("reportSalesUnavailable")}
                    </p>
                </div>
            )}
        </div>
    );
}

function CustomerReport() {
    const { t } = useTranslation();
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
                t("reportLoadCustomersError")
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, t]);

    useEffect(() => {
        loadReport();
    }, [loadReport]);

    const customers = report?.customers || [];

    const totalSales = customers.reduce(
        (sum, customer) => sum + Number(customer.total_sales || 0),
        0
    );

    return (
        <div className="fr-tab-enter space-y-5">
            <div>
                <h2 className="text-lg font-bold text-[var(--app-text)]">
                    {t("reportCustomerTitle")}
                </h2>
                <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                    {t("reportCustomerDescription")}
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
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportFromDate")}
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportToDate")}
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="h-10 cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? t("reportLoading") : t("reportShow")}
                </button>
            </form>

            {error && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </div>
            )}

            {loading ? (
                <ReportSkeleton cards={2} />
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <SummaryCard
                            delay={50}
                            title={t("reportActiveCustomers")}
                            value={customers.length.toLocaleString("id-ID")}
                            helper={t("reportCustomersWithInvoices")}
                            valueClass="text-[var(--app-effective-accent)]"
                        />

                        <SummaryCard
                            delay={120}
                            title={t("reportTotalSales")}
                            value={money(totalSales)}
                            helper={t("reportTotalSales")}
                            valueClass="text-emerald-600 dark:text-emerald-400"
                        />
                    </div>

                    <section className={`${cardClass} fr-rise`} style={{ animationDelay: "160ms" }}>
                        <div className="mb-4">
                            <h3 className="font-bold text-[var(--app-text)]">
                                {t("reportCustomerRanking")}
                            </h3>
                            <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                                {t("reportCustomerRankingDescription")}
                            </p>
                        </div>

                        {customers.length === 0 ? (
                            <p className="py-8 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("reportNoCustomers")}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[650px] text-left text-sm">
                                    <thead className="border-b border-[var(--app-border)] text-xs uppercase text-[var(--app-text-secondary)]">
                                        <tr>
                                            <th className="py-3 pr-4">{t("reportRank")}</th>
                                            <th className="py-3 pr-4">{t("reportCustomer")}</th>
                                            <th className="py-3 pr-4 text-right">{t("reportTotalInvoices")}</th>
                                            <th className="py-3 text-right">{t("reportTotalSales")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--app-border)]">
                                        {customers.map((customer, index) => (
                                            <tr
                                                key={customer.id}
                                                style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
                                                className="fr-row-in transition-colors hover:bg-[var(--app-hover)]/60"
                                            >
                                                <td className="py-3 pr-4 font-bold text-[var(--app-effective-accent)] tabular-nums">
                                                    #{index + 1}
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <p className="font-medium text-[var(--app-text)]">
                                                        {customer.company_name || customer.name || t("reportNoCustomerName")}
                                                    </p>
                                                    {customer.company_name && customer.name && (
                                                        <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                                                            {customer.name}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-4 text-right text-[var(--app-text)] tabular-nums">
                                                    {Number(customer.total_invoices || 0).toLocaleString("id-ID")}
                                                </td>
                                                <td className="py-3 text-right font-semibold text-[var(--app-text)] tabular-nums">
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
                    <p className="py-6 text-center text-sm text-[var(--app-text-secondary)]">
                        {t("reportCustomersUnavailable")}
                    </p>
                </div>
            )}
        </div>
    );
}

function ProductReport() {
    const { t } = useTranslation();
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
                t("reportLoadProductsError")
            );
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, t]);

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
        <div className="fr-tab-enter space-y-5">
            <div>
                <h2 className="text-lg font-bold text-[var(--app-text)]">
                    {t("reportProductTitle")}
                </h2>
                <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                    {t("reportProductDescription")}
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
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportFromDate")}
                    </label>
                    <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                        {t("reportToDate")}
                    </label>
                    <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        max={formatDate(today)}
                        onChange={(event) => setEndDate(event.target.value)}
                        className={inputClass}
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="h-10 cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? t("reportLoading") : t("reportShow")}
                </button>
            </form>

            {error && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </div>
            )}

            {loading ? (
                <ReportSkeleton cards={3} />
            ) : report ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <SummaryCard
                            delay={50}
                            title={t("reportTotalItemsSold")}
                            value={totalQuantity.toLocaleString("id-ID")}
                            helper={t("reportTotalQuantity")}
                            valueClass="text-[var(--app-effective-accent)]"
                        />

                        <SummaryCard
                            delay={110}
                            title={t("reportProductSales")}
                            value={money(totalSales)}
                            helper={t("reportProductSubtotal")}
                            valueClass="text-emerald-600 dark:text-emerald-400"
                        />

                        <SummaryCard
                            delay={170}
                            title={t("reportRegisteredProducts")}
                            value={registeredProducts.toLocaleString("id-ID")}
                            helper={t("reportProductGroups", { count: products.length.toLocaleString("id-ID") })}
                            valueClass="text-[var(--app-text)]"
                        />
                    </div>

                    <section className={`${cardClass} fr-rise`} style={{ animationDelay: "200ms" }}>
                        <div className="mb-4">
                            <h3 className="font-bold text-[var(--app-text)]">
                                {t("reportProductRanking")}
                            </h3>
                            <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                                {t("reportProductRankingDescription")}
                            </p>
                        </div>

                        {products.length === 0 ? (
                            <p className="py-8 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("reportNoProducts")}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[750px] text-left text-sm">
                                    <thead className="border-b border-[var(--app-border)] text-xs uppercase text-[var(--app-text-secondary)]">
                                        <tr>
                                            <th className="py-3 pr-4">{t("reportRank")}</th>
                                            <th className="py-3 pr-4">{t("reportItemName")}</th>
                                            <th className="py-3 pr-4">{t("reportType")}</th>
                                            <th className="py-3 pr-4 text-right">{t("reportQuantity")}</th>
                                            <th className="py-3 pr-4 text-right">{t("reportTotalInvoices")}</th>
                                            <th className="py-3 text-right">{t("reportTotalSales")}</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-[var(--app-border)]">
                                        {products.map((product, index) => (
                                            <tr
                                                key={`${product.product_id ?? "custom"}-${product.product_name}`}
                                                style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
                                                className="fr-row-in transition-colors hover:bg-[var(--app-hover)]/60"
                                            >
                                                <td className="py-3 pr-4 font-bold text-[var(--app-effective-accent)] tabular-nums">
                                                    #{index + 1}
                                                </td>

                                                <td className="py-3 pr-4 font-medium text-[var(--app-text)]">
                                                    {product.product_name || t("reportNoProductName")}
                                                </td>

                                                <td className="py-3 pr-4">
                                                    {product.product_id === null ? (
                                                        <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                                                            {t("reportProductTypeCustom")}
                                                        </span>
                                                    ) : (
                                                        <span className="rounded-full border border-[var(--app-effective-accent)]/25 bg-[var(--app-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--app-effective-accent)]">
                                                            {t("reportProductTypeRegistered")}
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3 pr-4 text-right text-[var(--app-text)] tabular-nums">
                                                    {Number(product.total_quantity || 0).toLocaleString("id-ID")}
                                                </td>

                                                <td className="py-3 pr-4 text-right text-[var(--app-text)] tabular-nums">
                                                    {Number(product.total_invoices || 0).toLocaleString("id-ID")}
                                                </td>

                                                <td className="py-3 text-right font-semibold text-[var(--app-text)] tabular-nums">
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
                    <p className="py-6 text-center text-sm text-[var(--app-text-secondary)]">
                        {t("reportProductsUnavailable")}
                    </p>
                </div>
            )}
        </div>
    );
}

function BusinessReportExport() {
    const { t } = useTranslation();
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

            setSuccess(t("reportExportSuccess"));
        } catch (err) {
            console.error("EXPORT ERROR:", err);
            console.error("EXPORT STATUS:", err?.response?.status);
            console.error("EXPORT RESPONSE:", err?.response?.data);

            setError(
                err?.response?.data?.message ||
                t("reportExportError")
            );
        } finally {
            setExporting(false);
        }
    };

    const csvItems = [
        {
            num: 1,
            title: t("reportExportSummary"),
            desc: t("reportExportSummaryDescription"),
        },
        {
            num: 2,
            title: t("reportExportSales"),
            desc: t("reportExportSalesDescription"),
        },
        {
            num: 3,
            title: t("reportExportCustomers"),
            desc: t("reportExportCustomersDescription"),
        },
        {
            num: 4,
            title: t("reportExportProducts"),
            desc: t("reportExportProductsDescription"),
        },
    ];

    return (
        <div className="fr-tab-enter space-y-5">
            <div>
                <h2 className="text-lg font-bold text-[var(--app-text)]">
                    {t("reportExportTitle")}
                </h2>
                <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                    {t("reportExportDescription")}
                </p>
            </div>

            <section className={cardClass}>
                <h3 className="font-bold text-[var(--app-text)]">
                    {t("reportChoosePeriod")}
                </h3>

                <form
                    onSubmit={handleExport}
                    className="mt-4 flex flex-wrap items-end gap-3"
                >
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                            {t("reportFromDate")}
                        </label>
                        <input
                            type="date"
                            required
                            value={startDate}
                            max={endDate}
                            onChange={(event) => setStartDate(event.target.value)}
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]">
                            {t("reportToDate")}
                        </label>
                        <input
                            type="date"
                            required
                            value={endDate}
                            min={startDate}
                            max={formatDate(today)}
                            onChange={(event) => setEndDate(event.target.value)}
                            className={inputClass}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={exporting}
                        className="h-10 cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {exporting ? t("reportExporting") : t("reportDownloadCsv")}
                    </button>
                </form>

                {error && (
                    <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
                        {error}
                    </p>
                )}

                {success && (
                    <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                        {success}
                    </p>
                )}
            </section>

            <section className={`${cardClass} fr-rise`} style={{ animationDelay: "120ms" }}>
                <h3 className="font-bold text-[var(--app-text)]">
                    {t("reportExportContents")}
                </h3>

                <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                    {t("reportCsvSections")}
                </p>

                <ul className="mt-4 space-y-3 text-sm text-[var(--app-text)]">
                    {csvItems.map((item, idx) => (
                        <li
                            key={item.num}
                            style={{ animationDelay: `${idx * 50}ms` }}
                            className="fr-row-in flex items-start gap-3 rounded-2xl border border-[var(--app-border)]/70 bg-[var(--app-surface-secondary)]/60 p-3 transition-colors hover:border-[var(--app-effective-accent)]/40"
                        >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--app-accent-soft)] text-xs font-bold text-[var(--app-effective-accent)] tabular-nums">
                                {item.num}
                            </span>
                            <div>
                                <span className="font-semibold">{item.title}</span>
                                <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                                    {item.desc}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}

export default function FinancialReports() {
    const { t } = useTranslation();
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
            <style>{`
                @keyframes frRise {
                    from {
                        opacity: 0;
                        transform: translateY(10px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes frTabEnter {
                    from {
                        opacity: 0;
                        transform: translateY(8px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes frRowIn {
                    from {
                        opacity: 0;
                        transform: translateX(-6px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }

                @keyframes frShimmer {
                    0% {
                        background-position: -200% 0;
                    }
                    100% {
                        background-position: 200% 0;
                    }
                }

                @keyframes frPing {
                    75%, 100% {
                        transform: scale(2.1);
                        opacity: 0;
                    }
                }

                .fr-rise {
                    animation: frRise 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .fr-tab-enter {
                    animation: frTabEnter 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .fr-row-in {
                    animation: frRowIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .fr-shimmer {
                    background: linear-gradient(
                        90deg,
                        var(--app-surface-secondary) 25%,
                        var(--app-hover) 50%,
                        var(--app-surface-secondary) 75%
                    );
                    background-size: 200% 100%;
                    animation: frShimmer 1.4s ease-in-out infinite;
                }

                .fr-ping {
                    animation: frPing 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
                }
            `}</style>

            <header className="fr-rise relative overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[var(--app-accent-soft)] opacity-70 blur-2xl" />

                <div className="relative">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
                        <AnalyticsBarIcon />
                        InvoicePro
                    </span>

                    <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--app-text)]">
                        {t("reportTitle")}
                    </h1>

                    <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                        {t("reportDescription")}
                    </p>
                </div>
            </header>

            <div className="fr-rise flex gap-2 overflow-x-auto border-b border-[var(--app-border)] pb-2.5" style={{ animationDelay: "60ms" }}>
                {tabs.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => changeTab(tab.id)}
                            className={`shrink-0 cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                                isActive
                                    ? "bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)] shadow-xs"
                                    : "text-[var(--app-text-secondary)] hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                            }`}
                        >
                            {t(tab.label)}
                        </button>
                    );
                })}
            </div>

            <div key={activeTab}>
                {activeTab === "summary" && <BusinessSummary />}

                {activeTab === "sales" && <SalesReport />}

                {activeTab === "payments" && <PaymentReportTab />}

                {activeTab === "customers" && <CustomerReport />}

                {activeTab === "products" && <ProductReport />}

                {activeTab === "export" && <BusinessReportExport />}
            </div>
        </div>
    );
}

function AnalyticsBarIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 3v18h18" />
            <path d="m7 14 4-4 3 3 5-6" />
        </svg>
    );
}