import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import api, { GOOGLE_REDIRECT_URL } from "../api/axios";
import { useAuth } from "../context/AuthContext";

/* =========================================================
   INVOICEPRO — LOGIN

   Selaras dengan Landing Page & Dashboard.
   Di desktop (>= 1024px) seluruh ukuran memakai satuan em dan
   ukuran dasarnya mengikuti TINGGI layar, jadi halaman selalu
   muat dalam satu layar tanpa perlu scroll.
========================================================= */

/* =========================================================
   LOGO (sama dengan landing page)
========================================================= */

function Mark() {
    return (
        <Link to="/" className="lg-mark" aria-label="InvoicePro home">
            <span className="lg-mark-box">
                <svg
                    viewBox="0 0 64 64"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                >
                    <path d="M14 6H39L54 21V58H14V6Z" fill="#FFFFFF" />
                    <path d="M39 6V21H54L39 6Z" fill="#DCE7F5" />
                    <rect x="21" y="28" width="26" height="4" rx="2" fill="#1B3765" />
                    <rect x="21" y="38" width="26" height="4" rx="2" fill="#1B3765" />
                    <rect x="21" y="48" width="16" height="4" rx="2" fill="#1B3765" />
                </svg>
            </span>
            <span className="lg-mark-text">InvoicePro</span>
        </Link>
    );
}

/* =========================================================
   INVOICE YANG DICETAK (dekorasi, animasi murni CSS)
========================================================= */

const DOC_LINES = [
    ["Brand identity", "12 hrs", "Rp1.440.000"],
    ["Landing page design", "9 hrs", "Rp1.080.000"],
    ["Revisions", "3 hrs", "Rp360.000"],
];

function PrintingInvoice() {
    return (
        <div className="lg-printer">
            {/* Slot printer */}
            <div className="lg-slot" aria-hidden="true">
                <span className="lg-led" />
            </div>

            <div className="lg-paper">
                <div className="lg-feed">
                    <div
                        className="lg-doc"
                        role="img"
                        aria-label="Sample invoice being printed and marked as paid"
                    >
                        {/* Kop */}
                        <div className="lg-doc-top">
                            <div>
                                <div className="lg-doc-title">Invoice</div>
                                <div className="lg-doc-meta">INV-0248 · issued 18 Sep</div>
                            </div>

                            <div className="lg-chips">
                                <span className="lg-chip lg-chip-a lg-swap-a">
                                    <i />
                                    Awaiting payment
                                </span>
                                <span className="lg-chip lg-chip-b lg-swap-b">
                                    <i />
                                    Paid
                                </span>
                            </div>
                        </div>

                        {/* Billed to / Due */}
                        <div className="lg-doc-info">
                            <div>
                                <div className="lg-k">Billed to</div>
                                <div className="lg-v">Northlight Studio</div>
                                <div className="lg-s">
                                    14 Jalan Tunjungan, Surabaya 60275
                                </div>
                            </div>

                            <div>
                                <div className="lg-k">Due</div>
                                <div className="lg-v">26 Sep 2026</div>
                                <div className="lg-s lg-stack">
                                    <span className="lg-swap-a lg-amber">Payment due soon</span>
                                    <span className="lg-swap-b lg-green">Paid in full</span>
                                </div>
                            </div>
                        </div>

                        {/* Tabel item */}
                        <div className="lg-table">
                            <div className="lg-row lg-row-head">
                                <span>Description</span>
                                <span>Hours</span>
                                <span>Amount</span>
                            </div>

                            {DOC_LINES.map(([name, hours, amount]) => (
                                <div className="lg-row" key={name}>
                                    <span>{name}</span>
                                    <span className="lg-muted">{hours}</span>
                                    <span className="lg-amount">{amount}</span>
                                </div>
                            ))}
                        </div>

                        {/* Total + cap */}
                        <div className="lg-total">
                            <span className="lg-total-label">Total due</span>

                            <span className="lg-total-mid" aria-hidden="true">
                                <span className="lg-stamp">PAID</span>
                            </span>

                            <span className="lg-total-amt">Rp2.880.000</span>
                        </div>

                        <div className="lg-doc-foot">Thank you for your business.</div>
                    </div>
                </div>

                {/* Garis kepala printer */}
                <div className="lg-head-line" aria-hidden="true" />
            </div>
        </div>
    );
}

