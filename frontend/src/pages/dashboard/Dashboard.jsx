import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getDashboardData } from "../../api/dashboard";
import { useAuth } from "../../context/AuthContext";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState({
    total_invoices: 0,
    total_customers: 0,
    total_products: 0,
    revenue: 0,
    outstanding_amount: 0,
    outstanding_count: 0,
    recent_invoices: [],
  });

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    try {
      const response = await getDashboardData();
      const data = response?.data || response || {};
      const stats = data.stats || {};

      setDashboard({
        total_invoices: stats.total_invoices || 0,
        total_customers: stats.total_customers || 0,
        total_products: stats.total_products || 0,
        revenue: stats.revenue || 0,
        outstanding_amount: stats.outstanding_amount || 0,
        outstanding_count: stats.outstanding_count || 0,
        recent_invoices: data.recent_invoices || [],
      });
    } catch (error) {
      console.error("Dashboard error:", error);
    } finally {
      setLoading(false);
    }
  }

  function formatRupiah(value) {
    return "Rp " + Number(value || 0).toLocaleString("id-ID");
  }

  function getGreeting() {
    const hour = new Date().getHours();

    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";

    return "Good evening";
  }

  /* ---------------------------------------------------------
     LOADING SKELETON
  --------------------------------------------------------- */
  if (loading) {
    const bone = "animate-pulse bg-slate-200 dark:bg-slate-700";
    const card =
      "animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800";

    return (
      <div className="dashboard-page space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-2.5">
            <div className={`h-3 w-28 rounded-full ${bone}`} />
            <div className={`h-8 w-56 rounded-full ${bone}`} />
          </div>
          <div className={`hidden h-10 w-36 rounded-xl sm:block ${bone}`} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className={`h-36 ${card}`} />
          <div className={`h-36 ${card}`} />
          <div className={`h-36 ${card}`} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={`h-20 ${card}`} />
          <div className={`h-20 ${card}`} />
        </div>

        <div className={`h-80 ${card}`} />
      </div>
    );
  }

  return (
    <div className="dashboard-page space-y-6">
      {/* =====================================================
          HEADER
      ===================================================== */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="dashboard-stat-primary flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-bold text-white shadow-lg shadow-black/10">
            {getInitials(user?.name)}
          </div>

          <div className="min-w-0">
            <p className="dashboard-accent-text text-xs font-semibold tracking-wide">
              {getGreeting()}
            </p>

            <h1 className="dashboard-heading mt-0.5 truncate text-2xl font-bold tracking-tight sm:text-3xl">
              {user?.name || "Welcome"}
            </h1>

            <p className="dashboard-muted mt-0.5 text-xs">
              Here's what's happening with your invoices.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/invoices/create")}
          className="theme-primary-button inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
        >
          <PlusIcon />
          Create Invoice
        </button>
      </section>

      {/* =====================================================
          STATISTICS — KEY NUMBERS
      ===================================================== */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          size="lg"
          icon={<InvoiceIcon />}
          label="Invoices"
          value={dashboard.total_invoices}
          description="Total created"
          accent="primary"
          onClick={() => navigate("/invoices")}
        />

        <StatCard
          size="lg"
          icon={<ClockIcon />}
          label="Outstanding"
          value={formatRupiah(dashboard.outstanding_amount)}
          description={dashboard.outstanding_count + " unpaid / partial"}
          accent="warning"
          onClick={() => navigate("/invoices?payment_status=unpaid")}
        />

        <StatCard
          size="lg"
          icon={<RevenueIcon />}
          label="Payments received"
          value={formatRupiah(dashboard.revenue)}
          description="Confirmed manual + online"
          accent="revenue"
          onClick={() => navigate("/payments")}
        />
      </section>

      {/* =====================================================
          STATISTICS — DIRECTORY
      ===================================================== */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          size="sm"
          icon={<CustomerIcon />}
          label="Customers"
          value={dashboard.total_customers}
          description="Active clients"
          accent="neutral"
          onClick={() => navigate("/customers")}
        />

        <StatCard
          size="sm"
          icon={<ProductIcon />}
          label="Products"
          value={dashboard.total_products}
          description="Products & services"
          accent="neutral"
          onClick={() => navigate("/products")}
        />
      </section>

      {/* =====================================================
          RECENT INVOICES
      ===================================================== */}
      <section className="dashboard-panel overflow-hidden rounded-2xl border shadow-sm">
        <div className="dashboard-panel-header flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="dashboard-accent-icon flex h-9 w-9 items-center justify-center rounded-xl">
              <InvoiceIcon />
            </span>

            <div>
              <h2 className="dashboard-heading text-base font-bold tracking-tight">
                Recent invoices
              </h2>

              <p className="dashboard-muted text-[11px]">
                Your latest billing activity
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/invoices")}
            className="dashboard-accent-text inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ring-current/20 transition-all duration-200 hover:ring-current/50"
          >
            View all
            <ChevronIcon />
          </button>
        </div>

        {dashboard.recent_invoices.length > 0 ? (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
            {dashboard.recent_invoices.map((invoice) => (
              <InvoiceRow
                key={invoice.id}
                invoice={invoice}
                formatRupiah={formatRupiah}
                onClick={() => navigate(`/invoices/${invoice.id}`)}
              />
            ))}
          </div>
        ) : (
          <EmptyInvoices onCreate={() => navigate("/invoices/create")} />
        )}
      </section>
    </div>
  );
}

/* =========================================================
   HELPERS
========================================================= */

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/* =========================================================
   STAT CARD
========================================================= */

function StatCard({
  icon,
  label,
  value,
  description,
  accent = "neutral",
  size = "lg",
  onClick,
}) {
  const styles = {
    primary: {
      wrapper: "dashboard-stat-primary border-transparent shadow-lg shadow-black/10",
      iconWrap: "dashboard-stat-primary-icon",
      label: "text-white/80",
      value: "text-white",
      description: "text-white/65",
      arrow: "text-white/70",
      glow: "bg-white/10",
    },

    revenue: {
      wrapper: "dashboard-stat-revenue border-slate-200 dark:border-slate-700 shadow-sm",
      iconWrap: "dashboard-accent-icon",
      label: "dashboard-muted",
      value: "dashboard-accent-text",
      description: "dashboard-muted",
      arrow: "dashboard-muted",
      glow: "bg-current opacity-[0.04]",
    },

    warning: {
      wrapper: "dashboard-stat-neutral border-slate-200 dark:border-slate-700 shadow-sm",
      iconWrap: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
      label: "dashboard-muted",
      value: "text-rose-600 dark:text-rose-400",
      description: "dashboard-muted",
      arrow: "dashboard-muted",
      glow: "bg-rose-500/5",
    },

    neutral: {
      wrapper: "dashboard-stat-neutral border-slate-200 dark:border-slate-700 shadow-sm",
      iconWrap: "dashboard-accent-icon",
      label: "dashboard-muted",
      value: "dashboard-heading",
      description: "dashboard-muted",
      arrow: "dashboard-muted",
      glow: "bg-current opacity-[0.03]",
    },
  };

  const style = styles[accent] || styles.neutral;
  const isLarge = size === "lg";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={[
        "group relative flex min-w-0 overflow-hidden rounded-2xl border text-left transition-all duration-200",
        isLarge
          ? "flex-col justify-between gap-6 p-5"
          : "items-center gap-4 px-5 py-4",
        style.wrapper,
        onClick
          ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-md"
          : "cursor-default",
      ].join(" ")}
    >
      {/* decorative circle */}
      <span
        aria-hidden="true"
        className={[
          "pointer-events-none absolute rounded-full",
          isLarge ? "-right-8 -top-8 h-32 w-32" : "-right-6 -top-6 h-20 w-20",
          style.glow,
        ].join(" ")}
      />

      {isLarge ? (
        <>
          <div className="relative flex items-center justify-between">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${style.iconWrap}`}
            >
              {icon}
            </span>

            {onClick && (
              <span
                className={`transition-transform duration-200 group-hover:translate-x-0.5 ${style.arrow}`}
              >
                <ChevronIcon />
              </span>
            )}
          </div>

          <div className="relative min-w-0">
            <p className={`text-xs font-medium ${style.label}`}>{label}</p>

            <p
              className={`mt-1 truncate text-2xl font-bold tracking-tight tabular-nums ${style.value}`}
            >
              {value}
            </p>

            <p className={`mt-1 truncate text-[11px] ${style.description}`}>
              {description}
            </p>
          </div>
        </>
      ) : (
        <>
          <span
            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.iconWrap}`}
          >
            {icon}
          </span>

          <div className="relative min-w-0 flex-1">
            <p className={`text-xs font-medium ${style.label}`}>{label}</p>

            <p className={`mt-0.5 text-lg font-bold tracking-tight ${style.value}`}>
              {value}
            </p>
          </div>

          <p
            className={`relative hidden max-w-[40%] truncate text-[11px] sm:block ${style.description}`}
          >
            {description}
          </p>

          {onClick && (
            <span
              className={`relative transition-transform duration-200 group-hover:translate-x-0.5 ${style.arrow}`}
            >
              <ChevronIcon />
            </span>
          )}
        </>
      )}
    </button>
  );
}

