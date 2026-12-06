import { useCallback, useEffect, useState } from "react";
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
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#17335E] focus:ring-4 focus:ring-[#17335E]/10";

const buttonPrimary =
    "rounded-xl bg-[#17335E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#102746] disabled:cursor-not-allowed disabled:opacity-50";

const buttonSecondary =
    "rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50";

function getErrorMessage(error) {
    const errors = error.response?.data?.errors;

    if (errors) {
        return Object.values(errors).flat()[0];
    }

    return error.response?.data?.message || "Terjadi kesalahan. Silakan coba lagi.";
}

function formatDate(date) {
    if (!date) return "Tidak dibatasi";

    return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function StatusBadge({ active }) {
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                active
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
            }`}
        >
            {active ? "Aktif" : "Nonaktif"}
        </span>
    );
}

export default function Taxes() {
    const [taxTypes, setTaxTypes] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [rates, setRates] = useState([]);

    const [typeForm, setTypeForm] = useState(EMPTY_TYPE);
    const [rateForm, setRateForm] = useState(EMPTY_RATE);

    const [editingTypeId, setEditingTypeId] = useState(null);
    const [editingRateId, setEditingRateId] = useState(null);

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

            setSelectedId((currentId) => {
                if (currentId && data?.some((item) => item.id === currentId)) {
                    return currentId;
                }

                return data?.[0]?.id || null;
            });
        } catch (error) {
            notify(getErrorMessage(error), "error");
        } finally {
            setLoading(false);
        }
    }, []);

    const loadRates = useCallback(async (taxTypeId) => {
        if (!taxTypeId) {
            setRates([]);
            return;
        }

        setLoadingRates(true);

        try {
            const data = await getTaxRates(taxTypeId);
            setRates(data || []);
        } catch (error) {
            notify(getErrorMessage(error), "error");
        } finally {
            setLoadingRates(false);
        }
    }, []);

    useEffect(() => {
        loadTaxTypes();
    }, [loadTaxTypes]);

    useEffect(() => {
        loadRates(selectedId);
    }, [selectedId, loadRates]);

    const selectedType = taxTypes.find(
        (item) => item.id === selectedId
    );

    const resetTypeForm = () => {
        setTypeForm(EMPTY_TYPE);
        setEditingTypeId(null);
    };

    const resetRateForm = () => {
        setRateForm(EMPTY_RATE);
        setEditingRateId(null);
    };

    const handleTypeSubmit = async (event) => {
        event.preventDefault();
        setSavingType(true);

        const payload = {
            ...typeForm,
            code: typeForm.code.trim() || null,
            description: typeForm.description.trim() || null,
        };

        try {
            if (editingTypeId) {
                await updateTaxType(editingTypeId, payload);
                notify("Jenis pajak berhasil diperbarui.");
            } else {
                const response = await createTaxType(payload);
                notify("Jenis pajak berhasil ditambahkan.");

                const newId =
                    response?.data?.id ||
                    response?.tax_type?.id ||
                    response?.id;

                if (newId) setSelectedId(newId);
            }

            resetTypeForm();
            await loadTaxTypes();
        } catch (error) {
            notify(getErrorMessage(error), "error");
        } finally {
            setSavingType(false);
        }
    };

    const handleEditType = (item) => {
        setEditingTypeId(item.id);
        setTypeForm({
            name: item.name || "",
            code: item.code || "",
            description: item.description || "",
            calculation_type: item.calculation_type || "additive",
            is_active: Boolean(item.is_active),
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleDeleteType = async (item) => {
        const confirmed = window.confirm(
            `Hapus jenis pajak "${item.name}" beserta seluruh tarifnya?`
        );

        if (!confirmed) return;

        try {
            await deleteTaxType(item.id);

            if (selectedId === item.id) {
                setRates([]);
            }

            if (editingTypeId === item.id) resetTypeForm();

            notify("Jenis pajak berhasil dihapus.");
            await loadTaxTypes();
        } catch (error) {
            notify(getErrorMessage(error), "error");
        }
    };

    const handleRateSubmit = async (event) => {
        event.preventDefault();

        if (!selectedId) {
            notify("Pilih jenis pajak terlebih dahulu.", "error");
            return;
        }

        setSavingRate(true);

        const payload = {
            rate: Number(rateForm.rate),
            effective_from: rateForm.effective_from || null,
            effective_until: rateForm.effective_until || null,
            is_active: rateForm.is_active,
        };

        try {
            if (editingRateId) {
                await updateTaxRate(
                    selectedId,
                    editingRateId,
                    payload
                );
                notify("Tarif pajak berhasil diperbarui.");
            } else {
                await createTaxRate(selectedId, payload);
                notify("Tarif pajak berhasil ditambahkan.");
            }

            resetRateForm();
            await loadRates(selectedId);
            await loadTaxTypes();
        } catch (error) {
            notify(getErrorMessage(error), "error");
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
    };

    const handleDeleteRate = async (item) => {
        const confirmed = window.confirm(
            `Hapus tarif pajak ${item.rate}% ini?`
        );

        if (!confirmed) return;

        try {
            await deleteTaxRate(selectedId, item.id);

            if (editingRateId === item.id) resetRateForm();

            notify("Tarif pajak berhasil dihapus.");
            await loadRates(selectedId);
            await loadTaxTypes();
        } catch (error) {
            notify(getErrorMessage(error), "error");
        }
    };

    if (loading) {
        return (
            <div className="space-y-4">
                <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200" />
                <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
                <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
            </div>
        );
    }

    return (
        <div className="products-page space-y-6">
            <div>
                <p className="text-sm font-medium text-slate-500">
                    Pengaturan
                </p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                    Manajemen Pajak
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                    Kelola jenis pajak dan tarif yang digunakan pada invoice.
                </p>
            </div>

            {message.text && (
                <div
                    className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
                        message.type === "error"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                    }`}
                >
                    <span>{message.text}</span>
                    <button
                        type="button"
                        onClick={() => setMessage({ type: "", text: "" })}
                        className="font-semibold"
                    >
                        Tutup
                    </button>
                </div>
            )}

            {/* FORM JENIS PAJAK */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm md:p-7">
                <div className="border-b border-slate-100 pb-4">
                    <h2 className="text-base font-semibold text-slate-800">
                        {editingTypeId ? "Edit Jenis Pajak" : "Tambah Jenis Pajak"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                        Atur identitas dan metode perhitungan pajak.
                    </p>
                </div>

                <form onSubmit={handleTypeSubmit} className="mt-5 space-y-5">
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        <label className="block text-sm font-medium text-slate-700">
                            Nama Pajak
                            <input
                                className={inputClass}
                                value={typeForm.name}
                                onChange={(e) =>
                                    setTypeForm({
                                        ...typeForm,
                                        name: e.target.value,
                                    })
                                }
                                placeholder="Contoh: PPN 11%"
                                maxLength={100}
                                required
                            />
                        </label>

                        <label className="block text-sm font-medium text-slate-700">
                            Kode Pajak
                            <input
                                className={inputClass}
                                value={typeForm.code}
                                onChange={(e) =>
                                    setTypeForm({
                                        ...typeForm,
                                        code: e.target.value,
                                    })
                                }
                                placeholder="Contoh: PPN"
                            />
                        </label>

                        <label className="block text-sm font-medium text-slate-700">
                            Jenis Perhitungan
                            <select
                                className={inputClass}
                                value={typeForm.calculation_type}
                                onChange={(e) =>
                                    setTypeForm({
                                        ...typeForm,
                                        calculation_type: e.target.value,
                                    })
                                }
                            >
                                <option value="additive">
                                    Additive (menambah tagihan)
                                </option>
                                <option value="withholding">
                                    Withholding (memotong tagihan)
                                </option>
                            </select>
                        </label>

                        <label className="block text-sm font-medium text-slate-700">
                            Deskripsi
                            <input
                                className={inputClass}
                                value={typeForm.description}
                                onChange={(e) =>
                                    setTypeForm({
                                        ...typeForm,
                                        description: e.target.value,
                                    })
                                }
                                placeholder="Keterangan pajak (opsional)"
                            />
                        </label>
                    </div>

                    <label className="flex items-center gap-2 text-sm text-slate-600">
                        <input
                            type="checkbox"
                            checked={typeForm.is_active}
                            onChange={(e) =>
                                setTypeForm({
                                    ...typeForm,
                                    is_active: e.target.checked,
                                })
                            }
                            className="h-4 w-4 accent-[#17335E]"
                        />
                        Aktifkan jenis pajak
                    </label>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="submit"
                            disabled={savingType}
                            className={buttonPrimary}
                        >
                            {savingType
                                ? "Menyimpan..."
                                : editingTypeId
                                  ? "Simpan Perubahan"
                                  : "Tambah Jenis Pajak"}
                        </button>

                        {editingTypeId && (
                            <button
                                type="button"
                                onClick={resetTypeForm}
                                className={buttonSecondary}
                            >
                                Batal Edit
                            </button>
                        )}
                    </div>
                </form>
            </section>

            {/* DAFTAR JENIS PAJAK */}
            <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm md:p-7">
                <div className="border-b border-slate-100 pb-4">
                    <h2 className="text-base font-semibold text-slate-800">
                        Daftar Jenis Pajak
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                        Pilih jenis pajak untuk mengelola tarifnya.
                    </p>
                </div>

                {taxTypes.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-400">
                        Belum ada jenis pajak. Tambahkan jenis pajak melalui form di atas.
                    </p>
                ) : (
                    <div className="mt-5 space-y-3">
                        {taxTypes.map((item) => (
                            <div
                                key={item.id}
                                className={`rounded-xl border p-4 transition ${
                                    selectedId === item.id
                                        ? "border-[#17335E] bg-[#17335E]/[0.03]"
                                        : "border-slate-200"
                                }`}
                            >
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedId(item.id)}
                                        className="min-w-0 text-left"
                                    >
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-semibold text-slate-800">
                                                {item.name}
                                            </span>
                                            <StatusBadge active={item.is_active} />
                                        </div>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {item.code || "Tanpa kode"} ·{" "}
                                            {item.calculation_type === "withholding"
                                                ? "Withholding"
                                                : "Additive"}
                                        </p>
                                    </button>

                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedId(item.id)}
                                            className={buttonSecondary}
                                        >
                                            Kelola Tarif
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleEditType(item)}
                                            className={buttonSecondary}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteType(item)}
                                            className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                                        >
                                            Hapus
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* MANAJEMEN TARIF */}
            {selectedType && (
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm md:p-7">
                    <div className="border-b border-slate-100 pb-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Tarif untuk
                        </p>
                        <h2 className="mt-1 text-xl font-bold text-slate-800">
                            {selectedType.name}
                        </h2>
                        <p className="mt-1 text-sm text-slate-400">
                            Kelola persentase dan masa berlaku tarif pajak.
                        </p>
                    </div>

                    <form onSubmit={handleRateSubmit} className="mt-5 space-y-5">
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <label className="block text-sm font-medium text-slate-700">
                                Tarif Pajak (%)
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.0001"
                                    className={inputClass}
                                    value={rateForm.rate}
                                    onChange={(e) =>
                                        setRateForm({
                                            ...rateForm,
                                            rate: e.target.value,
                                        })
                                    }
                                    placeholder="Contoh: 11"
                                    required
                                />
                            </label>

                            <label className="block text-sm font-medium text-slate-700">
                                Berlaku Mulai
                                <input
                                    type="date"
                                    className={inputClass}
                                    value={rateForm.effective_from}
                                    onChange={(e) =>
                                        setRateForm({
                                            ...rateForm,
                                            effective_from: e.target.value,
                                        })
                                    }
                                />
                            </label>

                            <label className="block text-sm font-medium text-slate-700">
                                Berlaku Sampai
                                <input
                                    type="date"
                                    min={rateForm.effective_from || undefined}
                                    className={inputClass}
                                    value={rateForm.effective_until}
                                    onChange={(e) =>
                                        setRateForm({
                                            ...rateForm,
                                            effective_until: e.target.value,
                                        })
                                    }
                                />
                            </label>
                        </div>

                        <label className="flex items-center gap-2 text-sm text-slate-600">
                            <input
                                type="checkbox"
                                checked={rateForm.is_active}
                                onChange={(e) =>
                                    setRateForm({
                                        ...rateForm,
                                        is_active: e.target.checked,
                                    })
                                }
                                className="h-4 w-4 accent-[#17335E]"
                            />
                            Aktifkan tarif pajak
                        </label>

                        <div className="flex flex-wrap gap-2">
                            <button
                                type="submit"
                                disabled={savingRate}
                                className={buttonPrimary}
                            >
                                {savingRate
                                    ? "Menyimpan..."
                                    : editingRateId
                                      ? "Simpan Perubahan Tarif"
                                      : "Tambah Tarif"}
                            </button>

                            {editingRateId && (
                                <button
                                    type="button"
                                    onClick={resetRateForm}
                                    className={buttonSecondary}
                                >
                                    Batal Edit
                                </button>
                            )}
                        </div>
                    </form>

                    <div className="mt-8 border-t border-slate-100 pt-6">
                        <h3 className="text-sm font-semibold text-slate-800">
                            Riwayat Tarif
                        </h3>

                        {loadingRates ? (
                            <p className="py-6 text-sm text-slate-400">
                                Memuat tarif...
                            </p>
                        ) : rates.length === 0 ? (
                            <p className="py-6 text-sm text-slate-400">
                                Belum ada tarif untuk jenis pajak ini.
                            </p>
                        ) : (
                            <div className="mt-4 overflow-x-auto">
                                <table className="w-full min-w-[620px] text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-xs text-slate-400">
                                            <th className="px-3 py-3 font-medium">Tarif</th>
                                            <th className="px-3 py-3 font-medium">Mulai</th>
                                            <th className="px-3 py-3 font-medium">Sampai</th>
                                            <th className="px-3 py-3 font-medium">Status</th>
                                            <th className="px-3 py-3 text-right font-medium">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rates.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="border-b border-slate-50 last:border-0"
                                            >
                                                <td className="px-3 py-4 font-semibold text-slate-800">
                                                    {Number(item.rate)}%
                                                </td>
                                                <td className="px-3 py-4 text-slate-600">
                                                    {formatDate(item.effective_from)}
                                                </td>
                                                <td className="px-3 py-4 text-slate-600">
                                                    {formatDate(item.effective_until)}
                                                </td>
                                                <td className="px-3 py-4">
                                                    <StatusBadge active={item.is_active} />
                                                </td>
                                                <td className="px-3 py-4">
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleEditRate(item)}
                                                            className="font-semibold text-[#17335E] hover:underline"
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteRate(item)}
                                                            className="font-semibold text-red-600 hover:underline"
                                                        >
                                                            Hapus
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </section>
            )}
        </div>
    );
}
