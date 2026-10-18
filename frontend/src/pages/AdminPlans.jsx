import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "../api/axios";
import ConfirmModal from "../components/ConfirmModal";

const initialForm = {
    name: "",
    slug: "",
    price: 0,
    billing_cycle: "monthly",
    max_invoices: "",
    max_products: "",
    max_customers: "",
    template_limit: "",
    features: "",
    is_active: true,
};

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-300 focus:ring-4 focus:ring-blue-50 dark:!border-[#405673] dark:!bg-[#0F1B2D] dark:!text-[#F1F5F9] dark:placeholder:!text-[#94A3B8] dark:hover:!border-[#60A5FA] dark:focus:!border-[#60A5FA] dark:focus:!ring-blue-500/20";

const labelClass =
    "mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:!text-[#AFC1DA]";

const formatPrice = (price) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(price || 0));

const cycleLabel = (cycle) => {
    if (cycle === "monthly") return "Bulanan";
    if (cycle === "yearly") return "Tahunan";
    return cycle || "-";
};

export default function AdminPlans() {
    const navigate = useNavigate();

    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState(initialForm);
    const [search, setSearch] = useState("");

    // State konfirmasi paket
const [confirmAction, setConfirmAction] = useState(null);
const [confirmLoading, setConfirmLoading] = useState(false);

   useEffect(() => {
    if (!showForm) return;

    const html = document.documentElement;
    const body = document.body;

    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyPaddingRight = body.style.paddingRight;

    // Hitung lebar scrollbar sebelum disembunyikan
    const scrollbarWidth =
        window.innerWidth - html.clientWidth;

    // Kompensasi ruang scrollbar agar layout tidak bergeser
    body.style.paddingRight = `${Math.max(0, scrollbarWidth)}px`;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    return () => {
        html.style.overflow = previousHtmlOverflow;
        body.style.overflow = previousBodyOverflow;
        body.style.paddingRight = previousBodyPaddingRight;
    };
}, [showForm]);

    const fetchPlans = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await axios.get("/admin/plans");

            setPlans(response.data.data || []);
        } catch (err) {
            console.error(err);

            setError(
                err.response?.data?.message ||
                    "Gagal mengambil data paket."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
    fetchPlans();
}, []);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const openAddForm = () => {
        setEditingId(null);
        setForm({ ...initialForm });
        setError("");
        setShowForm(true);
    };

    const openEditForm = (plan) => {
        setEditingId(plan.id);
        setError("");

        setForm({
            name: plan.name || "",
            slug: plan.slug || "",
            price: plan.price ?? 0,
            billing_cycle: plan.billing_cycle || "monthly",
            max_invoices: plan.max_invoices ?? "",
            max_products: plan.max_products ?? "",
            max_customers: plan.max_customers ?? "",
            template_limit: plan.template_limit ?? "",
            features: Array.isArray(plan.features)
                ? plan.features.join("\n")
                : "",
            is_active: Boolean(plan.is_active),
        });

        setShowForm(true);
    };

    const closeForm = () => {
        if (saving) return;

        setShowForm(false);
        setEditingId(null);
        setForm({ ...initialForm });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            setSaving(true);
            setError("");

            const payload = {
                name: form.name,
                slug: form.slug,
                price: Number(form.price),
                billing_cycle: form.billing_cycle || null,

                max_invoices:
                    form.max_invoices === ""
                        ? null
                        : Number(form.max_invoices),

                max_products:
                    form.max_products === ""
                        ? null
                        : Number(form.max_products),

                max_customers:
                    form.max_customers === ""
                        ? null
                        : Number(form.max_customers),

                template_limit:
                    form.template_limit === ""
                        ? null
                        : Number(form.template_limit),

                features: form.features
                    .split("\n")
                    .map((item) => item.trim())
                    .filter(Boolean),

                is_active: form.is_active,
            };

            if (editingId) {
                await axios.put(
                    `/admin/plans/${editingId}`,
                    payload
                );

                alert("Paket berhasil diperbarui.");
            } else {
                await axios.post("/admin/plans", payload);

                alert("Paket berhasil ditambahkan.");
            }

            setShowForm(false);
            setForm({ ...initialForm });
            setEditingId(null);

            await fetchPlans();
        } catch (err) {
            console.error(err);

            const validationErrors =
                err.response?.data?.errors;

            if (validationErrors) {
                setError(
                    Object.values(validationErrors)
                        .flat()
                        .join(" ")
                );
            } else {
                setError(
                    err.response?.data?.message ||
                        "Gagal menyimpan paket."
                );
            }
        } finally {
            setSaving(false);
        }
    };

    const toggleStatus = (plan) => {
    setConfirmAction({
        type: "toggle",
        plan,
    });
};

    const deletePlan = (plan) => {
    setConfirmAction({
        type: "delete",
        plan,
    });
};

