import { useEffect, useMemo, useState } from "react";

import { useTranslation } from "react-i18next";

import ConfirmModal from "../../components/ConfirmModal";

import UpgradeModal from "../../components/UpgradeModal";

import ToastNotification from "../../components/ToastNotification";

import {

    getCustomers,

    deleteCustomer,

    createCustomer,

    updateCustomer,

} from "../../api/customers";

/* =========================================================

   EMPTY FORM

========================================================= */

const emptyForm = {

    name: "",

    company_name: "",

    email: "",

    phone: "",

    address: "",

};

/* =========================================================

   VALIDATION

========================================================= */

function validateCustomerForm(form) {

    const errors = {};

    const name = form.name.trim();

    const email = form.email.trim();

    const phone = form.phone.trim();

    // Customer name

    if (!name) {

        errors.name = "Customer name is required.";

    } else if (name.length < 2) {

        errors.name = "Customer name must be at least 2 characters.";

    }

    // Email

    if (email) {

        const emailPattern =

            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {

            errors.email = "Please enter a valid email address.";

        }

    }

    // Phone

    if (phone) {

        const phonePattern =

            /^[0-9+\\-\s()]{7,20}$/;

        if (!phonePattern.test(phone)) {

            errors.phone = "Please enter a valid phone number.";

        }

    }

    return errors;

}

/* =========================================================

   MAIN COMPONENT

========================================================= */

export default function Customers() {

    const { t } = useTranslation();

    const [customers, setCustomers] = useState([]);

    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);

    const [showUpgradeModal, setShowUpgradeModal] =

        useState(false);

    const [editId, setEditId] = useState(null);

    const [search, setSearch] = useState("");

    const [saving, setSaving] = useState(false);

    const [showSaveConfirm, setShowSaveConfirm] = useState(false);

    // Toast notification CRUD Customer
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

const closeToast = () => {
    setToast((prev) => ({
        ...prev,
        open: false,
    }));
};

    const [form, setForm] = useState(emptyForm);

    // Form validation errors

    const [errors, setErrors] = useState({});

    // General backend error

    const [formError, setFormError] = useState("");

    // Delete confirmation

    const [deleteTarget, setDeleteTarget] = useState(null);

    // Delete loading

    const [deleting, setDeleting] = useState(false);

    /* =====================================================

       LOAD CUSTOMERS

    ===================================================== */

    useEffect(() => {

        loadCustomers();

    }, []);

    async function loadCustomers() {

        try {

            setLoading(true);

            const data = await getCustomers();

            setCustomers(

                data?.customers ?? data ?? []

            );

        } catch (error) {

            console.error(

                "Failed to load customers:",

                error

            );

        } finally {

            setLoading(false);

        }

    }

    /* =====================================================

       OPEN CREATE

    ===================================================== */

    function openCreate() {

        setEditId(null);

        setForm(emptyForm);

        setErrors({});

        setFormError("");

        setShowModal(true);

    }

    /* =====================================================

       OPEN EDIT

    ===================================================== */

    function openEdit(customer) {

        setEditId(customer.id);

        setForm({

            name: customer.name ?? "",

            company_name: customer.company_name ?? "",

            email: customer.email ?? "",

            phone: customer.phone ?? "",

            address: customer.address ?? "",

        });

        setErrors({});

        setFormError("");

        setShowModal(true);

    }

    /* =====================================================

       CLOSE FORM MODAL

    ===================================================== */

    function closeModal() {

        if (saving) return;

        setShowModal(false);

        setEditId(null);

        setForm(emptyForm);

        setErrors({});

        setFormError("");

    }

    /* =====================================================

       UPDATE FORM

    ===================================================== */

    function updateFormField(field, value) {

        setForm((current) => ({

            ...current,

            [field]: value,

        }));

        // Remove error for the field being edited

        setErrors((current) => {

            if (!current[field]) {

                return current;

            }

            const next = {

                ...current,

            };

            delete next[field];

            return next;

        });

        // Remove general backend error when user edits

        if (formError) {

            setFormError("");

        }

    }

    /* =====================================================

   SUBMIT

===================================================== */

function handleSubmit(event) {

    event.preventDefault();

    // Bersihkan error sebelumnya

    setErrors({});

    setFormError("");

    // Validasi form

    const validationErrors = validateCustomerForm(form);

    if (Object.keys(validationErrors).length > 0) {

        setErrors(validationErrors);

        return;

    }

    // Validasi lolos → tampilkan popup

    setShowSaveConfirm(true);

}

