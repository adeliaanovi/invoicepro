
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
            className="app-page min-h-screen transition-colors duration-200"
            style={{
                background: "var(--app-bg)",
                color: "var(--app-text)",
            }}
        >
            <Sidebar user={user} />

            {/* Area konten utama, tetap memberi ruang untuk sidebar */}
            <main
                className="min-h-screen pl-[272px] transition-all duration-200"
                style={{
                    background: "var(--app-bg)",
                    color: "var(--app-text)",
                }}
                data-theme-mode={mode}
            >
                <div
                    className="
                        min-w-0
                        overflow-x-hidden
                        px-6
                        py-8
                        lg:px-10
                        lg:py-10
                    "
                >
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
