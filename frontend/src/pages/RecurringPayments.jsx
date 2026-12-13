import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import ConfirmModal from "../components/ConfirmModal";
import {
    getRecurringPayments,
    cancelRecurringPayment,
} from "../api/recurringPayments";

const formatDate = (value, locale) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString(locale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

function RecurringSkeleton() {
    return (
        <div className="space-y-6">
            <div className="rec-shimmer h-28 rounded-3xl border border-[var(--app-border)]" />

            <div className="grid gap-3 sm:grid-cols-3">
                {[0, 1, 2].map((item) => (
                    <div
                        key={item}
                        className="rec-shimmer h-24 rounded-2xl border border-[var(--app-border)]"
                    />
                ))}
            </div>

            <div className="rec-shimmer h-72 rounded-3xl border border-[var(--app-border)]" />
        </div>
    );
}

export default function RecurringPayments() {
    const { t, i18n } = useTranslation();

    const locale = i18n.language === "en" ? "en-US" : "id-ID";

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
                t("recurringLoadError")
            );
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        loadSchedules();
    }, [loadSchedules]);

    const handleStop = async () => {
        if (!target) return;

        try {
            setStopping(true);

            await cancelRecurringPayment(target.id);

            setTarget(null);
            setNotice(t("recurringStoppedSuccess"));

            await loadSchedules();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                t("recurringStopError")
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

    const getIntervalLabel = (interval) => {
        const labels = {
            weekly: "weekly",
            monthly: "monthly",
            yearly: "yearly",
        };

        return labels[interval]
            ? t(`recurringInterval.${labels[interval]}`)
            : interval || "—";
    };

    return (
        <div className="space-y-6">
            <style>{`
                @keyframes recRise {
                    from {
                        opacity: 0;
                        transform: translateY(12px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes recRowIn {
                    from {
                        opacity: 0;
                        transform: translateX(-8px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }

                @keyframes recShimmer {
                    0% {
                        background-position: -200% 0;
                    }
                    100% {
                        background-position: 200% 0;
                    }
                }

                @keyframes recPulse {
                    75%, 100% {
                        transform: scale(2.1);
                        opacity: 0;
                    }
                }

                .rec-rise {
                    animation: recRise 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .rec-row-in {
                    animation: recRowIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .rec-shimmer {
                    background: linear-gradient(
                        90deg,
                        var(--app-surface-secondary) 25%,
                        var(--app-hover) 50%,
                        var(--app-surface-secondary) 75%
                    );
                    background-size: 200% 100%;
                    animation: recShimmer 1.4s ease-in-out infinite;
                }

                .rec-pulse {
                    animation: recPulse 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
                }
            `}</style>

            {/* HEADER */}

            <header className="rec-rise relative overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[var(--app-accent-soft)] opacity-70 blur-2xl" />

                <div className="relative">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
                        <CycleIcon />
                        {t("invoiceManagement")}
                    </span>

                    <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--app-text)]">
                        {t("recurringTitle")}
                    </h1>

                    <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
                        {t("recurringDescription")}
                    </p>
                </div>
            </header>

            {loading && schedules.length === 0 ? (
                <RecurringSkeleton />
            ) : (
                <>
                    {/* SUMMARY */}

                    <section className="grid gap-3 sm:grid-cols-3">
                        <SummaryCard
                            delay={60}
                            tone="total"
                            icon={<ScheduleIcon />}
                            label={t("recurringTotalSchedules")}
                            value={schedules.length}
                        />

                        <SummaryCard
                            delay={120}
                            tone="active"
                            icon={<CycleIcon />}
                            label={t("recurringActive")}
                            value={activeCount}
                        />

                        <SummaryCard
                            delay={180}
                            tone="stopped"
                            icon={<PauseCircleIcon />}
                            label={t("recurringStopped")}
                            value={stoppedCount}
                        />
                    </section>

                    {/* SUCCESS NOTICE */}

                    {notice && (
                        <div className="rec-rise flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
                            <span>{notice}</span>

                            <button
                                type="button"
                                onClick={() => setNotice("")}
                                className="shrink-0 cursor-pointer font-semibold hover:underline"
                            >
                                {t("close")}
                            </button>
                        </div>
                    )}

                    {/* ERROR */}

                    {error && (
                        <div className="rec-rise flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                            <span>{error}</span>

                            <button
                                type="button"
                                onClick={() => {
                                    setError("");
                                    setLoading(true);
                                    loadSchedules();
                                }}
                                className="shrink-0 cursor-pointer font-semibold underline"
                            >
                                {t("tryAgain")}
                            </button>
                        </div>
                    )}

                    {/* RECURRING TABLE */}

                    <section
                        style={{ animationDelay: "220ms" }}
                        className="rec-rise overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-xs"
                    >
                        <div className="flex flex-col gap-3 border-b border-[var(--app-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-sm font-bold text-[var(--app-text)]">
                                    {t("recurringList")}
                                </h2>

                                <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                                    {t("recurringListDescription")}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setLoading(true);
                                    loadSchedules();
                                }}
                                disabled={loading}
                                className="group inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <RefreshIcon spinning={loading} />
                                {loading
                                    ? t("recurringLoading")
                                    : t("recurringRefresh")}
                            </button>
                        </div>

                        {loading ? (
                            <div className="px-5 py-12 text-center text-sm text-[var(--app-text-secondary)]">
                                {t("recurringLoading")}
                            </div>
                        ) : schedules.length === 0 ? (
                            <div className="px-5 py-14 text-center">
                                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]">
                                    <CycleIcon />
                                </div>

                                <p className="mt-3 text-sm font-semibold text-[var(--app-text)]">
                                    {t("recurringEmptyTitle")}
                                </p>

                                <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                                    {t("recurringEmptyDescription")}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[700px] table-fixed text-left">
                                    <thead className="bg-[var(--app-surface-secondary)] text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                                        <tr>
                                            <th className="w-[20%] px-4 py-3">
                                                {t("recurringInvoice")}
                                            </th>

                                            <th className="w-[18%] px-3 py-3">
                                                {t("recurringCustomer")}
                                            </th>

                                            <th className="w-[15%] px-3 py-3">
                                                {t("recurringIntervalLabel")}
                                            </th>

                                            <th className="w-[17%] px-3 py-3">
                                                {t("recurringNextDate")}
                                            </th>

                                            <th className="w-[14%] px-3 py-3">
                                                {t("recurringStatus")}
                                            </th>

                                            <th className="w-[16%] px-4 py-3 text-right">
                                                {t("recurringActions")}
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-[var(--app-border)]">
                                        {schedules.map((item, idx) => {
                                            const invoice = item.invoice;
                                            const isActive = item.status === "active";

                                            return (
                                                <tr
                                                    key={item.id}
                                                    style={{
                                                        animationDelay: `${Math.min(idx, 10) * 35}ms`,
                                                    }}
                                                    className="rec-row-in transition-colors duration-150 hover:bg-[var(--app-hover)]/70"
                                                >
                                                    <td className="px-4 py-3.5">
                                                        <p className="truncate text-sm font-semibold text-[var(--app-text)]">
                                                            {invoice?.invoice_number ||
                                                                `Invoice #${invoice?.id || item.invoice_id}`}
                                                        </p>

                                                        <p className="mt-1 text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                                                            {t("recurringStartDate")}{" "}
                                                            {formatDate(
                                                                item.start_date,
                                                                locale
                                                            )}
                                                        </p>
                                                    </td>

                                                    <td className="truncate px-3 py-3.5 text-sm text-[var(--app-text-secondary)]">
                                                        {invoice?.customer?.name || "—"}
                                                    </td>

                                                    <td className="px-3 py-3.5 text-sm text-[var(--app-text)]">
                                                        {getIntervalLabel(item.interval)}
                                                    </td>

                                                    <td className="px-3 py-3.5 text-sm text-[var(--app-text-secondary)] tabular-nums">
                                                        {isActive
                                                            ? formatDate(
                                                                  item.next_payment_date,
                                                                  locale
                                                              )
                                                            : "—"}
                                                    </td>

                                                    <td className="px-3 py-3.5">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                                                                isActive
                                                                    ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                                                    : "border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
                                                            }`}
                                                        >
                                                            {isActive && (
                                                                <span className="relative flex h-2 w-2 items-center justify-center">
                                                                    <span className="rec-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                                                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                                                </span>
                                                            )}
                                                            {isActive
                                                                ? t("recurringActive")
                                                                : t("recurringStopped")}
                                                        </span>
                                                    </td>

                                                    <td className="px-4 py-3.5 text-right">
                                                        {isActive ? (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setTarget(item)
                                                                }
                                                                className="cursor-pointer rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
                                                            >
                                                                {t("recurringStop")}
                                                            </button>
                                                        ) : (
                                                            <span className="text-xs text-[var(--app-text-secondary)]">
                                                                {t("recurringNoAction")}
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
                    </section>
                </>
            )}

            {/* STOP CONFIRMATION */}

            <ConfirmModal
                open={Boolean(target)}
                title={t("recurringStopTitle")}
                message={t("recurringStopConfirmation")}
                confirmText={t("recurringConfirmStop")}
                cancelText={t("cancel")}
                loading={stopping}
                loadingText={t("recurringStopping")}
                onConfirm={handleStop}
                onCancel={() => {
                    if (!stopping) setTarget(null);
                }}
            />
        </div>
    );
}

/* =====================================================
   SUMMARY CARD
===================================================== */

function SummaryCard({ icon, label, value, tone = "total", delay = 0 }) {
    const toneStyles = {
        total:
            "border-[var(--app-effective-accent)]/25 bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]",
        active:
            "border-emerald-500/25 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
        stopped:
            "border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]",
    };

    return (
        <div
            style={{ animationDelay: `${delay}ms` }}
            className="rec-rise group relative overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--app-effective-accent)]/50 hover:shadow-md sm:p-5"
        >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-[var(--app-effective-accent)] transition-transform duration-300 group-hover:scale-x-100" />

            <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-[var(--app-text-secondary)]">
                    {label}
                </p>

                <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${
                        toneStyles[tone] || toneStyles.total
                    }`}
                >
                    {icon}
                </span>
            </div>

            <p className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--app-text)] tabular-nums">
                {value}
            </p>
        </div>
    );
}

/* ICONS */

function CycleIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
            <path d="M16 16h5v5" />
        </svg>
    );
}

function ScheduleIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
    );
}

function PauseCircleIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M10 9v6M14 9v6" />
        </svg>
    );
}

function RefreshIcon({ spinning }) {
    return (
        <svg
            viewBox="0 0 24 24"
            className={`h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-45 ${
                spinning ? "animate-spin" : ""
            }`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
            <path d="M16 16h5v5" />
        </svg>
    );
}