async function confirmSave() {

    if (saving) return;

    try {

        setSaving(true);

        setFormError("");

        const isEditing = Boolean(editId);

if (isEditing) {
    await updateCustomer(editId, form);
} else {
    await createCustomer(form);
}

        // Tutup confirmation popup

        setShowSaveConfirm(false);

        // Tutup form

        setShowModal(false);

        // Reset form

        setEditId(null);

        setForm(emptyForm);

        setErrors({});

        // Refresh data

        await loadCustomers();

        // Tampilkan toast setelah berhasil menyimpan
showToast(
    isEditing
        ? "Customer Berhasil Diperbarui"
        : "Customer Berhasil Ditambahkan",
    isEditing
        ? "Perubahan data customer berhasil disimpan."
        : "Customer baru berhasil ditambahkan ke daftar."
);

    } catch (error) {

        console.error(

            "Failed to save customer:",

            error?.response?.data || error

        );

        const backendMessage =

            error?.response?.data?.message;

        const backendErrors =

            error?.response?.data?.errors;

        // Backend validation

        if (backendErrors) {

            const formattedErrors = {};

            Object.entries(

                backendErrors

            ).forEach(([field, messages]) => {

                formattedErrors[field] =

                    Array.isArray(messages)

                        ? messages[0]

                        : String(messages);

            });

            setShowSaveConfirm(false);

            setErrors(formattedErrors);

            return;

        }

        // Error biasa

        setShowSaveConfirm(false);

        setFormError(

            backendMessage ||

            "Failed to save customer. Please try again."

        );

    } finally {

        setSaving(false);

    }

}

    /* =====================================================

       OPEN DELETE CONFIRMATION

    ===================================================== */

    function handleDelete(id) {

        const customer =

            customers.find(

                (item) => item.id === id

            );

        if (!customer) return;

        setDeleteTarget(customer);

    }

    /* =====================================================

       CLOSE DELETE CONFIRMATION

    ===================================================== */

    function closeDeleteModal() {

        if (deleting) return;

        setDeleteTarget(null);

    }

    /* =====================================================

       CONFIRM DELETE

    ===================================================== */

    async function confirmDelete() {

        if (!deleteTarget) return;

        try {

            setDeleting(true);

            await deleteCustomer(deleteTarget.id);

            setDeleteTarget(null);

            await loadCustomers();

            // Notifikasi berhasil menghapus customer
            showToast(
                "Customer Berhasil Dihapus",
                "Data customer berhasil dihapus dari daftar."
            );

        } catch (error) {

            console.error(

                "Failed to delete customer:",

                error

            );

            setDeleteTarget(null);

            // We use a custom message instead of window\.alert

            setFormError(

                "Failed to delete customer. Please try again."

            );

        } finally {

            setDeleting(false);

        }

    }

    /* =====================================================

       FILTER

    ===================================================== */

    const filteredCustomers = useMemo(() => {

        const keyword =

            search.trim().toLowerCase();

        if (!keyword) {

            return customers;

        }

        return customers.filter((customer) => {

            const name =

                customer.name ?? "";

            const company =

                customer.company_name ?? "";

            const email =

                customer.email ?? "";

            const phone =

                customer.phone ?? "";

            return (

                name

                    .toLowerCase()

                    .includes(keyword) ||

                company

                    .toLowerCase()

                    .includes(keyword) ||

                email

                    .toLowerCase()

                    .includes(keyword) ||

                phone

                    .toLowerCase()

                    .includes(keyword)

            );

        });

    }, [customers, search]);

    /* =====================================================

       LOADING

    ===================================================== */

    if (loading) {

        return (

            <div className="customers-page space-y-6">

                <div className="space-y-2">

                    <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />

                    <div className="h-4 w-72 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />

                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                    <LoadingCard />

                    <LoadingCard />

                    <LoadingCard />

                </div>

                <div className="h-96 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700" />

            </div>

        );

    }

    /* =====================================================

       RENDER

    ===================================================== */

    return (

        <div className="customers-page space-y-6">

            {/* =================================================

                HEADER

            ================================================= */}

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

                <div>

                    <p className="text-sm font-medium customers-muted">

                        Customer Management

                    </p>

                    <h1 className="mt-1 text-3xl font-bold tracking-tight customers-heading">

                        Customers

                    </h1>

                    <p className="mt-2 text-sm customers-muted">

                        Manage your customers and keep their information organized.

                    </p>

                </div>

                <button

                    type="button"

                    onClick={openCreate}

                    className="

                        inline-flex

                        h-11

                        items-center

                        justify-center

                        gap-2

                        rounded-xl

                        theme-primary-button

                        px-5

                        text-sm

                        font-semibold

                        text-white

                        transition

                        hover:brightness-95

                    "

                >

                    <PlusIcon />

                    Add Customer

                </button>

            </div>

            {/* =================================================

                GENERAL ERROR

            ================================================= */}

            {formError && !showModal && (

                <div

                    className="

                        flex

                        items-start

                        gap-3

                        rounded-xl

                        border

                        border-red-200

                        bg-red-50

                        px-4

                        py-3

                        text-sm

                        text-red-700

                    "

                >

                    <ErrorIcon />

                    <p>

                        {formError}

                    </p>

                    <button

                        type="button"

                        onClick={() =>

                            setFormError("")

                        }

                        className="

                            ml-auto

                            text-red-500

                            hover:text-red-700

                        "

                    >

                        ×

                    </button>

                </div>

            )}

            {/* =================================================

                SUMMARY

            ================================================= */}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                <SummaryCard

                    title="Total Customers"

                    value={customers.length}

                    description="Customers in your database"

                    icon={<CustomerIcon />}

                />

                <SummaryCard

                    title="Companies"

                    value={

                        customers.filter(

                            (customer) =>

                                customer.company_name

                        ).length

                    }

                    description="Customers with company information"

                    icon={<CompanyIcon />}

                />

                <SummaryCard

                    title="Search Results"

                    value={filteredCustomers.length}

                    description="Customers matching your search"

                    icon={<SearchIcon />}

                />

            </div>

            {/* =================================================

                CUSTOMER LIST

            ================================================= */}

            <div className="customers-card overflow-hidden rounded-2xl border">

                {/* HEADER */}

                <div className="customers-card-header flex flex-col gap-4 border-b p-5 sm:flex-row sm:items-center sm:justify-between">

                    <div>

                        <h2 className="text-base font-bold customers-heading">

                            Customer List

                        </h2>

                        <p className="mt-1 text-xs customers-muted">

                            View and manage all your customers.

                        </p>

                    </div>

                    <div className="relative w-full sm:w-72">

                        <div

                            className="

                                pointer-events-none

                                absolute

                                inset-y-0

                                left-0

                                flex

                                items-center

                                pl-3

                                text-slate-400

                            "

                        >

                            <SearchIcon />

                        </div>

                        <input

                            type="text"

                            value={search}

                            onChange={(event) =>

                                setSearch(

                                    event.target.value

                                )

                            }

                            placeholder="Search customers..."

                            className="

                                h-10

                                w-full

                                rounded-xl

                                border

                                border-slate-200

                                bg-slate-50

                                pl-10

                                pr-4

                                text-sm

                                text-slate-900

                                outline-none

                                placeholder:text-slate-400

                                focus:border-slate-400

                                focus:bg-white

                            "

                        />

                    </div>

                </div>

                {/* EMPTY */}

                {filteredCustomers.length === 0 ? (

                    <EmptyState

                        hasSearch={Boolean(search)}

                        onCreate={openCreate}

                        onClear={() => setSearch("")}

                    />

                ) : (

                    <>

                        {/* DESKTOP */}

                        <div className="hidden overflow-x-auto md:block">

                            <table className="customers-table w-full">

                                <thead>

                                    <tr className="customers-table-head border-b">

                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Customer

                                        </th>

                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Company

                                        </th>

                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Contact

                                        </th>

                                        <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Actions

                                        </th>

                                    </tr>

                                </thead>

                                <tbody className="customers-table-body divide-y">

                                    {filteredCustomers.map(

                                        (customer) => (

                                            <CustomerRow

                                                key={customer.id}

                                                customer={customer}

                                                onEdit={openEdit}

                                                onDelete={handleDelete}

                                            />

                                        )

                                    )}

                                </tbody>

                            </table>

                        </div>

                        {/* MOBILE */}

                        <div className="divide-y divide-slate-100 md:hidden">

                            {filteredCustomers.map(

                                (customer) => (

                                    <MobileCustomer

                                        key={customer.id}

                                        customer={customer}

                                        onEdit={openEdit}

                                        onDelete={handleDelete}

                                    />

                                )

                            )}

                        </div>

                    </>

                )}

            </div>

            {/* =================================================

    ADD / EDIT MODAL

================================================= */}

{showModal && (

    <CustomerModal

        editId={editId}

        form={form}

        errors={errors}

        formError={formError}

        setForm={setForm}

        updateFormField={updateFormField}

        saving={saving}

        onClose={closeModal}

        onSubmit={handleSubmit}

    />

)}

{/* =================================================

    SAVE CONFIRMATION

================================================= */}

{showSaveConfirm && (
    <ConfirmModal
        open={showSaveConfirm}
        type="save"
        title={
            editId
                ? t("customerSaveChangesTitle")
                : t("customerSaveTitle")
        }
        message={
            editId
                ? t("customerSaveChangesMessage", {
                    name: form.name || t("thisCustomer"),
                  })
                : t("customerAddMessage", {
                    name: form.name || t("thisCustomer"),
                  })
        }
        confirmText={t("yes")}
        cancelText={t("cancel")}
        loading={saving}
        loadingText={t("saving")}
        onConfirm={confirmSave}
        onCancel={() => {
            if (!saving) {
                setShowSaveConfirm(false);
            }
        }}
    />
)}

            {/* =================================================

                DELETE CONFIRMATION

            ================================================= */}

            {deleteTarget && (

                <DeleteConfirmModal

                    customer={deleteTarget}

                    deleting={deleting}

                    onCancel={closeDeleteModal}

                    onConfirm={confirmDelete}

                />

            )}

            {/* =================================================

                UPGRADE MODAL

            ================================================= */}

            <UpgradeModal

                open={showUpgradeModal}

                onClose={() =>

                    setShowUpgradeModal(false)

                }

            />
            {/* TOAST NOTIFICATION CRUD CUSTOMER */}
<ToastNotification
    key={toast.id}
    open={toast.open}
    type={toast.type}
    title={toast.title}
    message={toast.message}
    onClose={closeToast}
/>

        </div>

    );

}

