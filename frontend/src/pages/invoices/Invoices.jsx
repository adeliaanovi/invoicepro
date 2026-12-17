import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import ConfirmModal from "../../components/ConfirmModal";
import ToastNotification from "../../components/ToastNotification";
import AlertModal from "../../components/ui/AlertModal";

import { getInvoices, deleteInvoice } from "../../api/invoices";
import { API_BASE_URL } from "../../api/axios";

const STATUS_OPTIONS = [
  "all",
  "draft",
  "sent",
  "paid",
  "overdue",
  "cancelled",
];

const PAYMENT_STATUS_OPTIONS = [
  "all",
  "unpaid",
  "partially_paid",
  "paid",
  "pending",
  "overdue",
  "failed",
  "expired",
];

const DOC_BADGE_MAP = {
  draft:
    "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] border border-[var(--app-border)]",
  sent: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/20",
  paid: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20",
  overdue:
    "bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/20",
  cancelled:
    "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] border border-[var(--app-border)]",
};

const PAY_BADGE_MAP = {
  paid: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  partially_paid: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  unpaid: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  pending: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  overdue: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  failed:
    "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]",
  expired:
    "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]",
};

export default function Invoices() {
  const { t, i18n } = useTranslation();

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const location = useLocation();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [searchParams, setSearchParams] = useSearchParams();

  const [paymentStatusFilter, setPaymentStatusFilter] = useState(() => {
    const fromUrl = searchParams.get("payment_status");
    return fromUrl && PAYMENT_STATUS_OPTIONS.includes(fromUrl)
      ? fromUrl
      : "all";
  });

  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);
  const paymentDropdownRef = useRef(null);

  const [exporting, setExporting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [toast, setToast] = useState({
    open: false,
    type: "success",
    title: "",
    message: "",
    id: 0,
  });

  const [alert, setAlert] = useState({
    open: false,
    type: "error",
    title: "",
    message: "",
    confirmText: "OK",
  });

  const showToast = (title, message, type = "success") => {
    setToast((prev) => ({
      open: true,
      type,
      title,
      message,
      id: prev.id + 1,
    }));
  };

  const closeToast = () => {
    setToast((prev) => ({
      ...prev,
      open: false,
    }));
  };

  const showAlert = ({
    type = "error",
    title = "",
    message = "",
    confirmText = "OK",
  }) => {
    setAlert({
      open: true,
      type,
      title,
      message,
      confirmText,
    });
  };

  const closeAlert = () => {
    setAlert((current) => ({
      ...current,
      open: false,
    }));
  };

  useEffect(() => {
    if (!paymentMenuOpen) return;

    function handleOutsideClick(event) {
      if (
        paymentDropdownRef.current &&
        !paymentDropdownRef.current.contains(event.target)
      ) {
        setPaymentMenuOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setPaymentMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [paymentMenuOpen]);

  useEffect(() => {
    const fromUrl = searchParams.get("payment_status");

    if (fromUrl && PAYMENT_STATUS_OPTIONS.includes(fromUrl)) {
      setPaymentStatusFilter(fromUrl);
    } else if (!fromUrl) {
      setPaymentStatusFilter("all");
    }
  }, [searchParams]);

  useEffect(() => {
    if (!location.state?.invoiceCreated && !location.state?.invoiceUpdated) {
      return;
    }

    const isRecurring = location.state.invoiceType === "recurring";
    const isUpdated = Boolean(location.state.invoiceUpdated);

    startTransition(() => {
      setToast((prev) => ({
        open: true,
        type: "success",
        title: isUpdated
          ? t("invoiceUpdatedTitle", { defaultValue: "Invoice Diperbarui" })
          : t("invoiceCreatedTitle", { defaultValue: "Invoice Dibuat" }),
        message: isUpdated
          ? t("invoiceUpdatedMessage", {
              defaultValue: "Perubahan data invoice berhasil disimpan.",
            })
          : isRecurring
            ? t("invoiceRecurringCreatedMessage", {
                defaultValue: "Invoice berulang berhasil dibuat.",
              })
            : t("invoiceCreatedMessage", {
                defaultValue: "Invoice baru berhasil dibuat.",
              }),
        id: prev.id + 1,
      }));
    });

    navigate(location.pathname, {
      replace: true,
      state: null,
    });
  }, [location.state, location.pathname, navigate, t]);

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const token = localStorage.getItem("token");

      const response = await fetch(`${API_BASE_URL}/invoices/export`, {
        headers: {
          Authorization: "Bearer " + token,
        },
      });

      if (response.status === 403) {
        showAlert({
          type: "error",
          title: t("invoiceProFeature", { defaultValue: "Fitur Pro" }),
          message: t("invoiceExportProOnly", {
            defaultValue: "Ekspor CSV hanya tersedia untuk paket Pro.",
          }),
        });
        return;
      }

      if (!response.ok) {
        throw new Error(
          t("invoiceExportFailed", { defaultValue: "Gagal mengekspor CSV." }),
        );
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");

      a.href = url;
      a.download = `invoices-${new Date().toISOString().slice(0, 10)}.csv`;

      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      showAlert({
        type: "error",
        title: t("invoiceDownloadFailed", { defaultValue: "Unduhan Gagal" }),
        message:
          error.message ||
          t("invoiceCsvDownloadError", {
            defaultValue: "Terjadi kesalahan saat mengunduh file CSV.",
          }),
      });
    } finally {
      setExporting(false);
    }
  };

  const loadInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError("");

      const data = await getInvoices();
      const invoiceList = data?.invoices ?? data ?? [];

      setInvoices(Array.isArray(invoiceList) ? invoiceList : []);
    } catch (error) {
      console.error("Failed to load invoices:", error);
      const errMsg = t("invoiceLoadError", {
        defaultValue: "Gagal memuat daftar invoice.",
      });
      setLoadError(errMsg);

      setAlert({
        open: true,
        type: "error",
        title: t("invoiceLoadFailedTitle", { defaultValue: "Gagal Memuat" }),
        message: errMsg,
        confirmText: "OK",
      });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    let isMounted = true;

    async function fetchInitialInvoices() {
      try {
        const data = await getInvoices();
        if (!isMounted) return;

        const invoiceList = data?.invoices ?? data ?? [];
        setInvoices(Array.isArray(invoiceList) ? invoiceList : []);
      } catch (error) {
        if (!isMounted) return;
        console.error("Failed to load invoices:", error);
        const errMsg = t("invoiceLoadError", {
          defaultValue: "Gagal memuat daftar invoice.",
        });
        setLoadError(errMsg);

        setAlert({
          open: true,
          type: "error",
          title: t("invoiceLoadFailedTitle", { defaultValue: "Gagal Memuat" }),
          message: errMsg,
          confirmText: "OK",
        });
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchInitialInvoices();

    return () => {
      isMounted = false;
    };
  }, [t]);

  function handleDelete(invoice) {
    if (!invoice?.id) return;
    setDeleteTarget(invoice);
    setShowDeleteConfirm(true);
  }

  function closeDeleteModal() {
    if (deletingId !== null) return;
    setShowDeleteConfirm(false);
    setDeleteTarget(null);
  }

  async function confirmDelete() {
    if (!deleteTarget?.id) return;
    const id = deleteTarget.id;

    try {
      setDeletingId(id);
      await deleteInvoice(id);

      setInvoices((current) => current.filter((invoice) => invoice.id !== id));
      setShowDeleteConfirm(false);
      setDeleteTarget(null);

      showToast(
        t("invoiceDeletedTitle", { defaultValue: "Invoice Dihapus" }),
        t("invoiceDeletedMessage", {
          defaultValue: "Invoice telah dihapus dari daftar.",
        }),
      );
    } catch (error) {
      console.error("Failed to delete invoice:", error);
      setDeleteTarget(null);
      setShowDeleteConfirm(false);

      const message =
        error?.response?.data?.message ||
        t("invoiceDeleteError", {
          defaultValue: "Gagal menghapus invoice.",
        });
      showAlert({
        type: "error",
        title: t("invoiceDeleteFailedTitle", { defaultValue: "Gagal Hapus" }),
        message,
      });
    } finally {
      setDeletingId(null);
    }
  }

  const filteredInvoices = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return invoices.filter((invoice) => {
      const invoiceNumber = (invoice?.invoice_number ?? "").toLowerCase();
      const customerName = (invoice?.customer?.name ?? "").toLowerCase();
      const status = (invoice?.status ?? "").toLowerCase();

      const matchesSearch =
        !keyword ||
        invoiceNumber.includes(keyword) ||
        customerName.includes(keyword);

      const matchesStatus = statusFilter === "all" || status === statusFilter;

      const paymentStatus = (
        invoice?.payment_status ?? "unpaid"
      ).toLowerCase();

      const matchesPaymentStatus =
        paymentStatusFilter === "all" ||
        (paymentStatusFilter === "partially_paid"
          ? paymentStatus === "partially_paid" || paymentStatus === "partial"
          : paymentStatus === paymentStatusFilter);

      return matchesSearch && matchesStatus && matchesPaymentStatus;
    });
  }, [invoices, search, statusFilter, paymentStatusFilter]);

  const summary = useMemo(() => {
    let totalAmount = 0;
    let paidAmount = 0;
    let pendingAmount = 0;
    let paidCount = 0;
    let pendingCount = 0;

    invoices.forEach((invoice) => {
      const amount = Number(invoice?.total || 0);
      const paymentStatus = String(
        invoice?.payment_status || "unpaid",
      ).toLowerCase();
      const documentStatus = String(invoice?.status || "").toLowerCase();

      const amountPaid = Math.min(
        amount,
        Math.max(
          0,
          Number(
            invoice?.amount_paid ?? (paymentStatus === "paid" ? amount : 0),
          ),
        ),
      );

      const balanceDue = Math.max(0, amount - amountPaid);

      totalAmount += amount;
      paidAmount += amountPaid;

      if (amount > 0 && balanceDue === 0) {
        paidCount += 1;
      }

      if (documentStatus !== "cancelled" && balanceDue > 0) {
        pendingAmount += balanceDue;
        pendingCount += 1;
      }
    });

    return {
      totalAmount,
      paidAmount,
      pendingAmount,
      paidCount,
      pendingCount,
    };
  }, [invoices]);

  function formatCurrency(value, currency = "IDR") {
    const locale = i18n.language === "en" ? "en-US" : "id-ID";
    return `${currency} ${Number(value || 0).toLocaleString(locale)}`;
  }

  function resetAllFilters() {
    setSearch("");
    setStatusFilter("all");
    setPaymentStatusFilter("all");
    setPaymentMenuOpen(false);

    const next = new URLSearchParams(searchParams);
    next.delete("payment_status");
    setSearchParams(next, { replace: true });
  }

  if (loading) {
    return (
      <>
        <InvoicesSkeleton />
        <ToastNotification
          key={toast.id}
          open={toast.open}
          type={toast.type}
          title={toast.title}
          message={toast.message}
          onClose={closeToast}
        />
      </>
    );
  }

  const hasActiveFilter =
    Boolean(search.trim()) ||
    statusFilter !== "all" ||
    paymentStatusFilter !== "all";

  return (
    <main className="invoices-page space-y-6">
      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            <AlertIcon />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadInvoices}
            className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)]"
          >
            {t("tryAgain", { defaultValue: "Coba Lagi" })}
          </button>
        </div>
      )}

      {/* HERO BANNER */}
      <section className="invoices-hero-banner rounded-3xl border border-[var(--app-border)] px-6 py-6 sm:px-7 sm:py-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--app-effective-accent)]">
              {t("invoiceManagement", { defaultValue: "INVOICE MANAGEMENT" })}
            </p>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-[28px]">
              {t("invoices", { defaultValue: "Invoices" })}
            </h1>

            <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-[13px]">
              {t("invoicePageDescription", {
                defaultValue:
                  "Create, track, and manage customer invoices and payment status in one workspace.",
              })}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link
                to="/invoices/create"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--app-effective-accent)] px-4 text-xs font-semibold text-[var(--app-accent-contrast)] shadow-xs transition hover:opacity-95"
              >
                <PlusIcon />
                <span>
                  {t("invoiceCreate", { defaultValue: "Create Invoice" })}
                </span>
                <ArrowRightIcon />
              </Link>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={exporting || loading}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:opacity-50"
              >
                <ExportIcon />
                <span>
                  {exporting
                    ? t("invoiceExporting", { defaultValue: "Exporting..." })
                    : t("invoiceExportCsv", { defaultValue: "Export CSV" })}
                </span>
              </button>
            </div>
          </div>

          <div className="invoices-hero-visual hidden shrink-0 items-center justify-end lg:flex">
            <div className="invoices-doc-preview relative w-56 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
                  <InvoiceMiniIcon />
                  INVOICE
                </span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckMiniIcon />
                </span>
              </div>

              <div className="mt-3 space-y-2">
                <div className="h-2 w-24 rounded-full bg-[var(--app-border)]" />
                <div className="h-2 w-36 rounded-full bg-[var(--app-surface-secondary)]" />
                <div className="h-2 w-28 rounded-full bg-[var(--app-surface-secondary)]" />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--app-border)] pt-2.5">
                <span className="text-[10px] font-medium text-[var(--app-text-secondary)]">
                  {invoices.length}{" "}
                  {t("invoices", { defaultValue: "Invoices" })}
                </span>
                <span className="h-2 w-12 rounded-full bg-[var(--app-effective-accent)]/35" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SUMMARY CARDS */}
      <section
        aria-label="Invoice summary"
        className="grid gap-4 sm:grid-cols-3"
      >
        <SummaryCard
          icon={<InvoiceIcon />}
          label={t("invoiceTotal", { defaultValue: "Total Invoices" })}
          value={invoices.length.toLocaleString("id-ID")}
          sublabel={`${t("invoiceCombinedValue", {
            defaultValue: "Combined value",
          })}: ${formatCurrency(summary.totalAmount)}`}
        />

        <SummaryCard
          icon={<CheckIcon />}
          label={t("invoicePaid", { defaultValue: "Paid Amount" })}
          value={formatCurrency(summary.paidAmount)}
          sublabel={t("invoicePaidCount", {
            count: summary.paidCount,
            defaultValue: "{{count}} settled invoices",
          })}
        />

        <SummaryCard
          icon={<ClockIcon />}
          label={t("invoicePending", { defaultValue: "Pending Balance" })}
          value={formatCurrency(summary.pendingAmount)}
          sublabel={t("invoicePendingCount", {
            count: summary.pendingCount,
            defaultValue: "{{count}} unpaid invoices",
          })}
        />
      </section>

      {/* INVOICE LIST CARD */}
      <section className="invoices-list-card overflow-visible rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-xs">
        <div className="space-y-4 rounded-t-3xl border-b border-[var(--app-border)] px-5 py-5 sm:px-6">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold tracking-tight text-[var(--app-text)]">
                {t("invoiceList", { defaultValue: "Invoice List" })}
              </h2>
              <span className="rounded-full bg-[var(--app-accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--app-effective-accent)] tabular-nums">
                {filteredInvoices.length} / {invoices.length}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-64">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[var(--app-text-secondary)]">
                  <SearchIcon />
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("invoiceSearchPlaceholder", {
                    defaultValue: "Search invoice or customer...",
                  })}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] pl-9 pr-8 text-xs text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-placeholder)] focus:border-[var(--app-effective-accent)]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-[var(--app-text-secondary)] hover:text-[var(--app-text)]"
                  >
                    <CloseIcon />
                  </button>
                )}
              </div>

              <PaymentStatusDropdown
                containerRef={paymentDropdownRef}
                open={paymentMenuOpen}
                onToggle={() => setPaymentMenuOpen((prev) => !prev)}
                value={paymentStatusFilter}
                options={PAYMENT_STATUS_OPTIONS}
                onSelect={(value) => {
                  setPaymentStatusFilter(value);
                  setPaymentMenuOpen(false);

                  const next = new URLSearchParams(searchParams);
                  if (value === "all") {
                    next.delete("payment_status");
                  } else {
                    next.set("payment_status", value);
                  }
                  setSearchParams(next, { replace: true });
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {STATUS_OPTIONS.map((status) => {
              const active = statusFilter === status;
              const count =
                status === "all"
                  ? invoices.length
                  : invoices.filter(
                      (inv) => (inv?.status || "").toLowerCase() === status,
                    ).length;

              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`invoices-filter-pill inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)] shadow-xs"
                      : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                  }`}
                >
                  <span>
                    {t(`invoiceStatus.${status}`, {
                      defaultValue:
                        status === "all"
                          ? "All Status"
                          : status.charAt(0).toUpperCase() + status.slice(1),
                    })}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? "bg-white/20 text-current"
                        : "bg-[var(--app-surface-secondary)] text-[var(--app-text)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredInvoices.length === 0 ? (
          <EmptyState
            hasFilter={hasActiveFilter}
            onCreate={() => navigate("/invoices/create")}
            onClear={resetAllFilters}
          />
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--app-border)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--app-text-secondary)]">
                    <th className="px-6 py-3.5">
                      {t("invoiceColumn", { defaultValue: "INVOICE NUMBER" })}
                    </th>
                    <th className="px-4 py-3.5">
                      {t("invoiceCustomer", { defaultValue: "CUSTOMER" })}
                    </th>
                    <th className="px-4 py-3.5">
                      {t("invoiceDate", { defaultValue: "DATE" })}
                    </th>
                    <th className="px-4 py-3.5">
                      {t("invoiceDocumentStatus", { defaultValue: "STATUS" })}
                    </th>
                    <th className="px-4 py-3.5">
                      {t("invoicePayment", { defaultValue: "PAYMENT" })}
                    </th>
                    <th className="px-4 py-3.5 text-right">
                      {t("invoiceTotal", { defaultValue: "AMOUNT" })}
                    </th>
                    <th className="px-6 py-3.5 text-right">
                      {t("invoiceActions", { defaultValue: "ACTIONS" })}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)] text-xs">
                  {filteredInvoices.map((invoice) => (
                    <InvoiceRow
                      key={invoice.id}
                      invoice={invoice}
                      formatCurrency={formatCurrency}
                      deletingId={deletingId}
                      onDelete={handleDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="divide-y divide-[var(--app-border)] md:hidden">
              {filteredInvoices.map((invoice) => (
                <InvoiceMobileCard
                  key={invoice.id}
                  invoice={invoice}
                  formatCurrency={formatCurrency}
                  deletingId={deletingId}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {showDeleteConfirm && (
        <ConfirmModal
          open={showDeleteConfirm}
          type="delete"
          title={t("invoiceDeleteTitle", { defaultValue: "Delete Invoice" })}
          message={
            <>
              {t("invoiceDeleteConfirmMessage", {
                defaultValue: "Are you sure you want to delete this invoice?",
              })}
              <br />
              {t("invoiceDeleteWarning", {
                defaultValue: "This action cannot be undone.",
              })}
            </>
          }
          confirmText={t("yes", { defaultValue: "Yes" })}
          cancelText={t("cancel", { defaultValue: "Cancel" })}
          loading={deletingId !== null}
          loadingText={t("deleting", { defaultValue: "Deleting..." })}
          onConfirm={confirmDelete}
          onCancel={closeDeleteModal}
        />
      )}

      <AlertModal
        open={alert.open}
        type={alert.type}
        title={alert.title}
        message={alert.message}
        confirmText={alert.confirmText}
        onConfirm={closeAlert}
        onCancel={closeAlert}
      />

      <ToastNotification
        key={toast.id}
        open={toast.open}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onClose={closeToast}
      />
    </main>
  );
}

/* =====================================================
   SUB-COMPONENTS
===================================================== */

function formatPaymentOptionLabel(status, t) {
  if (status === "all") {
    return t("invoicePaymentStatus.all", { defaultValue: "All Payments" });
  }
  const fallback = status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  const translated = t(`invoicePaymentStatus.${status}`, {
    defaultValue: fallback,
  });

  return translated
    .split(" ")
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

function PaymentStatusDropdown({
  containerRef,
  open,
  onToggle,
  value,
  options,
  onSelect,
}) {
  const { t } = useTranslation();
  const activeLabel = formatPaymentOptionLabel(value, t);

  return (
    <div ref={containerRef} className="relative w-full sm:w-44">
      <button
        type="button"
        onClick={onToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="invoices-dropdown-trigger flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-xs font-semibold text-[var(--app-text)] transition"
      >
        <span className="truncate">{activeLabel}</span>
        <ChevronDownIcon rotated={open} />
      </button>

      {open && (
        <div
          role="listbox"
          className="invoices-dropdown-menu absolute right-0 z-30 mt-2 w-full min-w-[185px] overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-1.5 shadow-lg"
        >
          {options.map((status) => {
            const isSelected = value === status;
            return (
              <button
                key={status}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => onSelect(status)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                  isSelected
                    ? "bg-[var(--app-accent-soft)] font-semibold text-[var(--app-effective-accent)]"
                    : "font-medium text-[var(--app-text)] hover:bg-[var(--app-hover)]"
                }`}
              >
                <span className="truncate">
                  {formatPaymentOptionLabel(status, t)}
                </span>
                {isSelected && <CheckSmallIcon />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SummaryCard({ icon, label, value, sublabel }) {
  return (
    <div className="invoices-summary-card rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--app-text-secondary)]">
            {label}
          </p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-[var(--app-text)] tabular-nums">
            {value}
          </p>
        </div>

        <span className="invoices-summary-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
          {icon}
        </span>
      </div>

      <p className="mt-3 truncate text-xs text-[var(--app-text-secondary)]">
        {sublabel}
      </p>
    </div>
  );
}

function InvoiceRow({ invoice, formatCurrency, deletingId, onDelete }) {
  const { t } = useTranslation();

  const invoiceNumber =
    invoice.invoice_number ||
    invoice.invoiceNumber ||
    invoice.number ||
    `#${invoice.id}`;

  const customerName =
    invoice.customer?.name ||
    invoice.customer_name ||
    invoice.customerName ||
    t("invoiceNoCustomer", { defaultValue: "No Customer" });

  const invoiceDate =
    invoice.issue_date ||
    invoice.invoice_date ||
    invoice.date ||
    invoice.created_at;

  const total = invoice.total ?? invoice.total_amount ?? invoice.amount ?? 0;

  return (
    <tr className="invoices-table-row">
      <td className="px-6 py-4">
        <Link
          to={`/invoices/${invoice.id}`}
          className="font-bold text-[var(--app-text)] transition hover:text-[var(--app-effective-accent)]"
        >
          {invoiceNumber}
        </Link>
        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
          {getPaymentType(invoice, t)}
        </p>
      </td>

      <td className="px-4 py-4">
        <div className="flex items-center gap-3">
          <CustomerInitial name={customerName} />
          <span className="max-w-[180px] truncate font-medium text-[var(--app-text)]">
            {customerName}
          </span>
        </div>
      </td>

      <td className="whitespace-nowrap px-4 py-4 text-[var(--app-text-secondary)]">
        {formatDate(invoiceDate)}
      </td>

      <td className="whitespace-nowrap px-4 py-4">
        <DocStatusBadge status={invoice.status} />
      </td>

      <td className="whitespace-nowrap px-4 py-4">
        <PayStatusBadge
          status={
            invoice.payment_status || invoice.paymentStatus || invoice.status
          }
        />
      </td>

      <td className="whitespace-nowrap px-4 py-4 text-right font-bold text-[var(--app-text)] tabular-nums">
        {formatCurrency(total, invoice.currency || "IDR")}
      </td>

      <td className="whitespace-nowrap px-6 py-4 text-right">
        <div className="inline-flex items-center gap-2">
          <Link
            to={`/invoices/${invoice.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 text-[11px] font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)]"
          >
            <ViewIcon />
            <span>{t("invoiceView", { defaultValue: "View" })}</span>
          </Link>

          <button
            type="button"
            onClick={() => onDelete(invoice)}
            disabled={deletingId === invoice.id}
            aria-label={t("delete", { defaultValue: "Delete" })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-400"
          >
            {deletingId === invoice.id ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <DeleteIcon />
            )}
          </button>
        </div>
      </td>
    </tr>
  );
}

function InvoiceMobileCard({
  invoice,
  formatCurrency,
  deletingId,
  onDelete,
}) {
  const { t } = useTranslation();

  const invoiceNumber =
    invoice.invoice_number ||
    invoice.invoiceNumber ||
    invoice.number ||
    `#${invoice.id}`;

  const customerName =
    invoice.customer?.name ||
    invoice.customer_name ||
    invoice.customerName ||
    t("invoiceNoCustomer", { defaultValue: "No Customer" });

  const invoiceDate =
    invoice.issue_date ||
    invoice.invoice_date ||
    invoice.date ||
    invoice.created_at;

  const total = invoice.total ?? invoice.total_amount ?? invoice.amount ?? 0;

  return (
    <div className="invoices-mobile-card space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <CustomerInitial name={customerName} />
          <div className="min-w-0">
            <Link
              to={`/invoices/${invoice.id}`}
              className="block truncate text-xs font-bold text-[var(--app-text)] hover:text-[var(--app-effective-accent)]"
            >
              {invoiceNumber}
            </Link>
            <p className="truncate text-xs text-[var(--app-text-secondary)]">
              {customerName}
            </p>
          </div>
        </div>
        <DocStatusBadge status={invoice.status} />
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5">
        <div className="space-y-0.5 text-[11px] text-[var(--app-text-secondary)]">
          <p>{formatDate(invoiceDate)}</p>
          <p>{getPaymentType(invoice, t)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-bold text-[var(--app-text)] tabular-nums">
            {formatCurrency(total, invoice.currency || "IDR")}
          </p>
          <div className="mt-1">
            <PayStatusBadge
              status={
                invoice.payment_status || invoice.paymentStatus || "unpaid"
              }
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to={`/invoices/${invoice.id}`}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold text-[var(--app-text)]"
        >
          <ViewIcon />
          <span>{t("invoiceView", { defaultValue: "View" })}</span>
        </Link>

        <button
          type="button"
          onClick={() => onDelete(invoice)}
          disabled={deletingId === invoice.id}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-600 disabled:opacity-50 dark:text-rose-400"
        >
          <DeleteIcon />
          <span>
            {deletingId === invoice.id
              ? t("deleting", { defaultValue: "Deleting..." })
              : t("delete", { defaultValue: "Delete" })}
          </span>
        </button>
      </div>
    </div>
  );
}

function DocStatusBadge({ status }) {
  const { t } = useTranslation();
  const key = status?.toLowerCase() || "draft";
  const style = DOC_BADGE_MAP[key] || DOC_BADGE_MAP.draft;
  const label = t(`invoiceStatus.${key}`, {
    defaultValue: key.charAt(0).toUpperCase() + key.slice(1),
  });

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function PayStatusBadge({ status }) {
  const { t } = useTranslation();
  const key = (status || "unpaid").toLowerCase();
  const style = PAY_BADGE_MAP[key] || PAY_BADGE_MAP.unpaid;
  const label =
    t(`invoicePaymentStatus.${key}`, {
      defaultValue: key
        .split("_")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" "),
    }) || t("invoicePaymentStatus.unpaid", { defaultValue: "Unpaid" });

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${style}`}
    >
      {label}
    </span>
  );
}

function CustomerInitial({ name }) {
  const initial = name?.trim()?.charAt(0)?.toUpperCase() || "I";
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent-soft)] text-xs font-bold text-[var(--app-effective-accent)]">
      {initial}
    </span>
  );
}

function EmptyState({ hasFilter, onCreate, onClear }) {
  const { t } = useTranslation();

  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]">
        {hasFilter ? <SearchIcon /> : <InvoiceIcon />}
      </div>
      <h3 className="mt-3.5 text-sm font-bold text-[var(--app-text)]">
        {hasFilter
          ? t("invoiceNoResults", { defaultValue: "No matching invoices" })
          : t("invoiceNoInvoicesYet", { defaultValue: "No invoices yet" })}
      </h3>
      <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--app-text-secondary)]">
        {hasFilter
          ? t("invoiceTryDifferentFilters", {
              defaultValue: "Try adjusting your search or status filters.",
            })
          : t("invoiceCreateFirst", {
              defaultValue: "Create your first invoice to start billing.",
            })}
      </p>
      {hasFilter ? (
        <button
          type="button"
          onClick={onClear}
          className="mt-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)]"
        >
          {t("invoiceClearFilters", { defaultValue: "Clear Filters" })}
        </button>
      ) : (
        <button
          type="button"
          onClick={onCreate}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--app-effective-accent)] px-4 py-2 text-xs font-semibold text-[var(--app-accent-contrast)]"
        >
          <PlusIcon />
          <span>{t("invoiceCreate", { defaultValue: "Create Invoice" })}</span>
        </button>
      )}
    </div>
  );
}

function InvoicesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-44 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-32 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        <div className="h-32 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        <div className="h-32 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
      </div>
      <div className="h-88 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
    </div>
  );
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getPaymentType(invoice, t) {
  return invoice?.payment_type === "recurring"
    ? t("invoiceRecurring", { defaultValue: "Recurring" })
    : t("invoiceOneTime", { defaultValue: "One-time" });
}

function ChevronDownIcon({ rotated }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 text-[var(--app-text-secondary)] transition-transform duration-150 ${
        rotated ? "rotate-180" : ""
      }`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckSmallIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

function ExportIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function InvoiceIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 3h12v18H6z" />
      <path d="M9 7h6" />
      <path d="M9 11h6" />
      <path d="M9 15h4" />
    </svg>
  );
}

function InvoiceMiniIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 3h12v18H6z" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="8" />
      <path d="m8.5 12 2.3 2.3 4.7-5" />
    </svg>
  );
}

function CheckMiniIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 2" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function ViewIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 15H6L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 4v9" />
      <path d="M12 17.5v.5" />
      <path d="M10.3 3.5 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 3.5a2 2 0 0 0-3.4 0Z" />
    </svg>
  );
}