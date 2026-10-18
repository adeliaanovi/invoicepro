import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function GoogleCallback() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { login } = useAuth();
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        const error = searchParams.get("error");
        if (error) {
            setErrorMessage(decodeURIComponent(error));
            return;
        }

        const token = searchParams.get("token");
        const userParam = searchParams.get("user");

        if (!token || !userParam) {
            setErrorMessage("Token atau data user tidak ditemukan dari Google.");
            return;
        }

        try {
            const user = JSON.parse(decodeURIComponent(userParam));
            login(user, token);

            if (user?.role?.toLowerCase() === "admin") {
                navigate("/admin", { replace: true });
            } else {
                navigate("/dashboard", { replace: true });
            }
        } catch (err) {
            console.error("Gagal memproses data Google callback:", err);
            setErrorMessage("Format data pengguna tidak valid.");
        }
    }, [searchParams, login, navigate]);

    if (errorMessage) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#FBFAF6] px-4">
                <div className="w-full max-w-md rounded-2xl border border-[#D8D4C9] bg-white p-8 text-center shadow-sm">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-bold text-[#14181F]">Autentikasi Gagal</h2>
                    <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
                    <Link
                        to="/login"
                        className="mt-6 inline-block w-full rounded-lg bg-[#17335E] py-3 text-sm font-semibold text-white transition hover:bg-[#102746]"
                    >
                        Kembali ke Halaman Login
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#FBFAF6] px-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#D8D4C9] bg-white p-8 text-center shadow-sm">
                <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#17335E]/20 border-t-[#17335E]"></div>
                <h2 className="text-lg font-semibold text-[#14181F]">Menghubungkan Akun Google...</h2>
                <p className="mt-2 text-xs text-slate-500">Mohon tunggu sebentar, kami sedang menyiapkan sesi Anda.</p>
            </div>
        </div>
    );
}