/* =========================================================

   SUMMARY CARD

========================================================= */

function SummaryCard({

    title,

    value,

    description,

    icon,

}) {

    return (

        <div className="customers-card rounded-2xl border p-5">

            <div className="flex items-start justify-between">

                <div>

                    <p className="text-sm font-medium customers-muted">

                        {title}

                    </p>

                    <p className="mt-2 text-2xl font-bold text-slate-900">

                        {value}

                    </p>

                </div>

                <div className="customers-accent-icon flex h-11 w-11 items-center justify-center rounded-xl">

                    {icon}

                </div>

            </div>

            <p className="mt-5 text-xs text-slate-400">

                {description}

            </p>

        </div>

    );

}

/* =========================================================

   CUSTOMER ROW

========================================================= */

function CustomerRow({

    customer,

    onEdit,

    onDelete,

}) {

    return (

        <tr className="customers-table-row transition">

            <td className="px-6 py-4">

                <div className="flex items-center gap-3">

                    <Avatar name={customer.name} />

                    <div className="min-w-0">

                        <p className="truncate text-sm font-semibold customers-heading">

                            {customer.name ||

                                "Unnamed Customer"}

                        </p>

                        <p className="truncate text-xs text-slate-400">

                            {customer.email ||

                                "No email"}

                        </p>

                    </div>

                </div>

            </td>

            <td className="px-6 py-4 text-sm text-slate-600">

                {customer.company_name || "—"}

            </td>

            <td className="px-6 py-4">

                <p className="text-sm customers-body-text">

                    {customer.phone || "—"}

                </p>

                <p className="mt-1 max-w-xs truncate text-xs text-slate-400">

                    {customer.address ||

                        "No address"}

                </p>

            </td>

            <td className="px-6 py-4">

                <div className="flex justify-end gap-2">

                    <button

                        type="button"

                        onClick={() =>

                            onEdit(customer)

                        }

                        className="

                            inline-flex

                            h-9

                            items-center

                            gap-2

                            rounded-lg

                            border

                            border-slate-200

                            bg-white

                            px-3

                            text-xs

                            font-semibold

                            text-slate-600

                            hover:bg-slate-50

                        "

                    >

                        <EditIcon />

                        Edit

                    </button>

                    <button

                        type="button"

                        onClick={() =>

                            onDelete(customer.id)

                        }

                        className="

                            inline-flex

                            h-9

                            items-center

                            gap-2

                            rounded-lg

                            border

                            border-red-100

                            bg-red-50

                            px-3

                            text-xs

                            font-semibold

                            text-red-600

                            hover:bg-red-100

                        "

                    >

                        <DeleteIcon />

                        Delete

                    </button>

                </div>

            </td>

        </tr>

    );

}

