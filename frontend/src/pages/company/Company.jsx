import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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
  default_payment_terms: "Net 30 Days",
  invoice_footer: "",
};

const CURRENCIES = ["IDR", "USD", "SGD", "EUR", "MYR"];

export default function Company() {
  const { t } = useTranslation();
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
          t("gmailConnectSuccessTitle"),
          t("gmailConnectSuccessMessage"),
          "success"
        );
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (googleError) {
        showToast(
          t("gmailConnectErrorTitle"),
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
          t("gmailConnectErrorTitle"),
          t("googleAuthorizationUnavailable"),
          "error"
        );
        setConnectingGmail(false);
      }
    } catch (err) {
      console.error("Gagal memulai otorisasi Gmail:", err);
      const msg =
        err.response?.data?.message || t("googleAuthorizationServerError");
      showToast(t("gmailConnectErrorTitle"), msg, "error");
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
        t("gmailDisconnectSuccessTitle"),
        res?.message || t("gmailDisconnectSuccessMessage"),
        "success"
      );
    } catch (err) {
      console.error("Gagal memutuskan Gmail:", err);
      const msg =
        err.response?.data?.message || t("gmailDisconnectErrorMessage");
      setConfirmDisconnectGmail(false);
      showToast(t("gmailDisconnectErrorTitle"), msg, "error");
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

        // Render profil segera setelah data utama diterima.
        // Jangan menahan seluruh halaman hanya karena gambar signature lambat.
        const next = {
          company_name: p.company_name || "",
          tax_number: p.tax_number || "",
          website: p.website || "",
          email: p.email || "",
          phone: p.phone || "",
          address: p.address || "",
          logo_url: p.logo_url || "",
          signature_url: "",
          bank_name: p.bank_name || "",
          bank_account_name: p.bank_account_name || "",
          bank_account_number: p.bank_account_number || "",
          default_currency: p.default_currency || "IDR",
          default_payment_terms: p.default_payment_terms?.startsWith("Custom")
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

        // Buka halaman sekarang; signature dimuat secara terpisah di belakang.
        setLoading(false);

        if (p.signature_url) {
          try {
            const signatureUrl = await getCompanySignatureImage();

            if (!active) {
              URL.revokeObjectURL(signatureUrl);
              return;
            }

            signatureObjectUrl = signatureUrl;
            setForm((prev) => ({
              ...prev,
              signature_url: signatureUrl,
            }));
          } catch (error) {
            console.error("Gagal memuat gambar tanda tangan:", error);
          }
        }
      } catch (error) {
        if (active && error.response?.status !== 404) {
          setAlert({
            open: true,
            type: "error",
            title: t("companyLoadErrorTitle"),
            message: t("companyLoadErrorMessage"),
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
      setAlert({
        open: true,
        type: "error",
        title: t("passwordTooShort"),
        message: t("createPasswordMinLengthMessage"),
      });
      return;
    }

    if ((!exists || !hasCompanyPassword) && (companyPassword || isChangingBankInfo())) {
      if (companyPassword.length < 8) {
        setAlert({
          open: true,
          type: "error",
          title: t("passwordTooShort"),
          message: t("passwordMinLengthMessage"),
        });
        return;
      }
      if (companyPassword !== companyPasswordConfirmation) {
        setAlert({
          open: true,
          type: "error",
          title: t("passwordMismatch"),
          message: t("passwordMismatchMessage"),
        });
        return;
      }
    }

    const payload = {
      ...form,
      default_payment_terms:
        form.default_payment_terms === "Custom"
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
        setForm((prev) => ({
          ...prev,
          logo_url: logoResponse.company_profile.logo_url,
        }));
        setPendingLogo(null);
      }
      if (pendingSignature) {
        await uploadCompanySignature(pendingSignature);

        const signaturePreviewUrl = await getCompanySignatureImage();

        setForm((prev) => ({
          ...prev,
          signature_url: signaturePreviewUrl,
        }));

        setPendingSignature(null);
        setSignatureError(false);
      }

      setHasCompanyPassword(
        Boolean(profile?.has_company_password) ||
          Boolean(payload.company_password) ||
          hasCompanyPassword
      );
      setOriginalBank({
        bank_name: payload.bank_name,
        bank_account_name: payload.bank_account_name,
        bank_account_number: payload.bank_account_number,
      });
      showToast(
        t("companySaveSuccessTitle"),
        t("companySaveSuccessMessage")
      );
      return true;
    } catch (error) {
      if (withPassword && error.response?.status === 422) {
        setPasswordError(
          error.response?.data?.errors?.current_company_password?.[0] ||
            error.response?.data?.errors?.company_password?.[0] ||
            error.response?.data?.message ||
            t("invalidCompanyProfilePassword")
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
        title: t("companySaveErrorTitle"),
        message:
          firstError ||
          error.response?.data?.message ||
          t("companySaveErrorMessage"),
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
      setAlert({
        open: true,
        type: "error",
        title: t("invalidLogoFile"),
        message: t("imageFileRequirement"),
      });
      return;
    }
    if (!exists) {
      setPendingLogo(file);
      setLogoError(false);
      setForm((prev) => ({ ...prev, logo_url: URL.createObjectURL(file) }));
      showToast(t("logoReadyTitle"), t("logoReadyMessage"));
      return;
    }
    setUploadingLogo(true);
    setLogoError(false);
    try {
      const data = await uploadCompanyLogo(file);
      setForm((prev) => ({ ...prev, logo_url: data.company_profile.logo_url }));
      showToast(t("logoUploadSuccessTitle"), t("logoUploadSuccessMessage"));
    } catch (error) {
      setAlert({
        open: true,
        type: "error",
        title: t("logoUploadErrorTitle"),
        message: error.response?.data?.message || t("imageFileRequirement"),
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (pendingLogo) {
      setPendingLogo(null);
      setForm((prev) => ({ ...prev, logo_url: "" }));
      setLogoError(false);
      showToast(t("logoCancelledTitle"), t("logoCancelledMessage"));
      return;
    }

    if (!form.logo_url) return;

    setUploadingLogo(true);
    try {
      await deleteCompanyLogo();
      setForm((prev) => ({ ...prev, logo_url: "" }));
      setLogoError(false);
      showToast(t("logoDeleteSuccessTitle"), t("logoDeleteSuccessMessage"));
    } catch (error) {
      setAlert({
        open: true,
        type: "error",
        title: t("logoDeleteErrorTitle"),
        message: error.response?.data?.message || t("logoDeleteErrorMessage"),
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSignatureFile = async (file) => {
    if (!file) return;

    if (!file.type.match(/^image\/(png|jpeg)$/) || file.size > 2 * 1024 * 1024) {
      setAlert({
        open: true,
        type: "error",
        title: t("invalidSignatureFile"),
        message: t("imageFileRequirement"),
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
      showToast(t("signatureReadyTitle"), t("signatureReadyMessage"));
      return;
    }

    setUploadingSignature(true);
    setSignatureError(false);

    try {
      await uploadCompanySignature(file);

      const signaturePreviewUrl = await getCompanySignatureImage();

      setForm((prev) => ({
        ...prev,
        signature_url: signaturePreviewUrl,
      }));

      showToast(
        t("signatureUploadSuccessTitle"),
        t("signatureUploadSuccessMessage")
      );
    } catch (error) {
      setAlert({
        open: true,
        type: "error",
        title: t("signatureUploadErrorTitle"),
        message: error.response?.data?.message || t("imageFileRequirement"),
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
        t("companyDeleteSuccessTitle"),
        t("companyDeleteSuccessMessage")
      );
    } catch (error) {
      setConfirmDelete(false);
      // 409 = user sudah punya invoice, backend menolak hapus.
      setAlert({
        open: true,
        type: error.response?.status === 409 ? "warning" : "error",
        title:
          error.response?.status === 409
            ? t("companyDeleteBlockedTitle")
            : t("companyDeleteErrorTitle"),
        message:
          error.response?.data?.message || t("companyDeleteErrorMessage"),
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full min-w-0 space-y-5">
        <div className="h-24 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
          <div className="h-64 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-5 pb-6">
      <style>{`
        @keyframes cmpRise {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes cmpModalIn {
          from {
            opacity: 0;
            transform: scale(0.97) translateY(8px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        .cmp-rise {
          animation: cmpRise 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .cmp-modal-in {
          animation: cmpModalIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* COMPACT HEADER */}
      <header className="cmp-rise relative flex flex-col justify-between gap-3 overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] px-6 py-5 shadow-xs sm:flex-row sm:items-center">
        <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-[var(--app-accent-soft)] opacity-75 blur-2xl" />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
            <BuildingBadgeIcon />
            {t("companySettings")}
          </span>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--app-text)]">
            {t("companyProfile")}
          </h1>

          <p className="mt-0.5 text-sm text-[var(--app-text-secondary)]">
            {t("companyDescription")}
          </p>
        </div>
      </header>

      {!exists && (
        <div className="cmp-rise flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-700 dark:text-amber-300">
            !
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-200 sm:text-sm">
              {t("companyProfileIncomplete")}
            </p>
            <p className="text-xs text-amber-700/90 dark:text-amber-300/90">
              {t("companyProfileIncompleteDescription")}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ROW 1: IDENTITY & SIGNATURE | CONTACT & ADDRESS */}
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
          {/* LEFT: COMPANY IDENTITY & SIGNATURE */}
          <section
            style={{ animationDelay: "50ms" }}
            className="cmp-rise flex h-full min-w-0 flex-col justify-between space-y-5 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs"
          >
            <div>
              <SectionHeader
                title={t("companyInformation")}
                description={t("companyBasicIdentity")}
              />

              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
                {/* Logo dropzone */}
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
                      "flex h-16 w-16 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors " +
                      (dragOver
                        ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]"
                        : "border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 hover:border-[var(--app-effective-accent)]")
                    }
                  >
                    {uploadingLogo ? (
                      <span className="text-[11px] text-[var(--app-text-secondary)]">
                        ...
                      </span>
                    ) : form.logo_url && !logoError ? (
                      <img
                        src={form.logo_url}
                        alt={t("companyLogo")}
                        className="h-full w-full object-contain"
                        onError={() => setLogoError(true)}
                      />
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        className="h-6 w-6 text-[var(--app-text-secondary)]"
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
                      onChange={(e) => handleLogoFile(e.target.files?.[0])}
                    />
                  </label>
                  <p className="mt-1 w-16 text-center text-[10px] text-[var(--app-text-secondary)]">
                    {t("companyLogoFormat")}
                  </p>
                  {form.logo_url && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      disabled={uploadingLogo}
                      className="mt-0.5 block w-16 cursor-pointer text-center text-[10px] font-medium text-red-500 transition hover:text-red-600 disabled:opacity-50"
                    >
                      {t("remove")}
                    </button>
                  )}
                </div>

                <div className="grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Field
                    full
                    label={t("companyName")}
                    placeholder={t("companyNamePlaceholder")}
                    value={form.company_name}
                    onChange={handleChange("company_name")}
                    required
                  />
                  <Field
                    label={t("taxIdNumber")}
                    placeholder={t("taxNumberPlaceholder")}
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
            </div>

            {/* Compact Signature Box */}
            <div className="border-t border-[var(--app-border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 p-2">
                    {form.signature_url && !signatureError ? (
                      <img
                        src={form.signature_url}
                        alt={t("signaturePreviewAlt")}
                        className="max-h-full max-w-full object-contain"
                        onError={() => setSignatureError(true)}
                        onLoad={() => setSignatureError(false)}
                      />
                    ) : (
                      <span className="text-[11px] text-[var(--app-text-secondary)]">
                        {signatureError
                          ? t("signatureLoadError")
                          : t("signatureEmpty")}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--app-text)]">
                      {t("signatureTitle")}
                    </p>
                    <p className="text-[11px] text-[var(--app-text-secondary)]">
                      {t("signatureUploadInfo")}
                    </p>
                  </div>
                </div>

                <label className="cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)]">
                  {uploadingSignature ? t("uploading") : t("chooseSignature")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    disabled={uploadingSignature}
                    onChange={(e) => {
                      handleSignatureFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          </section>

          {/* RIGHT: CONTACT & ADDRESS */}
          <section
            style={{ animationDelay: "90ms" }}
            className="cmp-rise h-full min-w-0 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs"
          >
            <SectionHeader
              title={t("contactAddress")}
              description={t("companyContactDescription")}
            />
            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field
                label="Email"
                type="email"
                placeholder="billing@company.com"
                value={form.email}
                onChange={handleChange("email")}
              />
              <Field
                label={t("phone")}
                placeholder={t("enterPhoneNumber")}
                value={form.phone}
                onChange={handleChange("phone")}
              />
              <TextareaField
                full
                label={t("address")}
                rows={3}
                placeholder={t("companyAddressPlaceholder")}
                value={form.address}
                onChange={handleChange("address")}
              />
            </div>
          </section>
        </div>

        {/* ROW 2: BANKING DETAILS | INVOICE DEFAULTS */}
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
          {/* LEFT: BANKING DETAILS */}
          <section
            style={{ animationDelay: "130ms" }}
            className="cmp-rise h-full min-w-0 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs"
          >
            <SectionHeader
              title={t("bankingDetails")}
              description={t("bankingDescription")}
            />
            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field
                full
                label={t("bankName")}
                placeholder={t("bankNamePlaceholder")}
                value={form.bank_name}
                onChange={handleChange("bank_name")}
              />
              <Field
                label={t("accountHolderName")}
                placeholder={t("accountHolderPlaceholder")}
                value={form.bank_account_name}
                onChange={handleChange("bank_account_name")}
              />
              <Field
                label={t("accountNumber")}
                placeholder={t("accountNumberPlaceholder")}
                value={form.bank_account_number}
                onChange={handleChange("bank_account_number")}
              />
            </div>
          </section>

          {/* RIGHT: INVOICE DEFAULTS */}
          <section
            style={{ animationDelay: "170ms" }}
            className="cmp-rise h-full min-w-0 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs"
          >
            <SectionHeader
              title={t("invoiceDefaults")}
              description={t("invoiceDefaultsDescription")}
            />
            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <SelectField
                label={t("defaultCurrency")}
                value={form.default_currency}
                onChange={handleChange("default_currency")}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectField>

              <SelectField
                label={t("paymentTerms")}
                value={form.default_payment_terms}
                onChange={handleChange("default_payment_terms")}
              >
                <option value="Due on Receipt">{t("dueOnReceipt")}</option>
                <option value="Net 7 Days">{t("net7Days")}</option>
                <option value="Net 14 Days">{t("net14Days")}</option>
                <option value="Net 30 Days">{t("net30Days")}</option>
                <option value="Net 60 Days">{t("net60Days")}</option>
                <option value="Custom">{t("custom")}</option>
              </SelectField>

              {form.default_payment_terms === "Custom" && (
                <Field
                  full
                  label={t("customPaymentTerms")}
                  placeholder={t("customPaymentPlaceholder")}
                  value={customPaymentTerms}
                  onChange={(e) => setCustomPaymentTerms(e.target.value)}
                />
              )}

              <TextareaField
                full
                label={t("invoiceFooter")}
                rows={2}
                placeholder={t("invoiceFooterPlaceholder")}
                value={form.invoice_footer}
                onChange={handleChange("invoice_footer")}
              />
            </div>
          </section>
        </div>

        {/* OPTIONAL PASSWORD SECTION WHEN NEEDED */}
        {(!exists || !hasCompanyPassword) && (
          <section
            style={{ animationDelay: "210ms" }}
            className="cmp-rise h-full min-w-0 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs"
          >
            <SectionHeader
              title={t("companyProfilePassword")}
              description={t("companyPasswordDescription")}
            />
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field
                label={t("createCompanyPassword")}
                type="password"
                placeholder={t("passwordMinLength")}
                value={companyPassword}
                onChange={(e) => setCompanyPassword(e.target.value)}
                required={!exists || !hasCompanyPassword}
              />
              <Field
                label={t("confirmPassword")}
                type="password"
                placeholder={t("repeatPassword")}
                value={companyPasswordConfirmation}
                onChange={(e) => setCompanyPasswordConfirmation(e.target.value)}
                required={!exists || !hasCompanyPassword}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--app-text-secondary)]">
              {t("passwordSaveWarning")}
            </p>
          </section>
        )}

        {/* ROW 3: GMAIL CONNECTION & SAVE ACTION */}
        <section
          style={{ animationDelay: "230ms" }}
          className="cmp-rise h-full min-w-0 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs"
        >
          <div className="flex flex-col gap-4">
            <div className="min-w-0 w-full">
              <h2 className="text-sm font-bold text-[var(--app-text)]">
                {t("gmailConnection")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {t("gmailConnectionDescription")}
              </p>

              <div className="mt-3">
                {loadingGmail ? (
                  <div className="h-12 w-full max-w-md animate-pulse rounded-xl bg-[var(--app-surface-secondary)]" />
                ) : gmailStatus.connected ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <GoogleLogoIcon className="h-5 w-5 shrink-0" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[var(--app-text)]">
                            {gmailStatus.email}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                            {t("connected")}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--app-text-secondary)]">
                          {t("gmailConnectedDescription")}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmDisconnectGmail(true)}
                      disabled={disconnectingGmail}
                      className="cursor-pointer rounded-xl border border-red-500/30 bg-[var(--app-surface)] px-3.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
                    >
                      {disconnectingGmail
                        ? t("disconnecting")
                        : t("disconnectConnection")}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <GoogleLogoIcon className="h-5 w-5 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-[var(--app-text)]">
                          {t("gmailNotConnected")}
                        </p>
                        <p className="text-[11px] text-[var(--app-text-secondary)]">
                          {t("gmailNotConnectedDescription")}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleConnectGmail}
                      disabled={connectingGmail}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:opacity-50"
                    >
                      {connectingGmail ? (
                        <>
                          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--app-border)] border-t-[var(--app-effective-accent)]" />
                          <span>{t("connecting")}</span>
                        </>
                      ) : (
                        <span>{t("connectGmail")}</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex w-full items-center justify-end border-t border-[var(--app-border)] pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-w-36 items-center justify-center rounded-xl bg-[var(--app-effective-accent)] px-6 py-2.5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? t("saving") : t("saveChanges")}
              </button>
            </div>
          </div>
        </section>
      </form>

      {/* COMPACT DANGER ZONE */}
      {exists && (
        <section
          style={{ animationDelay: "260ms" }}
          className="cmp-rise flex flex-col justify-between gap-3 rounded-3xl border border-red-500/30 bg-red-500/10 px-5 py-4 shadow-xs sm:flex-row sm:items-center"
        >
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
              {t("dangerZone")}
            </h3>
            <p className="mt-0.5 text-xs text-red-600/90 dark:text-red-300/80">
              {t("companyDeleteRestriction")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="shrink-0 cursor-pointer rounded-xl border border-red-500/40 bg-[var(--app-surface)] px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
          >
            {t("deleteCompanyProfile")}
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
        type={alert.type === "warning" ? "error" : alert.type}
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
        title={t("disconnectGmailTitle")}
        message={t("disconnectGmailMessage", {
          email: gmailStatus.email || "",
        })}
        confirmText={t("confirmDisconnect")}
        cancelText={t("cancel")}
        showCancel
        loading={disconnectingGmail}
        onConfirm={handleDisconnectGmail}
        onCancel={() => setConfirmDisconnectGmail(false)}
      />

      {/* DELETE CONFIRMATION */}
      <AlertModal
        open={confirmDelete}
        type="warning"
        title={t("deleteCompanyTitle")}
        message={t("deleteCompanyMessage")}
        confirmText={t("confirmDelete")}
        cancelText={t("cancel")}
        showCancel
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      {/* PASSWORD CONFIRMATION — khusus perubahan data bank */}
      {passwordPrompt && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="cmp-modal-in w-full max-w-sm rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-2xl">
            <h2 className="text-base font-bold text-[var(--app-text)]">
              {t("confirmPassword")}
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-[var(--app-text-secondary)]">
              {t("bankPasswordPrompt")}
            </p>
            <input
              type="password"
              autoFocus
              className="mt-4 h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 text-sm text-[var(--app-text)] outline-none transition focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
              placeholder={t("companyProfilePassword")}
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setPasswordError("");
              }}
            />
            {passwordError && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                {passwordError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasswordPrompt(false);
                  setCurrentPassword("");
                  setPasswordError("");
                }}
                disabled={saving}
                className="cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:opacity-50"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirmPassword}
                disabled={saving || !currentPassword}
                className="cursor-pointer rounded-xl bg-[var(--app-effective-accent)] px-5 py-2 text-xs font-semibold text-[var(--app-accent-contrast)] transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? t("processing") : t("confirm")}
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
    <div className="border-b border-[var(--app-border)] pb-3">
      <h2 className="text-sm font-bold text-[var(--app-text)]">{title}</h2>
      <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
        {description}
      </p>
    </div>
  );
}

function BuildingBadgeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21h18" />
      <path d="M5 21V7l8-4v18" />
      <path d="M19 21V11l-6-4" />
      <path d="M9 9v.01M9 13v.01M9 17v.01" />
    </svg>
  );
}

function GoogleLogoIcon({ className = "h-6 w-6" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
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
  );
}