import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext.jsx";

export default function MainLayout() {
  const { user } = useAuth();
  const { mode, layout } = useTheme();

  return (
    <div
      data-layout={layout}
      className="app-page min-h-screen"
      style={{
        background: "var(--app-bg)",
        color: "var(--app-text)",
      }}
    >
      <Sidebar user={user} />

      <main
        className="min-h-screen transition-colors duration-200"
        style={{
          // ikut lebar sidebar (--sb-width di index.css)
          paddingLeft: "calc(var(--sb-width, 184px) + var(--sb-offset, 12px))",
          background: "var(--app-bg)",
          color: "var(--app-text)",
        }}
        data-theme-mode={mode}
      >
        <div className="min-w-0 overflow-x-hidden px-6 py-7 lg:px-9 lg:py-9">
          <Outlet />
        </div>
      </main>
    </div>
  );
}