/* =========================================================

   MOBILE CUSTOMER

========================================================= */

function MobileCustomer({

    customer,

    onEdit,

    onDelete,

}) {

    return (

        <div className="p-5">

            <div className="flex items-center gap-3">

                <Avatar name={customer.name} />

                <div className="min-w-0">

                    <p className="truncate text-sm font-semibold customers-heading">

                        {customer.name ||

                            "Unnamed Customer"}

                    </p>

                    <p className="truncate text-xs text-slate-400">

                        {customer.company_name ||

                            "No company"}

                    </p>

                </div>

            </div>

            <div className="customers-inset mt-4 space-y-2 rounded-xl p-4">

                <p className="text-xs customers-body-text">

                    {customer.email ||

                        "No email"}

                </p>

                <p className="text-xs customers-body-text">

                    {customer.phone ||

                        "No phone"}

                </p>

                <p className="text-xs leading-5 customers-body-text">

                    {customer.address ||

                        "No address"}

                </p>

            </div>

            <div className="mt-4 flex gap-2">

                <button

                    type="button"

                    onClick={() =>

                        onEdit(customer)

                    }

                    className="

                        flex

                        flex-1

                        items-center

                        justify-center

                        gap-2

                        rounded-lg

                        border

                        border-slate-200

                        px-3

                        py-2.5

                        text-xs

                        font-semibold

                        text-slate-600

                    "

                >

                    <EditIcon />

                    Edit

                </button>

                <button

                    type="button"

                    onClick={() =>

                        onDelete(customer.id)

                    }

                    className="

                        flex

                        flex-1

                        items-center

                        justify-center

                        gap-2

                        rounded-lg

                        bg-red-50

                        px-3

                        py-2.5

                        text-xs

                        font-semibold

                        text-red-600

                    "

                >

                    <DeleteIcon />

                    Delete

                </button>

            </div>

        </div>

    );

}

