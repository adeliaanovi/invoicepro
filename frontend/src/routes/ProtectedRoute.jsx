
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
    const { token, loading } = useAuth();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#FBFAF6]">
                <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
                    <p className="text-sm font-medium text-slate-500">
                        Loading...
                    </p>
                </div>
            </div>
        );
    }

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    return children;
}