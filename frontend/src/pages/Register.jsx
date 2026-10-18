import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api, { GOOGLE_REDIRECT_URL } from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Register() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [passwordConfirmation, setPasswordConfirmation] = useState("");

    const [error, setError] = useState("");
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);

    const handleGoogleSignup = () => {
        window.location.href = GOOGLE_REDIRECT_URL;
    };

    const handleRegister = async (e) => {
        console.log("REGISTER HANDLER TERPANGGIL");
        e.preventDefault();

        setLoading(true);
        setError("");
        setErrors({});

        try {
            const response = await api.post("/register", {
                name,
                email,
                password,
                password_confirmation: passwordConfirmation,
            });

            const { user, token } = response.data;

            if (!token) {
                throw new Error("Token tidak ditemukan");
            }

            login(user, token);

            navigate("/dashboard");
        } catch (error) {
            const responseData = error.response?.data;
            console.log("REGISTER ERROR DETAIL:", error.response?.data);

            if (responseData?.errors) {
                setErrors(responseData.errors);
            }

            setError(
                responseData?.message ||
                "Registrasi gagal. Silakan periksa kembali data kamu."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#FBFAF6] text-[#14181F]">

            <div className="grid min-h-screen lg:grid-cols-2">

                {/* =================================================
                    LEFT SIDE
                ================================================= */}

                <div className="relative hidden overflow-hidden bg-[#17335E] lg:flex">

                    <div className="absolute inset-0 opacity-10">
                        <div
                            className="absolute -left-32 -top-32 h-96 w-96 rounded-full border border-white"
                        />

                        <div
                            className="absolute -bottom-40 -right-40 h-[32rem] w-[32rem] rounded-full border border-white"
                        />
                    </div>

                    <div className="relative z-10 flex w-full flex-col justify-between p-12 xl:p-16">

                        {/* Logo */}

                        <Link
                            to="/"
                            className="text-xl font-bold tracking-tight text-white"
                        >
                            InvoicePro.
                        </Link>


                        {/* Main Copy */}

                        <div className="max-w-lg">

                            <p className="mb-5 text-sm font-medium uppercase tracking-[0.18em] text-white/60">
                                Invoice management
                            </p>

                            <h1 className="max-w-xl text-5xl font-semibold leading-[1.05] tracking-tight text-white xl:text-6xl">
                                Your invoices,
                                <br />
                                your way.
                            </h1>

                            <p className="mt-7 max-w-md text-base leading-7 text-white/70">
                                Create, customize, and manage every invoice
                                from one workspace.
                            </p>


                            {/* Small Invoice Preview */}

                            <div className="mt-12 max-w-sm rotate-[-2deg] rounded-xl bg-[#FBFAF6] p-5 shadow-2xl transition duration-500 hover:rotate-0">

                                <div className="flex items-start justify-between">

                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-widest text-[#17335E]">
                                            Invoice.
                                        </p>

                                        <p className="mt-2 text-[10px] text-slate-400">
                                            INV-0001
                                        </p>
                                    </div>

                                    <span className="rounded-full bg-[#E8F2EE] px-3 py-1 text-[10px] font-semibold text-[#0E7C66]">
                                        Paid
                                    </span>

                                </div>


                                <div className="my-5 border-t border-[#E4E0D6]" />


                                <div className="space-y-3">

                                    <div className="flex justify-between text-xs">
                                        <span className="text-slate-500">
                                            Design Service
                                        </span>

                                        <span className="font-medium text-[#14181F]">
                                            $850.00
                                        </span>
                                    </div>

                                    <div className="flex justify-between text-xs">
                                        <span className="text-slate-500">
                                            Development
                                        </span>

                                        <span className="font-medium text-[#14181F]">
                                            $1,250.00
                                        </span>
                                    </div>

                                </div>


                                <div className="my-5 border-t border-[#E4E0D6]" />


                                <div className="flex items-end justify-between">

                                    <span className="text-xs text-slate-400">
                                        Total
                                    </span>

                                    <span className="text-xl font-semibold text-[#17335E]">
                                        $2,100.00
                                    </span>

                                </div>

                            </div>

                        </div>


                        {/* Footer */}

                        <p className="text-xs text-white/40">
                            Simple invoicing for freelancers and small teams.
                        </p>

                    </div>

                </div>


                {/* =================================================
                    RIGHT SIDE
                ================================================= */}

                <div className="flex items-center justify-center px-6 py-10 sm:px-10 lg:px-16">

                    <div className="w-full max-w-md">

                        {/* Mobile Logo */}

                        <div className="mb-10 lg:hidden">

                            <Link
                                to="/"
                                className="text-xl font-bold tracking-tight text-[#17335E]"
                            >
                                InvoicePro.
                            </Link>

                        </div>


                        {/* Heading */}

                        <div className="mb-8">

                            <p className="mb-3 text-sm font-medium uppercase tracking-[0.16em] text-[#17335E]">
                                Get started
                            </p>

                            <h2 className="text-3xl font-semibold tracking-tight text-[#14181F] sm:text-4xl">
                                Create your account.
                            </h2>

                            <p className="mt-3 text-sm leading-6 text-slate-500">
                                Set up your InvoicePro workspace in a few
                                steps.
                            </p>

                        </div>


                        {/* General Error */}

                        {error && !Object.keys(errors).length && (
                            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                                {error}
                            </div>
                        )}


                        {/* Form */}

                        <form
                            onSubmit={handleRegister}
                            className="space-y-5"
                        >

                            {/* Name */}

                            <div>

                                <label
                                    htmlFor="name"
                                    className="mb-2 block text-sm font-medium text-[#14181F]"
                                >
                                    Name
                                </label>

                                <input
                                    id="name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Your name"
                                    autoComplete="name"
                                    disabled={loading}
                                    className={`w-full rounded-lg border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#17335E] focus:ring-2 focus:ring-[#17335E]/10 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                                        errors.name
                                            ? "border-red-300"
                                            : "border-[#D8D4C9]"
                                    }`}
                                />

                                {errors.name && (
                                    <p className="mt-2 text-xs text-red-500">
                                        {errors.name[0]}
                                    </p>
                                )}

                            </div>


                            {/* Email */}

                            <div>

                                <label
                                    htmlFor="email"
                                    className="mb-2 block text-sm font-medium text-[#14181F]"
                                >
                                    Email
                                </label>

                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    disabled={loading}
                                    className={`w-full rounded-lg border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#17335E] focus:ring-2 focus:ring-[#17335E]/10 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                                        errors.email
                                            ? "border-red-300"
                                            : "border-[#D8D4C9]"
                                    }`}
                                />

                                {errors.email && (
                                    <p className="mt-2 text-xs text-red-500">
                                        {errors.email[0]}
                                    </p>
                                )}

                            </div>


                            {/* Password */}

                            <div>

                                <label
                                    htmlFor="password"
                                    className="mb-2 block text-sm font-medium text-[#14181F]"
                                >
                                    Password
                                </label>

                                <input
                                    id="password"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Minimum 8 characters"
                                    autoComplete="new-password"
                                    disabled={loading}
                                    className={`w-full rounded-lg border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#17335E] focus:ring-2 focus:ring-[#17335E]/10 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                                        errors.password
                                            ? "border-red-300"
                                            : "border-[#D8D4C9]"
                                    }`}
                                />

                                {errors.password && (
                                    <p className="mt-2 text-xs text-red-500">
                                        {errors.password[0]}
                                    </p>
                                )}

                            </div>


                            {/* Confirm Password */}

                            <div>

                                <label
                                    htmlFor="password_confirmation"
                                    className="mb-2 block text-sm font-medium text-[#14181F]"
                                >
                                    Confirm password
                                </label>

                                <input
                                    id="password_confirmation"
                                    type="password"
                                    value={passwordConfirmation}
                                    onChange={(e) =>
                                        setPasswordConfirmation(e.target.value)
                                    }
                                    placeholder="Repeat your password"
                                    autoComplete="new-password"
                                    disabled={loading}
                                    className={`w-full rounded-lg border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#17335E] focus:ring-2 focus:ring-[#17335E]/10 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                                        errors.password
                                            ? "border-red-300"
                                            : "border-[#D8D4C9]"
                                    }`}
                                />

                                {errors.password && (
                                    <p className="mt-2 text-xs text-red-500">
                                        {errors.password[0]}
                                    </p>
                                )}

                            </div>


                            {/* Terms */}

                            <div className="flex items-start gap-3 pt-1">

                                <input
                                    id="terms"
                                    type="checkbox"
                                    required
                                    disabled={loading}
                                    className="mt-0.5 h-4 w-4 rounded border-[#D8D4C9] text-[#17335E] focus:ring-[#17335E]"
                                />

                                <label
                                    htmlFor="terms"
                                    className="text-xs leading-5 text-slate-500"
                                >
                                    I agree to the terms and conditions.
                                </label>

                            </div>


                            {/* Submit */}

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-lg bg-[#17335E] py-3.5 text-sm font-semibold text-white transition hover:bg-[#102746] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading
                                    ? "Creating account..."
                                    : "Create account"}
                            </button>

                        </form>


                        {/* Divider */}
                        <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-[#E4E0D6]" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="bg-[#FBFAF6] px-3 font-medium text-slate-400">
                                    Or sign up with
                                </span>
                            </div>
                        </div>

                        {/* Google Sign Up Button */}
                        <button
                            type="button"
                            onClick={handleGoogleSignup}
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-3 rounded-lg border border-[#D8D4C9] bg-white py-3.5 text-sm font-semibold text-[#14181F] transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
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
                            Sign up with Google
                        </button>


                        {/* Login */}

                        <div className="mt-8 border-t border-[#E4E0D6] pt-6 text-center">

                            <p className="text-sm text-slate-500">

                                Already have an account?{" "}

                                <Link
                                    to="/login"
                                    className="font-semibold text-[#17335E] transition hover:underline"
                                >
                                    Log in
                                </Link>

                            </p>

                        </div>

                    </div>

                </div>

            </div>

        </div>
    );
}

