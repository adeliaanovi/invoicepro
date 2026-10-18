import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import api, { GOOGLE_REDIRECT_URL } from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Login() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const errorFromUrl = searchParams.get("error");
        if (errorFromUrl) {
            setError(decodeURIComponent(errorFromUrl));
        }
    }, [searchParams]);

    const handleGoogleLogin = () => {
        window.location.href = GOOGLE_REDIRECT_URL;
    };

    const handleLogin = async (e) => {
        e.preventDefault();

        setLoading(true);
        setError("");

        try {
            const response = await api.post("/login", {
                email: email.trim(),
                password,
            });

            console.log(
                "LOGIN RESPONSE:",
                response.status,
                response.data
            );

            let data = response.data;

            // Menangani respons jika berbentuk string
            if (typeof data === "string") {
                const cleanedData = data
                    .replace(/^```(?:json|php)?\s*/i, "")
                    .replace(/\s*```$/, "")
                    .trim();

                data = JSON.parse(cleanedData);
            }

            const user = data?.user;
            const token = data?.token;

            if (!user || !token) {
                console.error(
                    "LOGIN RESPONSE TIDAK LENGKAP:",
                    data
                );

                throw new Error(
                    "Data user atau token tidak ditemukan."
                );
            }

            // Simpan user dan token
            login(user, token);

            console.log("LOGIN BERHASIL:", {
                user,
                tokenSaved:
                    localStorage.getItem("token") === token,
            });

            // Redirect berdasarkan role
            if (user.role?.toLowerCase() === "admin") {
                navigate("/admin", { replace: true });
            } else {
                navigate("/dashboard", { replace: true });
            }

        } catch (error) {
            console.error("LOGIN ERROR:", {
                status: error.response?.status,
                data: error.response?.data,
                message: error.message,
                stack: error.stack,
            });

            setError(
                error.response?.data?.message ||
                error.message ||
                "Login gagal. Silakan coba kembali."
            );

        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#FBFAF6] px-5 py-8 text-[#14181F]">

            {/* Header */}
            <header className="mx-auto flex w-full max-w-6xl items-center justify-between">

                <Link
                    to="/"
                    className="text-xl font-bold tracking-tight text-[#17335E]"
                >
                    InvoicePro.
                </Link>

                <Link
                    to="/register"
                    className="text-sm font-medium text-slate-500 transition hover:text-[#17335E]"
                >
                    Create account
                </Link>

            </header>

            {/* Main */}
            <main className="flex min-h-[calc(100vh-120px)] items-center justify-center">

                <div className="w-full max-w-sm">

                    {/* Heading */}
                    <div className="mb-8">

                        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#17335E]">
                            Welcome back
                        </p>

                        <h1 className="text-3xl font-semibold tracking-tight">
                            Sign in
                        </h1>

                        <p className="mt-3 text-sm leading-6 text-slate-500">
                            Sign in to access your InvoicePro workspace.
                        </p>

                    </div>

                    {/* Error */}
                    {error && (
                        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                            {error}
                        </div>
                    )}

                    {/* Form */}
                    <form
                        onSubmit={handleLogin}
                        className="space-y-5"
                    >

                        {/* Email */}
                        <div>

                            <label
                                htmlFor="email"
                                className="mb-2 block text-sm font-medium"
                            >
                                Email
                            </label>

                            <input
                                id="email"
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) =>
                                    setEmail(e.target.value)
                                }
                                autoComplete="email"
                                required
                                disabled={loading}
                                className="w-full rounded-lg border border-[#D8D4C9] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#17335E] focus:ring-2 focus:ring-[#17335E]/10 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />

                        </div>

                        {/* Password */}
                        <div>

                            <label
                                htmlFor="password"
                                className="mb-2 block text-sm font-medium"
                            >
                                Password
                            </label>

                            <input
                                id="password"
                                type="password"
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) =>
                                    setPassword(e.target.value)
                                }
                                autoComplete="current-password"
                                required
                                disabled={loading}
                                className="w-full rounded-lg border border-[#D8D4C9] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#17335E] focus:ring-2 focus:ring-[#17335E]/10 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />

                        </div>

                        {/* Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg bg-[#17335E] py-3 text-sm font-semibold text-white transition hover:bg-[#102746] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading
                                ? "Signing in..."
                                : "Sign in"}
                        </button>

                    </form>

                    {/* Divider */}
                    <div className="relative my-6">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-[#E4E0D6]" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-[#FBFAF6] px-3 font-medium text-slate-400">
                                Or continue with
                            </span>
                        </div>
                    </div>

                    {/* Google Sign In Button */}
                    <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-3 rounded-lg border border-[#D8D4C9] bg-white py-3 text-sm font-semibold text-[#14181F] transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <svg className="h-5 w-5" viewBox="0 0 24 24">
                            <path
                                fill="#4285F4"
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            />
                            <path
                                fill="#34A853"
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            />
                            <path
                                fill="#FBBC05"
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                            />
                            <path
                                fill="#EA4335"
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                            />
                        </svg>
                        Sign in with Google
                    </button>

                    {/* Register */}
                    <div className="mt-8 border-t border-[#E4E0D6] pt-6">

                        <p className="text-center text-sm text-slate-500">

                            Don't have an account?{" "}

                            <Link
                                to="/register"
                                className="font-semibold text-[#17335E] hover:underline"
                            >
                                Create one
                            </Link>

                        </p>

                    </div>

                </div>

            </main>

        </div>
    );
}
