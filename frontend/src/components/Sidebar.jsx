import {
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  LayoutDashboard,
  Users,
  Package,
  FileText,
  Repeat,
  CreditCard,
  BarChart3,
  Files,
  Building2,
  ReceiptText,
  Crown,
  Palette,
  Sun,
  Moon,
  LogOut,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext.jsx";
import { useTranslation } from "react-i18next";

// ==========================================
// MENU DATA
// ==========================================

const mainMenu = [
  { label: "dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "customers", path: "/customers", icon: Users },
  { label: "products", path: "/products", icon: Package },
  { label: "invoices", path: "/invoices", icon: FileText },
  { label: "recurringInvoices", path: "/recurring", icon: Repeat },
  { label: "paymentHistory", path: "/payments", icon: CreditCard },
  { label: "reports", path: "/financial-reports", icon: BarChart3 },
];

const managementMenu = [
  { label: "templates", path: "/templates", icon: Files },
  { label: "company", path: "/company", icon: Building2 },
  { label: "taxes", path: "/taxes", icon: ReceiptText },
  { label: "subscription", path: "/subscription", icon: Crown },
  { label: "appearance", path: "/appearance", icon: Palette },
];

// ==========================================
// MENU ITEM
// ==========================================

function MenuItem({ item }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  const text = t(item.label);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const tiltY = ((x / rect.width) - 0.5) * 6;
    const tiltX = ((y / rect.height) - 0.5) * -6;

    e.currentTarget.style.setProperty("--hx", `${x}px`);
    e.currentTarget.style.setProperty("--hy", `${y}px`);
    e.currentTarget.style.setProperty("--rx", `${tiltX.toFixed(2)}deg`);
    e.currentTarget.style.setProperty("--ry", `${tiltY.toFixed(2)}deg`);
  };

  const handleMouseLeave = (e) => {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  };

  return (
    <NavLink
      to={item.path}
      end={item.path === "/dashboard"}
      title={text}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={({ isActive }) =>
        `sidebar-menu-link ${isActive ? "is-active" : ""}`
      }
    >
      {({ isActive }) => (
        <>
          <span className="sidebar-icon-stage">
            <span className="sidebar-icon-ring" aria-hidden="true" />
            <span className="sidebar-spark s1" aria-hidden="true" />
            <span className="sidebar-spark s2" aria-hidden="true" />
            <span className="sidebar-spark s3" aria-hidden="true" />
            <Icon
              size={16}
              strokeWidth={isActive ? 2.25 : 1.75}
              className="sidebar-menu-icon"
            />
          </span>

          <span className="sidebar-menu-label">{text}</span>
        </>
      )}
    </NavLink>
  );
}

// ==========================================
// MENU SECTION
// ==========================================

function MenuSection({ title, items, className = "" }) {
  return (
    <section className={`sidebar-menu-section ${className}`}>
      <p className="sidebar-section-title">{title}</p>

      <div className="sidebar-menu-list">
        {items.map((item) => (
          <MenuItem key={item.path} item={item} />
        ))}
      </div>
    </section>
  );
}

// ==========================================
// MAIN SIDEBAR
// ==========================================

export default function Sidebar({ user }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const { logout } = useAuth();
  const { mode, toggleMode } = useTheme();

  const navRef = useRef(null);
  const frameRef = useRef(null);
  const trailRef = useRef(null);

  const target = useRef(null);
  const cur = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const vel = useRef({ x: 0, y: 0, w: 0, h: 0 });

  const raf = useRef(0);
  const lastT = useRef(0);
  const initialized = useRef(false);

  const [visible, setVisible] = useState(false);

  // ========================================
  // PAINT FRAME (Circuit Frame + Comet Wake Trail)
  // ========================================

  const paint = useCallback(() => {
    const frameEl = frameRef.current;
    const trailEl = trailRef.current;
    if (!frameEl) return;

    const { x, y, w, h } = cur.current;
    const vy = vel.current.y;

    const stretchY = 1 + Math.min(Math.abs(vy) * 0.00032, 0.16);
    const squeezeX = 1 - Math.min(Math.abs(vy) * 0.00008, 0.03);

    frameEl.style.width = `${w}px`;
    frameEl.style.height = `${h}px`;
    frameEl.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${squeezeX}, ${stretchY})`;

    if (trailEl) {
      const speed = Math.abs(vy);
      const trailOpacity = Math.min(speed / 650, 0.65);
      const trailOffset = -vy * 0.025;
      const trailScale = 1 + Math.min(speed * 0.00055, 0.35);

      trailEl.style.width = `${w}px`;
      trailEl.style.height = `${h}px`;
      trailEl.style.opacity = trailOpacity.toFixed(2);
      trailEl.style.transform = `translate3d(${x}px, ${
        y + trailOffset
      }px, 0) scaleY(${trailScale})`;
    }
  }, []);

  // ========================================
  // SPRING PHYSICS ENGINE
  // ========================================

  const kick = useCallback(() => {
    cancelAnimationFrame(raf.current);
    lastT.current = performance.now();

    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduce) {
      cur.current = { ...target.current };
      vel.current = { x: 0, y: 0, w: 0, h: 0 };
      paint();
      return;
    }

    const step = (now) => {
      const tg = target.current;
      if (!tg) return;

      const dt = Math.min(0.032, (now - lastT.current) / 1000);
      lastT.current = now;

      const STIFF = 310;
      const DAMP = 23;

      let settled = true;

      ["x", "y", "w", "h"].forEach((key) => {
        const diff = tg[key] - cur.current[key];
        const acc = STIFF * diff - DAMP * vel.current[key];

        vel.current[key] += acc * dt;
        cur.current[key] += vel.current[key] * dt;

        if (
          Math.abs(diff) > 0.06 ||
          Math.abs(vel.current[key]) > 0.06
        ) {
          settled = false;
        } else {
          cur.current[key] = tg[key];
          vel.current[key] = 0;
        }
      });

      paint();

      if (!settled) {
        raf.current = requestAnimationFrame(step);
      } else if (trailRef.current) {
        trailRef.current.style.opacity = "0";
      }
    };

    raf.current = requestAnimationFrame(step);
  }, [paint]);

  // ========================================
  // MEASURE ACTIVE POSITION
  // ========================================

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    let frame;

    const updatePosition = () => {
      cancelAnimationFrame(frame);

      frame = requestAnimationFrame(() => {
        const active = nav.querySelector(".sidebar-menu-link.is-active");

        if (!active) {
          setVisible(false);
          return;
        }

        const navRect = nav.getBoundingClientRect();
        const activeRect = active.getBoundingClientRect();

        target.current = {
          x: activeRect.left - navRect.left + nav.scrollLeft,
          y: activeRect.top - navRect.top + nav.scrollTop,
          w: activeRect.width,
          h: activeRect.height,
        };

        setVisible(true);

        if (!initialized.current) {
          cur.current = { ...target.current };
          vel.current = { x: 0, y: 0, w: 0, h: 0 };
          initialized.current = true;
          paint();
        } else {
          kick();
        }
      });
    };

    updatePosition();

    const observer = new ResizeObserver(updatePosition);
    observer.observe(nav);

    nav.querySelectorAll(".sidebar-menu-link").forEach((link) => {
      observer.observe(link);
    });

    nav.addEventListener("scroll", updatePosition);
    window.addEventListener("resize", updatePosition);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      nav.removeEventListener("scroll", updatePosition);
      window.removeEventListener("resize", updatePosition);
    };
  }, [location.pathname, kick, paint]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // ========================================
  // LOGOUT
  // ========================================

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Gagal logout:", error);
    }
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <aside className="sidebar-shell">
      {/* BRAND */}
      <div className="sidebar-brand">
        <div className="sidebar-logo">
          <img
            src="/images/invoicepro-logo.png"
            alt="InvoicePro"
          />
        </div>

        <div className="sidebar-brand-info">
          <h1>
            InvoicePro<span>.</span>
          </h1>
          <p>Workspace</p>
        </div>
      </div>

      <div className="sidebar-divider" />

      {/* NAVIGATION */}
      <nav ref={navRef} className="sidebar-navigation">
        {/* COMET WAKE TRAIL SAAT MELUNCUR */}
        <div
          ref={trailRef}
          className="sidebar-comet-trail"
          style={{ opacity: 0 }}
          aria-hidden="true"
        />

        {/* ANIMATED CIRCUIT BORDER FRAME */}
        <div
          ref={frameRef}
          className="sidebar-circuit-frame"
          style={{ opacity: visible ? 1 : 0 }}
          aria-hidden="true"
        >
          <span className="sidebar-circuit-spinner" />
          <span className="sidebar-circuit-core" />
        </div>

        <MenuSection title={t("mainMenu")} items={mainMenu} />

        <MenuSection
          title={t("management")}
          items={managementMenu}
          className="sidebar-management"
        />
      </nav>

      {/* FOOTER */}
      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-theme-button"
          onClick={toggleMode}
          aria-label={t("switchMode", {
            mode: mode === "dark" ? "Light" : "Dark",
          })}
        >
          {mode === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          <span>{mode === "dark" ? t("lightMode") : t("darkMode")}</span>
        </button>

        <div className="sidebar-profile">
          <div className="sidebar-avatar">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="sidebar-profile-info">
            <p title={user?.name || "User"}>{user?.name || "User"}</p>
            <span title={user?.email || "user@email.com"}>
              {user?.email || "user@email.com"}
            </span>
          </div>

          <button
            type="button"
            className="sidebar-logout"
            onClick={handleLogout}
            title={t("logout")}
            aria-label={t("logout")}
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}