/* =========================================================

   AVATAR

========================================================= */

function Avatar({ name }) {

    const initial =

        name?.trim()?.charAt(0)?.toUpperCase() ||

        "C";

    return (

        <div className="

            flex

            h-10

            w-10

            shrink-0

            items-center

            justify-center

            rounded-xl

            theme-primary-button

            text-xs

            font-bold

            text-white

        ">

            {initial}

        </div>

    );

}

/* =========================================================

   EMPTY STATE

========================================================= */

function EmptyState({

    hasSearch,

    onCreate,

    onClear,

}) {

    return (

        <div className="px-6 py-16 text-center">

            <div className="

                mx-auto

                flex

                h-14

                w-14

                items-center

                justify-center

                rounded-2xl

                bg-slate-100

                text-slate-400

            ">

                {hasSearch

                    ? <SearchIcon />

                    : <CustomerIcon />

                }

            </div>

            <h3 className="mt-4 text-sm font-semibold text-slate-900">

                {hasSearch

                    ? "No customers found"

                    : "No customers yet"}

            </h3>

            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-400">

                {hasSearch

                    ? "Try a different search keyword."

                    : "Add your first customer to start managing your clients."}

            </p>

            {hasSearch ? (

                <button

                    type="button"

                    onClick={onClear}

                    className="

                        mt-5

                        rounded-xl

                        border

                        border-slate-200

                        px-4

                        py-2.5

                        text-xs

                        font-semibold

                        text-slate-700

                        hover:bg-slate-50

                    "

                >

                    Clear Search

                </button>

            ) : (

                <button

                    type="button"

                    onClick={onCreate}

                    className="

                        mt-5

                        inline-flex

                        items-center

                        gap-2

                        rounded-xl

                        theme-primary-button

                        px-4

                        py-2.5

                        text-xs

                        font-semibold

                        text-white

                        hover:brightness-95

                    "

                >

                    <PlusIcon />

                    Add Customer

                </button>

            )}

        </div>

    );

}

/* =========================================================

   CUSTOMER MODAL

========================================================= */