/* =========================================================
   IKON
========================================================= */

const iconProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.5",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
};

const MailIcon = () => (
    <svg {...iconProps}>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="m4 8 8 5.5L20 8" />
    </svg>
);

const LockIcon = () => (
    <svg {...iconProps}>
        <rect x="4.5" y="10.5" width="15" height="10" rx="3" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
);

const EyeIcon = ({ off }) => (
    <svg {...iconProps}>
        <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
        {off && <path d="m4 4 16 16" />}
    </svg>
);

/* =========================================================
   HALAMAN LOGIN
========================================================= */

export default function Login() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    // Hanya untuk tampilan: tampilkan / sembunyikan password
    const [showPassword, setShowPassword] = useState(false);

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
        <div className="lg-page">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap');

                /* ---------- Dasar & skala ---------- */
                .lg-page {
                    position: relative;
                    min-height: 100vh;
                    overflow: hidden;
                    background: #FBFAF6;
                    color: #14181F;
                    font-family: "Plus Jakarta Sans", sans-serif;
                    font-size: 16px;
                }
                .lg-page *, .lg-page *::before, .lg-page *::after { box-sizing: border-box; }

                /* Desktop: ukuran dasar mengikuti tinggi layar agar selalu muat */
                @media (min-width: 1024px) {
                    .lg-page { font-size: clamp(11px, 1.95vh, 16px); }
                }

                .lg-page a:focus-visible,
                .lg-page button:focus-visible {
                    outline: 2px solid #FF7055;
                    outline-offset: 3px;
                }

                .lg-display { font-family: "DM Sans", sans-serif; }

                /* ---------- Latar ---------- */
                .lg-shape { position: absolute; pointer-events: none; border-radius: 9999px; }
                .lg-shape-one { width: 26em; height: 26em; right: -11em; top: 5em; background: rgba(23, 51, 94, 0.045); }
                .lg-shape-two { width: 17em; height: 17em; left: -9em; bottom: -6em; background: rgba(255, 112, 85, 0.05); }

                /* ---------- Kerangka ---------- */
                .lg-shell {
                    position: relative;
                    display: flex;
                    flex-direction: column;
                    min-height: 100vh;
                    max-width: min(1200px, 80em);
                    margin: 0 auto;
                    padding: 0 20px;
                }
                @media (min-width: 1024px) { .lg-shell { padding: 0 32px; } }

                .lg-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    height: 4.4em;
                    flex-shrink: 0;
                }

                .lg-main {
                    flex: 1;
                    display: grid;
                    grid-template-columns: minmax(0, 1fr);
                    align-items: center;
                    gap: 3em;
                    padding: 1.5em 0 3em;
                }
                @media (min-width: 1024px) {
                    .lg-main {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                        gap: 4em;
                        padding: 0.5em 0 2em;
                        align-content: center;
                        align-items: stretch;
                    }
                }

                .lg-left { order: 2; }
                .lg-right { order: 1; display: flex; }
                @media (min-width: 1024px) {
                    .lg-left { order: 1; }
                    .lg-right { order: 2; }
                }

                /* ---------- Logo & tautan atas ---------- */
                .lg-mark {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.65em;
                    color: #14181F;
                    text-decoration: none;
                    border-radius: 0.8em;
                }
                .lg-mark-box {
                    display: flex;
                    width: 2.5em;
                    height: 2.5em;
                    align-items: center;
                    justify-content: center;
                    border-radius: 0.75em;
                    background: #1B3765;
                }
                .lg-mark-box svg { width: 1.55em; height: 1.55em; }
                .lg-mark-text { font-size: 1.06em; font-weight: 600; letter-spacing: -0.02em; }

                .lg-top-link {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    padding: 0.7em 1.4em;
                    border: 1px solid #D8D3C7;
                    border-radius: 9999px;
                    background: rgba(255,255,255,0.4);
                    color: #14181F;
                    font-size: 0.82em;
                    font-weight: 500;
                    text-decoration: none;
                    transition: transform .3s, border-color .3s, background .3s, color .3s;
                }
                .lg-top-link:hover {
                    transform: translateY(-2px);
                    border-color: #17335E;
                    background: #fff;
                    color: #17335E;
                }

                /* ---------- Kiri: teks ---------- */
                .lg-eyebrow {
                    display: flex;
                    align-items: center;
                    gap: 0.7em;
                    font-size: 0.7em;
                    font-weight: 600;
                    letter-spacing: 0.16em;
                    text-transform: uppercase;
                    color: #8A8578;
                }
                .lg-dot { width: 0.6em; height: 0.6em; border-radius: 50%; background: #FF7055; flex-shrink: 0; }
                .lg-eyebrow .lg-dot { width: 0.85em; height: 0.85em; }

                .lg-h1 {
                    margin: 0.9em 0 0;
                    font-family: "DM Sans", sans-serif;
                    font-weight: 400;
                    font-size: 2.7em;
                    line-height: 1.04;
                    letter-spacing: -0.03em;
                }
                @media (min-width: 1024px) { .lg-h1 { font-size: 3.4em; } }

                .lg-h1-line { position: relative; display: inline-block; }
                .lg-h1-line::after {
                    content: "";
                    position: absolute;
                    left: 0;
                    bottom: -0.1em;
                    width: 100%;
                    height: 0.06em;
                    min-height: 2px;
                    border-radius: 9999px;
                    background: #FF7055;
                }

                .lg-lead {
                    margin: 1.2em 0 0;
                    max-width: 44ch;
                    font-size: 0.94em;
                    line-height: 1.7;
                    color: #5C6270;
                }

                /* ---------- Kiri: printer + invoice ---------- */
                .lg-printer { position: relative; width: 100%; max-width: 100%; margin-top: 1.8em; }

                .lg-slot {
                    position: relative;
                    z-index: 2;
                    height: 0.85em;
                    border-radius: 9999px;
                    background: linear-gradient(#1F4079, #17335E);
                    box-shadow: 0 0.4em 0.9em -0.4em rgba(23,51,94,0.55), inset 0 -2px 3px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.2);
                }
                .lg-slot::before {
                    content: "";
                    position: absolute;
                    left: 1.1em;
                    right: 2.6em;
                    top: 50%;
                    height: 0.24em;
                    transform: translateY(-50%);
                    border-radius: 9999px;
                    background: #0A1A33;
                    box-shadow: inset 0 1px 1px rgba(0,0,0,0.6);
                }
                .lg-led {
                    position: absolute;
                    right: 1em;
                    top: 50%;
                    width: 0.42em;
                    height: 0.42em;
                    margin-top: -0.21em;
                    border-radius: 50%;
                    background: #FF7055;
                    box-shadow: 0 0 0.6em 0.15em rgba(255,112,85,0.6);
                }

                .lg-paper {
                    position: relative;
                    z-index: 1;
                    margin: -0.25em 1em 0;
                    filter: drop-shadow(0 1.3em 1.6em rgba(20,24,31,0.12));
                }

                .lg-doc {
                    position: relative;
                    font-size: 0.8em;
                    padding: 2em 1.7em 1.1em;
                    border: 1px solid #E4E0D6;
                    border-radius: 1.2em;
                    background: #fff;
                }

                .lg-doc-top {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 1em;
                    padding-bottom: 1.1em;
                    border-bottom: 1px solid #E8E4DA;
                }
                .lg-doc-title { font-family: "DM Sans", sans-serif; font-size: 2em; line-height: 1; }
                .lg-doc-meta { margin-top: 0.55em; font-size: 0.85em; color: #8A8578; font-variant-numeric: tabular-nums; }

                .lg-chips, .lg-stack { display: grid; }
                .lg-chips > *, .lg-stack > * { grid-area: 1 / 1; }

                .lg-chip {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.5em;
                    align-self: start;
                    justify-self: end;
                    padding: 0.4em 1em;
                    border: 1px solid;
                    border-radius: 9999px;
                    font-size: 0.82em;
                    font-weight: 500;
                    white-space: nowrap;
                }
                .lg-chip i { width: 0.55em; height: 0.55em; border-radius: 50%; background: currentColor; }
                .lg-chip-a { color: #C9852A; background: #F8EFDF; border-color: #EBD9B8; }
                .lg-chip-b { color: #0E7C66; background: #E4F3EE; border-color: #BFE0D6; }

                .lg-doc-info {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 1.5em;
                    padding: 1.1em 0;
                    border-bottom: 1px solid #E8E4DA;
                }
                .lg-k { font-size: 0.8em; color: #8A8578; }
                .lg-v { margin-top: 0.4em; font-weight: 500; }
                .lg-s { margin-top: 0.3em; font-size: 0.85em; line-height: 1.5; color: #6A707C; }
                .lg-amber { color: #C9852A; }
                .lg-green { color: #0E7C66; }

                .lg-row {
                    display: grid;
                    grid-template-columns: 1fr 3.8em 7.6em;
                    gap: 1em;
                    align-items: baseline;
                    padding: 0.75em 0;
                    border-bottom: 1px solid #F0ECE4;
                    font-size: 0.95em;
                }
                .lg-row-head {
                    padding: 0.95em 0 0.55em;
                    border-bottom: 1px solid #F0ECE4;
                    font-size: 0.75em;
                    color: #8A8578;
                }
                .lg-row > :last-child { text-align: right; }
                .lg-muted { color: #8A8578; font-variant-numeric: tabular-nums; }
                .lg-amount { font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }

                .lg-total {
                    display: flex;
                    align-items: center;
                    gap: 0.8em;
                    padding-top: 1.15em;
                }
                .lg-total-label { font-size: 0.9em; color: #6A707C; white-space: nowrap; }
                .lg-total-mid { flex: 1; display: flex; justify-content: center; }
                .lg-total-amt {
                    font-family: "DM Sans", sans-serif;
                    font-size: 2em;
                    line-height: 1;
                    font-variant-numeric: tabular-nums;
                    white-space: nowrap;
                }

                .lg-stamp {
                    display: inline-block;
                    padding: 0.2em 0.6em 0.2em 0.85em;
                    border: 1.5px solid #0E7C66;
                    border-radius: 0.45em;
                    color: #0E7C66;
                    font-family: "DM Sans", sans-serif;
                    font-size: 1.1em;
                    font-weight: 500;
                    letter-spacing: 0.24em;
                    transform: rotate(-8deg);
                }

                .lg-doc-foot {
                    margin-top: 1.1em;
                    padding-top: 0.9em;
                    border-top: 1px solid #E8E4DA;
                    text-align: center;
                    font-size: 0.72em;
                    color: #8A8578;
                }

                .lg-head-line {
                    position: absolute;
                    left: -0.4em;
                    right: -0.4em;
                    top: 0;
                    height: 2px;
                    border-radius: 9999px;
                    background: #FF7055;
                    box-shadow: 0 0 0.8em 0.2em rgba(255,112,85,0.45);
                    opacity: 0;
                    pointer-events: none;
                }

                /* Keadaan akhir (dipakai juga jika animasi dimatikan) */
                .lg-swap-a { opacity: 0; }
                .lg-swap-b { opacity: 1; }

                /* ---------- Kanan: form ---------- */
                .lg-card {
                    width: 100%;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    gap: 1.6em;
                    padding: 2.3em 2.4em 1.9em;
                    border: 1px solid #E4E0D6;
                    border-radius: 1.25em;
                    background: #fff;
                    box-shadow: 0 25px 70px rgba(20,24,31,0.08), 0 5px 20px rgba(20,24,31,0.04);
                }
                @media (max-width: 1023px) {
                    .lg-card { margin: 0 auto; max-width: 34em; }
                    .lg-left { width: 100%; max-width: 34em; margin: 0 auto; }
                }
                @media (max-width: 480px) { .lg-card { padding: 1.7em 1.4em 1.5em; } }

                .lg-head { margin-bottom: 0; }
                .lg-welcome { display: flex; align-items: center; gap: 0.6em; font-size: 0.82em; color: #8A8578; }
                .lg-title {
                    margin: 0.4em 0 0;
                    font-family: "DM Sans", sans-serif;
                    font-weight: 400;
                    font-size: 2.8em;
                    line-height: 1;
                    letter-spacing: -0.035em;
                }
                .lg-sub { margin: 0.8em 0 0; font-size: 0.875em; line-height: 1.6; color: #5C6270; }

                .lg-error {
                    display: flex;
                    align-items: flex-start;
                    gap: 0.7em;
                    margin-bottom: 1.2em;
                    padding: 0.8em 1em;
                    border: 1px solid #FECACA;
                    border-radius: 0.8em;
                    background: #FEF2F2;
                    color: #DC2626;
                    font-size: 0.85em;
                    line-height: 1.5;
                }
                .lg-error svg { width: 1.2em; height: 1.2em; margin-top: 0.1em; flex-shrink: 0; }

                .lg-form { display: grid; gap: 1.3em; }
                .lg-label { display: block; margin-bottom: 0.1em; font-size: 0.78em; font-weight: 500; color: #5C6270; }

                .lg-field { position: relative; color: #8A8578; }
                .lg-field:focus-within { color: #17335E; }
                .lg-ico { position: absolute; left: 0; top: 50%; transform: translateY(-50%); display: flex; pointer-events: none; }
                .lg-ico svg { width: 1.2em; height: 1.2em; }

                .lg-input {
                    width: 100%;
                    border: 0;
                    border-bottom: 1px solid #D8D3C7;
                    background: transparent;
                    padding: 0.75em 0.5em 0.75em 2em;
                    font-family: inherit;
                    font-size: 0.95em;
                    color: #14181F;
                    outline: none;
                    transition: border-color .2s;
                }
                .lg-input-pw { padding-right: 2.4em; }
                .lg-input::placeholder { color: #A8A396; }
                .lg-input:hover { border-color: rgba(23,51,94,0.5); }
                .lg-input:disabled { opacity: 0.6; cursor: not-allowed; }

                .lg-line {
                    position: absolute;
                    left: 0;
                    bottom: 0;
                    width: 100%;
                    height: 1.5px;
                    background: #FF7055;
                    transform: scaleX(0);
                    transform-origin: left;
                    transition: transform .5s cubic-bezier(.22,1,.36,1);
                    pointer-events: none;
                }
                .lg-input:focus ~ .lg-line { transform: scaleX(1); }

                .lg-eye {
                    position: absolute;
                    right: 0;
                    top: 50%;
                    transform: translateY(-50%);
                    display: flex;
                    padding: 0.35em;
                    border: 0;
                    border-radius: 0.4em;
                    background: none;
                    color: inherit;
                    cursor: pointer;
                    transition: color .2s;
                }
                .lg-eye:hover { color: #17335E; }
                .lg-eye svg { width: 1.2em; height: 1.2em; }

                .lg-btn {
                    position: relative;
                    overflow: hidden;
                    display: flex;
                    width: 100%;
                    align-items: center;
                    justify-content: center;
                    gap: 0.8em;
                    border-radius: 9999px;
                    font-family: inherit;
                    font-size: 0.85em;
                    font-weight: 500;
                    cursor: pointer;
                    transition: transform .3s, background .3s, box-shadow .3s, border-color .3s, color .3s;
                }
                .lg-btn:disabled { cursor: not-allowed; }

                .lg-btn-primary {
                    margin-top: 0.4em;
                    padding: 1em 1.25em;
                    border: 0;
                    background: #17335E;
                    color: #fff;
                }
                .lg-btn-primary:disabled { opacity: 0.8; }
                .lg-btn-primary:not(:disabled):hover {
                    transform: translateY(-2px);
                    background: #10294C;
                    box-shadow: 0 12px 30px rgba(23,51,94,0.18);
                }
                .lg-btn-primary::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.16) 50%, transparent 65%);
                    transform: translateX(-120%);
                    pointer-events: none;
                }
                .lg-arrow {
                    display: flex;
                    width: 1.9em;
                    height: 1.9em;
                    align-items: center;
                    justify-content: center;
                    border-radius: 50%;
                    background: rgba(255,255,255,0.1);
                    transition: transform .3s;
                }
                .lg-arrow svg { width: 0.85em; height: 0.85em; }
                .lg-btn-primary:hover .lg-arrow { transform: translateX(2px); }

                .lg-btn-ghost {
                    padding: 0.85em 1.25em;
                    border: 1px solid #D8D3C7;
                    background: #fff;
                    color: #14181F;
                }
                .lg-btn-ghost:not(:disabled):hover {
                    transform: translateY(-2px);
                    border-color: #17335E;
                    color: #17335E;
                }
                .lg-btn-ghost:disabled { opacity: 0.6; }
                .lg-btn-ghost svg { width: 1.4em; height: 1.4em; }

                .lg-sweep {
                    position: absolute;
                    left: 0;
                    bottom: 0;
                    width: 25%;
                    height: 2px;
                    border-radius: 9999px;
                    background: #FF7055;
                }

                .lg-or { position: relative; margin: 1.4em 0; text-align: center; font-size: 0.75em; color: #8A8578; }
                .lg-or::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px solid #E4E0D6; }
                .lg-or span { position: relative; padding: 0 0.9em; background: #fff; }

                .lg-foot { margin: 1.4em 0 0; text-align: center; font-size: 0.82em; color: #5C6270; }
                .lg-foot a { color: #17335E; font-weight: 500; text-underline-offset: 4px; text-decoration: none; }
                .lg-foot a:hover { text-decoration: underline; }

                /* ---------- Animasi ---------- */
                @keyframes lgReveal {
                    from { opacity: 0; transform: translateY(20px); }
                    to   { opacity: 1; transform: translateY(0); }
                }
                @keyframes lgTitleLine {
                    from { width: 0; }
                    to   { width: 100%; }
                }
                @keyframes lgFloatOne {
                    0%, 100% { transform: translate(0, 0); }
                    50% { transform: translate(-15px, 12px); }
                }
                @keyframes lgFloatTwo {
                    0%, 100% { transform: translate(0, 0); }
                    50% { transform: translate(12px, -15px); }
                }

                /* Invoice tercetak, dicap, lalu diulang (14 detik) */
                @keyframes lgFeed {
                    0%   { clip-path: inset(0 0 100% 0); opacity: 1; animation-timing-function: steps(36, end); }
                    50%  { clip-path: inset(0 0 0 0); opacity: 1; }
                    90%  { clip-path: inset(0 0 0 0); opacity: 1; }
                    97%  { clip-path: inset(0 0 0 0); opacity: 0; }
                    100% { clip-path: inset(0 0 100% 0); opacity: 0; }
                }
                @keyframes lgHead {
                    0%   { top: 0; opacity: 1; animation-timing-function: steps(36, end); }
                    50%  { top: 100%; opacity: 1; }
                    51%  { top: 100%; opacity: 0; }
                    100% { top: 100%; opacity: 0; }
                }
                @keyframes lgStamp {
                    0%, 56%   { opacity: 0; transform: scale(2.4) rotate(-18deg); }
                    61%       { opacity: 1; transform: scale(0.92) rotate(-7deg); }
                    64%       { opacity: 1; transform: scale(1.04) rotate(-8deg); }
                    67%, 90%  { opacity: 1; transform: scale(1) rotate(-8deg); }
                    97%, 100% { opacity: 0; transform: scale(1) rotate(-8deg); }
                }
                @keyframes lgSwapA {
                    0%, 57%   { opacity: 1; }
                    60%, 95%  { opacity: 0; }
                    97%, 100% { opacity: 1; }
                }
                @keyframes lgSwapB {
                    0%, 57%   { opacity: 0; }
                    60%, 95%  { opacity: 1; }
                    97%, 100% { opacity: 0; }
                }
                @keyframes lgLed {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.3; }
                }
                @keyframes lgShake {
                    0%, 100% { transform: translateX(0); }
                    20% { transform: translateX(-6px); }
                    40% { transform: translateX(5px); }
                    60% { transform: translateX(-3px); }
                    80% { transform: translateX(2px); }
                }
                @keyframes lgSweep {
                    0% { transform: translateX(-100%); }
                    100% { transform: translateX(400%); }
                }

                @media (prefers-reduced-motion: no-preference) {
                    .lg-shape-one { animation: lgFloatOne 8s ease-in-out infinite; }
                    .lg-shape-two { animation: lgFloatTwo 10s ease-in-out infinite; }

                    .lg-reveal { opacity: 0; animation: lgReveal 800ms cubic-bezier(.22,1,.36,1) forwards; }
                    .lg-d1 { animation-delay: 100ms; }
                    .lg-d2 { animation-delay: 220ms; }
                    .lg-d3 { animation-delay: 340ms; }
                    .lg-d4 { animation-delay: 460ms; }

                    .lg-h1-line::after { width: 0; animation: lgTitleLine 900ms cubic-bezier(.22,1,.36,1) 900ms forwards; }

                    .lg-feed      { animation: lgFeed 14s linear infinite; }
                    .lg-head-line { animation: lgHead 14s linear infinite; }
                    .lg-stamp     { animation: lgStamp 14s linear infinite; }
                    .lg-swap-a    { animation: lgSwapA 14s linear infinite; }
                    .lg-swap-b    { animation: lgSwapB 14s linear infinite; }
                    .lg-led       { animation: lgLed 1.4s ease-in-out infinite; }
                    .lg-error     { animation: lgShake 0.45s ease-out both; }
                    .lg-sweep     { animation: lgSweep 1.1s ease-in-out infinite; }

                    .lg-btn-primary:not(:disabled):hover::after {
                        transform: translateX(120%);
                        transition: transform 0.8s ease;
                    }
                }
            `}</style>

            <div className="lg-shape lg-shape-one" aria-hidden="true" />
            <div className="lg-shape lg-shape-two" aria-hidden="true" />

            <div className="lg-shell">
                {/* Header */}
                <header className="lg-header">
                    <Mark />

                    <Link to="/register" className="lg-top-link">
                        Create account
                    </Link>
                </header>

                <main className="lg-main">
                    {/* KIRI: pesan + invoice tercetak */}
                    <section className="lg-left">
                        <div className="lg-eyebrow lg-reveal lg-d1">
                            <span className="lg-dot" />
                            InvoicePro Workspace
                        </div>

                        <h2 className="lg-h1 lg-reveal lg-d2">
                            Tagihan teratur,
                            <br />
                            <span className="lg-h1-line">arus kas lebih jelas.</span>
                        </h2>

                        <p className="lg-lead lg-reveal lg-d3">
                            Kelola invoice, pelanggan, pajak, dan status pembayaran dari satu ruang kerja yang ringkas.
                        </p>

                        <div className="lg-reveal lg-d4">
                            <PrintingInvoice />
                        </div>
                    </section>

                    {/* KANAN: form */}
                    <section className="lg-right lg-reveal lg-d2">
                        <div className="lg-card">
                            <div className="lg-head">
                                <div className="lg-welcome">
                                    <span className="lg-dot" />
                                    Welcome back
                                </div>

                                <h1 className="lg-title">Sign in</h1>

                                <p className="lg-sub">
                                    Sign in to access your InvoicePro workspace.
                                </p>
                            </div>

                            <div className="lg-card-mid">

                            {error && (
                                <div role="alert" className="lg-error">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <circle cx="12" cy="12" r="9" />
                                        <path d="M12 8v5M12 16.5v.01" />
                                    </svg>
                                    <span>{error}</span>
                                </div>
                            )}

                            <form onSubmit={handleLogin} className="lg-form">
                                <div>
                                    <label htmlFor="email" className="lg-label">
                                        Email
                                    </label>

                                    <div className="lg-field">
                                        <span className="lg-ico">
                                            <MailIcon />
                                        </span>
                                        <input
                                            id="email"
                                            type="email"
                                            placeholder="you@example.com"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            autoComplete="email"
                                            required
                                            disabled={loading}
                                            className="lg-input"
                                        />
                                        <span className="lg-line" aria-hidden="true" />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="password" className="lg-label">
                                        Password
                                    </label>

                                    <div className="lg-field">
                                        <span className="lg-ico">
                                            <LockIcon />
                                        </span>
                                        <input
                                            id="password"
                                            type={showPassword ? "text" : "password"}
                                            placeholder="Enter your password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            autoComplete="current-password"
                                            required
                                            disabled={loading}
                                            className="lg-input lg-input-pw"
                                        />
                                        <span className="lg-line" aria-hidden="true" />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((v) => !v)}
                                            aria-label={
                                                showPassword
                                                    ? "Hide password"
                                                    : "Show password"
                                            }
                                            className="lg-eye"
                                        >
                                            <EyeIcon off={showPassword} />
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="lg-btn lg-btn-primary"
                                >
                                    {loading ? "Signing in..." : "Sign in"}

                                    <span className="lg-arrow">
                                        <svg
                                            viewBox="0 0 12 12"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M2 6h7M6 3l3 3-3 3"
                                                stroke="currentColor"
                                                strokeWidth="1.3"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </span>

                                    {loading && (
                                        <span className="lg-sweep" aria-hidden="true" />
                                    )}
                                </button>
                            </form>

                            <div className="lg-or">
                                <span>Or continue with</span>
                            </div>

                            <button
                                type="button"
                                onClick={handleGoogleLogin}
                                disabled={loading}
                                className="lg-btn lg-btn-ghost"
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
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

                            </div>

                            <p className="lg-foot">
                                Don&apos;t have an account?{" "}
                                <Link to="/register">Create one</Link>
                            </p>
                        </div>
                    </section>
                </main>
            </div>
        </div>
    );
}