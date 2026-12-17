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

    if (!name) {
        errors.name = "Customer name is required.";
    } else if (name.length < 2) {
        errors.name = "Customer name must be at least 2 characters.";
    }

    if (email) {
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(email)) {
            errors.email = "Please enter a valid email address.";
        }
    }

    if (phone) {
        const phonePattern = /^[0-9+\-\s()]{7,20}$/;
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
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [editId, setEditId] = useState(null);
    const [search, setSearch] = useState("");
    const [saving, setSaving] = useState(false);
    const [showSaveConfirm, setShowSaveConfirm] = useState(false);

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
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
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
            setCustomers(data?.customers ?? data ?? []);
        } catch (error) {
            console.error("Failed to load customers:", error);
        } finally {
            setLoading(false);
        }
    }

    /* =====================================================
       OPEN CREATE / EDIT / CLOSE
    ===================================================== */

    function openCreate() {
        setEditId(null);
        setForm(emptyForm);
        setErrors({});
        setFormError("");
        setShowModal(true);
    }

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

        setErrors((current) => {
            if (!current[field]) return current;
            const next = { ...current };
            delete next[field];
            return next;
        });

        if (formError) {
            setFormError("");
        }
    }

    /* =====================================================
       SUBMIT
    ===================================================== */

    function handleSubmit(event) {
        event.preventDefault();
        setErrors({});
        setFormError("");

        const validationErrors = validateCustomerForm(form);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        confirmSave();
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

            setShowSaveConfirm(false);
            setShowModal(false);
            setEditId(null);
            setForm(emptyForm);
            setErrors({});

            await loadCustomers();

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

            const backendMessage = error?.response?.data?.message;
            const backendErrors = error?.response?.data?.errors;

            if (backendErrors) {
                const formattedErrors = {};
                Object.entries(backendErrors).forEach(([field, messages]) => {
                    formattedErrors[field] = Array.isArray(messages)
                        ? messages[0]
                        : String(messages);
                });

                setShowSaveConfirm(false);
                setErrors(formattedErrors);
                return;
            }

            setShowSaveConfirm(false);
            setFormError(
                backendMessage || "Failed to save customer. Please try again."
            );
        } finally {
            setSaving(false);
        }
    }

    /* =====================================================
       DELETE HANDLERS
    ===================================================== */

    function handleDelete(id) {
        const customer = customers.find((item) => item.id === id);
        if (!customer) return;
        setDeleteTarget(customer);
    }

    function closeDeleteModal() {
        if (deleting) return;
        setDeleteTarget(null);
    }

    async function confirmDelete() {
        if (!deleteTarget) return;

        try {
            setDeleting(true);
            await deleteCustomer(deleteTarget.id);
            setDeleteTarget(null);
            await loadCustomers();

            showToast(
                "Customer Berhasil Dihapus",
                "Data customer berhasil dihapus dari daftar."
            );
        } catch (error) {
            console.error("Failed to delete customer:", error);
            setDeleteTarget(null);
            setFormError("Failed to delete customer. Please try again.");
        } finally {
            setDeleting(false);
        }
    }

    /* =====================================================
       FILTER
    ===================================================== */

    const filteredCustomers = useMemo(() => {
        const keyword = search.trim().toLowerCase();
        if (!keyword) return customers;

        return customers.filter((customer) => {
            const name = customer.name ?? "";
            const company = customer.company_name ?? "";
            const email = customer.email ?? "";
            const phone = customer.phone ?? "";

            return (
                name.toLowerCase().includes(keyword) ||
                company.toLowerCase().includes(keyword) ||
                email.toLowerCase().includes(keyword) ||
                phone.toLowerCase().includes(keyword)
            );
        });
    }, [customers, search]);

    /* =====================================================
       LOADING
    ===================================================== */

    if (loading) {
        return <CustomersSkeleton />;
    }

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <main className="customers-page">
            {/* GENERAL ERROR */}
            {formError && !showModal && (
                <div className="customers-error-banner" role="alert">
                    <span className="customers-error-icon">
                        <ErrorIcon />
                    </span>
                    <p>{formError}</p>
                    <button
                        type="button"
                        onClick={() => setFormError("")}
                        className="customers-error-close"
                        aria-label="Close error"
                    >
                        <CloseIcon size={14} />
                    </button>
                </div>
            )}

            {/* 1. ASYMMETRIC SPLIT: BANNER (LEFT) + STACKED STATS (RIGHT) */}
            <section className="customers-hero-split" aria-label="Customer overview">
                <CustomersVisual customers={customers} onCreate={openCreate} />

                <div className="customers-stats-stack">
                    <SummaryCard
                        icon={<CustomerIcon />}
                        label="Total Customers"
                        value={customers.length}
                        tone="navy"
                    />

                    <SummaryCard
                        icon={<CompanyIcon />}
                        label="Companies"
                        value={customers.filter((c) => c.company_name).length}
                        tone="blue"
                    />

                    <SummaryCard
                        icon={<SearchIcon />}
                        label="Search Results"
                        value={filteredCustomers.length}
                        tone="slate"
                    />
                </div>
            </section>

            {/* 2. CUSTOMER LIST PANEL */}
            <section className="customers-panel">
                <div className="customers-panel-header">
                    <div>
                        <div className="customers-panel-title-row">
                            <h2>Customer List</h2>
                            <span className="customers-count-badge">
                                {filteredCustomers.length}
                            </span>
                        </div>
                        <p>View and manage all your customers.</p>
                    </div>

                    <div className="customers-search-wrap">
                        <span className="customers-search-icon">
                            <SearchIcon />
                        </span>

                        <input
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search customers..."
                            className="customers-search-input"
                        />

                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                className="customers-search-clear"
                                aria-label="Clear search"
                            >
                                <CloseIcon size={14} />
                            </button>
                        )}
                    </div>
                </div>

                {filteredCustomers.length === 0 ? (
                    <EmptyState
                        hasSearch={Boolean(search)}
                        onCreate={openCreate}
                        onClear={() => setSearch("")}
                    />
                ) : (
                    <>
                        {/* DESKTOP TABLE */}
                        <div className="customers-desktop-table">
                            <div className="customers-table-head">
                                <span>CUSTOMER</span>
                                <span>COMPANY</span>
                                <span>CONTACT</span>
                                <span className="text-right">ACTIONS</span>
                            </div>

                            <div className="customers-table-body">
                                {filteredCustomers.map((customer) => (
                                    <CustomerRow
                                        key={customer.id}
                                        customer={customer}
                                        onEdit={openEdit}
                                        onDelete={handleDelete}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* MOBILE LIST */}
                        <div className="customers-mobile-list">
                            {filteredCustomers.map((customer) => (
                                <MobileCustomer
                                    key={customer.id}
                                    customer={customer}
                                    onEdit={openEdit}
                                    onDelete={handleDelete}
                                />
                            ))}
                        </div>
                    </>
                )}
            </section>

           {/* Ubah dari {showModal && ( menjadi seperti ini: */}
            {showModal && !showSaveConfirm && (
                <CustomerModal
                    editId={editId}
                    form={form}
                    errors={errors}
                    formError={formError}
                    updateFormField={updateFormField}
                    saving={saving}
                    onClose={closeModal}
                    onSubmit={handleSubmit}
                />
            )}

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

            {deleteTarget && (
                <DeleteConfirmModal
                    customer={deleteTarget}
                    deleting={deleting}
                    onCancel={closeDeleteModal}
                    onConfirm={confirmDelete}
                />
            )}

            <UpgradeModal
                open={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
            />

            <ToastNotification
                key={toast.id}
                open={toast.open}
                type={toast.type}
                title={toast.title}
                message={toast.message}
                onClose={closeToast}
            />
        </main>
    );
}

/* =========================================================
   CUSTOMER HERO BANNER
========================================================= */

function CustomersVisual({ customers, onCreate }) {
    const featured = customers.slice(0, 3);
    const tones = ["navy", "blue", "slate"];

    return (
        <div className="customers-banner">
            <div className="customers-banner-content">
                <span className="customers-banner-label">CUSTOMER MANAGEMENT</span>
                <h2>Customers</h2>
                <p>Manage your customers and keep their information organized.</p>

                <button
                    type="button"
                    onClick={onCreate}
                    className="customers-primary-btn"
                    style={{ marginTop: "18px" }}
                >
                    <PlusIcon />
                    <span>Add Customer</span>
                </button>
            </div>

            <div className="customers-banner-art" aria-hidden="true">
                <div className="customers-art-orbit customers-art-orbit-one" />
                <div className="customers-art-orbit customers-art-orbit-two" />

                <div className="customers-art-card">
                    <div className="customers-art-card-top">
                        <span className="customers-art-card-icon">
                            <UsersIcon size={15} />
                        </span>
                        <span className="customers-art-status-dot" />
                    </div>

                    <div className="customers-art-avatars">
                        {featured.length > 0 ? (
                            featured.map((customer, idx) => (
                                <span
                                    key={customer.id ?? idx}
                                    className={`customers-art-avatar avatar-${tones[idx]}`}
                                >
                                    {(customer.name || "C").trim().charAt(0).toUpperCase()}
                                </span>
                            ))
                        ) : (
                            <>
                                <span className="customers-art-avatar avatar-navy">A</span>
                                <span className="customers-art-avatar avatar-blue">B</span>
                                <span className="customers-art-avatar avatar-slate">C</span>
                            </>
                        )}
                    </div>

                    <div className="customers-art-divider" />

                    <div className="customers-art-lines">
                        <span />
                        <span />
                    </div>
                </div>

                <div className="customers-art-chip">
                    <span className="customers-art-chip-icon">
                        <CompanyIcon size={14} />
                    </span>
                    <span className="customers-art-chip-lines">
                        <i />
                        <i />
                    </span>
                </div>

                <span className="customers-art-sparkle sparkle-one">✦</span>
                <span className="customers-art-sparkle sparkle-two">✧</span>
            </div>
        </div>
    );
}

/* =========================================================
   COMPACT HORIZONTAL STAT CARD
========================================================= */

function SummaryCard({ icon, label, value, tone }) {
    return (
        <div className={`customers-stat-card tone-${tone}`}>
            <span className="customers-stat-icon">{icon}</span>
            <span className="customers-stat-label">{label}</span>
            <strong>{Number(value || 0).toLocaleString("id-ID")}</strong>
        </div>
    );
}

/* =========================================================
   CUSTOMER ROW
========================================================= */

function CustomerRow({ customer, onEdit, onDelete }) {
    return (
        <div className="customers-table-row">
            <div className="customers-cell-main">
                <Avatar name={customer.name} />
                <div className="customers-cell-identity">
                    <strong>{customer.name || "Unnamed Customer"}</strong>
                    <span>
                        <MailIcon />
                        {customer.email || "No email"}
                    </span>
                </div>
            </div>

            <div className="customers-cell-company">
                {customer.company_name ? (
                    <span className="customers-company-pill">
                        <CompanyIcon size={13} />
                        <span>{customer.company_name}</span>
                    </span>
                ) : (
                    <span className="customers-empty-dash">—</span>
                )}
            </div>

            <div className="customers-cell-contact">
                <span className="customers-contact-phone">
                    <PhoneIcon />
                    {customer.phone || "—"}
                </span>
                <span className="customers-contact-address">
                    <PinIcon />
                    <span>{customer.address || "No address"}</span>
                </span>
            </div>

            <div className="customers-cell-actions">
                <button
                    type="button"
                    onClick={() => onEdit(customer)}
                    className="customers-btn-edit"
                >
                    <EditIcon />
                    Edit
                </button>

                <button
                    type="button"
                    onClick={() => onDelete(customer.id)}
                    className="customers-btn-delete"
                >
                    <DeleteIcon />
                    Delete
                </button>
            </div>
        </div>
    );
}

/* =========================================================
   MOBILE CUSTOMER
========================================================= */

function MobileCustomer({ customer, onEdit, onDelete }) {
    return (
        <div className="customers-mobile-item">
            <div className="customers-mobile-top">
                <Avatar name={customer.name} />
                <div className="customers-mobile-identity">
                    <strong>{customer.name || "Unnamed Customer"}</strong>
                    <span>
                        <CompanyIcon size={13} />
                        {customer.company_name || "No company"}
                    </span>
                </div>
            </div>

            <div className="customers-mobile-details">
                <p>
                    <MailIcon />
                    <span>{customer.email || "No email"}</span>
                </p>
                <p>
                    <PhoneIcon />
                    <span>{customer.phone || "No phone"}</span>
                </p>
                <p>
                    <PinIcon />
                    <span>{customer.address || "No address"}</span>
                </p>
            </div>

            <div className="customers-mobile-actions">
                <button
                    type="button"
                    onClick={() => onEdit(customer)}
                    className="customers-btn-edit"
                >
                    <EditIcon />
                    Edit
                </button>

                <button
                    type="button"
                    onClick={() => onDelete(customer.id)}
                    className="customers-btn-delete"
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
    const initial = name?.trim()?.charAt(0)?.toUpperCase() || "C";
    return <div className="customers-avatar">{initial}</div>;
}

/* =========================================================
   EMPTY STATE
========================================================= */

function EmptyState({ hasSearch, onCreate, onClear }) {
    return (
        <div className="customers-empty-state">
            <div className="customers-empty-icon">
                {hasSearch ? <SearchIcon /> : <CustomerIcon />}
            </div>

            <h3>{hasSearch ? "No customers found" : "No customers yet"}</h3>

            <p>
                {hasSearch
                    ? "Try a different search keyword."
                    : "Add your first customer to start managing your clients."}
            </p>

            {hasSearch ? (
                <button
                    type="button"
                    onClick={onClear}
                    className="customers-btn-edit"
                >
                    Clear Search
                </button>
            ) : (
                <button
                    type="button"
                    onClick={onCreate}
                    className="customers-primary-btn"
                >
                    <PlusIcon />
                    <span>Add Customer</span>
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
        <div className="customers-modal-backdrop">
            <form
                onSubmit={onSubmit}
                noValidate
                className="customers-modal-box"
            >
                <div className="customers-modal-header">
                    <div className="customers-modal-title-group">
                        <div className="customers-modal-icon">
                            {editId ? <EditIcon size={18} /> : <PlusIcon />}
                        </div>
                        <div>
                            <h2>{editId ? "Edit Customer" : "Add Customer"}</h2>
                            <p>
                                {editId
                                    ? "Update customer information."
                                    : "Add a new customer to your database."}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="customers-modal-close"
                    >
                        <CloseIcon />
                    </button>
                </div>

                <div className="customers-modal-body">
                    {formError && (
                        <div className="customers-error-banner">
                            <span className="customers-error-icon">
                                <ErrorIcon />
                            </span>
                            <p>{formError}</p>
                        </div>
                    )}

                    <Field label="Customer Name" required error={errors.name}>
                        <input
                            type="text"
                            value={form.name}
                            onChange={(event) =>
                                updateFormField("name", event.target.value)
                            }
                            placeholder="Enter customer name"
                            className={`customers-input ${errors.name ? "is-invalid" : ""}`}
                            autoFocus
                        />
                    </Field>

                    <Field label="Company Name" error={errors.company_name}>
                        <input
                            type="text"
                            value={form.company_name}
                            onChange={(event) =>
                                updateFormField("company_name", event.target.value)
                            }
                            placeholder="Enter company name"
                            className={`customers-input ${errors.company_name ? "is-invalid" : ""}`}
                        />
                    </Field>

                    <div className="customers-form-grid">
                        <Field label="Email" error={errors.email}>
                            <input
                                type="email"
                                value={form.email}
                                onChange={(event) =>
                                    updateFormField("email", event.target.value)
                                }
                                placeholder="customer@email.com"
                                className={`customers-input ${errors.email ? "is-invalid" : ""}`}
                            />
                        </Field>

                        <Field label="Phone" error={errors.phone}>
                            <input
                                type="tel"
                                value={form.phone}
                                onChange={(event) =>
                                    updateFormField("phone", event.target.value)
                                }
                                placeholder="Phone number"
                                className={`customers-input ${errors.phone ? "is-invalid" : ""}`}
                            />
                        </Field>
                    </div>

                    <Field label="Address" error={errors.address}>
                        <textarea
                            value={form.address}
                            onChange={(event) =>
                                updateFormField("address", event.target.value)
                            }
                            placeholder="Customer address"
                            rows={3}
                            className={`customers-input customers-textarea ${errors.address ? "is-invalid" : ""}`}
                        />
                    </Field>
                </div>

                <div className="customers-modal-footer">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="customers-btn-edit"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={saving}
                        className="customers-primary-btn"
                    >
                        {saving ? (
                            <>
                                <LoadingSpinner />
                                <span>Saving...</span>
                            </>
                        ) : editId ? (
                            "Save Changes"
                        ) : (
                            "Add Customer"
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

function Field({ label, required = false, error, children }) {
    return (
        <div className="customers-field">
            <label>
                {label}
                {required && <span className="customers-required">*</span>}
            </label>
            {children}
            {error && (
                <p className="customers-field-error">
                    <ErrorIcon size={12} />
                    {error}
                </p>
            )}
        </div>
    );
}

/* =========================================================
   DELETE CONFIRMATION MODAL
========================================================= */

function DeleteConfirmModal({ customer, deleting, onCancel, onConfirm }) {
    const { t } = useTranslation();

    return (
        <div
            className="customers-modal-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !deleting) {
                    onCancel();
                }
            }}
        >
            <div
                className="customers-delete-box"
                onMouseDown={(event) => event.stopPropagation()}
            >
                <div className="customers-delete-icon-wrap">
                    <span className="customers-delete-ring-outer" />
                    <span className="customers-delete-ring-inner" />
                    <span className="customers-delete-icon">
                        <DeleteIcon size={28} />
                    </span>
                </div>

                <h2>Delete Customer?</h2>

                <p className="customers-delete-desc">
                    {t("customerDeleteQuestion")}{" "}
                    <strong>{customer?.name || t("thisCustomer")}</strong>?
                </p>

                <p className="customers-delete-warning">
                    {t("customerDeleteWarning")}
                </p>

                <div className="customers-delete-actions">
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={deleting}
                        className="customers-btn-danger-solid"
                    >
                        {deleting ? (
                            <>
                                <LoadingSpinner />
                                <span>{t("deleting")}</span>
                            </>
                        ) : (
                            t("yes")
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={deleting}
                        className="customers-btn-edit"
                    >
                        {t("cancel")}
                    </button>
                </div>
            </div>
        </div>
    );
}

/* =========================================================
   SKELETON & SPINNER
========================================================= */

function CustomersSkeleton() {
    return (
        <div className="customers-page customers-loading">
            <div className="customers-hero-split">
                <div className="customers-skeleton customers-sk-banner" />
                <div className="customers-stats-stack">
                    {[1, 2, 3].map((item) => (
                        <div
                            key={item}
                            className="customers-skeleton customers-sk-stat"
                        />
                    ))}
                </div>
            </div>

            <div className="customers-skeleton customers-sk-table" />
        </div>
    );
}

function LoadingSpinner() {
    return (
        <svg className="customers-spin" viewBox="0 0 24 24" fill="none">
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
   ICONS
========================================================= */

function ErrorIcon({ size = 16 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4M12 16h.01" />
        </svg>
    );
}

function PlusIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
        </svg>
    );
}

function UsersIcon({ size = 20 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="9" cy="8" r="3.2" />
            <path d="M3 20c.8-3.4 3.2-5.2 6-5.2s5.2 1.8 6 5.2" />
            <path d="M16 5.2a3 3 0 010 5.6" />
            <path d="M18 14.8c1.6.7 2.7 2.3 3 5.2" />
        </svg>
    );
}

function CustomerIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="3.2" />
            <path d="M4.5 20c1-3.4 3.5-5.2 7.5-5.2s6.5 1.8 7.5 5.2" />
        </svg>
    );
}

function CompanyIcon({ size = 18 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 21h16M6 21V5h8v16M14 9h4v12M9 8h2M9 12h2M9 16h2" />
        </svg>
    );
}

function SearchIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
        </svg>
    );
}

function MailIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M3 7l9 6 9-6" />
        </svg>
    );
}

function PhoneIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />
        </svg>
    );
}

function PinIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" />
            <circle cx="12" cy="10" r="2.5" />
        </svg>
    );
}

function EditIcon({ size = 14 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L8 18l-4 1 1-4z" />
        </svg>
    );
}

function DeleteIcon({ size = 14 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6" />
        </svg>
    );
}

function CloseIcon({ size = 16 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
        </svg>
    );
}