/* =========================================================
   INVOICE ROW
========================================================= */

function InvoiceRow({ invoice, formatRupiah, onClick }) {
  const status = String(invoice.status || "draft").toLowerCase();

  let statusClass = "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200";
  let dotClass = "bg-slate-400";
  let statusLabel = "Draft";

  if (status === "paid") {
    statusClass = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300";
    dotClass = "bg-emerald-500";
    statusLabel = "Paid";
  }

  if (status === "sent") {
    statusClass = "dashboard-status-sent";
    dotClass = "bg-current";
    statusLabel = "Sent";
  }

  if (status === "pending") {
    statusClass = "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    dotClass = "bg-amber-500";
    statusLabel = "Pending";
  }

  if (status === "overdue") {
    statusClass = "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300";
    dotClass = "bg-red-500";
    statusLabel = "Overdue";
  }

  const customerName = invoice.customer?.name || "No customer";

  return (
    <button
      type="button"
      onClick={onClick}
      className="dashboard-invoice-row group flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors duration-200 sm:px-6"
    >
      <div className="dashboard-invoice-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-colors duration-200">
        {invoice.customer?.name ? getInitials(customerName) : <InvoiceIcon />}
      </div>

      <div className="min-w-0 flex-1">
        <p className="dashboard-heading truncate text-sm font-semibold">
          {customerName}
        </p>

        <p className="dashboard-muted mt-0.5 truncate text-[11px]">
          {invoice.invoice_number || "Invoice"}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-5">
        <p className="dashboard-heading text-sm font-bold tabular-nums">
          {formatRupiah(invoice.total)}
        </p>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusClass}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
          {statusLabel}
        </span>
      </div>

      <span className="dashboard-row-chevron hidden shrink-0 transition-transform duration-200 group-hover:translate-x-1 sm:block">
        <ChevronIcon />
      </span>
    </button>
  );
}

