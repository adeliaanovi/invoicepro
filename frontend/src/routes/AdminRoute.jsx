import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AdminRoute({ children }) {
    const { user, token, loading } = useAuth();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <p className="text-slate-500">Memuat Admin Panel...</p>
            </div>
        );
    }

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    const role = String(user?.role || "").toLowerCase();

    if (role !== "admin") {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
}