import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext.jsx";
import { useTranslation } from "react-i18next";


const mainMenu = [
  { label: "dashboard", path: "/dashboard" },
  { label: "customers", path: "/customers" },
  { label: "products", path: "/products" },
  { label: "invoices", path: "/invoices" },
  { label: "Recurring Invoices", path: "/recurring" },
  { label: "paymentHistory", path: "/payments" },
  { label: "Reports", path: "/financial-reports" },
];

const managementMenu = [
  { label: "templates", path: "/templates" },
  { label: "company", path: "/company" },
  { label: "taxes", path: "/taxes" },
  { label: "subscription", path: "/subscription" },
  { label: "appearance", path: "/appearance" },
];

function MenuItem({ item }) {
  const { t } = useTranslation();
  const { mode } = useTheme();
  const isDark = mode === "dark";

  return (
    <NavLink
      to={item.path}
      end={item.path === "/dashboard"}
      className={({ isActive }) =>
        `sidebar-menu-link ${isActive ? "is-active" : ""}`
      }
      style={({ isActive }) => ({
        display: "flex",
        alignItems: "center",
        width: "100%",
        minHeight: "36px",
        padding: "8px 10px",
        borderRadius: "9px",
        textDecoration: "none",
        fontFamily: "inherit",
        fontSize: "12px",
        lineHeight: "18px",
        fontWeight: isActive ? 600 : 500,
        transition: "background-color 160ms ease, color 160ms ease",
        background: isActive
          ? isDark
            ? "var(--app-accent-soft)"
            : "var(--app-accent)"
          : "transparent",
        color: isActive
          ? isDark
            ? "var(--app-accent-text)"
            : "var(--app-accent-contrast)"
          : "var(--app-text-secondary)",
      })}
    >
      <span className="min-w-0 truncate">{t(item.label)}</span>
    </NavLink>
  );
}

function MenuSection({ title, items, className = "" }) {
  return (
    <div className={className}>
      <p className="mb-2 px-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
        {title}
      </p>

      <div className="space-y-1">
        {items.map((item) => (
          <MenuItem key={item.path} item={item} />
        ))}
      </div>
    </div>
  );
}

export default function Sidebar({ user }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { mode, toggleMode } = useTheme();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Gagal logout:", error);
    }
  };

  return (
    <aside
      className="sidebar-shell fixed bottom-4 left-4 top-4 z-30 flex w-44 flex-col overflow-hidden rounded-2xl border shadow-[0_10px_30px_rgba(20,24,31,0.05)]"
      style={{
        background: "var(--app-surface)",
        borderColor: "var(--app-border)",
        color: "var(--app-text)",
      }}
    >
      {/* BRAND */}
      <div className="shrink-0 px-3 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="sidebar-logo-box flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border"
            style={{
              borderColor: "#E4E0D6",
              background: "#FFFFFF",
            }}
          >
            <img
              src="/images/invoicepro-logo.png"
              alt="InvoicePro logo"
              className="h-full w-full object-contain p-1.5"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h1
              className="truncate text-sm font-semibold tracking-tight"
              style={{
                color: mode === "dark" ? "var(--app-text)" : "#17335E",
              }}
            >
              InvoicePro.
            </h1>

            <p className="truncate text-[8px] font-medium uppercase tracking-[0.12em] text-slate-400">
              Workspace
            </p>
          </div>
        </div>
      </div>

      <div
        className="mx-3 h-px shrink-0"
        style={{ background: "var(--app-border)" }}
      />

      {/* MENU */}
      <nav
        className="sidebar-navigation min-h-0 flex-1 overflow-y-auto px-2.5 py-3"
        style={{
          scrollbarWidth: "thin",
          scrollbarColor: "var(--app-border) transparent",
        }}
      >
        <MenuSection title={t("mainMenu")} items={mainMenu} />

        <MenuSection
          title={t("management")}
          items={managementMenu}
          className="mt-5"
        />
      </nav>

      {/* MODE, USER & LOGOUT */}
      <div
        className="shrink-0 border-t p-2.5"
        style={{ borderColor: "var(--app-border)" }}
      >
        <button
          type="button"
          onClick={toggleMode}
          aria-label={t("switchMode", {
            mode: mode === "dark" ? "Light" : "Dark",
          })}
          className="sidebar-action-button mb-2 flex w-full min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors"
          style={{
            borderColor: "var(--app-border)",
            background: "var(--app-surface-secondary)",
            color: "var(--app-text)",
            lineHeight: "18px",
          }}
        >
          <span className="shrink-0" aria-hidden="true">
            {mode === "dark" ? "☾" : "☀"}
          </span>
          <span className="min-w-0 truncate">
            {mode === "dark" ? t("darkMode") : t("lightMode")}
          </span>
        </button>

        <div
          className="rounded-lg p-2"
          style={{ background: "var(--app-bg)" }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
              style={{
                background: "var(--app-accent)",
                color: "var(--app-accent-contrast)",
              }}
            >
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div className="min-w-0 flex-1">
              <p
                className="truncate text-[11px] font-semibold"
                style={{ color: "var(--app-text)" }}
                title={user?.name || "User"}
              >
                {user?.name || "User"}
              </p>

              <p
                className="truncate text-[9px]"
                style={{ color: "var(--app-text-secondary)" }}
                title={user?.email || "user@email.com"}
              >
                {user?.email || "user@email.com"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="sidebar-action-button mt-2 w-full rounded-md border border-transparent px-2 py-1.5 text-left font-medium transition-colors"
            style={{
              color: "var(--app-text-secondary)",
              fontSize: "12px",
              lineHeight: "18px",
            }}
          >
            {t("logout")}
          </button>
        </div>
      </div>
    </aside>
  );
}
