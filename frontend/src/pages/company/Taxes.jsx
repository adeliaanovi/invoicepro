import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getTaxTypes,
  createTaxType,
  updateTaxType,
  deleteTaxType,
  getTaxRates,
  createTaxRate,
  updateTaxRate,
  deleteTaxRate,
} from "../../api/taxes";

const EMPTY_TYPE = {
  name: "",
  code: "",
  description: "",
  calculation_type: "additive",
  is_active: true,
};

const EMPTY_RATE = {
  rate: "",
  effective_from: "",
  effective_until: "",
  is_active: true,
};

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2.5 text-sm text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-text-secondary)] hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]";

const buttonPrimary =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--app-effective-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50";

const buttonSecondary =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] disabled:cursor-not-allowed disabled:opacity-50";

function getErrorMessage(error, isEnglish) {
  const errors = error.response?.data?.errors;

  if (errors) {
    return Object.values(errors).flat()[0];
  }

  return (
    error.response?.data?.message ||
    (isEnglish
      ? "An error occurred. Please try again."
      : "Terjadi kesalahan. Silakan coba lagi.")
  );
}

function formatDate(date, isEnglish) {
  if (!date) return isEnglish ? "No end date" : "Tidak dibatasi";

  return new Date(`${date}T00:00:00`).toLocaleDateString(
    isEnglish ? "en-US" : "id-ID",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
}

function getTodayIso() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function StatusBadge({ active, isEnglish }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
        active
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          : "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? "animate-pulse bg-emerald-500" : "bg-slate-400"
        }`}
      />
      {active
        ? isEnglish
          ? "Active"
          : "Aktif"
        : isEnglish
          ? "Inactive"
          : "Nonaktif"}
    </span>
  );
}

function StatTile({ icon, label, value, tone, badgeText }) {
  const toneClasses = {
    accent:
      "border-[var(--app-effective-accent)]/35 bg-[var(--app-surface)] hover:border-[var(--app-effective-accent)]",
    emerald:
      "border-emerald-500/30 bg-[var(--app-surface)] hover:border-emerald-500/60",
    amber:
      "border-amber-500/30 bg-[var(--app-surface)] hover:border-amber-500/60",
  };

  const iconClasses = {
    accent:
      "bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]",
    emerald:
      "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    amber:
      "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  };

  return (
    <div
      className={`tax-stat-card group flex items-center justify-between gap-4 rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        toneClasses[tone] || toneClasses.accent
      }`}
    >
      <div className="flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${
            iconClasses[tone] || iconClasses.accent
          }`}
        >
          {icon}
        </div>

        <div>
          <p className="text-xs font-medium text-[var(--app-text-secondary)]">
            {label}
          </p>
          <p className="mt-0.5 text-2xl font-bold tracking-tight text-[var(--app-text)] tabular-nums">
            {value}
          </p>
        </div>
      </div>

      {badgeText ? (
        <span className="rounded-full bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-text-secondary)]">
          {badgeText}
        </span>
      ) : null}
    </div>
  );
}