function CustomerModal({

    editId,

    form,

    errors,

    formError,

    updateFormField,

    saving,

    onClose,

    onSubmit,

}) {

    return (

       
<div className="
    fixed
    inset-0
    z-50
    flex
    items-center
    justify-center
    bg-slate-900/40
    backdrop-blur-sm
    p-4
">


            <form

                onSubmit={onSubmit}

                noValidate

                className="

                    w-full

                    max-w-lg

                    overflow-hidden

                    rounded-2xl

                    bg-white

                    shadow-2xl

                "

            >

                {/* HEADER */}

                <div className="

                    flex

                    items-center

                    justify-between

                    border-b

                    border-slate-100

                    px-6

                    py-5

                ">

                    <div>

                        <h2 className="

                            text-lg

                            font-bold

                            text-slate-900

                        ">

                            {editId

                                ? "Edit Customer"

                                : "Add Customer"}

                        </h2>

                        <p className="

                            mt-1

                            text-xs

                            text-slate-400

                        ">

                            {editId

                                ? "Update customer information."

                                : "Add a new customer to your database."}

                        </p>

                    </div>

                    <button

                        type="button"

                        onClick={onClose}

                        disabled={saving}

                        className="

                            flex

                            h-9

                            w-9

                            items-center

                            justify-center

                            rounded-lg

                            text-slate-400

                            hover:bg-slate-100

                            hover:text-slate-700

                            disabled:opacity-50

                        "

                    >

                        <CloseIcon />

                    </button>

                </div>

                {/* BODY */}

                <div className="

                    max-h-[70vh]

                    space-y-4

                    overflow-y-auto

                    px-6

                    py-6

                ">

                    {/* GENERAL ERROR */}

                    {formError && (

                        <div className="

                            flex

                            items-start

                            gap-3

                            rounded-xl

                            border

                            border-red-200

                            bg-red-50

                            px-4

                            py-3

                            text-xs

                            text-red-700

                        ">

                            <ErrorIcon />

                            <p>

                                {formError}

                            </p>

                        </div>

                    )}

                    {/* NAME */}

                    <Field

                        label="Customer Name"

                        required

                        error={errors.name}

                    >

                        <input

                            type="text"

                            value={form.name}

                            onChange={(event) =>

                                updateFormField(

                                    "name",

                                    event.target.value

                                )

                            }

                            placeholder="Enter customer name"

                            className={`

                                customer-input

                                ${

                                    errors.name

                                        ? "border-red-300 bg-red-50 focus:border-red-400"

                                        : ""

                                }

                            `}

                            autoFocus

                        />

                    </Field>

                    {/* COMPANY */}

                    <Field

                        label="Company Name"

                        error={errors.company_name}

                    >

                        <input

                            type="text"

                            value={form.company_name}

                            onChange={(event) =>

                                updateFormField(

                                    "company_name",

                                    event.target.value

                                )

                            }

                            placeholder="Enter company name"

                            className={`

                                customer-input

                                ${

                                    errors.company_name

                                        ? "border-red-300 bg-red-50"

                                        : ""

                                }

                            `}

                        />

                    </Field>

                    {/* EMAIL + PHONE */}

                    <div className="grid gap-4 sm:grid-cols-2">

                        <Field

                            label="Email"

                            error={errors.email}

                        >

                            <input

                                type="email"

                                value={form.email}

                                onChange={(event) =>

                                    updateFormField(

                                        "email",

                                        event.target.value

                                    )

                                }

                                placeholder="customer@email.com"

                                className={`

                                    customer-input

                                    ${

                                        errors.email

                                            ? "border-red-300 bg-red-50 focus:border-red-400"

                                            : ""

                                    }

                                `}

                            />

                        </Field>

                        <Field

                            label="Phone"

                            error={errors.phone}

                        >

                            <input

                                type="tel"

                                value={form.phone}

                                onChange={(event) =>

                                    updateFormField(

                                        "phone",

                                        event.target.value

                                    )

                                }

                                placeholder="Phone number"

                                className={`

                                    customer-input

                                    ${

                                        errors.phone

                                            ? "border-red-300 bg-red-50 focus:border-red-400"

                                            : ""

                                    }

                                `}

                            />

                        </Field>

                    </div>

                    {/* ADDRESS */}

                    <Field

                        label="Address"

                        error={errors.address}

                    >

                        <textarea

                            value={form.address}

                            onChange={(event) =>

                                updateFormField(

                                    "address",

                                    event.target.value

                                )

                            }

                            placeholder="Customer address"

                            rows={3}

                            className={`

                                customer-input

                                resize-none

                                ${

                                    errors.address

                                        ? "border-red-300 bg-red-50"

                                        : ""

                                }

                            `}

                        />

                    </Field>

                </div>

                {/* FOOTER */}

                <div className="

                    flex

                    justify-end

                    gap-3

                    border-t

                    border-slate-100

                    bg-slate-50

                    p-4

                ">

                    <button

                        type="button"

                        onClick={onClose}

                        disabled={saving}

                        className="

                            rounded-xl

                            border

                            border-slate-200

                            bg-white

                            px-4

                            py-2.5

                            text-sm

                            font-semibold

                            text-slate-600

                            hover:bg-slate-50

                            disabled:opacity-50

                        "

                    >

                        Cancel

                    </button>

                    <button

                        type="submit"

                        disabled={saving}

                        className="

                            inline-flex

                            min-w-[130px]

                            items-center

                            justify-center

                            rounded-xl

                            theme-primary-button

                            px-5

                            py-2.5

                            text-sm

                            font-semibold

                            text-white

                            hover:brightness-95

                            disabled:cursor-not-allowed

                            disabled:opacity-50

                        "

                    >

                        {saving ? (

                            <>

                                <LoadingSpinner />

                                <span className="ml-2">

                                    Saving...

                                </span>

                            </>

                        ) : (

                            editId

                                ? "Save Changes"

                                : "Add Customer"

                        )}

                    </button>

                </div>

            </form>

        </div>

    );

}