const handleConfirmAction = async () => {
    if (!confirmAction || confirmLoading) return;

    const { type, plan } = confirmAction;

    try {
        setConfirmLoading(true);
        setError("");

        if (type === "delete") {
            await axios.delete(`/admin/plans/${plan.id}`);
        } else if (type === "toggle") {
            await axios.put(`/admin/plans/${plan.id}`, {
                is_active: !plan.is_active,
            });
        }

        await fetchPlans();

        setConfirmAction(null);

    } catch (err) {
        console.error(err);

        setError(
            err.response?.data?.message ||
            "Gagal memproses tindakan paket."
        );

        setConfirmAction(null);
    } finally {
        setConfirmLoading(false);
    }
};

    const filteredPlans = plans.filter((plan) =>
        `${plan.name} ${plan.slug}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    const activeCount = plans.filter(
        (plan) => plan.is_active
    ).length;

    const totalSubscriptions = plans.reduce(
        (sum, plan) =>
            sum + Number(plan.subscriptions_count || 0),
        0
    );

    return (
        <main className="min-h-screen w-full bg-[#F3F7FD] px-5 py-7 text-slate-800 sm:px-8 lg:px-10 dark:!bg-[#0B1220] dark:!text-[#F1F5F9]">
            <div className="mx-auto max-w-[1500px] space-y-8">

                {/* Header */}
                <header className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                            <button
                                onClick={() =>
                                    navigate("/admin/dashboard")
                                }
                                className="text-blue-600 transition hover:text-blue-700"
                            >
                                InvoicePro
                            </button>

                            <span>/</span>
                            <span>Admin</span>
                            <span>/</span>
                            <span>Paket</span>
                        </div>

                        <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.045em] text-[#1B2B45] dark:!text-[#F1F5F9]">
                            Manajemen Paket
                        </h1>

                        <p className="mt-1.5 text-sm text-slate-500 dark:!text-[#AFC1DA]">
                            Kelola paket langganan, harga, dan batas
                            penggunaan aplikasi.
                        </p>
                    </div>

                    <button
                        onClick={openAddForm}
                        className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                    >
                        + Tambah Paket
                    </button>
                </header>

                {/* Error */}
                {error && !showForm && (
                    <div className="rounded-xl border border-red-100 bg-white px-4 py-3 text-sm text-red-600 shadow-[0_3px_16px_rgba(40,75,130,0.025)]">
                        {error}
                    </div>
                )}

                {/* Statistics */}
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white bg-white p-5 shadow-[0_3px_16px_rgba(40,75,130,0.035)] dark:!border-[#30435E] dark:!bg-[#17263B]">
                        <div className="mb-5 h-1 w-8 rounded-full bg-blue-400" />

                        <p className="text-sm font-medium text-slate-500 dark:!text-[#AFC1DA]">
                            Total Paket
                        </p>

                        <p className="mt-3 text-[27px] font-semibold tracking-[-0.04em] text-[#1B2B45] dark:!text-[#60A5FA]">
                            {plans.length}
                        </p>

                        <p className="mt-2 text-xs text-slate-400 dark:!text-[#AFC1DA]">
                            Paket terdaftar
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white bg-white p-5 shadow-[0_3px_16px_rgba(40,75,130,0.035)] dark:!border-[#30435E] dark:!bg-[#17263B]">
                        <div className="mb-5 h-1 w-8 rounded-full bg-emerald-400" />

                        <p className="text-sm font-medium text-slate-500">
                            Paket Aktif
                        </p>

                        <p className="mt-3 text-[27px] font-semibold tracking-[-0.04em] text-[#1B2B45] dark:!text-[#6EE7B7]">
                            {activeCount}
                        </p>

                        <p className="mt-2 text-xs text-slate-400 dark:!text-[#AFC1DA]">
                            Tersedia untuk pengguna
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white bg-white p-5 shadow-[0_3px_16px_rgba(40,75,130,0.035)] dark:!border-[#30435E] dark:!bg-[#17263B]">
                        <div className="mb-5 h-1 w-8 rounded-full bg-indigo-400" />

                        <p className="text-sm font-medium text-slate-500">
                            Total Langganan
                        </p>

                        <p className="mt-3 text-[27px] font-semibold tracking-[-0.04em] text-[#1B2B45] dark:!text-[#C4B5FD]">
                            {totalSubscriptions}
                        </p>

                        <p className="mt-2 text-xs text-slate-400 dark:!text-[#AFC1DA]">
                            Pengguna pada seluruh paket
                        </p>
                    </div>
                </section>

                {/* Plans */}
                <section className="overflow-hidden rounded-2xl border border-white bg-white shadow-[0_3px_16px_rgba(40,75,130,0.035)] dark:!border-[#30435E] dark:!bg-[#17263B]">

                    {/* Section Header */}
                    <div className="flex flex-col gap-5 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />

                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-500">
                                    Subscription Plans
                                </p>
                            </div>

                            <h2 className="mt-2 text-lg font-semibold tracking-tight text-[#1B2B45] dark:!text-[#F1F5F9]">
                                Daftar Paket
                            </h2>

                            <p className="mt-1 text-sm text-slate-500 dark:!text-[#AFC1DA]">
                                Kelola informasi dan status paket
                                langganan.
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            {/* Search */}
                            <div className="relative">
                                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                    ⌕
                                </span>

                                <input
                                    value={search}
                                    onChange={(e) =>
                                        setSearch(e.target.value)
                                    }
                                    placeholder="Cari paket..."
                                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFE] py-2.5 pl-9 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50 sm:w-56"
                                />
                            </div>

                            <button
                                onClick={fetchPlans}
                                disabled={loading}
                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-50"
                            >
                                <span
                                    className={
                                        loading
                                            ? "animate-spin"
                                            : ""
                                    }
                                >
                                    ↻
                                </span>

                                Refresh
                            </button>
                        </div>
                    </div>

                    {/* Table */}
                    {loading ? (
                        <div className="px-6 py-16 text-center">
                            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-blue-100 border-t-blue-500" />

                            <p className="mt-4 text-sm text-slate-500">
                                Memuat data paket...
                            </p>
                        </div>
                    ) : filteredPlans.length === 0 ? (
                        <div className="px-6 py-16 text-center">
                            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 text-slate-300">
                                <span className="text-lg">
                                    ○
                                </span>
                            </div>

                            <p className="mt-4 font-semibold text-slate-700">
                                {plans.length === 0
                                    ? "Belum ada paket"
                                    : "Paket tidak ditemukan"}
                            </p>

                            <p className="mt-1 text-sm text-slate-400">
                                {plans.length === 0
                                    ? "Tambahkan paket pertama untuk memulai."
                                    : "Coba kata kunci pencarian yang berbeda."}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] text-left text-sm">
                                <thead className="bg-[#F8FAFE] dark:!bg-[#20344F]">
                                    <tr className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:!text-[#AFC1DA]">
                                        <th className="px-6 py-4">
                                            Paket
                                        </th>

                                        <th className="px-5 py-4">
                                            Harga
                                        </th>

                                        <th className="px-5 py-4">
                                            Siklus
                                        </th>

                                        <th className="px-5 py-4">
                                            Batas Invoice
                                        </th>

                                        <th className="px-5 py-4">
                                            Langganan
                                        </th>

                                        <th className="px-5 py-4">
                                            Status
                                        </th>

                                        <th className="px-6 py-4 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100 dark:!divide-[#30435E]">
                                    {filteredPlans.map((plan) => (
                                        <tr
                                            key={plan.id}
                                            className="group bg-white transition-colors duration-200 hover:bg-[#F8FAFE] dark:!bg-[#17263B] dark:hover:!bg-[#243955]"
                                        >
                                            {/* Plan */}
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-600">
                                                        {plan.name
                                                            ?.charAt(
                                                                0
                                                            )
                                                            ?.toUpperCase() ||
                                                            "P"}
                                                    </div>

                                                    <div>
                                                        <p className="font-semibold text-[#1B2B45] dark:!text-[#F1F5F9]">
                                                            {plan.name}
                                                        </p>

                                                        <p className="mt-1 text-xs text-slate-400">
                                                            {plan.slug}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Price */}
                                            <td className="whitespace-nowrap px-5 py-5">
                                                <span className="font-semibold text-[#1B2B45] dark:!text-[#F1F5F9]">
                                                    {formatPrice(
                                                        plan.price
                                                    )}
                                                </span>
                                            </td>

                                            {/* Cycle */}
                                            <td className="px-5 py-5 text-slate-500">
                                                {cycleLabel(
                                                    plan.billing_cycle
                                                )}
                                            </td>

                                            {/* Invoice Limit */}
                                            <td className="px-5 py-5">
                                                <span className="inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 dark:!bg-[#30435E] dark:!text-[#CBD5E1]">
                                                    {plan.max_invoices ?? "Unlimited"}
                                                </span>
                                            </td>

                                            {/* Subscriptions */}
                                            <td className="px-5 py-5">
                                                <span className="font-semibold text-slate-700">
                                                    {plan.subscriptions_count ??
                                                        0}
                                                </span>

                                                <span className="ml-1 text-xs text-slate-400">
                                                    pengguna
                                                </span>
                                            </td>

                                            {/* Status */}
                                            <td className="px-5 py-5">
                                                <span
                                                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
                                                        plan.is_active
                                                            ? "bg-emerald-50 text-emerald-600"
                                                            : "bg-slate-100 text-slate-500"
                                                    }`}
                                                >
                                                    <span className="h-1.5 w-1.5 rounded-full bg-current" />

                                                    {plan.is_active
                                                        ? "Aktif"
                                                        : "Nonaktif"}
                                                </span>
                                            </td>

                                           {/* Actions */}
                                            <td className="px-6 py-5">
                                                <div className="flex items-center justify-end gap-2">

                                                    {/* EDIT */}
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditForm(plan)}
                                                        className="
                                                            rounded-lg
                                                            px-3 py-2
                                                            text-xs font-semibold
                                                            text-blue-600
                                                            transition-all duration-200 ease-in-out
                                                            hover:bg-blue-100
                                                            hover:text-blue-700
                                                            hover:shadow-md
                                                            active:scale-95
                                                            dark:!text-[#93C5FD]
                                                            dark:hover:!bg-[#2563EB]
                                                            dark:hover:!text-white
                                                            dark:hover:shadow-[0_0_15px_rgba(37,99,235,0.35)]
                                                        "
                                                    >
                                                        Edit
                                                    </button>

                                                    {/* AKTIFKAN / NONAKTIFKAN */}
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleStatus(plan)}
                                                        className={`
                                                            rounded-lg
                                                            px-3 py-2
                                                            text-xs font-semibold
                                                            transition-all duration-200 ease-in-out
                                                            hover:shadow-md
                                                            active:scale-95
                                                            ${
                                                                plan.is_active
                                                                    ? `text-amber-600
                                                                    hover:bg-amber-100
                                                                    hover:text-amber-800
                                                                    dark:!text-[#FCD34D]
                                                                    dark:hover:!bg-[#B45309]
                                                                    dark:hover:!text-white
                                                                    dark:hover:shadow-[0_0_15px_rgba(217,119,6,0.35)]`
                                                                    : `text-emerald-600
                                                                    hover:bg-emerald-100
                                                                    hover:text-emerald-800
                                                                    dark:!text-[#6EE7B7]
                                                                    dark:hover:!bg-[#047857]
                                                                    dark:hover:!text-white
                                                                    dark:hover:shadow-[0_0_15px_rgba(16,185,129,0.35)]`
                                                            }
                                                        `}
                                                    >
                                                        {plan.is_active ? "Nonaktifkan" : "Aktifkan"}
                                                    </button>

                                                    {/* HAPUS */}
                                                    <button
                                                        type="button"
                                                        onClick={() => deletePlan(plan)}
                                                        className="
                                                            rounded-lg
                                                            px-3 py-2
                                                            text-xs font-semibold
                                                            text-rose-600
                                                            transition-all duration-200 ease-in-out
                                                            hover:bg-rose-100
                                                            hover:text-rose-700
                                                            hover:shadow-md
                                                            active:scale-95
                                                            dark:!text-[#FDA4AF]
                                                            dark:hover:!bg-[#DC2626]
                                                            dark:hover:!text-white
                                                            dark:hover:shadow-[0_0_15px_rgba(220,38,38,0.35)]
                                                        "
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

                    {!loading &&
                        filteredPlans.length > 0 && (
                            <div className="border-t border-slate-100 bg-[#FBFCFE] px-6 py-4 dark:!border-[#30435E] dark:!bg-[#17263B]">
                                <p className="text-xs text-slate-400">
                                    Menampilkan{" "}
                                    <span className="font-semibold text-slate-500">
                                        {filteredPlans.length}
                                    </span>{" "}
                                    dari{" "}
                                    <span className="font-semibold text-slate-500">
                                        {plans.length}
                                    </span>{" "}
                                    paket.
                                </p>
                            </div>
                        )}
                </section>

                {/* Add / Edit Modal */}
                {showForm && (
                    <div
                        className="fixed inset-y-0 left-0 z-50 flex w-screen items-center justify-center bg-[#16243A]/55 p-4 backdrop-blur-[6px]"
                        onMouseDown={(e) => {
                            if (
                                e.target === e.currentTarget &&
                                !saving
                            ) {
                                closeForm();
                            }
                        }}
                    >
                        <div className="my-6 w-full max-w-2xl overflow-hidden rounded-2xl border border-white bg-white shadow-[0_24px_70px_rgba(25,45,75,0.18)] dark:!border-[#45617F] dark:!bg-[#1C304A] dark:!text-[#F1F5F9] dark:shadow-[0_25px_80px_rgba(0,0,0,0.5)]">

                            {/* Modal Header */}
                            <div className="border-b border-slate-100 px-6 py-6 sm:px-8">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />

                                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-500">
                                                Plan Configuration
                                            </p>
                                        </div>

                                        <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#1B2B45] dark:!text-[#F1F5F9]">
                                            {editingId
                                                ? "Edit Paket"
                                                : "Buat Paket Baru"}
                                        </h2>

                                        <p className="mt-1 text-sm text-slate-500">
                                            Atur detail paket dan batas
                                            penggunaan.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={closeForm}
                                        disabled={saving}
                                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-50 hover:text-slate-600"
                                    >
                                        ×
                                    </button>
                                </div>
                            </div>

                            {/* Form */}
                            <form
                                onSubmit={handleSubmit}
                                className="admin-plan-scroll max-h-[72vh] space-y-7 overflow-y-auto p-6 sm:p-8"
                            >
                                {error && (
                                    <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                                        {error}
                                    </div>
                                )}

                                {/* Basic Info */}
                                <section>
                                    <div className="mb-4">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-500">
                                            Basic Information
                                        </p>

                                        <h3 className="mt-1 text-base font-semibold text-[#1B2B45] dark:!text-[#F1F5F9]">
                                            Informasi Paket
                                        </h3>

                                        <p className="mt-1 text-xs text-slate-400">
                                            Identitas paket langganan.
                                        </p>
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div>
                                            <label
                                                className={
                                                    labelClass
                                                }
                                            >
                                                Nama Paket
                                            </label>

                                            <input
                                                name="name"
                                                value={form.name}
                                                onChange={
                                                    handleChange
                                                }
                                                required
                                                className={
                                                    inputClass
                                                }
                                                placeholder="Contoh: Professional"
                                            />
                                        </div>

                                        <div>
                                            <label
                                                className={
                                                    labelClass
                                                }
                                            >
                                                Slug
                                            </label>

                                            <input
                                                name="slug"
                                                value={form.slug}
                                                onChange={
                                                    handleChange
                                                }
                                                required
                                                className={
                                                    inputClass
                                                }
                                                placeholder="professional"
                                            />
                                        </div>
                                    </div>
                                </section>

                                <div className="h-px bg-slate-100" />

                                {/* Price */}
                                <section>
                                    <div className="mb-4">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-500">
                                            Pricing
                                        </p>

                                        <h3 className="mt-1 text-base font-semibold text-[#1B2B45]">
                                            Harga & Pembayaran
                                        </h3>

                                        <p className="mt-1 text-xs text-slate-400">
                                            Tentukan biaya berlangganan.
                                        </p>
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div>
                                            <label
                                                className={
                                                    labelClass
                                                }
                                            >
                                                Harga (IDR)
                                            </label>

                                            <input
                                                type="number"
                                                name="price"
                                                min="0"
                                                value={form.price}
                                                onChange={
                                                    handleChange
                                                }
                                                required
                                                className={
                                                    inputClass
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label
                                                className={
                                                    labelClass
                                                }
                                            >
                                                Siklus Pembayaran
                                            </label>

                                            <select
                                                name="billing_cycle"
                                                value={
                                                    form.billing_cycle
                                                }
                                                onChange={
                                                    handleChange
                                                }
                                                className={
                                                    inputClass
                                                }
                                            >
                                                <option value="monthly">
                                                    Bulanan
                                                </option>

                                                <option value="yearly">
                                                    Tahunan
                                                </option>
                                            </select>
                                        </div>
                                    </div>
                                </section>

                                <div className="h-px bg-slate-100" />

                                {/* Limits */}
                                <section>
                                    <div className="mb-4">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-500">
                                            Usage Limits
                                        </p>

                                        <h3 className="mt-1 text-base font-semibold text-[#1B2B45] dark:!text-[#F1F5F9]">
                                            Batas Penggunaan
                                        </h3>

                                        <p className="mt-1 text-xs text-slate-400">
                                            Kosongkan jika tidak ada
                                            batas.
                                        </p>
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        {[
                                            [
                                                "max_invoices",
                                                "Maksimal Invoice",
                                            ],
                                            [
                                                "max_products",
                                                "Maksimal Produk",
                                            ],
                                            [
                                                "max_customers",
                                                "Maksimal Customer",
                                            ],
                                            [
                                                "template_limit",
                                                "Batas Template",
                                            ],
                                        ].map(([name, label]) => (
                                            <div key={name}>
                                                <label
                                                    className={
                                                        labelClass
                                                    }
                                                >
                                                    {label}
                                                </label>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    name={name}
                                                    value={form[name]}
                                                    onChange={
                                                        handleChange
                                                    }
                                                    className={
                                                        inputClass
                                                    }
                                                    placeholder="Unlimited"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                <div className="h-px bg-slate-100" />

                                {/* Features */}
                                <section>
                                    <div className="mb-4">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-500">
                                            Plan Features
                                        </p>

                                        <h3 className="mt-1 text-base font-semibold text-[#1B2B45] dark:!text-[#F1F5F9]">
                                            Fitur Paket
                                        </h3>

                                        <p className="mt-1 text-xs text-slate-400">
                                            Satu fitur untuk setiap baris.
                                        </p>
                                    </div>

                                    <textarea
                                        name="features"
                                        value={form.features}
                                        onChange={handleChange}
                                        rows="4"
                                        className={inputClass}
                                        placeholder={
                                            "Invoice tanpa batas\nLaporan pembayaran\nTemplate premium"
                                        }
                                    />
                                </section>

                                {/* Active */}
                                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8FAFE] p-4 transition hover:border-blue-200 hover:bg-blue-50/30 dark:!border-[#405673] dark:!bg-[#17263B] dark:hover:!border-[#60A5FA]">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-700">
                                            Aktifkan Paket
                                        </p>

                                        <p className="mt-1 text-xs text-slate-400">
                                            Paket tersedia untuk
                                            pengguna.
                                        </p>
                                    </div>

                                    <input
                                        type="checkbox"
                                        name="is_active"
                                        checked={form.is_active}
                                        onChange={handleChange}
                                        className="h-5 w-5 cursor-pointer rounded border-slate-300 text-blue-600 accent-blue-600"
                                    />
                                </label>

                                {/* Actions */}
<div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end dark:!border-[#405673]">

    {/* TOMBOL BATAL */}
    <button
        type="button"
        onClick={closeForm}
        disabled={saving}
        className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition-all duration-200 ease-in-out hover:bg-slate-200 hover:text-slate-800 hover:shadow-md active:scale-95 disabled:opacity-50 dark:!text-[#AFC1DA] dark:hover:!bg-[#475569] dark:hover:!text-white"
    >
        Batal
    </button>

    {/* TOMBOL SIMPAN / BUAT */}
    <button
        type="submit"
        disabled={saving}
        className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-in-out hover:bg-blue-700 hover:shadow-lg active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm dark:!bg-[#0F766E] dark:hover:!bg-[#0D9488] dark:!text-white"
    >
        {saving ? (
            <>
                <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white align-middle" />
                Menyimpan...
            </>
        ) : editingId ? (
            "Simpan Perubahan"
        ) : (
            "Buat Paket"
        )}
    </button>

</div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Popup Konfirmasi Paket */}
                <ConfirmModal
                    open={Boolean(confirmAction)}
                    type={
                        confirmAction?.type === "delete"
                            ? "delete"
                            : "save"
                    }
                    title={
                        confirmAction?.type === "delete"
                            ? "Hapus Paket?"
                            : confirmAction?.plan?.is_active
                            ? "Nonaktifkan Paket?"
                            : "Aktifkan Paket?"
                    }
                    message={
                        confirmAction?.type === "delete"
                            ? `Apakah Anda yakin ingin menghapus paket "${confirmAction?.plan?.name}"? Tindakan ini tidak dapat dibatalkan.`
                            : confirmAction?.plan?.is_active
                            ? `Apakah Anda yakin ingin menonaktifkan paket "${confirmAction?.plan?.name}"?`
                            : `Apakah Anda yakin ingin mengaktifkan paket "${confirmAction?.plan?.name}"?`
                    }
                    confirmText={
                        confirmAction?.type === "delete"
                            ? "Ya, Hapus"
                            : confirmAction?.plan?.is_active
                            ? "Ya, Nonaktifkan"
                            : "Ya, Aktifkan"
                    }
                    cancelText="Batal"
                    loading={confirmLoading}
                    loadingText="Memproses..."
                    onConfirm={handleConfirmAction}
                    onCancel={() => {
                        if (!confirmLoading) {
                            setConfirmAction(null);
                        }
                    }}
                />
                
            </div>
        </main>
    );
}