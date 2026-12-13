import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getDashboardData } from "../../api/dashboard";
import { useAuth } from "../../context/AuthContext";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { i18n } = useTranslation();

  const language = i18n.resolvedLanguage || i18n.language || "id";
  const isId = language.startsWith("id");

  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState({
    total_invoices: 0,
    total_customers: 0,
    total_products: 0,
    recent_invoices: [],
  });

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const response = await getDashboardData();
        const data = response?.data || response || {};
        const stats = data.stats || {};

        if (!active) return;

        setDashboard({
          total_invoices: Number(stats.total_invoices || 0),
          total_customers: Number(stats.total_customers || 0),
          total_products: Number(stats.total_products || 0),
          recent_invoices: Array.isArray(data.recent_invoices)
            ? data.recent_invoices
            : [],
        });
      } catch (error) {
        console.error("Dashboard error:", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const userName = user?.name || user?.full_name || "User";

  const text = {
    invoices: isId ? "Total Invoice" : "Total Invoices",
    customers: isId ? "Pelanggan" : "Customers",
    products: isId ? "Produk" : "Products",
    bannerEyebrow: "INVOICEPRO WORKSPACE",
    bannerTitle: `${getGreeting(isId)}, ${userName}!`,
    bannerDescription: isId
      ? "Semua aktivitas bisnismu, dalam satu tempat. Buat invoice profesional dan kirim ke pelanggan dalam beberapa langkah."
      : "Your business activity, all in one place. Create a professional invoice and send it to your customer in just a few steps.",
    createInvoice: isId ? "Buat Invoice" : "Create Invoice",
    recentInvoices: isId ? "Invoice Terbaru" : "Recent Invoices",
    recentDescription: isId
      ? "Lihat invoice yang baru dibuat."
      : "A quick look at your latest invoices.",
    viewAll: isId ? "Lihat semua" : "View all",
    invoiceNumber: isId ? "Nomor Invoice" : "Invoice Number",
    customer: isId ? "Pelanggan" : "Customer",
    amount: isId ? "Jumlah" : "Amount",
    status: isId ? "Status" : "Status",
    emptyTitle: isId ? "Belum ada invoice" : "No invoices yet",
    emptyDescription: isId
      ? "Invoice yang kamu buat akan muncul di sini."
      : "Invoices you create will appear here.",
    noCustomer: isId ? "Tanpa pelanggan" : "No customer",
    draft: isId ? "Draf" : "Draft",
    paid: isId ? "Lunas" : "Paid",
    sent: isId ? "Terkirim" : "Sent",
    pending: isId ? "Menunggu" : "Pending",
    overdue: isId ? "Terlambat" : "Overdue",
  };

  function formatRupiah(value) {
    return (
      "Rp " +
      Number(value || 0).toLocaleString(isId ? "id-ID" : "en-US")
    );
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <main className="simple-dashboard">
      {/* 1. MAIN ACTION BANNER (PALING ATAS) */}
      <section className="simple-welcome-banner">
        <div className="simple-banner-content">
          <span className="simple-banner-label">{text.bannerEyebrow}</span>

          <h2>{text.bannerTitle}</h2>
          <p>{text.bannerDescription}</p>

          <button
            type="button"
            className="simple-banner-button"
            onClick={() => navigate("/invoices/create")}
          >
            <PlusIcon />
            {text.createInvoice}
            <ArrowRightIcon />
          </button>
        </div>

        <div className="simple-banner-art" aria-hidden="true">
          <div className="simple-art-orbit simple-art-orbit-one" />
          <div className="simple-art-orbit simple-art-orbit-two" />

          <div className="simple-art-document">
            <div className="simple-art-document-top">
              <span className="simple-art-document-icon">
                <InvoiceIcon />
              </span>
              <span>INVOICE</span>
            </div>

            <div className="simple-art-document-meta">
              <span />
              <span />
            </div>

            <div className="simple-art-document-divider" />

            <div className="simple-art-document-lines">
              <span />
              <span />
              <span />
            </div>

            <div className="simple-art-document-total">
              <span />
              <strong />
            </div>

            <span className="simple-art-approved">
              <CheckIcon />
            </span>
          </div>

          <span className="simple-art-sparkle simple-art-sparkle-one">✦</span>
          <span className="simple-art-sparkle simple-art-sparkle-two">✧</span>
        </div>
      </section>

      {/* 2. SUMMARY CARDS (DI BAWAH BANNER) */}
      <section className="simple-stats-grid" aria-label="Business summary">
        <SummaryCard
          icon={<InvoiceIcon />}
          label={text.invoices}
          value={dashboard.total_invoices}
          tone="navy"
          onClick={() => navigate("/invoices")}
        />

        <SummaryCard
          icon={<CustomerIcon />}
          label={text.customers}
          value={dashboard.total_customers}
          tone="blue"
          onClick={() => navigate("/customers")}
        />

        <SummaryCard
          icon={<ProductIcon />}
          label={text.products}
          value={dashboard.total_products}
          tone="slate"
          onClick={() => navigate("/products")}
        />
      </section>

      {/* 3. RECENT INVOICES */}
      <section className="simple-invoices-panel">
        <div className="simple-panel-header">
          <div>
            <h2>{text.recentInvoices}</h2>
            <p>{text.recentDescription}</p>
          </div>

          <button
            type="button"
            className="simple-view-all"
            onClick={() => navigate("/invoices")}
          >
            {text.viewAll}
            <ChevronIcon />
          </button>
        </div>

        {dashboard.recent_invoices.length > 0 ? (
          <>
            <div className="simple-invoice-table-head">
              <span>{text.invoiceNumber}</span>
              <span>{text.customer}</span>
              <span>{text.amount}</span>
              <span>{text.status}</span>
              <span />
            </div>

            <div className="simple-invoice-list">
              {dashboard.recent_invoices.map((invoice) => (
                <InvoiceRow
                  key={invoice.id}
                  invoice={invoice}
                  text={text}
                  formatRupiah={formatRupiah}
                  onClick={() => navigate(`/invoices/${invoice.id}`)}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="simple-empty-state">
            <div className="simple-empty-icon">
              <InvoiceIcon />
            </div>
            <h3>{text.emptyTitle}</h3>
            <p>{text.emptyDescription}</p>
            <button
              type="button"
              className="simple-empty-link"
              onClick={() => navigate("/invoices/create")}
            >
              {text.createInvoice}
              <ArrowRightIcon />
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

function SummaryCard({ icon, label, value, tone, onClick }) {
  return (
    <button
      type="button"
      className={`simple-stat-card tone-${tone}`}
      onClick={onClick}
    >
      <span className="simple-stat-icon">{icon}</span>

      <span className="simple-stat-copy">
        <span className="simple-stat-label">{label}</span>
        <strong>{Number(value || 0).toLocaleString("id-ID")}</strong>
      </span>

      <span className="simple-stat-arrow">
        <ChevronIcon />
      </span>
    </button>
  );
}

function InvoiceRow({ invoice, text, formatRupiah, onClick }) {
  const status = String(
    invoice.status || invoice.payment_status || "draft"
  ).toLowerCase();

  const statusMap = {
    draft: { label: text.draft, className: "draft" },
    paid: { label: text.paid, className: "paid" },
    sent: { label: text.sent, className: "sent" },
    pending: { label: text.pending, className: "pending" },
    overdue: { label: text.overdue, className: "overdue" },
    partially_paid: { label: text.pending, className: "pending" },
    partial: { label: text.pending, className: "pending" },
  };

  const currentStatus = statusMap[status] || statusMap.draft;
  const customerName = invoice.customer?.name || text.noCustomer;

  return (
    <button
      type="button"
      className="simple-invoice-row"
      onClick={onClick}
    >
      <span className="simple-invoice-main">
        <span className="simple-invoice-file">
          <InvoiceIcon />
        </span>
        <strong>{invoice.invoice_number || "Invoice"}</strong>
      </span>

      <span className="simple-invoice-customer">{customerName}</span>

      <strong className="simple-invoice-amount">
        {formatRupiah(invoice.total)}
      </strong>

      <span className={`simple-status status-${currentStatus.className}`}>
        <span className="simple-status-dot" />
        {currentStatus.label}
      </span>

      <span className="simple-row-arrow">
        <ChevronIcon />
      </span>
    </button>
  );
}

function DashboardSkeleton() {
  return (
    <div className="simple-dashboard simple-dashboard-loading">
      <div className="simple-skeleton simple-banner-skeleton" />

      <div className="simple-stats-grid">
        {[1, 2, 3].map((item) => (
          <div className="simple-skeleton simple-stat-skeleton" key={item} />
        ))}
      </div>

      <div className="simple-skeleton simple-table-skeleton" />
    </div>
  );
}

function getGreeting(isId) {
  const hour = new Date().getHours();

  if (isId) {
    if (hour < 11) return "Selamat pagi";
    if (hour < 15) return "Selamat siang";
    if (hour < 18) return "Selamat sore";
    return "Selamat malam";
  }

  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/* ICONS */

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

function InvoiceIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  );
}

function CustomerIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.5 2.8-6 6.5-6s6.5 2.5 6.5 6M17 5.5a3 3 0 0 1 0 5.8M18 14c2.2.7 3.5 2.7 3.5 5" />
    </svg>
  );
}

function ProductIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="M3 8v9l9 5 9-5V8M12 13v9" />
    </svg>
  );
}