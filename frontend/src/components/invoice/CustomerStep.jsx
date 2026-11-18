import { useMemo, useState } from "react";

import { useNavigate } from "react-router-dom";

function UserIcon({ className = "h-5 w-5" }) {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            className={className}

        >

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M15.75 7.5a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"

            />

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M4.5 20.25a7.5 7.5 0 0 1 15 0"

            />

        </svg>

    );

}

function SearchIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            className="h-5 w-5"

        >

            <circle cx="11" cy="11" r="6.5" />

            <path

                strokeLinecap="round"

                d="m16 16 4.25 4.25"

            />

        </svg>

    );

}

function PlusIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="2"

            className="h-4 w-4"

        >

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M12 5v14M5 12h14"

            />

        </svg>

    );

}

function CheckIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="2.2"

            className="h-4 w-4"

        >

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="m5 12.5 4.2 4.2L19 7"

            />

        </svg>

    );

}

function MailIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            className="h-4 w-4"

        >

            <rect

                x="3"

                y="5"

                width="18"

                height="14"

                rx="2"

            />

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="m3.5 7 8.5 6 8.5-6"

            />

        </svg>

    );

}

function PhoneIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            className="h-4 w-4"

        >

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M6.5 3.75h2.2l1.25 4.1-1.9 1.55a15.4 15.4 0 0 0 6.55 6.55l1.55-1.9 4.1 1.25v2.2a2.7 2.7 0 0 1-2.95 2.7C10.35 19.7 4.3 13.65 3.8 5.7A2.7 2.7 0 0 1 6.5 3.75Z"

            />

        </svg>

    );

}

function FileTextIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            className="h-5 w-5"

        >

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M14.25 2.25H6.75A2.25 2.25 0 0 0 4.5 4.5v15A2.25 2.25 0 0 0 6.75 21.75h10.5a2.25 2.25 0 0 0 2.25-2.25V7.5l-5.25-5.25Z"

            />

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M14.25 2.25V7.5h5.25"

            />

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M8.25 12h7.5M8.25 15.75h7.5"

            />

        </svg>

    );

}

function InfoIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            className="h-4 w-4"

        >

            <circle cx="12" cy="12" r="9" />

            <path

                strokeLinecap="round"

                d="M12 10.75v5"

            />

            <path

                strokeLinecap="round"

                d="M12 7.75h.01"

            />

        </svg>

    );

}

function CalendarIcon() {

    return (

        <svg

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            className="h-4 w-4"

        >

            <rect

                width="18"

                height="16"

                x="3"

                y="5"

                rx="2"

                strokeLinecap="round"

                strokeLinejoin="round"

            />

            <path

                strokeLinecap="round"

                strokeLinejoin="round"

                d="M16 3v4M8 3v4M3 10h18"

            />

        </svg>

    );

}

