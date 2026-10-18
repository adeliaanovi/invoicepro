import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext.jsx";

export default function AdminLayout() {
    const { user, logout } = useAuth();
    const { mode, toggleMode } = useTheme();

    const isDark = mode === "dark";

    const navigate = useNavigate();
    const location = useLocation();

    const menuItems = [
        { label: "Dashboard", path: "/admin" },
        { label: "Pengguna", path: "/admin/users" },
        { label: "Invoice", path: "/admin/invoices" },
        { label: "Laporan Pembayaran", path: "/admin/payments" },
        { label: "Manajemen Paket", path: "/admin/plans" },
        { label: "Manajemen Langganan", path: "/admin/subscriptions" },
        { label: "Appearance", path: "/admin/appearance" },
    ];

    const isActive = (path) => {
        if (path === "/admin") {
            return location.pathname === "/admin";
        }

        return (
            location.pathname === path ||
            location.pathname.startsWith(`${path}/`)
        );
    };

    return (
        <div
    className="admin-shell min-h-screen lg:flex"
    style={{
        background: "var(--app-bg)",
        color: "var(--app-text)",
    }}
>

            {/* SIDEBAR */}
            <aside
    className="admin-sidebar relative flex w-full flex-col border-b lg:fixed lg:inset-y-0 lg:left-0 lg:w-[264px] lg:border-b-0 lg:border-r"
    style={{
        background: "var(--app-surface)",
        borderColor: "var(--app-border)",
        color: "var(--app-text)",
    }}
>

                {/* BRAND */}
                <div className="border-b border-[#DCE7F7]/80 px-6 py-7">
                    <div className="flex items-center gap-3">
                        {/* Brand text tetap konsisten dengan InvoicePro */}
                        <div>
                            <h1
                                className="text-2xl font-bold tracking-tight"
                                style={{ color: "var(--app-text)" }}
                            >
                                Invoice<span className="text-blue-600">Pro</span>
                            </h1>

                            <p className="mt-1 text-xs font-medium tracking-wide text-slate-500">
                                ADMIN WORKSPACE
                            </p>
                        </div>
                    </div>
                </div>

                {/* MENU */}
                <div className="flex-1 px-4 py-6 lg:overflow-y-auto">
                    <p className="mb-4 px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                        Menu Utama
                    </p>

                    <nav className="space-y-2">
                        {menuItems.map((item) => {
                            const active = isActive(item.path);

                            return (
                                <button
                                    key={item.path}
                                    aria-current={active ? "page" : undefined}
                                    onClick={() => navigate(item.path)}
                                    className={`relative flex w-full items-center rounded-xl px-4 py-3.5 text-left text-sm transition-all duration-200 ${
                                        active
                                            ? "bg-[#DCE9FF] font-semibold text-[#3266B8] shadow-sm shadow-blue-900/5"
                                            : "font-medium text-slate-600 hover:bg-white/70 hover:text-[#3266B8]"
                                    }`}
                                >
                                    {active && (
                                        <span className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-blue-500" />
                                    )}

                                    <span className="flex-1">
                                        {item.label}
                                    </span>

                                    {active && (
                                        <span className="h-2 w-2 rounded-full bg-blue-500" />
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                {/* ADMIN PROFILE */}
                <div className="border-t border-[#DCE7F7] p-4">

                        {/* LIGHT / DARK MODE */}
<button
    type="button"
    onClick={toggleMode}
    aria-label={`Beralih ke ${isDark ? "Light" : "Dark"} Mode`}
    className="admin-theme-toggle mb-3 flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors"
    style={{
        background: "var(--app-surface-secondary)",
        borderColor: "var(--app-border)",
        color: "var(--app-text)",
    }}
>
    <span aria-hidden="true">
        {isDark ? "🌙" : "☀️"}
    </span>

    <span>
        {isDark ? "Dark Mode" : "Light Mode"}
    </span>
</button>

                    <div className="flex items-center gap-3 rounded-2xl bg-white/75 p-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#DCE8FF] text-base font-bold text-blue-700 ring-2 ring-white">
                            {(user?.name || "A").charAt(0).toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1">
                            <p
                                className="truncate text-sm font-semibold"
                                style={{ color: "var(--app-text)" }}
                            >
                                {user?.name || "Administrator"}
                            </p>

                            <p className="mt-0.5 text-xs text-slate-500">
                                Administrator
                            </p>
                        </div>

                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 ring-4 ring-emerald-100/70" />
                    </div>

                    <button
                        onClick={logout}
                        className="mt-3 flex w-full items-center rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"
                    >
                        Keluar
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT */}
            <main className="admin-content min-h-screen min-w-0 flex-1 lg:ml-[264px]">
                <div className="min-w-0 overflow-x-hidden px-4 py-6 sm:px-7 lg:px-9 lg:py-9">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}