function TypeModal({
  open,
  onClose,
  onSubmit,
  form,
  setForm,
  editing,
  saving,
  rateForm,
  setRateForm,
  isEnglish,
}) {
  if (!open) return null;

  const tr = (id, en) => (isEnglish ? en : id);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateRateField = (field, value) => {
    setRateForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="tax-modal-in my-auto w-full max-w-xl rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--app-border)] pb-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-[var(--app-accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
              {tr("STUDIO PAJAK", "TAX STUDIO")}
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-[var(--app-text)]">
              {editing
                ? tr("Edit Jenis Pajak", "Edit Tax Type")
                : tr("Tambah Pajak Baru", "Add New Tax")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
              {editing
                ? tr(
                    "Perbarui informasi jenis pajak.",
                    "Update tax type information."
                  )
                : tr(
                    "Masukkan informasi pajak beserta tarif awalnya.",
                    "Enter the tax information and its initial rate."
                  )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-base text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
            aria-label={tr("Tutup", "Close")}
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[var(--app-text)]">
              {tr("Nama Pajak", "Tax Name")} *
              <input
                className={inputClass}
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder={tr("Contoh: PPN", "Example: VAT")}
                maxLength={100}
                required
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--app-text)]">
              {tr("Kode Pajak", "Tax Code")}
              <input
                className={inputClass}
                value={form.code}
                onChange={(e) => updateField("code", e.target.value)}
                placeholder={tr("Contoh: PPN", "Example: VAT")}
                maxLength={50}
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--app-text)] sm:col-span-2">
              {tr("Metode Perhitungan", "Calculation Method")} *
              <select
                className={inputClass}
                value={form.calculation_type}
                onChange={(e) =>
                  updateField("calculation_type", e.target.value)
                }
              >
                <option value="additive">
                  {tr(
                    "Additive (menambah total invoice)",
                    "Additive (adds to invoice)"
                  )}
                </option>
                <option value="withholding">
                  {tr(
                    "Withholding (mengurangi total invoice)",
                    "Withholding (deducts from invoice)"
                  )}
                </option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-[var(--app-text)] sm:col-span-2">
              {tr("Deskripsi", "Description")}
              <textarea
                className={inputClass}
                rows={2}
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder={tr(
                  "Keterangan pajak (opsional)",
                  "Tax description (optional)"
                )}
              />
            </label>
          </div>

          {!editing && (
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 p-4">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                {tr("Tarif Awal", "Initial Rate")}
              </h3>

              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {tr(
                  "Tarif pertama akan langsung dibuat bersama jenis pajak.",
                  "The initial rate will be created together with the tax type."
                )}
              </p>

              <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[var(--app-text)]">
                  {tr("Tarif Pajak (%)", "Tax Rate (%)")} *
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.0001"
                    className={inputClass}
                    value={rateForm.rate}
                    onChange={(e) => updateRateField("rate", e.target.value)}
                    placeholder={tr("Contoh: 11", "Example: 11")}
                    required
                  />
                </label>

                <label className="block text-xs font-semibold text-[var(--app-text)]">
                  {tr("Berlaku Mulai", "Effective From")}
                  <input
                    type="date"
                    className={inputClass}
                    value={rateForm.effective_from}
                    onChange={(e) =>
                      updateRateField("effective_from", e.target.value)
                    }
                  />
                </label>

                <label className="block text-xs font-semibold text-[var(--app-text)] sm:col-span-2">
                  {tr("Berlaku Sampai", "Effective Until")}
                  <input
                    type="date"
                    min={rateForm.effective_from || undefined}
                    className={inputClass}
                    value={rateForm.effective_until}
                    onChange={(e) =>
                      updateRateField("effective_until", e.target.value)
                    }
                  />
                </label>
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--app-text)]">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => updateField("is_active", e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--app-effective-accent)]"
            />
            {tr("Aktifkan jenis pajak", "Activate tax type")}
          </label>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--app-border)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className={buttonSecondary}
              disabled={saving}
            >
              {tr("Batal", "Cancel")}
            </button>

            <button type="submit" disabled={saving} className={buttonPrimary}>
              {saving
                ? tr("Menyimpan...", "Saving...")
                : editing
                  ? tr("Simpan Perubahan", "Save Changes")
                  : tr("Tambah Pajak", "Add Tax")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RateForm({
  form,
  setForm,
  onSubmit,
  onCancel,
  editing,
  saving,
  isEnglish,
}) {
  const tr = (id, en) => (isEnglish ? en : id);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <form
      onSubmit={onSubmit}
      className="tax-modal-in mt-4 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 p-4"
    >
      <h4 className="text-sm font-bold text-[var(--app-text)]">
        {editing
          ? tr("Edit Tarif", "Edit Rate")
          : tr("Tambah Tarif Baru", "Add New Rate")}
      </h4>

      <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-[var(--app-text)]">
          {tr("Tarif Pajak (%)", "Tax Rate (%)")}
          <input
            type="number"
            min="0"
            max="100"
            step="0.0001"
            className={inputClass}
            value={form.rate}
            onChange={(e) => updateField("rate", e.target.value)}
            required
          />
        </label>

        <label className="block text-xs font-semibold text-[var(--app-text)]">
          {tr("Berlaku Mulai", "Effective From")}
          <input
            type="date"
            className={inputClass}
            value={form.effective_from}
            onChange={(e) => updateField("effective_from", e.target.value)}
          />
        </label>

        <label className="block text-xs font-semibold text-[var(--app-text)] sm:col-span-2">
          {tr("Berlaku Sampai", "Effective Until")}
          <input
            type="date"
            min={form.effective_from || undefined}
            className={inputClass}
            value={form.effective_until}
            onChange={(e) => updateField("effective_until", e.target.value)}
          />
        </label>
      </div>

      <label className="mt-3.5 flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--app-text)]">
        <input
          type="checkbox"
          checked={form.is_active}
          onChange={(e) => updateField("is_active", e.target.checked)}
          className="h-4 w-4 rounded accent-[var(--app-effective-accent)]"
        />
        {tr("Aktifkan tarif", "Activate rate")}
      </label>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={buttonSecondary}
          disabled={saving}
        >
          {tr("Batal", "Cancel")}
        </button>

        <button type="submit" className={buttonPrimary} disabled={saving}>
          {saving
            ? tr("Menyimpan...", "Saving...")
            : editing
              ? tr("Simpan Tarif", "Save Rate")
              : tr("Tambah Tarif", "Add Rate")}
        </button>
      </div>
    </form>
  );
}