export default function CustomerStep({

    customers = [],

    form,

    setForm,

}) {

    const navigate = useNavigate();

    const [search, setSearch] = useState("");

    const selectedCustomer = useMemo(() => {

        return customers.find(

            (customer) =>

                String(customer.id) ===

                String(form.customer_id)

        );

    }, [customers, form.customer_id]);

    const filteredCustomers = useMemo(() => {

        const keyword = search.trim().toLowerCase();

        if (!keyword) {

            return customers.slice(0, 8);

        }

        return customers

            .filter((customer) => {

                const name =

                    customer.name?.toLowerCase() || "";

                const email =

                    customer.email?.toLowerCase() || "";

                const phone =

                    customer.phone?.toLowerCase() || "";

                return (

                    name.includes(keyword) ||

                    email.includes(keyword) ||

                    phone.includes(keyword)

                );

            })

            .slice(0, 8);

    }, [customers, search]);

    function updateField(field, value) {

        setForm((current) => ({

            ...current,

            [field]: value,

        }));

    }

    function handleSelectCustomer(customer) {

        updateField("customer_id", customer.id);

        setSearch("");

    }

    function handleChangeCustomer() {

        updateField("customer_id", "");

        setSearch("");

    }

    function handleAddCustomer() {

        navigate("/customers");

    }

    const noteLength = form.notes?.length ?? 0;

    return (

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[1fr_1.08fr]">

            {/* =====================================================

                CUSTOMER

            ====================================================== */}

            <section className="min-w-0 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]">

                <div className="border-b border-[var(--app-border)] px-5 py-5 sm:px-6">

                    <div className="flex items-start gap-3">

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-contrast)]">

                            <UserIcon />

                        </div>

                        <div className="min-w-0">

                            <h2 className="text-base font-bold text-[var(--app-text)]">

                                Customer

                            </h2>

                            <p className="mt-1 text-sm leading-5 text-[var(--app-text-secondary)]">

                                Pilih customer yang akan menerima invoice ini.

                            </p>

                        </div>

                    </div>

                </div>

                <div className="space-y-5 p-5 sm:p-6">

                    {!selectedCustomer ? (

                        <>

                            {/* Search */}

                            <div>

                                <div className="mb-2 flex items-center justify-between gap-3">

                                    <label

                                        htmlFor="customer-search"

                                        className="text-sm font-semibold text-[var(--app-text)]"

                                    >

                                        Cari Customer

                                    </label>

                                    <span className="text-xs text-[var(--app-text-secondary)]">

                                        Wajib diisi

                                    </span>

                                </div>

                                <div className="relative">

                                    <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--app-text-secondary)]">

                                        <SearchIcon />

                                    </div>

                                    <input

                                        id="customer-search"

                                        type="text"

                                        value={search}

                                        onChange={(event) =>

                                            setSearch(

                                                event.target.value

                                            )

                                        }

                                        placeholder="Cari nama, email, atau nomor telepon..."

                                        className="h-12 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] pl-11 pr-4 text-sm text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-text-secondary)] hover:border-[var(--app-accent)] focus:border-[var(--app-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"

                                    />

                                </div>

                            </div>

                            {/* Results */}

                            <div>

                                <div className="mb-3 flex items-center justify-between">

                                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                        {search

                                            ? "Hasil Pencarian"

                                            : "Customer Terbaru"}

                                    </p>

                                    <span className="text-xs text-[var(--app-text-secondary)]">

                                        {filteredCustomers.length} customer

                                    </span>

                                </div>

                                {filteredCustomers.length > 0 ? (

                                    <div className="overflow-hidden rounded-xl border border-[var(--app-border)]">

                                        {filteredCustomers.map(

                                            (customer, index) => (

                                                <button

                                                    key={customer.id}

                                                    type="button"

                                                    onClick={() =>

                                                        handleSelectCustomer(

                                                            customer

                                                        )

                                                    }

                                                    className={`group flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-[var(--app-surface-secondary)] ${

                                                        index !==

                                                        filteredCustomers.length -

                                                            1

                                                            ? "border-b border-[var(--app-border)]"

                                                            : ""

                                                    }`}

                                                >

                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--app-surface-secondary)] text-sm font-bold text-[var(--app-text)] transition group-hover:bg-[var(--app-accent-hover)] group-hover:text-[var(--app-accent-contrast)]">

                                                        {customer.name

                                                            ?.charAt(0)

                                                            ?.toUpperCase() ||

                                                            "C"}

                                                    </div>

                                                    <div className="min-w-0 flex-1">

                                                        <p className="truncate text-sm font-semibold text-[var(--app-text)]">

                                                            {customer.name ||

                                                                "Unnamed Customer"}

                                                        </p>

                                                        <div className="mt-1 flex min-w-0 flex-wrap gap-x-3 gap-y-1">

                                                            {customer.email && (

                                                                <span className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--app-text-secondary)]">

                                                                    <MailIcon />

                                                                    <span className="truncate">

                                                                        {

                                                                            customer.email

                                                                        }

                                                                    </span>

                                                                </span>

                                                            )}

                                                            {customer.phone && (

                                                                <span className="flex items-center gap-1.5 text-xs text-[var(--app-text-secondary)]">

                                                                    <PhoneIcon />

                                                                    {

                                                                        customer.phone

                                                                    }

                                                                </span>

                                                            )}

                                                        </div>

                                                    </div>

                                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--app-border)] text-[var(--app-text-secondary)] transition group-hover:border-[var(--app-accent)] group-hover:bg-[var(--app-accent-hover)] group-hover:text-[var(--app-accent-contrast)]">

                                                        <svg

                                                            viewBox="0 0 24 24"

                                                            fill="none"

                                                            stroke="currentColor"

                                                            strokeWidth="2"

                                                            className="h-4 w-4"

                                                        >

                                                            <path

                                                                strokeLinecap="round"

                                                                strokeLinejoin="round"

                                                                d="m9 18 6-6-6-6"

                                                            />

                                                        </svg>

                                                    </div>

                                                </button>

                                            )

                                        )}

                                    </div>

                                ) : (

                                    <div className="rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-5 py-8 text-center">

                                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[var(--app-surface)] text-[var(--app-text-secondary)] shadow-sm">

                                            <SearchIcon />

                                        </div>

                                        <p className="mt-3 text-sm font-semibold text-[var(--app-text)]">

                                            Customer tidak ditemukan

                                        </p>

                                        <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-[var(--app-text-secondary)]">

                                            Coba gunakan nama, email, atau

                                            nomor telepon yang berbeda.

                                        </p>

                                    </div>

                                )}

                            </div>

                            {/* Add customer */}

                            <div className="border-t border-[var(--app-border)] pt-5">

                                <button

                                    type="button"

                                    onClick={handleAddCustomer}

                                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-accent)] hover:bg-[var(--app-surface-secondary)]"

                                >

                                    <PlusIcon />

                                    Tambah Customer Baru

                                </button>

                            </div>

                            {customers.length === 0 && (

                                <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-4">

                                    <p className="text-sm font-semibold text-[var(--app-text)]">

                                        Belum ada customer

                                    </p>

                                    <p className="mt-1 text-xs leading-5 text-[var(--app-text-secondary)]">

                                        Tambahkan customer terlebih dahulu

                                        sebelum membuat invoice.

                                    </p>

                                </div>

                            )}

                        </>

                    ) : (

                        <>

                            {/* Selected customer */}

                            <div>

                                <div className="mb-3 flex items-center justify-between gap-3">

                                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                        Customer Terpilih

                                    </p>

                                    <button

                                        type="button"

                                        onClick={

                                            handleChangeCustomer

                                        }

                                        className="text-xs font-semibold text-[var(--app-text-secondary)] transition hover:text-[var(--app-accent)]"

                                    >

                                        Ganti Customer

                                    </button>

                                </div>

                                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 sm:p-5">

                                    <div className="flex items-start gap-3">

                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--app-accent)] text-base font-bold text-[var(--app-accent-contrast)]">

                                            {selectedCustomer.name

                                                ?.charAt(0)

                                                ?.toUpperCase() ||

                                                "C"}

                                        </div>

                                        <div className="min-w-0 flex-1">

                                            <div className="flex flex-wrap items-center gap-2">

                                                <p className="text-sm font-bold text-[var(--app-text)]">

                                                    {

                                                        selectedCustomer.name

                                                    }

                                                </p>

                                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-accent)] px-2 py-1 text-[10px] font-semibold text-[var(--app-accent-contrast)]">

                                                    <CheckIcon />

                                                    Dipilih

                                                </span>

                                            </div>

                                            <div className="mt-3 grid gap-2">

                                                {selectedCustomer.email && (

                                                    <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--app-text-secondary)]">

                                                        <MailIcon />

                                                        <span className="truncate">

                                                            {

                                                                selectedCustomer.email

                                                            }

                                                        </span>

                                                    </div>

                                                )}

                                                {selectedCustomer.phone && (

                                                    <div className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)]">

                                                        <PhoneIcon />

                                                        <span>

                                                            {

                                                                selectedCustomer.phone

                                                            }

                                                        </span>

                                                    </div>

                                                )}

                                                {(selectedCustomer.address ||

                                                    selectedCustomer.full_address) && (

                                                    <div className="mt-1 border-t border-[var(--app-border)] pt-3 text-xs leading-5 text-[var(--app-text-secondary)]">

                                                        {selectedCustomer.address ||

                                                            selectedCustomer.full_address}

                                                    </div>

                                                )}

                                            </div>

                                        </div>

                                    </div>

                                </div>

                            </div>

                            {/* Customer summary */}

                            <div className="grid grid-cols-2 gap-3">

                                <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5">

                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                        Email

                                    </p>

                                    <p className="mt-1 truncate text-xs font-medium text-[var(--app-text)]">

                                        {selectedCustomer.email || "-"}

                                    </p>

                                </div>

                                <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5">

                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                        Telepon

                                    </p>

                                    <p className="mt-1 truncate text-xs font-medium text-[var(--app-text)]">

                                        {selectedCustomer.phone || "-"}

                                    </p>

                                </div>

                            </div>

                        </>

                    )}

                </div>

            </section>

            {/* =====================================================

                INVOICE INFORMATION

            ====================================================== */}

            <section className="min-w-0 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]">

                <div className="border-b border-[var(--app-border)] px-5 py-5 sm:px-6">

                    <div className="flex items-start gap-3">

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-surface-secondary)] text-[var(--app-text)]">

                            <FileTextIcon />

                        </div>

                        <div className="min-w-0">

                            <h2 className="text-base font-bold text-[var(--app-text)]">

                                Informasi Invoice

                            </h2>

                            <p className="mt-1 text-sm leading-5 text-[var(--app-text-secondary)]">

                                Masukkan detail utama invoice.

                            </p>

                        </div>

                    </div>

                </div>

                <div className="space-y-5 p-5 sm:p-6">

                    {/* Invoice Number */}

                    <div>

                        <div className="mb-2 flex items-center justify-between gap-3">

                            <label

                                htmlFor="invoice-number"

                                className="text-sm font-semibold text-[var(--app-text)]"

                            >

                                Nomor Invoice

                            </label>

                            <span className="text-xs text-[var(--app-text-secondary)]">

                                Otomatis

                            </span>

                        </div>

                        <input

                            id="invoice-number"

                            type="text"

                            value={form.invoice_number ?? ""}

                            readOnly

                            aria-readonly="true"

                            tabIndex={-1}

                            onKeyDown={(event) =>

                                event.preventDefault()

                            }

                            onPaste={(event) =>

                                event.preventDefault()

                            }

                            onChange={() => {}}

                            className="

                                h-11

                                w-full

                                cursor-not-allowed

                                rounded-xl

                                border

                                border-[var(--app-border)]

                                bg-[var(--app-surface-secondary)]

                                px-3.5

                                text-sm

                                font-medium

                                text-[var(--app-text-secondary)]

                                outline-none

                                select-none

                            "

                        />

                    </div>

                    {/* Dates */}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                        <div>

                            <label

                                htmlFor="issue-date"

                                className="mb-2 block text-sm font-semibold text-[var(--app-text)]"

                            >

                                Tanggal Invoice

                            </label>

                            <div className="relative">

                                <input

                                    id="issue-date"

                                    type="date"

                                    value={form.issue_date ?? ""}

                                    onChange={(event) =>

                                        updateField(

                                            "issue_date",

                                            event.target.value

                                        )

                                    }

                                    className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-accent)] focus:border-[var(--app-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"

                                />

                            </div>

                        </div>

                        <div>

                            <label

                                htmlFor="due-date"

                                className="mb-2 block text-sm font-semibold text-[var(--app-text)]"

                            >

                                Jatuh Tempo

                            </label>

                            <div className="relative">

                                <input

                                    id="due-date"

                                    type="date"

                                    value={form.due_date ?? ""}

                                    onChange={(event) =>

                                        updateField(

                                            "due_date",

                                            event.target.value

                                        )

                                    }

                                    className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-accent)] focus:border-[var(--app-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"

                                />

                            </div>

                        </div>

                    </div>


                    {/* Automatic Payment Reminder */}
                    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 transition">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <label
                                    htmlFor="auto-reminder-toggle"
                                    className="block text-sm font-semibold text-[var(--app-text)] cursor-pointer"
                                >
                                    Automatic Payment Reminder
                                </label>
                                <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                                    Kirim pengingat pembayaran otomatis via email sebelum dan sesudah jatuh tempo (H-3, H-1, Hari H, H+3, H+7).
                                </p>
                            </div>

                            <button
                                type="button"
                                id="auto-reminder-toggle"
                                role="switch"
                                aria-checked={form.auto_reminder ?? true}
                                onClick={() =>
                                    updateField(
                                        "auto_reminder",
                                        !(form.auto_reminder ?? true)
                                    )
                                }
                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] focus:ring-offset-2 ${
                                    (form.auto_reminder ?? true)
                                        ? "bg-blue-600"
                                        : "bg-slate-300"
                                }`}
                            >
                                <span
                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                        (form.auto_reminder ?? true)
                                            ? "translate-x-5"
                                            : "translate-x-0"
                                    }`}
                                />
                            </button>
                        </div>
                    </div>

                    {/* Currency */}

                    <div>

                        <label

                            htmlFor="invoice-currency"

                            className="mb-2 block text-sm font-semibold text-[var(--app-text)]"

                        >

                            Mata Uang

                        </label>

                        <select

                            id="invoice-currency"

                            value={form.currency ?? "IDR"}

                            onChange={(event) =>

                                updateField(

                                    "currency",

                                    event.target.value

                                )

                            }

                            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 text-sm text-[var(--app-text)] outline-none transition hover:border-[var(--app-accent)] focus:border-[var(--app-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"

                        >

                            <option value="IDR">

                                Rupiah (IDR)

                            </option>

                            <option value="USD">

                                US Dollar (USD)

                            </option>

                            <option value="SGD">

                                Singapore Dollar (SGD)

                            </option>

                            <option value="MYR">

                                Malaysian Ringgit (MYR)

                            </option>

                            <option value="EUR">

                                Euro (EUR)

                            </option>

                        </select>

                    </div>

                    {/* Notes */}

                    <div>

                        <div className="mb-2 flex items-center justify-between gap-3">

                            <label

                                htmlFor="invoice-notes"

                                className="text-sm font-semibold text-[var(--app-text)]"

                            >

                                Catatan

                            </label>

                            <span className="text-xs text-[var(--app-text-secondary)]">

                                Opsional

                            </span>

                        </div>

                        <textarea

                            id="invoice-notes"

                            value={form.notes ?? ""}

                            onChange={(event) =>

                                updateField(

                                    "notes",

                                    event.target.value

                                )

                            }

                            maxLength={500}

                            rows={4}

                            placeholder="Tambahkan catatan untuk customer..."

                            className="w-full resize-none rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-3 text-sm leading-6 text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-text-secondary)] hover:border-[var(--app-accent)] focus:border-[var(--app-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"

                        />

                        <div className="mt-2 flex items-center justify-between">

                            <div className="flex items-center gap-1.5 text-xs text-[var(--app-text-secondary)]">

                                <InfoIcon />

                                <span>

                                    Catatan akan ditampilkan pada invoice.

                                </span>

                            </div>

                            <span className="shrink-0 text-xs text-[var(--app-text-secondary)]">

                                {noteLength}/500

                            </span>

                        </div>

                    </div>

                </div>

            </section>

        </div>

    );

}