/* =========================================================
   EMPTY STATE
========================================================= */

function EmptyInvoices({ onCreate }) {
  return (
    <div className="px-5 py-14 text-center">
      <div className="dashboard-empty-icon mx-auto flex h-14 w-14 items-center justify-center rounded-2xl">
        <InvoiceIcon />
      </div>

      <h3 className="dashboard-heading mt-4 text-sm font-bold">
        No invoices yet
      </h3>

      <p className="dashboard-muted mx-auto mt-1 max-w-xs text-xs leading-5">
        Create your first invoice to get started.
      </p>

      <button
        type="button"
        onClick={onCreate}
        className="theme-primary-button mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
      >
        <PlusIcon />
        Create Invoice
      </button>
    </div>
  );
}

/* =========================================================
   ICONS
========================================================= */

function PlusIcon() {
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
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function ChevronIcon() {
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
      <path d="M9 6l6 6-6 6" />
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
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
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
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
      <path d="M9 16h4" />
    </svg>
  );
}

function CustomerIcon() {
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
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 20c0-3.6 2.9-6.2 6.5-6.2s6.5 2.6 6.5 6.2" />
    </svg>
  );
}

function ProductIcon() {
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
      <path d="M4 8l8-4 8 4-8 4-8-4z" />
      <path d="M4 8v8l8 4 8-4V8" />
      <path d="M12 12v8" />
    </svg>
  );
}

function RevenueIcon() {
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
      <path d="M4 17l5-5 4 4 7-8" />
      <path d="M15 8h5v5" />
    </svg>
  );
}