export default function Taxes() {
  const { i18n } = useTranslation();

  const isEnglish = (i18n.resolvedLanguage || i18n.language || "id").startsWith(
    "en"
  );

  const tr = (id, en) => (isEnglish ? en : id);

  const [taxTypes, setTaxTypes] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [rates, setRates] = useState([]);

  const [typeForm, setTypeForm] = useState(EMPTY_TYPE);
  const [rateForm, setRateForm] = useState(EMPTY_RATE);

  const [editingTypeId, setEditingTypeId] = useState(null);
  const [editingRateId, setEditingRateId] = useState(null);

  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [showRateForm, setShowRateForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingRates, setLoadingRates] = useState(false);
  const [savingType, setSavingType] = useState(false);
  const [savingRate, setSavingRate] = useState(false);

  const [message, setMessage] = useState({
    type: "",
    text: "",
  });

  const notify = (text, type = "success") => {
    setMessage({ type, text });
  };

  const loadTaxTypes = useCallback(async () => {
    try {
      const data = await getTaxTypes();
      setTaxTypes(data || []);
    } catch (error) {
      notify(getErrorMessage(error, isEnglish), "error");
    } finally {
      setLoading(false);
    }
  }, [isEnglish]);

  const loadRates = useCallback(
    async (taxTypeId) => {
      if (!taxTypeId) {
        setRates([]);
        return;
      }

      setLoadingRates(true);

      try {
        const data = await getTaxRates(taxTypeId);
        setRates(data || []);
      } catch (error) {
        notify(getErrorMessage(error, isEnglish), "error");
      } finally {
        setLoadingRates(false);
      }
    },
    [isEnglish]
  );

  useEffect(() => {
    loadTaxTypes();
  }, [loadTaxTypes]);

  useEffect(() => {
    if (expandedId) {
      loadRates(expandedId);
    } else {
      setRates([]);
    }
  }, [expandedId, loadRates]);

  const getCurrentRate = useCallback((item) => {
    const today = getTodayIso();
    const itemRates = item.rates || [];

    return itemRates.find(
      (rate) =>
        rate.is_active &&
        (!rate.effective_from || rate.effective_from <= today) &&
        (!rate.effective_until || rate.effective_until >= today)
    );
  }, []);

  const summaryStats = useMemo(() => {
    const total = taxTypes.length;
    const activeWithRate = taxTypes.filter(
      (item) => item.is_active && Boolean(getCurrentRate(item))
    ).length;
    const additiveCount = taxTypes.filter(
      (item) => item.calculation_type !== "withholding"
    ).length;
    const withholdingCount = taxTypes.filter(
      (item) => item.calculation_type === "withholding"
    ).length;

    return {
      total,
      activeWithRate,
      additiveCount,
      withholdingCount,
    };
  }, [taxTypes, getCurrentRate]);

  const resetTypeModal = () => {
    setTypeForm(EMPTY_TYPE);
    setRateForm(EMPTY_RATE);
    setEditingTypeId(null);
    setTypeModalOpen(false);
  };

  const openCreateModal = () => {
    setTypeForm(EMPTY_TYPE);
    setRateForm(EMPTY_RATE);
    setEditingTypeId(null);
    setTypeModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingTypeId(item.id);

    setTypeForm({
      name: item.name || "",
      code: item.code || "",
      description: item.description || "",
      calculation_type: item.calculation_type || "additive",
      is_active: Boolean(item.is_active),
    });

    setTypeModalOpen(true);
  };

  const handleTypeSubmit = async (event) => {
    event.preventDefault();
    setSavingType(true);

    const payload = {
      ...typeForm,
      name: typeForm.name.trim(),
      code: typeForm.code.trim() || null,
      description: typeForm.description.trim() || null,
    };

    try {
      if (editingTypeId) {
        await updateTaxType(editingTypeId, payload);

        notify(
          tr(
            "Jenis pajak berhasil diperbarui.",
            "Tax type updated successfully."
          )
        );
      } else {
        const response = await createTaxType(payload);

        const newId =
          response?.data?.id || response?.tax_type?.id || response?.id;

        if (!newId) {
          throw new Error(
            tr(
              "Jenis pajak berhasil dikirim, tetapi ID pajak tidak ditemukan. Periksa daftar pajak sebelum mencoba lagi.",
              "The tax type was submitted, but its ID could not be found. Check the tax list before trying again."
            )
          );
        }

        try {
          await createTaxRate(newId, {
            rate: Number(rateForm.rate),
            effective_from: rateForm.effective_from || null,
            effective_until: rateForm.effective_until || null,
            is_active: Boolean(rateForm.is_active),
          });

          notify(
            tr(
              "Jenis pajak dan tarif awal berhasil ditambahkan.",
              "Tax type and initial rate added successfully."
            )
          );
        } catch (rateError) {
          await loadTaxTypes();
          setExpandedId(newId);
          resetTypeModal();

          notify(
            `${tr(
              "Jenis pajak berhasil dibuat, tetapi tarif awal gagal disimpan:",
              "Tax type created, but the initial rate could not be saved:"
            )} ${getErrorMessage(rateError, isEnglish)}`,
            "error"
          );

          return;
        }

        setExpandedId(newId);
      }

      resetTypeModal();
      await loadTaxTypes();
    } catch (error) {
      notify(getErrorMessage(error, isEnglish), "error");
    } finally {
      setSavingType(false);
    }
  };

  const handleDeleteType = async (item) => {
    const confirmed = window.confirm(
      `${tr(
        "Yakin ingin menghapus jenis pajak",
        "Are you sure you want to delete tax type"
      )} "${item.name}" ${tr(
        "beserta seluruh tarifnya? Riwayat pajak pada invoice yang sudah dibuat tetap tersimpan.",
        "and all its rates? Tax records on existing invoices will remain unchanged."
      )}`
    );

    if (!confirmed) return;

    try {
      await deleteTaxType(item.id);

      if (expandedId === item.id) {
        setExpandedId(null);
        setRates([]);
        setShowRateForm(false);
        setEditingRateId(null);
        setRateForm(EMPTY_RATE);
      }

      notify(
        tr("Jenis pajak berhasil dihapus.", "Tax type deleted successfully.")
      );

      await loadTaxTypes();
    } catch (error) {
      notify(getErrorMessage(error, isEnglish), "error");
    }
  };

  const handleRateSubmit = async (event) => {
    event.preventDefault();

    if (!expandedId) return;

    setSavingRate(true);

    const payload = {
      rate: Number(rateForm.rate),
      effective_from: rateForm.effective_from || null,
      effective_until: rateForm.effective_until || null,
      is_active: rateForm.is_active,
    };

    try {
      if (editingRateId) {
        await updateTaxRate(expandedId, editingRateId, payload);

        notify(
          tr(
            "Tarif pajak berhasil diperbarui.",
            "Tax rate updated successfully."
          )
        );
      } else {
        await createTaxRate(expandedId, payload);

        notify(
          tr("Tarif pajak berhasil ditambahkan.", "Tax rate added successfully.")
        );
      }

      setRateForm(EMPTY_RATE);
      setEditingRateId(null);
      setShowRateForm(false);

      await loadRates(expandedId);
      await loadTaxTypes();
    } catch (error) {
      notify(getErrorMessage(error, isEnglish), "error");
    } finally {
      setSavingRate(false);
    }
  };

  const handleEditRate = (item) => {
    setEditingRateId(item.id);

    setRateForm({
      rate: String(item.rate ?? ""),
      effective_from: item.effective_from || "",
      effective_until: item.effective_until || "",
      is_active: Boolean(item.is_active),
    });

    setShowRateForm(true);
  };

  const handleDeleteRate = async (item) => {
    const confirmed = window.confirm(
      `${tr(
        "Yakin ingin menghapus tarif",
        "Are you sure you want to delete the rate"
      )} ${item.rate}%? ${tr(
        "Tarif akan dihapus dari pengaturan pajak, tetapi riwayat pajak pada invoice yang sudah dibuat tetap tersimpan.",
        "The rate will be removed from tax settings, but tax records on existing invoices will remain unchanged."
      )}`
    );

    if (!confirmed) return;

    try {
      await deleteTaxRate(expandedId, item.id);

      if (editingRateId === item.id) {
        setEditingRateId(null);
        setRateForm(EMPTY_RATE);
        setShowRateForm(false);
      }

      notify(
        tr("Tarif pajak berhasil dihapus.", "Tax rate deleted successfully.")
      );

      await loadRates(expandedId);
      await loadTaxTypes();
    } catch (error) {
      notify(getErrorMessage(error, isEnglish), "error");
    }
  };

  if (loading) {
    return (
      <div className="w-full min-w-0 space-y-6">
        <div className="h-44 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="h-24 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
          <div className="h-24 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
          <div className="h-24 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
        </div>
        <div className="h-56 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
      </div>
    );
  }

  return (
    <main className="w-full min-w-0 space-y-6 pb-8">
      <style>{`
        @keyframes taxBannerIn {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes taxFloatCard {
          0%, 100% {
            transform: translateY(0px) rotate(-1.5deg);
          }
          50% {
            transform: translateY(-6px) rotate(1deg);
          }
        }

        @keyframes taxOrbitSpin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        @keyframes taxSparklePulse {
          0%, 100% {
            opacity: 0.35;
            transform: scale(0.9);
          }
          50% {
            opacity: 1;
            transform: scale(1.15);
          }
        }

        @keyframes taxModalIn {
          from {
            opacity: 0;
            transform: scale(0.97) translateY(8px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        .tax-banner-in {
          animation: taxBannerIn 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .tax-float-card {
          animation: taxFloatCard 4.6s ease-in-out infinite;
        }

        .tax-orbit-ring {
          animation: taxOrbitSpin 18s linear infinite;
        }

        .tax-sparkle {
          animation: taxSparklePulse 2.8s ease-in-out infinite;
        }

        .tax-modal-in {
          animation: taxModalIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* 1. CHARACTER BANNER (PALING ATAS ALA DASHBOARD) */}
      <section className="tax-banner-in relative flex flex-col justify-between gap-6 overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs lg:flex-row lg:items-center lg:px-8 lg:py-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[var(--app-accent-soft)] opacity-80 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
            <PercentBadgeIcon />
            {tr("PUSAT TARIF & ATURAN PAJAK", "TAX RATES & RULES HUB")}
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-3xl">
            {tr("Manajemen Pajak", "Tax Management")}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-[var(--app-text-secondary)]">
            {tr(
              "Atur jenis pajak, tarif berlaku, serta riwayat perubahan tarif invoice agar perhitungan bisnismu selalu akurat dan terkontrol.",
              "Configure tax types, active rates, and rate history so your invoice calculations stay accurate and under control."
            )}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openCreateModal}
              className={buttonPrimary}
            >
              <PlusIcon />
              <span>{tr("Tambah Pajak", "Add Tax")}</span>
              <ArrowRightIcon />
            </button>

            <span className="inline-flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 px-3.5 py-2 text-xs font-medium text-[var(--app-text-secondary)]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {summaryStats.activeWithRate}{" "}
              {tr("tarif aktif hari ini", "active rates today")}
            </span>
          </div>
        </div>

        {/* FLOATING TAX ARTWORK */}
        <div
          className="relative hidden h-40 w-52 shrink-0 items-center justify-center sm:flex"
          aria-hidden="true"
        >
          <div className="tax-orbit-ring absolute h-32 w-32 rounded-full border border-dashed border-[var(--app-effective-accent)]/35" />

          <div className="tax-float-card relative z-10 w-36 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--app-accent-soft)] text-xs font-bold text-[var(--app-effective-accent)]">
                %
              </span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                LIVE
              </span>
            </div>

            <div className="mt-3 space-y-1.5">
              <div className="h-2 w-20 rounded-full bg-[var(--app-surface-secondary)]" />
              <div className="h-2 w-14 rounded-full bg-[var(--app-surface-secondary)]" />
            </div>

            <div className="mt-3 flex items-baseline justify-between border-t border-[var(--app-border)] pt-2">
              <span className="text-[10px] font-medium text-[var(--app-text-secondary)]">
                {tr("Jenis", "Types")}
              </span>
              <span className="text-sm font-extrabold text-[var(--app-effective-accent)] tabular-nums">
                {summaryStats.total}
              </span>
            </div>
          </div>

          <span className="tax-sparkle absolute right-3 top-3 text-sm text-[var(--app-effective-accent)]">
            ✦
          </span>
          <span
            style={{ animationDelay: "1.1s" }}
            className="tax-sparkle absolute bottom-3 left-3 text-xs text-emerald-500"
          >
            ✧
          </span>
        </div>
      </section>

      {/* FEEDBACK ALERT */}
      {message.text && (
        <div
          className={`tax-banner-in flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-xs font-medium sm:text-sm ${
            message.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          <span>{message.text}</span>

          <button
            type="button"
            onClick={() => setMessage({ type: "", text: "" })}
            className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition hover:bg-black/5 dark:hover:bg-white/10"
          >
            {tr("Tutup", "Close")}
          </button>
        </div>
      )}

      {/* 2. SUMMARY TILES (DI BAWAH BANNER ALA DASHBOARD) */}
      <section
        style={{ animationDelay: "70ms" }}
        className="tax-banner-in grid grid-cols-1 gap-4 sm:grid-cols-3"
        aria-label={tr("Ringkasan pajak", "Tax summary")}
      >
        <StatTile
          icon={<PercentBadgeIcon className="h-5 w-5" />}
          label={tr("Total Jenis Pajak", "Total Tax Types")}
          value={summaryStats.total}
          tone="accent"
          badgeText={tr("Tercatat", "Configured")}
        />

        <StatTile
          icon={<CheckBadgeIcon className="h-5 w-5" />}
          label={tr("Tarif Berlaku Hari Ini", "Active Rates Today")}
          value={summaryStats.activeWithRate}
          tone="emerald"
          badgeText={tr("Otomatis", "Live")}
        />

        <StatTile
          icon={<ScaleBadgeIcon className="h-5 w-5" />}
          label={tr("Additive / Withholding", "Additive / Withholding")}
          value={`${summaryStats.additiveCount} / ${summaryStats.withholdingCount}`}
          tone="amber"
          badgeText={tr("Skema", "Modes")}
        />
      </section>

      {/* 3. TAX TYPES & RATE HISTORY PANEL */}
      <section
        style={{ animationDelay: "130ms" }}
        className="tax-banner-in rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] pb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--app-text)]">
              {tr("Daftar Jenis Pajak", "Tax Types")}
            </h2>

            <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
              {tr(
                "Klik baris pajak untuk membuka riwayat tarif, menambah tarif baru, atau mengubah periode berlaku.",
                "Click a tax row to expand its rate history, add a new rate, or update effective dates."
              )}
            </p>
          </div>

          <span className="rounded-full bg-[var(--app-surface-secondary)] px-3 py-1 text-xs font-semibold text-[var(--app-text-secondary)] tabular-nums">
            {taxTypes.length} {tr("jenis pajak", "tax types")}
          </span>
        </div>

        {taxTypes.length === 0 ? (
          <div className="py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-accent-soft)] text-xl font-bold text-[var(--app-effective-accent)]">
              %
            </div>

            <h3 className="mt-4 text-base font-bold text-[var(--app-text)]">
              {tr("Belum ada jenis pajak", "No tax types yet")}
            </h3>

            <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
              {tr(
                "Tambahkan jenis pajak pertama untuk digunakan pada invoice.",
                "Add your first tax type to use it on invoices."
              )}
            </p>

            <button
              type="button"
              onClick={openCreateModal}
              className={`${buttonPrimary} mt-5`}
            >
              + {tr("Tambah Pajak", "Add Tax")}
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {taxTypes.map((item) => {
              const currentRate = getCurrentRate(item);
              const expanded = expandedId === item.id;
              const isWithholding = item.calculation_type === "withholding";

              return (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border transition-all duration-200 ${
                    expanded
                      ? "border-[var(--app-effective-accent)]/60 bg-[var(--app-accent-soft)]/25 shadow-sm"
                      : "border-[var(--app-border)] bg-[var(--app-surface)] hover:-translate-y-0.5 hover:border-[var(--app-effective-accent)]/45 hover:shadow-xs"
                  }`}
                >
                  <div className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between md:px-5">
                    <button
                      type="button"
                      onClick={() => {
                        if (expanded) {
                          setExpandedId(null);
                        } else {
                          setExpandedId(item.id);
                        }

                        setShowRateForm(false);
                        setEditingRateId(null);
                        setRateForm(EMPTY_RATE);
                      }}
                      className="group/row flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold transition-colors ${
                          isWithholding
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]"
                        }`}
                      >
                        {isWithholding ? "−%" : "+%"}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-[var(--app-text)] transition-colors group-hover/row:text-[var(--app-effective-accent)] sm:text-base">
                            {item.name}
                          </h3>

                          <StatusBadge
                            active={item.is_active}
                            isEnglish={isEnglish}
                          />

                          <span className="rounded-md bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-text-secondary)]">
                            {isWithholding ? "Withholding" : "Additive"}
                          </span>
                        </div>

                        <p className="mt-1 truncate text-xs text-[var(--app-text-secondary)]">
                          {item.code || tr("Tanpa kode", "No code")}
                          {item.description ? ` · ${item.description}` : ""}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-4 md:justify-end">
                      <div className="text-left md:text-right">
                        <p className="text-2xl font-bold tracking-tight text-[var(--app-effective-accent)] tabular-nums">
                          {currentRate ? `${Number(currentRate.rate)}%` : "—"}
                        </p>

                        <p className="text-[11px] text-[var(--app-text-secondary)]">
                          {currentRate
                            ? tr("Tarif saat ini", "Current Rate")
                            : tr("Belum ada tarif aktif", "No active rate")}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (expanded) {
                              setExpandedId(null);
                            } else {
                              setExpandedId(item.id);
                            }

                            setShowRateForm(false);
                            setEditingRateId(null);
                            setRateForm(EMPTY_RATE);
                          }}
                          className={buttonSecondary}
                        >
                          {expanded
                            ? tr("Tutup", "Close")
                            : tr("Kelola", "Manage")}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className={buttonSecondary}
                        >
                          {tr("Edit", "Edit")}
                        </button>
                      </div>
                    </div>
                  </div>

                  {expanded && (
                    <div className="tax-modal-in border-t border-[var(--app-border)] bg-[var(--app-surface)] p-4 md:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-bold text-[var(--app-text)]">
                            {tr("Riwayat Tarif", "Rate History")}
                          </h4>

                          <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                            {item.name} ·{" "}
                            {isWithholding ? "Withholding" : "Additive"}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingRateId(null);
                            setRateForm(EMPTY_RATE);
                            setShowRateForm((current) => !current);
                          }}
                          className={buttonPrimary}
                        >
                          + {tr("Tambah Tarif", "Add Rate")}
                        </button>
                      </div>

                      {showRateForm && (
                        <RateForm
                          form={rateForm}
                          setForm={setRateForm}
                          onSubmit={handleRateSubmit}
                          onCancel={() => {
                            setShowRateForm(false);
                            setEditingRateId(null);
                            setRateForm(EMPTY_RATE);
                          }}
                          editing={Boolean(editingRateId)}
                          saving={savingRate}
                          isEnglish={isEnglish}
                        />
                      )}

                      {loadingRates ? (
                        <p className="py-8 text-center text-xs text-[var(--app-text-secondary)]">
                          {tr(
                            "Memuat riwayat tarif...",
                            "Loading rate history..."
                          )}
                        </p>
                      ) : rates.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[var(--app-text-secondary)]">
                          {tr(
                            "Belum ada riwayat tarif.",
                            "No rate history yet."
                          )}
                        </p>
                      ) : (
                        <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--app-border)]">
                          <table className="w-full min-w-[580px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 text-xs text-[var(--app-text-secondary)]">
                                <th className="px-4 py-3 font-semibold">
                                  {tr("Tarif", "Rate")}
                                </th>

                                <th className="px-4 py-3 font-semibold">
                                  {tr("Berlaku Mulai", "Effective From")}
                                </th>

                                <th className="px-4 py-3 font-semibold">
                                  {tr("Berlaku Sampai", "Effective Until")}
                                </th>

                                <th className="px-4 py-3 font-semibold">
                                  {tr("Status", "Status")}
                                </th>

                                <th className="px-4 py-3 text-right font-semibold">
                                  {tr("Aksi", "Actions")}
                                </th>
                              </tr>
                            </thead>

                            <tbody className="divide-y divide-[var(--app-border)]">
                              {rates.map((rate) => (
                                <tr
                                  key={rate.id}
                                  className="transition hover:bg-[var(--app-hover)]/50"
                                >
                                  <td className="px-4 py-3.5 font-bold text-[var(--app-text)] tabular-nums">
                                    {Number(rate.rate)}%
                                  </td>

                                  <td className="px-4 py-3.5 text-xs text-[var(--app-text-secondary)]">
                                    {formatDate(
                                      rate.effective_from,
                                      isEnglish
                                    )}
                                  </td>

                                  <td className="px-4 py-3.5 text-xs text-[var(--app-text-secondary)]">
                                    {formatDate(
                                      rate.effective_until,
                                      isEnglish
                                    )}
                                  </td>

                                  <td className="px-4 py-3.5">
                                    <StatusBadge
                                      active={rate.is_active}
                                      isEnglish={isEnglish}
                                    />
                                  </td>

                                  <td className="px-4 py-3.5">
                                    <div className="flex justify-end gap-3 text-xs">
                                      <button
                                        type="button"
                                        onClick={() => handleEditRate(rate)}
                                        className="cursor-pointer font-semibold text-[var(--app-effective-accent)] hover:underline"
                                      >
                                        {tr("Edit", "Edit")}
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleDeleteRate(rate)}
                                        className="cursor-pointer font-semibold text-red-600 hover:underline dark:text-red-400"
                                      >
                                        {tr("Hapus", "Delete")}
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="mt-5 flex justify-end border-t border-[var(--app-border)] pt-4">
                        <button
                          type="button"
                          onClick={() => handleDeleteType(item)}
                          className="cursor-pointer text-xs font-semibold text-red-600 transition hover:underline dark:text-red-400"
                        >
                          {tr("Hapus jenis pajak", "Delete tax type")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <TypeModal
        open={typeModalOpen}
        onClose={resetTypeModal}
        onSubmit={handleTypeSubmit}
        form={typeForm}
        setForm={setTypeForm}
        editing={Boolean(editingTypeId)}
        saving={savingType}
        rateForm={rateForm}
        setRateForm={setRateForm}
        isEnglish={isEnglish}
      />
    </main>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function PercentBadgeIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="19" y1="5" x2="5" y2="19" />
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
    </svg>
  );
}

function CheckBadgeIcon({ className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function ScaleBadgeIcon({ className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="M7 21h10" />
      <path d="M12 3v18" />
      <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
    </svg>
  );
}