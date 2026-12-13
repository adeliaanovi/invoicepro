import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { getPaymentReport } from "../api/payments";
import { API_BASE_URL } from "../api/axios";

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

function SummaryCard({ icon, label, value, helper, tone = "confirmed", delay = 0 }) {
    const toneStyles = {
        confirmed:
            "border-emerald-500/25 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
        manual:
            "border-[var(--app-effective-accent)]/25 bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]",
        online:
            "border-sky-500/25 bg-sky-500/12 text-sky-600 dark:text-sky-300",
        pending:
            "border-amber-500/25 bg-amber-500/12 text-amber-600 dark:text-amber-300",
    };

    return (
        <div
            style={{ animationDelay: `${delay}ms` }}
            className="ph-fade-up group relative overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--app-effective-accent)]/50 hover:shadow-md"
        >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-[var(--app-effective-accent)] transition-transform duration-300 group-hover:scale-x-100" />

            <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-[var(--app-text-secondary)]">
                    {label}
                </p>

                <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${
                        toneStyles[tone] || toneStyles.manual
                    }`}
                >
                    {icon}
                </span>
            </div>

            <p className="mt-2.5 text-xl font-bold tracking-tight text-[var(--app-text)] tabular-nums">
                {value}
            </p>

            {helper && (
                <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                    {helper}
                </p>
            )}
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
                    <span className="ph-pulse-ring absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                )}
                <span
                    className={`relative inline-flex h-1.5 w-1.5 rounded-full ${selected.dotClass}`}
                />
            </span>
            {selected.label}
        </span>
    );
}

function PaymentHistorySkeleton() {
    return (
        <div className="space-y-6">
            <div className="ph-shimmer h-32 rounded-3xl border border-[var(--app-border)]" />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                    <div
                        key={item}
                        className="ph-shimmer h-28 rounded-2xl border border-[var(--app-border)]"
                    />
                ))}
            </div>

            <div className="ph-shimmer h-36 rounded-3xl border border-[var(--app-border)]" />
            <div className="ph-shimmer h-72 rounded-3xl border border-[var(--app-border)]" />
        </div>
    );
}

export default function PaymentHistory() {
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

    /* =====================================================
       EXPORT CSV
    ===================================================== */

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

    /* =====================================================
       LOAD PAYMENT REPORT
    ===================================================== */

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
                    current_page:
                        result?.payments?.current_page || 1,
                    last_page:
                        result?.payments?.last_page || 1,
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
        // Memuat laporan hanya saat halaman pertama kali dibuka.
        // Filter baru diterapkan melalui tombol Terapkan Filter.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /* =====================================================
       FILTERS
    ===================================================== */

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

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <div className="space-y-6">
            <style>{`
                @keyframes phFadeUp {
                    from {
                        opacity: 0;
                        transform: translateY(12px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes phRowIn {
                    from {
                        opacity: 0;
                        transform: translateX(-8px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }

                @keyframes phShimmer {
                    0% {
                        background-position: -200% 0;
                    }
                    100% {
                        background-position: 200% 0;
                    }
                }

                @keyframes phPulseRing {
                    75%, 100% {
                        transform: scale(2.1);
                        opacity: 0;
                    }
                }

                .ph-fade-up {
                    animation: phFadeUp 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .ph-row-in {
                    animation: phRowIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .ph-shimmer {
                    background: linear-gradient(
                        90deg,
                        var(--app-surface-secondary) 25%,
                        var(--app-hover) 50%,
                        var(--app-surface-secondary) 75%
                    );
                    background-size: 200% 100%;
                    animation: phShimmer 1.4s ease-in-out infinite;
                }

                .ph-pulse-ring {
                    animation: phPulseRing 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
                }
            `}</style>

            {/* HEADER / OVERVIEW BANNER */}

            <header className="ph-fade-up relative overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[var(--app-accent-soft)] opacity-70 blur-2xl" />

                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
                            <LedgerPulseIcon />
                            {t("paymentFinance")}
                        </span>

                        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--app-text)]">
                            {t("paymentHistoryTitle")}
                        </h1>

                        <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                            {t("paymentHistoryDescription")}
                        </p>
                    </div>

                    {!isForbidden && (
                        <button
                            type="button"
                            onClick={handleExportCsv}
                            disabled={exporting || loading}
                            className="group inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--app-text)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--app-effective-accent)]/50 hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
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
            </header>

            {/* PRO RESTRICTION */}

            {isForbidden ? (
                <div className="ph-fade-up rounded-3xl border border-amber-500/30 bg-amber-500/10 p-8 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-2xl text-amber-600 dark:text-amber-300">
                        👑
                    </div>

                    <h2 className="mt-4 text-lg font-bold text-[var(--app-text)]">
                        {t("paymentProTitle")}
                    </h2>

                    <p className="mx-auto mt-2 max-w-md text-sm text-[var(--app-text-secondary)]">
                        {t("paymentProDescription")}
                    </p>

                    <div className="mt-6 flex justify-center gap-3">
                        <Link
                            to="/subscription"
                            className="inline-flex items-center gap-2 rounded-xl bg-[var(--app-effective-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition hover:opacity-95"
                        >
                            {t("paymentUpgradePro")}
                        </Link>
                    </div>
                </div>
            ) : loading && payments.length === 0 && Object.keys(summary).length === 0 ? (
                <PaymentHistorySkeleton />
            ) : (
                <>
                    {/* SUMMARY */}

                    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            delay={60}
                            tone="confirmed"
                            icon={<CheckBadgeIcon />}
                            label={t("paymentTotalConfirmed")}
                            value={money(
                                summary.total_confirmed,
                                "IDR",
                                locale
                            )}
                            helper={t("paymentSuccessfulTransactions", {
                                count:
                                    summary.successful_transactions || 0,
                            })}
                        />

                        <SummaryCard
                            delay={120}
                            tone="manual"
                            icon={<WalletIcon />}
                            label={t("paymentManual")}
                            value={money(
                                summary.manual_confirmed,
                                "IDR",
                                locale
                            )}
                            helper={t("paymentManualDescription")}
                        />

                        <SummaryCard
                            delay={180}
                            tone="online"
                            icon={<CardPulseIcon />}
                            label={t("paymentOnline")}
                            value={money(
                                summary.online_confirmed,
                                "IDR",
                                locale
                            )}
                            helper={t("paymentOnlineDescription")}
                        />

                        <SummaryCard
                            delay={240}
                            tone="pending"
                            icon={<ClockPulseIcon />}
                            label={t("paymentPending")}
                            value={money(
                                summary.pending_amount,
                                "IDR",
                                locale
                            )}
                            helper={t("paymentPendingTransactions", {
                                count:
                                    summary.pending_transactions || 0,
                            })}
                        />
                    </section>

                    {/* PAYMENT INFORMATION */}

                    <div
                        style={{ animationDelay: "150ms" }}
                        className="ph-fade-up rounded-2xl border border-[var(--app-effective-accent)]/25 bg-[var(--app-accent-soft)] px-4 py-3 text-sm text-[var(--app-text)]"
                    >
                        {t("paymentSettlementNotice")}
                    </div>

                    {/* FILTERS */}

                    <section
                        style={{ animationDelay: "200ms" }}
                        className="ph-fade-up rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-xs sm:p-5"
                    >
                        <form
                            onSubmit={applyFilters}
                            className="grid grid-cols-1 gap-3 md:grid-cols-6"
                        >
                            <input
                                value={filters.search}
                                onChange={(e) =>
                                    updateFilter("search", e.target.value)
                                }
                                placeholder={t("paymentSearchPlaceholder")}
                                className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-sm text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-text-secondary)] hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)] md:col-span-2"
                            />

                            <div className="relative">
                                <select
                                    value={filters.status}
                                    onChange={(e) =>
                                        updateFilter("status", e.target.value)
                                    }
                                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] pl-3.5 pr-9 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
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
                                    className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] pl-3.5 pr-9 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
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
                                className="h-10 min-w-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
                            />

                            <input
                                type="date"
                                value={filters.to}
                                onChange={(e) =>
                                    updateFilter("to", e.target.value)
                                }
                                aria-label={t("paymentToDate")}
                                className="h-10 min-w-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
                            />

                            <div className="flex gap-2 md:col-span-6">
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-4 py-2 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {t("paymentApplyFilters")}
                                </button>

                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    disabled={loading}
                                    className="cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {t("paymentResetFilters")}
                                </button>
                            </div>
                        </form>
                    </section>

                    {/* PAYMENT TABLE */}

                    <section
                        style={{ animationDelay: "260ms" }}
                        className="ph-fade-up overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-xs"
                    >
                        <div className="flex items-center justify-between border-b border-[var(--app-border)] px-5 py-4">
                            <div>
                                <h2 className="font-semibold text-[var(--app-text)]">
                                    {t("paymentTransactions")}
                                </h2>

                                <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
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
                            <div className="p-8 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("paymentLoading")}
                            </div>
                        ) : payments.length === 0 ? (
                            <div className="p-10 text-center">
                                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]">
                                    <WalletIcon />
                                </div>
                                <p className="mt-3 text-sm font-semibold text-[var(--app-text)]">
                                    {t("paymentEmpty")}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[850px] text-left text-sm">
                                    <thead className="bg-[var(--app-surface-secondary)] text-xs uppercase text-[var(--app-text-secondary)]">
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
                                                    className="ph-row-in text-[var(--app-text)] transition-colors duration-150 hover:bg-[var(--app-hover)]/70"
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
                                                                className="font-semibold text-[var(--app-effective-accent)] transition hover:underline"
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

                        {/* PAGINATION */}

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

/* ICONS */

function LedgerPulseIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M3 12h4l3-7 4 14 3-7h4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

function CheckBadgeIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Z" />
            <path d="m8.5 12.5 2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

function WalletIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            <path d="M15 12h6v4h-6a2 2 0 0 1 0-4Z" />
        </svg>
    );
}

function CardPulseIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <path d="M2 10h20" />
        </svg>
    );
}

function ClockPulseIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}