import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import ConfirmModal from "../components/ConfirmModal";
import * as Select from "@radix-ui/react-select";

const getInitials = (name = "") =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("");

const formatTanggal = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

export default function AdminUsers() {
    const navigate = useNavigate();

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [search, setSearch] = useState("");

    const [editingUser, setEditingUser] = useState(null);

    const [form, setForm] = useState({
        name: "",
        email: "",
        role: "user",
    });

    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [userToDelete, setUserToDelete] = useState(null);

    const fetchUsers = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/admin/users", {
                params: search.trim() ? { search: search.trim() } : {},
            });

            const result = response.data?.users;

            setUsers(
                Array.isArray(result)
                    ? result
                    : Array.isArray(result?.data)
                    ? result.data
                    : []
            );
        } catch (err) {
            console.error("Gagal mengambil pengguna:", err);

            setError(
                err.response?.data?.message ||
                    "Gagal mengambil data pengguna."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, [search]);

    const openEdit = (user) => {
        setEditingUser(user);

        setForm({
            name: user.name || "",
            email: user.email || "",
            role: user.role || "user",
        });

        setError("");
        setSuccess("");
    };

    const closeEdit = () => {
        setEditingUser(null);

        setForm({
            name: "",
            email: "",
            role: "user",
        });
    };

    const handleUpdate = async (e) => {
        e.preventDefault();

        if (!editingUser) return;

        try {
            setSaving(true);
            setError("");

            const response = await api.put(
                `/admin/users/${editingUser.id}`,
                form
            );

            setSuccess(
                response.data?.message ||
                    "Pengguna berhasil diperbarui."
            );

            closeEdit();
            await fetchUsers();
        } catch (err) {
            console.error("Gagal update pengguna:", err);

            setError(
                err.response?.data?.message ||
                    "Gagal memperbarui pengguna."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
    if (!userToDelete || deletingId !== null) return;

    const user = userToDelete;

    try {
        setDeletingId(user.id);
        setError("");
        setSuccess("");

        const response = await api.delete(
            `/admin/users/${user.id}`
        );

        setUserToDelete(null);

        setSuccess(
            response.data?.message ||
            "Pengguna berhasil dihapus."
        );

        await fetchUsers();

    } catch (err) {
        console.error("Gagal hapus pengguna:", err);

        setError(
            err.response?.data?.message ||
            "Gagal menghapus pengguna."
        );

        setUserToDelete(null);

    } finally {
        setDeletingId(null);
    }
};

    return (
        <main className="min-h-screen w-full bg-[#F3F7FD] px-5 py-7 text-slate-800 dark:!bg-[#0B1220] dark:!text-[#E8EEF8] sm:px-8 lg:px-10">
            <div className="mx-auto max-w-[1500px] space-y-8">

                {/* Header */}
                <header className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                            <button
                                onClick={() => navigate("/admin/dashboard")}
                                className="text-blue-600 transition hover:text-blue-700"
                            >
                                InvoicePro
                            </button>

                            <span>/</span>

                            <span>Admin</span>

                            <span>/</span>

                            <span>Pengguna</span>
                        </div>

                        <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.045em] text-[#1B2B45] dark:!text-[#F1F5F9]">
                            Manajemen Pengguna
                        </h1>

                        <p className="mt-1.5 text-sm text-slate-500 dark:!text-[#AFC1DA]">
                            Kelola akun, informasi, dan hak akses pengguna.
                        </p>
                    </div>

                    <button
                        onClick={fetchUsers}
                        disabled={loading}
                        className="inline-flex items-center gap-2 rounded-xl border border-white bg-white/80 px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700 disabled:opacity-50 dark:!border-[#30435E] dark:!bg-[#17263B] dark:!text-[#E8EEF8] dark:hover:!bg-[#243955]"
                    >
                        <span className={loading ? "animate-spin" : ""}>
                            ↻
                        </span>

                        {loading ? "Memuat..." : "Refresh data"}
                    </button>
                </header>

                {/* Alerts */}
                {error && (
                    <div className="rounded-xl border border-red-100 bg-white px-4 py-3 text-sm text-red-600 shadow-[0_3px_16px_rgba(40,75,130,0.025)]">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="rounded-xl border border-emerald-100 bg-white px-4 py-3 text-sm text-emerald-600 shadow-[0_3px_16px_rgba(40,75,130,0.025)]">
                        {success}
                    </div>
                )}

                {/* Main Content */}
                <section className="overflow-hidden rounded-2xl border border-white bg-white shadow-[0_3px_16px_rgba(40,75,130,0.035)] dark:!border-[#30435E] dark:!bg-[#17263B]">

                    {/* Section Header */}
                    <div className="flex flex-col gap-5 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />

                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-500">
                                    User Management
                                </p>
                            </div>

                            <h2 className="mt-2 text-lg font-semibold tracking-tight text-[#1B2B45] dark:!text-[#F1F5F9]">
                                Daftar Pengguna
                            </h2>

                            <p className="mt-1 text-sm text-slate-500 dark:!text-[#AFC1DA]">
                                Kelola seluruh akun yang terdaftar di InvoicePro.
                            </p>
                        </div>

                        {/* Search */}
                        <div className="relative w-full sm:w-[300px]">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                ⌕
                            </span>

                            <input
                                type="text"
                                placeholder="Cari nama atau email..."
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFE] py-2.5 pl-9 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50 dark:!border-[#30435E] dark:!bg-[#0F1B2D] dark:!text-[#F1F5F9] dark:placeholder:!text-[#94A3B8] dark:focus:!border-[#4F86C6] dark:focus:!bg-[#17263B] dark:focus:!ring-[#30435E]"
                            />
                        </div>
                    </div>

                    {/* Table */}
                    {loading ? (
                        <div className="px-6 py-16 text-center">
                            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-blue-100 border-t-blue-500" />

                            <p className="mt-4 text-sm text-slate-500">
                                Memuat data pengguna...
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[760px] text-left text-sm">
                                <thead className="bg-[#F8FAFE] dark:!bg-[#20344F]">
                                     <tr className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:!text-[#AFC1DA]">
                                        <th className="px-6 py-4">
                                            Pengguna
                                        </th>

                                        <th className="px-6 py-4">
                                            Role
                                        </th>

                                        <th className="px-6 py-4">
                                            Tanggal Daftar
                                        </th>

                                        <th className="px-6 py-4 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100 dark:!divide-[#30435E]">
                                    {users.length > 0 ? (
                                        users.map((user) => (
                                            <tr
                                                key={user.id}
                                                className="group bg-white transition-colors hover:bg-[#F8FAFE] dark:!bg-[#17263B] dark:hover:!bg-[#243955]"
                                            >
                                                {/* User */}
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3.5">
                                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xs font-bold text-blue-600">
                                                            {getInitials(
                                                                user.name
                                                            )}
                                                        </div>

                                                        <div className="min-w-0">
                                                            <p className="truncate font-semibold text-[#1B2B45] dark:!text-[#F1F5F9]">
                                                                {user.name}
                                                            </p>

                                                            <p className="mt-1 truncate text-xs text-slate-400 dark:!text-[#AFC1DA]">
                                                                {user.email}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Role */}
                                                <td className="px-6 py-4">
                                                    <span
                                                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                                                            user.role === "admin"
                                                                ? "bg-purple-100 text-purple-700 dark:!bg-[#37265C] dark:!text-[#D8B4FE]"
                                                                : "bg-blue-100 text-blue-700 dark:!bg-[#1E3A5F] dark:!text-[#93C5FD]"
                                                        }`}
                                                    >
                                                        <span className="h-1.5 w-1.5 rounded-full bg-current" />

                                                        {user.role === "admin"
                                                            ? "Admin"
                                                            : "User"}
                                                    </span>
                                                </td>

                                                {/* Date */}
                                                <td className="px-6 py-4 text-sm text-slate-500 dark:!text-[#AFC1DA]">
                                                    {formatTanggal(
                                                        user.created_at
                                                    )}
                                                </td>

                                                {/* Actions */}
                                                <td className="px-6 py-4">
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            onClick={() =>
                                                                openEdit(user)
                                                            }
                                                            className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition-all duration-200 ease-in-out hover:bg-blue-50 hover:text-blue-600 dark:!text-[#93C5FD] dark:hover:!bg-[#2563EB] dark:hover:!text-white"
                                                        >
                                                            Edit
                                                        </button>

                                                        <button
                                                            onClick={() => setUserToDelete(user)}

                                                            disabled={
                                                                deletingId ===
                                                                user.id
                                                            }
                                                            className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-400 transition-all duration-200 ease-in-out hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:!text-[#FDA4AF] dark:hover:!bg-[#DC2626] dark:hover:!text-white"
                                                        >
                                                            {deletingId ===
                                                            user.id
                                                                ? "Menghapus..."
                                                                : "Hapus"}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="4"
                                                className="px-6 py-16 text-center"
                                            >
                                                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 text-slate-300">
                                                    <span className="text-lg">
                                                        ○
                                                    </span>
                                                </div>

                                                <p className="mt-4 font-semibold text-slate-700">
                                                    Pengguna tidak ditemukan
                                                </p>

                                                <p className="mt-1 text-sm text-slate-400">
                                                    Coba gunakan kata pencarian
                                                    lain.
                                                </p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Footer */}
                    <div className="border-t border-slate-100 bg-[#FBFCFE] px-6 py-4 dark:!border-[#30435E] dark:!bg-[#17263B]">
                        <p className="text-xs text-slate-400 dark:!text-[#AFC1DA]">
                            Menampilkan{" "}
                            <span className="font-semibold text-slate-500 dark:!text-[#F1F5F9]">
                                {users.length}
                            </span>{" "}
                            pengguna pada halaman ini.
                        </p>
                    </div>
                </section>

                {/* Edit Modal */}
                {editingUser && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-[#16243A]/45 p-4 backdrop-blur-sm [width:100vw]"
                        onMouseDown={(e) => {
                            if (
                                e.target === e.currentTarget &&
                                !saving
                            ) {
                                closeEdit();
                            }
                        }}
                    >
                        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white bg-white shadow-[0_24px_70px_rgba(25,45,75,0.18)]">

                            {/* Modal Header */}
                            <div className="border-b border-slate-100 px-6 py-6">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />

                                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-500">
                                                Account Settings
                                            </p>
                                        </div>

                                        <h3 className="mt-2 text-xl font-semibold tracking-tight text-[#1B2B45] dark:!text-[#F1F5F9]">
                                            Edit Pengguna
                                        </h3>

                                        <p className="mt-1 text-sm text-slate-500">
                                            Perbarui informasi dan hak akses
                                            akun.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={closeEdit}
                                        disabled={saving}
                                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-50 hover:text-slate-600"
                                    >
                                        ×
                                    </button>
                                </div>
                            </div>

                            {/* Form */}
                            <form
                                onSubmit={handleUpdate}
                                className="p-6"
                            >
                                <div className="space-y-5">
                                    <div>
                                        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            Nama Lengkap
                                        </label>

                                        <input
                                            required
                                            maxLength={255}
                                            value={form.name}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    name: e.target.value,
                                                })
                                            }
                                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            Email
                                        </label>

                                        <input
                                            required
                                            type="email"
                                            value={form.email}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    email: e.target.value,
                                                })
                                            }
                                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-50"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            Role Pengguna
                                        </label>

                                        <Select.Root
                                            modal={false}
                                            value={form.role}
                                            onValueChange={(value) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    role: value,
                                                }))
                                            }
                                        >
                                            <Select.Trigger
                                                aria-label="Role Pengguna"
                                                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition-all duration-200 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 dark:!border-[#30435E] dark:!bg-[#0F1B2D] dark:!text-[#F1F5F9] dark:focus:!border-[#60A5FA]"
                                            >
                                                <Select.Value placeholder="Pilih Role" />
                                                <Select.Icon className="ml-3 shrink-0 text-slate-400 dark:text-[#AFC1DA]">
                                                    <svg
                                                        width="16"
                                                        height="16"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        aria-hidden="true"
                                                    >
                                                        <path d="m6 9 6 6 6-6" />
                                                    </svg>
                                                </Select.Icon>
                                            </Select.Trigger>

                                            <Select.Portal>
                                                <Select.Content
                                                    position="popper"
                                                    side="bottom"
                                                    align="start"
                                                    sideOffset={6}
                                                    avoidCollisions={false}
                                                    className="z-[100] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:!border-[#30435E] dark:!bg-[#17263B]"
                                                >
                                                    <Select.Viewport>
                                                        {[
                                                            { value: "user", label: "User" },
                                                            { value: "admin", label: "Admin" },
                                                        ].map((option) => (
                                                            <Select.Item
                                                                key={option.value}
                                                                value={option.value}
                                                                className="relative flex cursor-pointer select-none items-center rounded-lg px-4 py-3 text-sm text-slate-700 outline-none transition-colors data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 dark:!text-[#F1F5F9] dark:data-[highlighted]:!bg-[#23476C] dark:data-[highlighted]:!text-white"
                                                            >
                                                                <Select.ItemText>{option.label}</Select.ItemText>
                                                            </Select.Item>
                                                        ))}
                                                    </Select.Viewport>
                                                </Select.Content>
                                            </Select.Portal>
                                        </Select.Root>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="mt-8 flex justify-end gap-3">
                                    <button
                                        type="button"
                                        onClick={closeEdit}
                                        disabled={saving}
                                        className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition-all duration-200 ease-in-out hover:bg-slate-200 hover:text-slate-800 hover:shadow-md active:scale-95 disabled:opacity-50 dark:!text-[#AFC1DA] dark:hover:!bg-[#475569] dark:hover:!text-white"
                                    >
                                        Batal
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-in-out hover:bg-blue-700 hover:shadow-lg active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm dark:!bg-[#0F766E] dark:hover:!bg-[#0D9488] dark:!text-white"
                                    >
                                        {saving
                                            ? "Menyimpan..."
                                            : "Simpan Perubahan"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                 {/* Konfirmasi Hapus Pengguna */}
    <ConfirmModal
        open={Boolean(userToDelete)}
        type="delete"
        title="Hapus Pengguna?"
        message={`Apakah Anda yakin ingin menghapus akun "${userToDelete?.name || ""}"? Tindakan ini tidak dapat dibatalkan.`}
        confirmText="Ya, Hapus"
        cancelText="Batal"
        loading={deletingId !== null}
        loadingText="Menghapus..."
        onConfirm={handleDelete}
        onCancel={() => {
            if (deletingId === null) {
                setUserToDelete(null);
            }
        }}
    />

            </div>
        </main>
    );
}