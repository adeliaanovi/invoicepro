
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

  if (loading) {
    return (
      <div className="dashboard-page space-y-5">
        <div className="space-y-2">
          <div className="h-3 w-24 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
          <div className="h-7 w-48 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>

        <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800" />

        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="dashboard-page space-y-5">
      {/* HEADER */}
      <section className="px-1">
        <p className="dashboard-accent-text text-[10px] font-semibold uppercase tracking-[0.16em]">
          {getGreeting()}
        </p>

        <h1 className="dashboard-heading mt-1 text-2xl font-semibold tracking-tight">
          {user?.name || "Welcome"}
        </h1>

        <p className="dashboard-muted mt-1 text-xs">
          Here's what's happening with your invoices.
        </p>
      </section>

      {/* STATISTICS */}
      <section className="dashboard-stat-grid grid grid-cols-2 overflow-hidden rounded-xl border sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          icon={<InvoiceIcon />}
          label="Invoices"
          value={dashboard.total_invoices}
          description="Total created"
          accent="primary"
          onClick={() => navigate("/invoices")}
        />

        <StatCard
          icon={<ClockIcon />}
          label="Outstanding"
          value={formatRupiah(dashboard.outstanding_amount)}
          description={dashboard.outstanding_count + " unpaid / partial"}
          accent="warning"
          onClick={() => navigate("/invoices?payment_status=unpaid")}
        />

        <StatCard
          icon={<RevenueIcon />}
          label="Payments received"
          value={formatRupiah(dashboard.revenue)}
          description="Confirmed manual + online"
          accent="revenue"
          onClick={() => navigate("/payments")}
        />

        <StatCard
          icon={<CustomerIcon />}
          label="Customers"
          value={dashboard.total_customers}
          description="Active clients"
          accent="neutral"
          onClick={() => navigate("/customers")}
        />

        <StatCard
          icon={<ProductIcon />}
          label="Products"
          value={dashboard.total_products}
          description="Products & services"
          accent="neutral"
          onClick={() => navigate("/products")}
        />
      </section>

      {/* RECENT INVOICES */}
      <section className="dashboard-panel overflow-hidden rounded-xl border">
        <div className="dashboard-panel-header flex items-center justify-between border-b px-5 py-3.5 sm:px-6">
          <div>
            <p className="dashboard-muted text-[9px] font-semibold uppercase tracking-[0.16em]">
              Activity
            </p>

            <h2 className="dashboard-heading mt-0.5 text-base font-semibold tracking-tight">
              Recent invoices
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigate("/invoices")}
            className="dashboard-accent-text inline-flex items-center gap-1 text-xs font-semibold transition-opacity hover:opacity-60"
          >
            View all
            <ChevronIcon />
          </button>
        </div>

        {dashboard.recent_invoices.length > 0 ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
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
          <EmptyInvoices
            onCreate={() => navigate("/invoices/create")}
          />
        )}
      </section>
    </div>
  );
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
  onClick,
}) {
  const styles = {
    primary: {
      wrapper: "dashboard-stat-primary",
      iconWrap: "dashboard-stat-primary-icon",
      label: "text-white/75",
      value: "text-white",
      description: "text-white/60",
    },

    revenue: {
      wrapper: "dashboard-stat-revenue",
      iconWrap: "dashboard-accent-icon",
      label: "dashboard-muted",
      value: "dashboard-accent-text",
      description: "dashboard-muted",
    },

    warning: {
      wrapper: "dashboard-stat-neutral",
      iconWrap: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
      label: "dashboard-muted",
      value: "text-rose-600 dark:text-rose-400",
      description: "dashboard-muted",
    },

    neutral: {
      wrapper: "dashboard-stat-neutral",
      iconWrap: "dashboard-accent-icon",
      label: "dashboard-muted",
      value: "dashboard-heading",
      description: "dashboard-muted",
    },
  };

  const style = styles[accent] || styles.neutral;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={[
        "group flex min-w-0 items-center gap-2.5 border-r border-b px-4 py-3 text-left transition-colors duration-200 last:border-r-0 sm:border-b-0",
        style.wrapper,
        onClick ? "cursor-pointer hover:brightness-[0.97] dark:hover:brightness-110" : "cursor-default",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
          style.iconWrap,
        ].join(" ")}
      >
        {icon}
      </span>

      <div className="min-w-0 flex-1">
        <p className={`text-[10px] font-medium ${style.label}`}>
          {label}
        </p>

        <p
          className={`mt-0.5 whitespace-nowrap text-sm font-semibold tracking-tight sm:text-base ${style.value}`}
        >
          {value}
        </p>
      </div>

      <p
        className={`hidden max-w-[42%] truncate text-[9px] 2xl:block ${style.description}`}
      >
        {description}
      </p>
    </button>
  );
}

/* =========================================================
   INVOICE ROW
========================================================= */

function InvoiceRow({ invoice, formatRupiah, onClick }) {
  const status = String(invoice.status || "draft").toLowerCase();

  let statusClass = "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200";
  let statusLabel = "Draft";

  if (status === "paid") {
    statusClass = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300";
    statusLabel = "Paid";
  }

  if (status === "sent") {
    statusClass = "dashboard-status-sent";
    statusLabel = "Sent";
  }

  if (status === "pending") {
    statusClass = "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    statusLabel = "Pending";
  }

  if (status === "overdue") {
    statusClass = "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300";
    statusLabel = "Overdue";
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="dashboard-invoice-row group flex w-full items-center gap-4 px-5 py-3 text-left transition-colors duration-200 sm:px-6"
    >
      <div className="dashboard-invoice-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-200">
        <InvoiceIcon />
      </div>

      <div className="min-w-0 flex-1">
        <p className="dashboard-heading truncate text-xs font-semibold">
          {invoice.invoice_number || "Invoice"}
        </p>

        <p className="dashboard-muted mt-0.5 truncate text-[10px]">
          {invoice.customer?.name || "No customer"}
        </p>
      </div>

      <p className="dashboard-heading hidden text-xs font-semibold tabular-nums sm:block">
        {formatRupiah(invoice.total)}
      </p>

      <span
        className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wide ${statusClass}`}
      >
        {statusLabel}
      </span>

      <span className="dashboard-row-chevron hidden shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 sm:block">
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
    <div className="px-5 py-10 text-center">
      <div className="dashboard-empty-icon mx-auto flex h-10 w-10 items-center justify-center rounded-xl">
        <InvoiceIcon />
      </div>

      <h3 className="dashboard-heading mt-3 text-xs font-semibold">
        No invoices yet
      </h3>

      <p className="dashboard-muted mx-auto mt-1 max-w-xs text-[11px] leading-5">
        Create your first invoice to get started.
      </p>

      <button
        type="button"
        onClick={onCreate}
        className="theme-primary-button mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[11px] font-semibold transition-all duration-200"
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
      width="13"
      height="13"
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
      width="15"
      height="15"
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
      width="15"
      height="15"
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
      width="15"
      height="15"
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
      width="15"
      height="15"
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
      width="15"
      height="15"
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
