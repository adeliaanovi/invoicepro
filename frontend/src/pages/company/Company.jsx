import { useEffect, useRef, useState } from "react";
import {
    getCompanyProfile,
    createCompanyProfile,
    updateCompanyProfile,
    uploadCompanyLogo,
    deleteCompanyLogo,
    uploadCompanySignature,
    getCompanySignatureImage,
    deleteCompanyProfile,
} from "../../api/company";
import {
    getGoogleMailConnectUrl,
    getGoogleMailStatus,
    disconnectGoogleMail,
} from "../../api/googleMail";
import AlertModal from "../../components/ui/AlertModal";
import ConfirmModal from "../../components/ConfirmModal";
import ToastNotification from "../../components/ToastNotification";
import { Field, SelectField, TextareaField } from "../../components/ui/FormField";
const EMPTY_FORM = {
    company_name: "",
    tax_number: "",
    website: "",
    email: "",
    phone: "",
    address: "",
    logo_url: "",
    signature_url: "",
    bank_name: "",
    bank_account_name: "",
    bank_account_number: "",
    default_currency: "IDR",
    default_tax_rate: "",
    default_payment_terms: "Net 30 Days",
    invoice_footer: "",
};
const CURRENCIES = ["IDR", "USD", "SGD", "EUR", "MYR"];
export default function Company() {
    const [form, setForm] = useState(EMPTY_FORM);
    const [originalBank, setOriginalBank] = useState({});
    const [customPaymentTerms, setCustomPaymentTerms] = useState("");
    const [exists, setExists] = useState(false);
    const [hasCompanyPassword, setHasCompanyPassword] = useState(false);
    const [companyPassword, setCompanyPassword] = useState("");
    const [companyPasswordConfirmation, setCompanyPasswordConfirmation] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const [uploadingSignature, setUploadingSignature] = useState(false);
    const [pendingLogo, setPendingLogo] = useState(null);
    const [pendingSignature, setPendingSignature] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [alert, setAlert] = useState({ open: false });
    // Toast notification Company Profile
const [toast, setToast] = useState({
    open: false,
    type: "success",
    title: "",
    message: "",
    id: 0,
});

const showToast = (title, message, type = "success") => {
    setToast((prev) => ({
        open: true,
        type,
        title,
        message,
        id: prev.id + 1,
    }));
};

    const [gmailStatus, setGmailStatus] = useState({
        connected: false,
        email: null,
        connected_at: null,
    });
    const [loadingGmail, setLoadingGmail] = useState(true);
    const [connectingGmail, setConnectingGmail] = useState(false);
    const [disconnectingGmail, setDisconnectingGmail] = useState(false);
    const [confirmDisconnectGmail, setConfirmDisconnectGmail] = useState(false);

    useEffect(() => {
        let mounted = true;

        async function initGmail() {
            const params = new URLSearchParams(window.location.search);
            const isConnected = params.get("google_connected") === "true";
            const googleError = params.get("google_error");

            if (isConnected) {
                showToast(
                    "Koneksi Gmail Berhasil",
                    "Akun Gmail Anda telah berhasil dihubungkan ke InvoicePro.",
                    "success"
                );
                window.history.replaceState({}, document.title, window.location.pathname);
            } else if (googleError) {
                showToast(
                    "Gagal Menghubungkan Gmail",
                    decodeURIComponent(googleError),
                    "error"
                );
                window.history.replaceState({}, document.title, window.location.pathname);
            }

            try {
                const data = await getGoogleMailStatus();
                if (mounted) {
                    setGmailStatus({
                        connected: Boolean(data?.connected),
                        email: data?.email || null,
                        connected_at: data?.connected_at || null,
                    });
                }
            } catch (err) {
                console.error("Gagal memeriksa status koneksi Gmail:", err);
            } finally {
                if (mounted) {
                    setLoadingGmail(false);
                }
            }
        }

        initGmail();

        return () => {
            mounted = false;
        };
    }, []);

    const handleConnectGmail = async () => {
        try {
            setConnectingGmail(true);
            const data = await getGoogleMailConnectUrl();
            if (data?.url) {
                window.location.href = data.url;
            } else {
                showToast(
                    "Koneksi Gagal",
                    "URL otorisasi Google tidak tersedia. Periksa konfigurasi.",
                    "error"
                );
                setConnectingGmail(false);
            }
        } catch (err) {
            console.error("Gagal memulai otorisasi Gmail:", err);
            const msg =
                err.response?.data?.message ||
                "Gagal menghubungi server untuk otorisasi Google.";
            showToast("Koneksi Gagal", msg, "error");
            setConnectingGmail(false);
        }
    };

    const handleDisconnectGmail = async () => {
        try {
            setDisconnectingGmail(true);
            const res = await disconnectGoogleMail();
            setGmailStatus({
                connected: false,
                email: null,
                connected_at: null,
            });
            setConfirmDisconnectGmail(false);
            showToast(
                "Koneksi Gmail Diputus",
                res?.message || "Akun Gmail Anda telah berhasil diputuskan.",
                "success"
            );
        } catch (err) {
            console.error("Gagal memutuskan Gmail:", err);
            const msg =
                err.response?.data?.message ||
                "Terjadi kesalahan saat memutuskan akun Gmail.";
            setConfirmDisconnectGmail(false);
            showToast("Gagal Memutuskan Koneksi", msg, "error");
        } finally {
            setDisconnectingGmail(false);
        }
    };

const closeToast = () => {
    setToast((prev) => ({
        ...prev,
        open: false,
    }));
};
    const [logoError, setLogoError] = useState(false);
    const [signatureError, setSignatureError] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    // Password confirmation modal — muncul hanya kalau field bank diubah.
    const [passwordPrompt, setPasswordPrompt] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const pendingSubmitRef = useRef(null);


useEffect(() => {
    let active = true;
    let signatureObjectUrl = null;

    async function loadProfile() {
        try {
            const data = await getCompanyProfile();

            if (!active || !data?.company_profile) return;

            const p = data.company_profile;

            let signatureUrl = "";

            if (p.signature_url) {
                try {
                    signatureUrl = await getCompanySignatureImage();

                    if (!active) {
                        URL.revokeObjectURL(signatureUrl);
                        return;
                    }

                    signatureObjectUrl = signatureUrl;
                } catch (error) {
                    console.error(
                        "Gagal memuat gambar tanda tangan:",
                        error
                    );
                }
            }

            const next = {
                company_name: p.company_name || "",
                tax_number: p.tax_number || "",
                website: p.website || "",
                email: p.email || "",
                phone: p.phone || "",
                address: p.address || "",
                logo_url: p.logo_url || "",
                signature_url: signatureUrl,
                bank_name: p.bank_name || "",
                bank_account_name: p.bank_account_name || "",
                bank_account_number: p.bank_account_number || "",
                default_currency: p.default_currency || "IDR",
                default_tax_rate: p.default_tax_rate ?? "",
                default_payment_terms:
                    p.default_payment_terms?.startsWith("Custom")
                        ? "Custom"
                        : p.default_payment_terms || "",
                invoice_footer: p.invoice_footer || "",
            };

            setForm(next);


            if (p.default_payment_terms?.startsWith("Custom -")) {
                setCustomPaymentTerms(
                    p.default_payment_terms.replace("Custom - ", "")
                );
            }

            setOriginalBank({
                bank_name: next.bank_name,
                bank_account_name: next.bank_account_name,
                bank_account_number: next.bank_account_number,
            });

            setExists(Boolean(p.company_name?.trim()));
            setHasCompanyPassword(Boolean(p.has_company_password));
        } catch (error) {
            if (active && error.response?.status !== 404) {
                setAlert({
                    open: true,
                    type: "error",
                    title: "Gagal memuat data",
                    message:
                        "Tidak dapat mengambil profil perusahaan. Silakan muat ulang halaman.",
                });
            }
        } finally {
            if (active) setLoading(false);
        }
    }

    loadProfile();

    return () => {
        active = false;

        if (signatureObjectUrl) {
            URL.revokeObjectURL(signatureObjectUrl);
        }
    };
}, []);

    const handleChange = (key) => (e) => {
        setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };
    const isChangingBankInfo = () =>
        exists &&
        (form.bank_name !== originalBank.bank_name ||
            form.bank_account_name !== originalBank.bank_account_name ||
            form.bank_account_number !== originalBank.bank_account_number);
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!exists && companyPassword.length < 8) {
            setAlert({ open: true, type: "error", title: "Password terlalu pendek", message: "Buat Password Company Profile minimal 8 karakter." });
            return;
        }

        if ((!exists || !hasCompanyPassword) && (companyPassword || isChangingBankInfo())) {
            if (companyPassword.length < 8) {
                setAlert({ open: true, type: "error", title: "Password terlalu pendek", message: "Password minimal 8 karakter." });
                return;
            }
            if (companyPassword !== companyPasswordConfirmation) {
                setAlert({ open: true, type: "error", title: "Password tidak cocok", message: "Pastikan konfirmasi password sama." });
                return;
            }
        }

        const payload = {
            ...form,
            default_payment_terms: form.default_payment_terms === "Custom"
                ? `Custom - ${customPaymentTerms}`
                : form.default_payment_terms,
        };

        if (!exists || (!hasCompanyPassword && companyPassword)) {
            payload.company_password = companyPassword;
            payload.company_password_confirmation = companyPasswordConfirmation;
        }

        if (isChangingBankInfo() && hasCompanyPassword) {
            pendingSubmitRef.current = payload;
            setPasswordError("");
            setPasswordPrompt(true);
            return;
        }

        const success = await submitForm(payload);
        if (success) {
            setCompanyPassword("");
            setCompanyPasswordConfirmation("");
        }
    };

    const submitForm = async (payload, withPassword) => {
        setSaving(true);
        try {
            const body = withPassword
                ? { ...payload, current_company_password: withPassword }
                : payload;

            let response;
            if (exists) {
                response = await updateCompanyProfile(body);
            } else {
                response = await createCompanyProfile(body);
                setExists(true);
            }

            const profile = response?.company_profile;
            // Upload file yang dipilih sebelum profil dibuat, setelah profil tersimpan.
            if (pendingLogo) {
                const logoResponse = await uploadCompanyLogo(pendingLogo);
                setForm((prev) => ({ ...prev, logo_url: logoResponse.company_profile.logo_url }));
                setPendingLogo(null);
            }
            if (pendingSignature) {
                await uploadCompanySignature(pendingSignature);

                const signaturePreviewUrl =
                    await getCompanySignatureImage();

                setForm((prev) => ({
                    ...prev,
                    signature_url: signaturePreviewUrl,
                }));

                setPendingSignature(null);
                setSignatureError(false);
            }

            setHasCompanyPassword(Boolean(profile?.has_company_password) || Boolean(payload.company_password) || hasCompanyPassword);
            setOriginalBank({
                bank_name: payload.bank_name,
                bank_account_name: payload.bank_account_name,
                bank_account_number: payload.bank_account_number,
            });
            showToast(
    "Profil Berhasil Disimpan",
    "Informasi perusahaan berhasil diperbarui."
);
            return true;
        } catch (error) {
            if (withPassword && error.response?.status === 422) {
                setPasswordError(
                    error.response?.data?.errors?.current_company_password?.[0] ||
                    error.response?.data?.errors?.company_password?.[0] ||
                    error.response?.data?.message ||
                    "Password Company Profile tidak valid."
                );
                return false;
            }
            const validationErrors = error.response?.data?.errors;
            const firstError = validationErrors
                ? Object.values(validationErrors)[0]?.[0]
                : null;
            setAlert({
                open: true,
                type: "error",
                title: "Gagal menyimpan",
                message: firstError || error.response?.data?.message || "Terjadi kesalahan saat menyimpan data. Coba lagi.",
            });
            return false;
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmPassword = async () => {
        setPasswordError("");
        const success = await submitForm(pendingSubmitRef.current, currentPassword);
        if (success) {
            setPasswordPrompt(false);
            setCurrentPassword("");
            setCompanyPassword("");
            setCompanyPasswordConfirmation("");
        }
    };
    const handleLogoFile = async (file) => {
        if (!file) return;
        if (!file.type.match(/^image\/(png|jpeg)$/) || file.size > 2 * 1024 * 1024) {
            setAlert({ open: true, type: "error", title: "File logo tidak valid", message: "Pilih PNG/JPG maksimal 2MB." });
            return;
        }
        if (!exists) {
            setPendingLogo(file);
            setLogoError(false);
            setForm((prev) => ({ ...prev, logo_url: URL.createObjectURL(file) }));
            showToast(
                "Logo Siap Diunggah",
                "Logo akan diunggah setelah kamu menyimpan Company Profile."
            );
            return;
        }
        setUploadingLogo(true);
        setLogoError(false);
        try {
            const data = await uploadCompanyLogo(file);
            setForm((prev) => ({ ...prev, logo_url: data.company_profile.logo_url }));
            showToast(
                "Logo Berhasil Diunggah",
                "Logo perusahaan berhasil diperbarui."
            );
        } catch (error) {
            setAlert({ open: true, type: "error", title: "Gagal mengunggah logo", message: error.response?.data?.message || "Pastikan file PNG/JPG maksimal 2MB." });
        } finally { setUploadingLogo(false); }
    };

    const handleRemoveLogo = async () => {
        if (pendingLogo) {
            setPendingLogo(null);
            setForm((prev) => ({ ...prev, logo_url: "" }));
            setLogoError(false);
            showToast("Logo Dibatalkan", "Pilihan logo baru telah dibatalkan.");
            return;
        }

        if (!form.logo_url) return;

        setUploadingLogo(true);
        try {
            await deleteCompanyLogo();
            setForm((prev) => ({ ...prev, logo_url: "" }));
            setLogoError(false);
            showToast("Logo Berhasil Dihapus", "Logo perusahaan berhasil dihapus.");
        } catch (error) {
            setAlert({
                open: true,
                type: "error",
                title: "Gagal menghapus logo",
                message: error.response?.data?.message || "Terjadi kesalahan saat menghapus logo.",
            });
        } finally {
            setUploadingLogo(false);
        }
    };

    const handleSignatureFile = async (file) => {
    if (!file) return;

    if (
        !file.type.match(/^image\/(png|jpeg)$/) ||
        file.size > 2 * 1024 * 1024
    ) {
        setAlert({
            open: true,
            type: "error",
            title: "File tanda tangan tidak valid",
            message: "Pilih PNG/JPG maksimal 2MB.",
        });
        return;
    }

    if (!exists) {
        setPendingSignature(file);
        setSignatureError(false);
        setForm((prev) => ({
            ...prev,
            signature_url: URL.createObjectURL(file),
        }));
        showToast(
            "Tanda Tangan Siap Diunggah",
            "Tanda tangan akan diunggah setelah kamu menyimpan Company Profile."
        );
        return;
    }

    setUploadingSignature(true);
    setSignatureError(false);

    try {
        await uploadCompanySignature(file);

        const signaturePreviewUrl =
            await getCompanySignatureImage();

        setForm((prev) => ({
            ...prev,
            signature_url: signaturePreviewUrl,
        }));

        showToast(
            "Tanda Tangan Berhasil Diunggah",
            "Tanda tangan perusahaan berhasil diperbarui."
        );
    } catch (error) {
        setAlert({
            open: true,
            type: "error",
            title: "Gagal mengunggah tanda tangan",
            message:
                error.response?.data?.message ||
                "Pastikan file PNG/JPG maksimal 2MB.",
        });
    } finally {
        setUploadingSignature(false);
    }
};

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await deleteCompanyProfile();
            setForm(EMPTY_FORM);
            setOriginalBank({});
            setExists(false);
            setHasCompanyPassword(false);
            setCompanyPassword("");
            setCompanyPasswordConfirmation("");
            setConfirmDelete(false);
            showToast(
            "Profil Berhasil Dihapus",
            "Profil perusahaan berhasil dihapus."
        );
        } catch (error) {
            setConfirmDelete(false);
            // 409 = user sudah punya invoice, backend menolak hapus.
            setAlert({
                open: true,
                type: error.response?.status === 409 ? "warning" : "error",
                title:
                    error.response?.status === 409
                        ? "Tidak dapat dihapus"
                        : "Gagal menghapus",
                message:
                    error.response?.data?.message ||
                    "Terjadi kesalahan saat menghapus profil.",
            });
        } finally {
            setDeleting(false);
        }
    };
    if (loading) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-10 md:px-8">
                <div className="h-8 w-48 animate-pulse rounded bg-slate-100" />
                <div className="mt-8 space-y-4">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <div
                            key={i}
                            className="h-11 w-full animate-pulse rounded-lg bg-slate-100"
                        />
                    ))}
                </div>
            </div>
        );
    }
    return (
        <div className="mx-auto max-w-3xl px-4 py-10 md:px-8">
            {/* PAGE HEADER */}
            <div className="mb-6">
                <p className="text-sm font-medium text-slate-500">
                    Settings
                </p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                    Company Profile
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                    Kelola informasi bisnis yang digunakan pada invoice.
                </p>
            </div>
            {!exists && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700">
                        !
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-amber-800">
                            Profil perusahaan belum diisi
                        </p>
                        <p className="mt-0.5 text-xs text-amber-700">
                            Lengkapi minimal Nama Perusahaan lalu klik Save Changes agar
                            invoice bisa dibuat dengan identitas bisnismu.
                        </p>
                    </div>
                </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* SECTION 1 — COMPANY INFORMATION */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 md:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-16px_rgba(15,23,42,0.12)]">
                    <SectionHeader
                        title="Company Information"
                        description="Identitas dasar bisnis kamu."
                    />
                    <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
                        {/* Logo — drag & drop upload beneran, bukan cuma URL */}
                        <div className="shrink-0">
                            <label
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setDragOver(true);
                                }}
                                onDragLeave={() => setDragOver(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setDragOver(false);
                                    handleLogoFile(e.dataTransfer.files?.[0]);
                                }}
                                className={
                                    "flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors " +
                                    (dragOver
                                        ? "border-[#17335E] bg-[#17335E]/[0.04]"
                                        : "border-slate-200 bg-slate-50 hover:border-slate-300")
                                }
                            >
                                {uploadingLogo ? (
                                    <span className="text-xs text-slate-400">...</span>
                                ) : form.logo_url && !logoError ? (
                                    <img
                                        src={form.logo_url}
                                        alt="Logo perusahaan"
                                        className="h-full w-full object-contain"
                                        onError={() => setLogoError(true)}
                                    />
                                ) : (
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="h-7 w-7 text-slate-300"
                                    >
                                        <path
                                            d="M12 16V4M12 4L7.5 8.5M12 4l4.5 4.5"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                        <path
                                            d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                        />
                                    </svg>
                                )}
                                <input
                                    type="file"
                                    accept="image/png,image/jpeg"
                                    className="hidden"
                                    onChange={(e) =>
                                        handleLogoFile(e.target.files?.[0])
                                    }
                                />
                            </label>
                            <p className="mt-1.5 w-20 text-center text-[11px] text-slate-400">
                                PNG/JPG, max 2MB
                            </p>
                            {form.logo_url && (
                                <button
                                    type="button"
                                    onClick={handleRemoveLogo}
                                    disabled={uploadingLogo}
                                    className="mt-1 block w-20 text-center text-[11px] font-medium text-red-500 hover:text-red-700 disabled:opacity-50"
                                >
                                    Hapus
                                </button>
                            )}
                        </div>
                        <div className="grid flex-1 grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
                            <Field
                                full
                                label="Company Name"
                                placeholder="Company name"
                                value={form.company_name}
                                onChange={handleChange("company_name")}
                                required
                            />
                            <Field
                                label="Tax / ID Number"
                                placeholder="Tax number"
                                value={form.tax_number}
                                onChange={handleChange("tax_number")}
                            />
                            <Field
                                label="Website"
                                type="url"
                                placeholder="https://company.com"
                                value={form.website}
                                onChange={handleChange("website")}
                            />
                        </div>
                    </div>
                </section>
                {/* SECTION 2 — CONTACT & ADDRESS */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 md:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-16px_rgba(15,23,42,0.12)]">
                    <SectionHeader
                        title="Contact & Address"
                        description="Digunakan sebagai info kontak pada invoice."
                    />
                    <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
                        <Field
                            label="Email"
                            type="email"
                            placeholder="billing@company.com"
                            value={form.email}
                            onChange={handleChange("email")}
                        />
                        <Field
                            label="Phone"
                            type="tel"
                            placeholder="Enter phone number"
                            value={form.phone}
                            onChange={handleChange("phone")}
                        />
                        <TextareaField
                            full
                            label="Address"
                            rows={4}
                            placeholder={
                                "Company address"
                            }
                            value={form.address}
                            onChange={handleChange("address")}
                        />
                    </div>
                </section>
                {/* SIGNATURE UPLOAD */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 md:p-7 shadow-sm">
                    <SectionHeader title="Tanda Tangan" description="Upload gambar tanda tangan untuk digunakan pada invoice. PNG transparan disarankan." />
                    <div className="mt-5 flex flex-wrap items-center gap-4">
                        <div className="flex h-24 w-48 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
    {form.signature_url && !signatureError ? (
        <img
            src={form.signature_url}
            alt="Preview tanda tangan"
            className="max-h-full max-w-full object-contain"
            onError={() => setSignatureError(true)}
            onLoad={() => setSignatureError(false)}
        />
    ) : (
        <span className="text-xs text-slate-400">
            {signatureError
                ? "Gagal memuat gambar tanda tangan"
                : "Belum ada tanda tangan"}
        </span>
    )}
</div>
                        <label className="cursor-pointer rounded-full bg-[#17335E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#102746]">
                            {uploadingSignature ? "Mengunggah..." : "Pilih Gambar Tanda Tangan"}
                            <input type="file" accept="image/png,image/jpeg" className="hidden" disabled={uploadingSignature} onChange={(e) => { handleSignatureFile(e.target.files?.[0]); e.target.value = ""; }} />
                        </label>
                        <p className="text-xs text-slate-500">PNG/JPG, maksimal 2MB. Jika profil belum disimpan, file diunggah setelah Save Changes.</p>
                    </div>
                </section>
                {/* SECTION 3 — BANKING DETAILS */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 md:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-16px_rgba(15,23,42,0.12)]">
                    <SectionHeader
                        title="Banking Details"
                        description="Ditampilkan di invoice sebagai instruksi pembayaran. Mengubah data rekening akan meminta Password Company Profile."
                    />
                    <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
                        <Field
                            full
                            label="Bank Name"
                            placeholder="Bank name"
                            value={form.bank_name}
                            onChange={handleChange("bank_name")}
                        />
                        <Field
                            label="Account Holder Name"
                            placeholder="Account holder"
                            value={form.bank_account_name}
                            onChange={handleChange("bank_account_name")}
                        />
                        <Field
                            label="Account Number"
                            placeholder="Enter account number"
                            value={form.bank_account_number}
                            onChange={handleChange("bank_account_number")}
                        />
                    </div>
                </section>
                {/* SECTION 4 — COMPANY PROFILE PASSWORD */}
                {(!exists || !hasCompanyPassword) && (
                    <section className="rounded-2xl border border-slate-200/70 bg-white p-6 md:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                        <SectionHeader
                            title="Password Company Profile"
                            description="Password khusus untuk melindungi perubahan rekening bank. Password ini terpisah dari password login."
                        />
                        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                            <Field
                                label="Buat Password Company Profile"
                                type="password"
                                placeholder="Minimal 8 karakter"
                                value={companyPassword}
                                onChange={(e) => setCompanyPassword(e.target.value)}
                                required={!exists || !hasCompanyPassword}
                            />
                            <Field
                                label="Konfirmasi Password"
                                type="password"
                                placeholder="Ulangi password"
                                value={companyPasswordConfirmation}
                                onChange={(e) => setCompanyPasswordConfirmation(e.target.value)}
                                required={!exists || !hasCompanyPassword}
                            />
                        </div>
                        <p className="mt-3 text-xs text-slate-500">Simpan password ini dengan aman. Password tidak bisa dilihat kembali setelah disimpan.</p>
                    </section>
                )}
                {/* SECTION 5 — INVOICE DEFAULTS */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 md:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-16px_rgba(15,23,42,0.12)]">
                    <SectionHeader
                        title="Invoice Defaults"
                        description="Dipakai untuk mengisi otomatis form saat kamu membuat invoice baru."
                    />
                    <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
                        <SelectField
                            label="Default Currency"
                            value={form.default_currency}
                            onChange={handleChange("default_currency")}
                        >
                            {CURRENCIES.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </SelectField>
                        <Field
                            label="Default Tax Rate (%)"
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            placeholder=""
                            value={form.default_tax_rate}
                            onChange={handleChange("default_tax_rate")}
                        />
                       <SelectField
    full
    label="Payment Terms"
    value={form.default_payment_terms}
    onChange={handleChange("default_payment_terms")}
>
    <option value="Due on Receipt">
        Due on Receipt
    </option>
    <option value="Net 7 Days">
        Net 7 Days
    </option>
    <option value="Net 14 Days">
        Net 14 Days
    </option>
    <option value="Net 30 Days">
        Net 30 Days
    </option>
    <option value="Net 60 Days">
        Net 60 Days
    </option>
    <option value="Custom">
        Custom
    </option>
</SelectField>
{form.default_payment_terms === "Custom" && (
    <Field
        full
        label="Custom Payment Terms"
        placeholder="e.g. 50% upfront, balance after delivery"
        value={customPaymentTerms}
        onChange={(e) =>
            setCustomPaymentTerms(e.target.value)
        }
    />
)}
                        <TextareaField
                            full
                            label="Invoice Footer"
                            rows={3}
                            placeholder="Enter invoice footer message"
                            value={form.invoice_footer}
                            onChange={handleChange("invoice_footer")}
                        />
                    </div>
                </section>
                {/* SECTION 6 — KONEKSI GMAIL */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 md:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-16px_rgba(15,23,42,0.12)]">
                    <SectionHeader
                        title="Koneksi Gmail"
                        description="Hubungkan akun Google Mail kamu untuk mengirimkan invoice langsung ke email pelanggan."
                    />
                    <div className="mt-6">
                        {loadingGmail ? (
                            <div className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-slate-50 p-4">
                                <div className="h-10 w-10 animate-pulse rounded-xl bg-slate-200" />
                                <div className="space-y-2">
                                    <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
                                    <div className="h-3 w-64 animate-pulse rounded bg-slate-100" />
                                </div>
                            </div>
                        ) : gmailStatus.connected ? (
                            <div className="flex flex-col gap-4 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3.5">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white shadow-sm">
                                        <svg className="h-6 w-6" viewBox="0 0 24 24">
                                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {gmailStatus.email}
                                            </p>
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                Terhubung
                                            </span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Invoice dapat dikirimkan langsung menggunakan akun Gmail ini.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setConfirmDisconnectGmail(true)}
                                    disabled={disconnectingGmail}
                                    className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 shadow-sm transition hover:bg-red-50 hover:border-red-300 disabled:opacity-50"
                                >
                                    {disconnectingGmail ? "Memutuskan..." : "Putuskan Koneksi"}
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3.5">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm">
                                        <svg className="h-6 w-6" viewBox="0 0 24 24">
                                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800">
                                            Gmail Belum Terhubung
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Hubungkan akun Gmail untuk mengirim invoice pelanggan langsung dari kotak surat Anda.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleConnectGmail}
                                    disabled={connectingGmail}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50"
                                >
                                    {connectingGmail ? (
                                        <>
                                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-slate-700" />
                                            <span>Menghubungkan...</span>
                                        </>
                                    ) : (
                                        <>
                                            <svg className="h-4 w-4" viewBox="0 0 24 24">
                                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                                            </svg>
                                            <span>Hubungkan Gmail</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>
                </section>
                <div className="sticky bottom-4 z-10 flex justify-end">
                    <button
                        type="submit"
                        disabled={saving}
                        className="rounded-full bg-[#17335E] px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-[#17335E]/25 transition hover:bg-[#102746] hover:shadow-xl hover:shadow-[#17335E]/30 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {saving ? "Menyimpan..." : "Save Changes"}
                    </button>
                </div>
            </form>
            {exists && (
                <section className="mt-6 rounded-2xl border border-red-200 bg-red-50/40 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <h3 className="text-sm font-semibold text-red-700">
                        Danger Zone
                    </h3>
                    <p className="mt-1 text-xs text-red-600/80">
                        Profil hanya bisa dihapus kalau kamu belum pernah membuat
                        invoice. Kalau sudah pernah, hapus akan ditolak sistem
                        supaya invoice lama tidak kehilangan identitas perusahaan.
                    </p>
                    <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="mt-4 rounded-full border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    >
                        Delete Company Profile
                    </button>
                </section>
            )}

            {/* TOAST NOTIFICATION COMPANY */}
            <ToastNotification
                key={toast.id}
                open={toast.open}
                type={toast.type}
                title={toast.title}
                message={toast.message}
                onClose={closeToast}
            />

            {/* FEEDBACK MODAL */}
            <ConfirmModal
                open={alert.open}
                type={
                    alert.type === "warning"
                        ? "error"
                        : alert.type
                }
                title={alert.title}
                message={alert.message}
                confirmText="OK"
                hideCancel={true}
                onConfirm={() => setAlert({ open: false })}
                onCancel={() => setAlert({ open: false })}
            />
            {/* CONFIRM DISCONNECT GMAIL */}
            <AlertModal
                open={confirmDisconnectGmail}
                type="warning"
                title="Putuskan koneksi Gmail?"
                message={"Akun " + (gmailStatus.email || "") + " tidak akan lagi digunakan untuk mengirim email invoice. Anda dapat menghubungkannya kembali kapan saja."}
                confirmText="Ya, Putuskan"
                cancelText="Batal"
                showCancel
                loading={disconnectingGmail}
                onConfirm={handleDisconnectGmail}
                onCancel={() => setConfirmDisconnectGmail(false)}
            />

            {/* DELETE CONFIRMATION */}
            <AlertModal
                open={confirmDelete}
                type="warning"
                title="Hapus profil perusahaan?"
                message="Tindakan ini tidak bisa dibatalkan. Semua informasi perusahaan, alamat, dan rekening bank akan dihapus."
                confirmText="Ya, Hapus"
                cancelText="Batal"
                showCancel
                loading={deleting}
                onConfirm={handleDelete}
                onCancel={() => setConfirmDelete(false)}
            />
            {/* PASSWORD CONFIRMATION — khusus perubahan data bank */}
            {passwordPrompt && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px]">
                    <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.18)]">
                        <h2 className="text-sm font-bold text-slate-900">
                            Konfirmasi Password
                        </h2>
                        <p className="mt-1.5 text-xs leading-5 text-slate-500">
                            Kamu mengubah data rekening bank. Masukkan password
                            akun untuk melanjutkan.
                        </p>
                        <input
                            type="password"
                            autoFocus
                            className="mt-4 h-11 w-full rounded-lg border border-slate-200 px-4 text-sm outline-none focus:border-[#17335E] focus:ring-4 focus:ring-[#17335E]/10"
                            placeholder="Password Company Profile"
                            value={currentPassword}
                            onChange={(e) => {
                                setCurrentPassword(e.target.value);
                                setPasswordError("");
                            }}
                        />
                        {passwordError && (
                            <p className="mt-1.5 text-xs text-red-600">
                                {passwordError}
                            </p>
                        )}
                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setPasswordPrompt(false);
                                    setCurrentPassword("");
                                    setPasswordError("");
                                }}
                                disabled={saving}
                                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmPassword}
                                disabled={saving || !currentPassword}
                                className="rounded-full bg-[#17335E] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#102746] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {saving ? "Memproses..." : "Konfirmasi"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
function SectionHeader({ title, description }) {
    return (
        <div className="border-b border-slate-100 pb-4">
            <h2 className="text-[15px] font-semibold text-[#1E293B]">{title}</h2>
            <p className="mt-1 text-sm text-slate-400">{description}</p>
        </div>
    );
}
