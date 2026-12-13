import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getPlans,
  getSubscription,
  createSubscriptionPayment,
} from "../../api/subscription";
import { useAuth } from "../../context/AuthContext";
import AlertModal from "../../components/ui/AlertModal";
import PaymentModal from "../../components/ui/PaymentModal";

export default function Subscription() {
  const { user } = useAuth();
  const { i18n } = useTranslation();

  const isEnglish = (i18n.resolvedLanguage || i18n.language || "id").startsWith(
    "en"
  );

  const tr = (id, en) => (isEnglish ? en : id);

  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [usage, setUsage] = useState(null);

  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);

  const subscribeLock = useRef(false);

  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const [alert, setAlert] = useState({
    open: false,
  });

  useEffect(() => {
    loadSubscriptionData();

    const params = new URLSearchParams(window.location.search);
    const status = params.get("status");
    const transactionStatus = params.get("transaction_status");
    const orderId = params.get("order_id");

    if (status || transactionStatus) {
      const normalized = (status || transactionStatus).toLowerCase();

      if (["success", "settlement", "capture"].includes(normalized)) {
        showAlert(
          "success",
          tr("Pembayaran Berhasil!", "Payment Successful!"),
          orderId
            ? tr(
                `Pembayaran subscription (${orderId}) berhasil diproses. Paket Pro Anda kini aktif.`,
                `Your subscription payment (${orderId}) was processed successfully. Your Pro plan is now active.`
              )
            : tr(
                "Pembayaran subscription berhasil diproses. Paket Pro Anda kini aktif.",
                "Your subscription payment was processed successfully. Your Pro plan is now active."
              )
        );
      } else if (["unfinish", "pending"].includes(normalized)) {
        showAlert(
          "warning",
          tr("Pembayaran Belum Selesai", "Payment Incomplete"),
          tr(
            "Silakan selesaikan pembayaran Anda sesuai instruksi pembayaran yang dipilih.",
            "Please complete your payment by following the instructions for your selected payment method."
          )
        );
      } else if (
        [
          "error",
          "cancel",
          "cancelled",
          "deny",
          "expire",
          "expired",
          "failure",
        ].includes(normalized)
      ) {
        showAlert(
          "error",
          tr("Pembayaran Tidak Berhasil", "Payment Failed"),
          tr(
            "Transaksi subscription Anda belum berhasil atau telah dibatalkan.",
            "Your subscription transaction was unsuccessful or has been cancelled."
          )
        );
      }

      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  async function loadSubscriptionData() {
    setLoading(true);

    try {
      const [plansResponse, subscriptionResponse] = await Promise.all([
        getPlans(),
        getSubscription(),
      ]);

      setPlans(plansResponse || []);
      setSubscription(subscriptionResponse?.subscription || null);
      setUsage(subscriptionResponse?.usage || null);
    } catch (error) {
      console.error("Load subscription error:", error);

      if (error.response?.status === 404) {
        try {
          const plansResponse = await getPlans();
          setPlans(plansResponse || []);
          setSubscription(null);
          setUsage(null);
        } catch (plansError) {
          console.error("Load plans error:", plansError);

          showAlert(
            "error",
            tr("Gagal memuat subscription", "Failed to Load Subscription"),
            tr(
              "Daftar paket subscription tidak dapat dimuat.",
              "The subscription plans could not be loaded."
            )
          );
        }
      } else {
        showAlert(
          "error",
          tr("Gagal memuat subscription", "Failed to Load Subscription"),
          error.response?.data?.message ||
            tr(
              "Terjadi kesalahan saat mengambil data subscription.",
              "An error occurred while retrieving subscription data."
            )
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function showAlert(type, title, message) {
    setAlert({
      open: true,
      type,
      title,
      message,
    });
  }

  function handleSelectPlan(plan) {
    setSelectedPlan(plan);
  }

  async function handleSubscribe() {
    if (!selectedPlan) {
      return;
    }

    if (subscribeLock.current) {
      return;
    }

    subscribeLock.current = true;
    setSubscribing(true);

    try {
      const response = await createSubscriptionPayment(selectedPlan.id);
      const redirectUrl = response?.data?.redirect_url;

      if (!redirectUrl) {
        throw new Error(
          tr("URL pembayaran tidak ditemukan.", "Payment URL not found.")
        );
      }

      setPaymentOpen(false);
      setSelectedPlan(null);
      window.location.href = redirectUrl;
    } catch (error) {
      console.error("Subscribe error:", error);

      showAlert(
        "error",
        tr("Gagal membuat pembayaran", "Failed to Create Payment"),
        error.response?.data?.message ||
          error.message ||
          tr(
            "Terjadi kesalahan saat membuat pembayaran.",
            "An error occurred while creating the payment."
          )
      );

      subscribeLock.current = false;
    } finally {
      setSubscribing(false);
    }
  }

  const activeSub = subscription || user?.subscription || null;

  const currentPlanId = activeSub?.plan_id || activeSub?.plan?.id || null;
  const currentPlanSlug = activeSub?.plan?.slug || null;

  const currentPlan = useMemo(() => {
    if (!currentPlanId && !currentPlanSlug) {
      return null;
    }

    return (
      plans.find(
        (plan) =>
          (currentPlanId && Number(plan.id) === Number(currentPlanId)) ||
          (currentPlanSlug && plan.slug === currentPlanSlug)
      ) ||
      activeSub?.plan ||
      null
    );
  }, [plans, currentPlanId, currentPlanSlug, activeSub]);

  if (loading) {
    return (
      <div className="w-full min-w-0 space-y-5">
        <div className="h-36 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        <div className="h-44 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        <div className="grid gap-5 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-72 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]"
            />
          ))}
        </div>
      </div>
    );
  }

  const formattedStartDate = activeSub?.starts_at
    ? new Date(activeSub.starts_at).toLocaleDateString(
        isEnglish ? "en-US" : "id-ID",
        {
          year: "numeric",
          month: "short",
          day: "numeric",
        }
      )
    : null;

  return (
    <main className="w-full min-w-0 space-y-5 pb-8">
      <style>{`
        @keyframes subFadeUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes subPulseGlow {
          0%, 100% {
            opacity: 0.45;
            transform: scale(1);
          }
          50% {
            opacity: 0.85;
            transform: scale(1.06);
          }
        }

        .sub-fade-up {
          animation: subFadeUp 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .sub-glow {
          animation: subPulseGlow 4s ease-in-out infinite;
        }
      `}</style>

      {/* 1. CURRENT PLAN BANNER */}
      {currentPlan ? (
        <section className="sub-fade-up relative overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs">
          <div className="sub-glow pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[var(--app-accent-soft)] blur-2xl" />

          <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
                  <CrownIcon className="h-3.5 w-3.5" />
                  {tr("Paket Saat Ini", "Current Plan")}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  {activeSub?.status || "active"}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-[var(--app-text)]">
                  {tr("Paket", "Plan")} {currentPlan.name}
                </h1>
                <span className="text-base font-bold text-[var(--app-effective-accent)] tabular-nums">
                  {formatPrice(currentPlan.price)}
                  {currentPlan.billing_cycle
                    ? ` / ${
                        currentPlan.billing_cycle === "monthly"
                          ? tr("bulan", "month")
                          : currentPlan.billing_cycle
                      }`
                    : ""}
                </span>
              </div>

              <p className="text-xs text-[var(--app-text-secondary)] sm:text-sm">
                {tr(
                  "Pantau pemakaian kuota akun dan kelola pilihan paket Anda.",
                  "Monitor your account quota usage and manage your plan options."
                )}
              </p>
            </div>

            {/* Compact Plan Metadata Strip */}
            <div className="relative flex flex-wrap items-center gap-3 self-start lg:self-center">
              {formattedStartDate && (
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 px-4 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                    {tr("Aktif Sejak", "Active Since")}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-[var(--app-text)] tabular-nums">
                    {formattedStartDate}
                  </p>
                </div>
              )}

              {currentPlan.billing_cycle && (
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 px-4 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                    {tr("Siklus", "Billing")}
                  </p>
                  <p className="mt-0.5 text-xs font-bold capitalize text-[var(--app-text)]">
                    {currentPlan.billing_cycle === "monthly"
                      ? tr("Bulanan", "Monthly")
                      : currentPlan.billing_cycle}
                  </p>
                </div>
              )}

              {currentPlan.slug === "free" && (
                <button
                  type="button"
                  onClick={() => {
                    const proPlan = plans.find((p) => p.slug === "pro");
                    if (proPlan) {
                      handleSelectPlan(proPlan);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--app-effective-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 sm:text-sm"
                >
                  <span>{tr("Upgrade ke Pro", "Upgrade to Pro")}</span>
                  <ArrowRightIcon />
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <header className="sub-fade-up rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
            <CrownIcon className="h-3.5 w-3.5" />
            {tr("Pengaturan", "Settings")}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--app-text)]">
            Subscription
          </h1>
          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {tr(
              "Kelola paket subscription dan pantau batasan fitur akun Anda.",
              "Manage your subscription plan and monitor your account's feature limits."
            )}
          </p>
        </header>
      )}

      {/* 2. CURRENT USAGE */}
      {usage && currentPlan && (
        <section
          style={{ animationDelay: "60ms" }}
          className="sub-fade-up rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--app-text)]">
                {tr("Penggunaan Saat Ini", "Current Usage")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {tr(
                  "Pemakaian resource akun Anda terhadap batas paket.",
                  "Your account resource usage against plan limits."
                )}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <UsageCard
              label={tr("Invoice", "Invoices")}
              value={usage.invoices ?? 0}
              limit={currentPlan.max_invoices}
              isEnglish={isEnglish}
            />

            <UsageCard
              label={tr("Pelanggan", "Customers")}
              value={usage.customers ?? 0}
              limit={currentPlan.max_customers}
              isEnglish={isEnglish}
            />

            <UsageCard
              label={tr("Produk", "Products")}
              value={usage.products ?? 0}
              limit={currentPlan.max_products}
              isEnglish={isEnglish}
            />

            <UsageCard
              label={tr("Template", "Templates")}
              value={usage.templates ?? 0}
              limit={currentPlan.template_limit}
              isEnglish={isEnglish}
            />
          </div>
        </section>
      )}

      {/* 3. AVAILABLE PLANS */}
      <section style={{ animationDelay: "120ms" }} className="sub-fade-up">
        <div className="mb-4">
          <h2 className="text-base font-bold text-[var(--app-text)]">
            {tr("Paket yang Tersedia", "Available Plans")}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
            {tr(
              "Pilih paket yang sesuai dengan kebutuhan bisnis Anda.",
              "Choose a plan that suits your business needs."
            )}
          </p>
        </div>

        {plans.length === 0 ? (
          <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-8 text-center text-sm text-[var(--app-text-secondary)] shadow-xs">
            {tr(
              "Belum ada paket subscription yang tersedia.",
              "No subscription plans are currently available."
            )}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent =
                (currentPlanId && Number(plan.id) === Number(currentPlanId)) ||
                (currentPlanSlug && plan.slug === currentPlanSlug);

              const isSelected = Number(selectedPlan?.id) === Number(plan.id);

              return (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  current={Boolean(isCurrent)}
                  selected={isSelected}
                  onSelect={() => handleSelectPlan(plan)}
                  isEnglish={isEnglish}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* 4. SELECTED PLAN ACTION BAR */}
      {selectedPlan && (
        <div className="sub-fade-up flex flex-col gap-4 rounded-3xl border border-[var(--app-effective-accent)]/50 bg-[var(--app-surface)] p-5 shadow-md sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center rounded-full bg-[var(--app-accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
              {tr("Paket Dipilih", "Selected Plan")}
            </span>

            <p className="mt-1.5 text-lg font-bold text-[var(--app-text)]">
              {selectedPlan.name}
            </p>

            <p className="text-sm text-[var(--app-text-secondary)]">
              <strong className="font-bold text-[var(--app-effective-accent)]">
                {formatPrice(selectedPlan.price)}
              </strong>
              {selectedPlan.billing_cycle
                ? ` / ${
                    selectedPlan.billing_cycle === "monthly"
                      ? tr("bulan", "month")
                      : selectedPlan.billing_cycle
                  }`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedPlan(null)}
              className="cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)]"
            >
              {tr("Batal", "Cancel")}
            </button>

            <button
              type="button"
              onClick={() => setPaymentOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--app-effective-accent)] px-6 py-2.5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0"
            >
              <span>{tr("Lanjutkan Pembayaran", "Proceed to Payment")}</span>
              <ArrowRightIcon />
            </button>
          </div>
        </div>
      )}

      {/* PAYMENT MODAL */}
      {selectedPlan && (
        <PaymentModal
          open={paymentOpen}
          onClose={() => setPaymentOpen(false)}
          onCancel={() => setPaymentOpen(false)}
          plan={selectedPlan}
          onConfirm={handleSubscribe}
          loading={subscribing}
        />
      )}

      {/* ALERT MODAL */}
      <AlertModal
        open={alert.open}
        onClose={() => setAlert({ open: false })}
        onConfirm={() => setAlert({ open: false })}
        type={alert.type}
        title={alert.title}
        message={alert.message}
      />
    </main>
  );
}

/* =========================================================
   PLAN CARD
========================================================= */

function PlanCard({ plan, current, selected, onSelect, isEnglish }) {
  const tr = (id, en) => (isEnglish ? en : id);
  const isPro = plan.slug === "pro";

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-3xl border bg-[var(--app-surface)] p-6 transition-all duration-200 ${
        current
          ? "border-[var(--app-effective-accent)] ring-2 ring-[var(--app-accent-soft)] shadow-sm"
          : selected
            ? "border-[var(--app-effective-accent)] ring-4 ring-[var(--app-accent-soft)] shadow-md"
            : isPro
              ? "border-[var(--app-effective-accent)]/40 hover:-translate-y-1 hover:border-[var(--app-effective-accent)] hover:shadow-lg"
              : "border-[var(--app-border)] hover:-translate-y-1 hover:border-[var(--app-effective-accent)]/40 hover:shadow-md"
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {tr("Paket", "Plan")}
          </span>

          {current ? (
            <span className="rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[var(--app-effective-accent)]">
              {tr("Paket Saat Ini", "Current Plan")}
            </span>
          ) : isPro ? (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-700 dark:text-amber-300">
              {tr("DIREKOMENDASIKAN", "RECOMMENDED")}
            </span>
          ) : null}
        </div>

        <h3 className="mt-2.5 text-xl font-bold text-[var(--app-effective-accent)]">
          {plan.name}
        </h3>

        {plan.description && (
          <p className="mt-2 min-h-10 text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-sm">
            {plan.description}
          </p>
        )}

        <div className="mt-5 flex items-baseline gap-1">
          <span className="text-3xl font-bold tracking-tight text-[var(--app-text)] tabular-nums">
            {formatPrice(plan.price)}
          </span>

          {plan.billing_cycle && (
            <span className="text-xs font-medium text-[var(--app-text-secondary)] sm:text-sm">
              /{" "}
              {plan.billing_cycle === "monthly"
                ? tr("bulan", "month")
                : plan.billing_cycle}
            </span>
          )}
        </div>

        <div className="mt-6 space-y-2.5 border-t border-[var(--app-border)] pt-5">
          <LimitRow
            label={tr("Invoice", "Invoices")}
            value={plan.max_invoices}
            isEnglish={isEnglish}
          />

          <LimitRow
            label={tr("Pelanggan", "Customers")}
            value={plan.max_customers}
            isEnglish={isEnglish}
          />

          <LimitRow
            label={tr("Produk", "Products")}
            value={plan.max_products}
            isEnglish={isEnglish}
          />

          <LimitRow
            label={tr("Template", "Templates")}
            value={plan.template_limit}
            isEnglish={isEnglish}
          />
        </div>
      </div>

      <button
        type="button"
        disabled={current}
        onClick={onSelect}
        className={`mt-6 w-full rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-200 ${
          current
            ? "cursor-not-allowed bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] opacity-75"
            : selected
              ? "cursor-pointer bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)] shadow-xs"
              : "cursor-pointer border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-effective-accent)] hover:border-[var(--app-effective-accent)] hover:bg-[var(--app-accent-soft)]/50"
        }`}
      >
        {current
          ? tr("Paket Saat Ini", "Current Plan")
          : selected
            ? tr("Dipilih", "Selected")
            : isPro
              ? tr("Upgrade ke Pro", "Upgrade to Pro")
              : tr("Pilih Paket", "Choose Plan")}
      </button>
    </div>
  );
}

/* =========================================================
   USAGE CARD
========================================================= */

function UsageCard({ label, value, limit, isEnglish }) {
  const hasLimit = limit !== null && limit !== undefined;

  const percentage =
    hasLimit && Number(limit) > 0
      ? Math.min(100, (Number(value) / Number(limit)) * 100)
      : 0;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 p-4 transition hover:border-[var(--app-effective-accent)]/40">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[var(--app-text-secondary)]">
          {label}
        </p>
        <span className="text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
          {hasLimit ? `${Math.round(percentage)}%` : isEnglish ? "Unlimited" : "Tanpa batas"}
        </span>
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-2">
        <p className="text-xl font-bold text-[var(--app-text)] tabular-nums">
          {Number(value || 0).toLocaleString(isEnglish ? "en-US" : "id-ID")}
        </p>

        {hasLimit && (
          <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
            / {formatLimit(limit, isEnglish)}
          </p>
        )}
      </div>

      {hasLimit ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--app-hover)]">
          <div
            className="h-full rounded-full bg-[var(--app-effective-accent)] transition-all duration-500"
            style={{ width: `${percentage}%` }}
          />
        </div>
      ) : (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--app-accent-soft)]">
          <div className="h-full w-full rounded-full bg-[var(--app-effective-accent)]/30" />
        </div>
      )}
    </div>
  );
}

/* =========================================================
   LIMIT ROW
========================================================= */

function LimitRow({ label, value, isEnglish }) {
  return (
    <div className="flex items-center justify-between text-xs sm:text-sm">
      <span className="text-[var(--app-text-secondary)]">{label}</span>

      <span className="font-semibold text-[var(--app-text)] tabular-nums">
        {formatLimit(value, isEnglish)}
      </span>
    </div>
  );
}

/* =========================================================
   HELPERS & ICONS
========================================================= */

function formatPrice(price) {
  if (price === null || price === undefined) {
    return "Free";
  }

  const number = Number(price);

  if (Number.isNaN(number)) {
    return price;
  }

  if (number === 0) {
    return "Free";
  }

  return "Rp " + new Intl.NumberFormat("id-ID").format(number);
}

function formatLimit(value, isEnglish) {
  if (value === null || value === undefined) {
    return isEnglish ? "Unlimited" : "Tidak Terbatas";
  }

  return Number(value).toLocaleString(isEnglish ? "en-US" : "id-ID");
}

function CrownIcon({ className = "h-4 w-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m2 7 5 9 5-7 5 7 5-9-4 12H6L2 7Z" />
      <path d="M6 21h12" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}