/* =========================================================

   FIELD COMPONENT

========================================================= */

function Field({

    label,

    required = false,

    error,

    children,

}) {

    return (

        <div className="space-y-1.5">

            <label

                className="

                    block

                    text-xs

                    font-semibold

                    text-slate-700

                "

            >

                {label}

                {required && (

                    <span className="ml-1 text-red-500">

                        *

                    </span>

                )}

            </label>

            {children}

            {error && (

                <p className="text-[11px] leading-4 text-red-600">

                    {error}

                </p>

            )}

        </div>

    );

}

/* =========================================================

   DELETE CONFIRMATION MODAL

========================================================= */

function DeleteConfirmModal({

    customer,

    deleting,

    onCancel,

    onConfirm,

}) {

    const { t } = useTranslation();
    return (

        <div

            className="

                fixed

                inset-0

                z-[60]

                flex

                items-center

                justify-center

                bg-slate-900/40

                px-4

                backdrop-blur-[5px]

            "

            onMouseDown={(event) => {

                if (

                    event.target === event.currentTarget &&

                    !deleting

                ) {

                    onCancel();

                }

            }}

        >

            {/* =================================================

                MODAL

            ================================================= */}

            <div

                className="

                    w-full

                    max-w-[560px]

                    overflow-hidden

                    rounded-2xl

                    bg-white

                    px-8

                    pb-8

                    pt-8

                    text-center

                    shadow-[0_20px_60px_rgba(15,23,42,0.18)]

                    sm:px-10

                "

                onMouseDown={(event) => {

                    event.stopPropagation();

                }}

            >

                {/* =================================================

                    WARNING ICON

                ================================================= */}

                <div

                    className="

                        mx-auto

                        flex

                        h-[82px]

                        w-[82px]

                        items-center

                        justify-center

                        rounded-full

                        border-[4px]

                        border-orange-200

                        text-orange-300

                    "

                >

                    <svg

                        width="38"

                        height="38"

                        viewBox="0 0 24 24"

                        fill="none"

                        stroke="currentColor"

                        strokeWidth="1.8"

                        strokeLinecap="round"

                        strokeLinejoin="round"

                    >

                        <path d="M12 6v7" />

                        <path d="M12 17.5h.01" />

                    </svg>

                </div>

                {/* =================================================

                    TITLE

                ================================================= */}

                <h2

                    className="

                        mt-5

                        text-[28px]

                        font-bold

                        leading-tight

                        tracking-tight

                        text-[#33445F]

                    "

                >

                    Delete Customer?

                </h2>

                {/* =================================================

                    MESSAGE

                ================================================= */}

                <p

                    className="

                        mt-3

                        text-[16px]

                        leading-6

                        text-[#667A98]

                    "

                >

                    {t("customerDeleteQuestion")}{" "}
                    <span className="font-bold text-[#33445F]">
                        {customer?.name || t("thisCustomer")}
                    </span>
                    ?

                </p>

                <p

                    className="

                        mt-1

                        text-[15px]

                        leading-6

                        text-[#7B8CA5]

                    "

                >

                    {t("customerDeleteWarning")}

                </p>

                {/* =================================================

                    BUTTONS

                ================================================= */}

                <div

                    className="

                        mt-7

                        flex

                        items-center

                        justify-center

                        gap-3

                    "

                >

                    {/* YA */}

                    <button

                        type="button"

                        onClick={onConfirm}

                        disabled={deleting}

                        className="

                            inline-flex

                            h-[48px]

                            min-w-[100px]

                            items-center

                            justify-center

                            rounded-lg

                            bg-red-600

                            px-6

                            text-[15px]

                            font-semibold

                            text-white

                            transition-all

                            duration-200

                            hover:bg-red-700

                            active:scale-[0.98]

                            disabled:cursor-not-allowed

                            disabled:opacity-60

                        "

                    >

                        {deleting ? (
                            <>
                                <LoadingSpinner />
                                <span className="ml-2">
                                    {t("deleting")}
                                </span>
                            </>
                        ) : (
                            t("yes")
                        )}

                    </button>

                    {/* BATAL */}

                    <button

                        type="button"

                        onClick={onCancel}

                        disabled={deleting}

                        className="

                            inline-flex

                            h-[48px]

                            min-w-[100px]

                            items-center

                            justify-center

                            rounded-lg

                            bg-[#94A3B8]

                            px-6

                            text-[15px]

                            font-semibold

                            text-white

                            transition-all

                            duration-200

                            hover:bg-[#7F8EA3]

                            active:scale-[0.98]

                            disabled:cursor-not-allowed

                            disabled:opacity-50

                        "

                    >

                        {t("cancel")}

                    </button>

                </div>

            </div>

        </div>

    );

}

/* =========================================================

   LOADING CARD

========================================================= */

function LoadingCard() {

    return (

        <div className="

            h-32

            animate-pulse

            rounded-2xl

            border

            border-slate-200

            bg-white

        " />

    );

}

/* =========================================================

   LOADING SPINNER

========================================================= */

function LoadingSpinner() {

    return (

        <svg

            className="h-4 w-4 animate-spin"

            viewBox="0 0 24 24"

            fill="none"

        >

            <circle

                cx="12"

                cy="12"

                r="9"

                stroke="currentColor"

                strokeWidth="3"

                opacity="0.3"

            />

            <path

                d="M21 12a9 9 0 0 0-9-9"

                stroke="currentColor"

                strokeWidth="3"

                strokeLinecap="round"

            />

        </svg>

    );

}

/* =========================================================

   ERROR ICON

========================================================= */

function ErrorIcon({ size = 16 }) {

    return (

        <svg

            width={size}

            height={size}

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="2"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <circle

                cx="12"

                cy="12"

                r="9"

            />

            <path d="M12 8v4" />

            <path d="M12 16h.01" />

        </svg>

    );

}

/* =========================================================

   PLUS ICON

========================================================= */

function PlusIcon() {

    return (

        <svg

            width="16"

            height="16"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="2"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M12 5v14" />

            <path d="M5 12h14" />

        </svg>

    );

}

/* =========================================================

   CUSTOMER ICON

========================================================= */

function CustomerIcon() {

    return (

        <svg

            width="18"

            height="18"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <circle

                cx="12"

                cy="8"

                r="3"

            />

            <path d="M5 20c1-3.3 3.3-5 7-5s6 1.7 7 5" />

        </svg>

    );

}

/* =========================================================

   COMPANY ICON

========================================================= */

function CompanyIcon() {

    return (

        <svg

            width="18"

            height="18"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M4 21h16" />

            <path d="M6 21V5h8v16" />

            <path d="M14 9h4v12" />

            <path d="M9 8h2" />

            <path d="M9 12h2" />

            <path d="M9 16h2" />

        </svg>

    );

}

/* =========================================================

   SEARCH ICON

========================================================= */

function SearchIcon() {

    return (

        <svg

            width="17"

            height="17"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <circle

                cx="11"

                cy="11"

                r="6.5"

            />

            <path d="M16 16l4 4" />

        </svg>

    );

}

/* =========================================================

   EDIT ICON

========================================================= */

function EditIcon() {

    return (

        <svg

            width="14"

            height="14"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M12 20h9" />

            <path d="M16.5 3.5a2.1 2.1 0 013 3L8 18l-4 1 1-4z" />

        </svg>

    );

}

/* =========================================================

   DELETE ICON

========================================================= */

function DeleteIcon({ size = 14 }) {

    return (

        <svg

            width={size}

            height={size}

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M3 6h18" />

            <path d="M8 6V4h8v2" />

            <path d="M19 6l-1 15H6L5 6" />

            <path d="M10 11v6" />

            <path d="M14 11v6" />

        </svg>

    );

}

/* =========================================================

   CLOSE ICON

========================================================= */

function CloseIcon() {

    return (

        <svg

            width="17"

            height="17"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M6 6l12 12" />

            <path d="M18 6L6 18" />

        </svg>

    );

}