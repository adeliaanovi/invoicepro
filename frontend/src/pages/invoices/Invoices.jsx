 import {
    startTransition,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import ConfirmModal from "../../components/ConfirmModal";

import ToastNotification from "../../components/ToastNotification";

import {
    Link,
    useLocation,
    useNavigate,
    useSearchParams,
} from "react-router-dom";



import {

    getInvoices,

    deleteInvoice,

} from "../../api/invoices";



import AlertModal from "../../components/ui/AlertModal";

import { API_BASE_URL } from "../../api/axios";


const STATUS_OPTIONS = [

    "all",

    "draft",

    "sent",

    "paid",

    "overdue",

    "cancelled",

];






const PAYMENT_STATUS_OPTIONS = [
    "all",
    "unpaid",
    "partially_paid",
    "paid",
    "pending",
    "overdue",
    "failed",
    "expired",
];

const PAYMENT_STATUS_LABELS = {
    all: "All Payment Status",
    unpaid: "Unpaid",
    partially_paid: "Partially Paid",
    paid: "Paid",
    pending: "Pending",
    overdue: "Overdue",
    failed: "Failed",
    expired: "Expired",
};

const STATUS_STYLES = {

    draft: "bg-slate-100 text-slate-600 dark:text-slate-300",

    sent: "bg-blue-50 text-blue-700",

    paid: "bg-emerald-50 text-emerald-700",

    overdue: "bg-red-50 text-red-700",

    cancelled: "bg-slate-100 text-slate-500 dark:text-slate-400 dark:text-slate-500",

};





const STATUS_LABELS = {

    all: "All Status",

    draft: "Draft",

    sent: "Sent",

    paid: "Paid",

    overdue: "Overdue",

    cancelled: "Cancelled",

};





export default function Invoices() {

    const [invoices, setInvoices] = useState([]);

    const [loading, setLoading] = useState(true);

    const [loadError, setLoadError] = useState("");

    const location = useLocation();
    const navigate = useNavigate();


    const [search, setSearch] = useState("");

    const [statusFilter, setStatusFilter] =

        useState("all");

    const [searchParams, setSearchParams] = useSearchParams();
    const [paymentStatusFilter, setPaymentStatusFilter] = useState(() => {
        const fromUrl = searchParams.get("payment_status");
        return fromUrl && PAYMENT_STATUS_OPTIONS.includes(fromUrl) ? fromUrl : "all";
    });
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        const fromUrl = searchParams.get("payment_status");
        if (fromUrl && PAYMENT_STATUS_OPTIONS.includes(fromUrl)) {
            setPaymentStatusFilter(fromUrl);
        } else if (!fromUrl) {
            setPaymentStatusFilter("all");
        }
    }, [searchParams]);

    const handleExportCsv = async () => {
        try {
            setExporting(true);
            const token = localStorage.getItem("token");
           
            const response = await fetch(`${API_BASE_URL}/invoices/export`, {
                headers: {
                    Authorization: "Bearer " + token,
                },
            });
            if (response.status === 403) {
                showAlert({
                    type: "error",
                    title: "Fitur Pro",
                    message: "Ekspor data invoice ke CSV hanya tersedia untuk pengguna paket Pro.",
                });
                return;
            }
            if (!response.ok) {
                throw new Error("Gagal mengekspor data invoice.");
            }
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "invoices-" + new Date().toISOString().slice(0, 10) + ".csv";
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (e) {
            showAlert({
                type: "error",
                title: "Gagal Mengunduh",
                message: e.message || "Gagal mengunduh file CSV.",
            });
        } finally {
            setExporting(false);
        }
    };




    const [deletingId, setDeletingId] =

        useState(null);



    const [deleteTarget, setDeleteTarget] =

        useState(null);



    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    // Toast notification Invoice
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

    // Toast setelah berhasil membuat invoice
useEffect(() => {
    if (!location.state?.invoiceCreated) return;

    const isRecurring =
        location.state.invoiceType === "recurring";

    startTransition(() => {
        setToast((prev) => ({
            open: true,
            type: "success",
            title: "Invoice Berhasil Dibuat",
            message: isRecurring
                ? "Recurring invoice berhasil dibuat dan ditambahkan ke daftar."
                : "Invoice baru berhasil dibuat dan ditambahkan ke daftar.",
            id: prev.id + 1,
        }));
    });

    navigate(location.pathname, {
        replace: true,
        state: null,
    });
}, [location.state, location.pathname, navigate]);






    const [alert, setAlert] = useState({

        open: false,

        type: "error",

        title: "",

        message: "",

        confirmText: "OK",

    });





    /*

    |--------------------------------------------------------------------------

    | Load invoices

    |--------------------------------------------------------------------------

    */




const loadInvoices = useCallback(async () => {
    try {
        setLoading(true);
        setLoadError("");

        const data = await getInvoices();

        const invoiceList =
            data?.invoices ??
            data ??
            [];

        setInvoices(
            Array.isArray(invoiceList)
                ? invoiceList
                : []
        );
    } catch (error) {
        console.error("Failed to load invoices:", error);

        setLoadError(
            "Invoice tidak dapat dimuat. Silakan coba lagi."
        );

        setAlert({
            open: true,
            type: "error",
            title: "Gagal memuat invoice",
            message:
                "Data invoice tidak dapat dimuat. Silakan coba lagi.",
            confirmText: "OK",
        });
    } finally {
        setLoading(false);
    }
}, []);

useEffect(() => {
    let isMounted = true;

    async function fetchInitialInvoices() {
        try {
            const data = await getInvoices();

            if (!isMounted) return;

            const invoiceList =
                data?.invoices ??
                data ??
                [];

            setInvoices(
                Array.isArray(invoiceList)
                    ? invoiceList
                    : []
            );
        } catch (error) {
            if (!isMounted) return;

            console.error("Failed to load invoices:", error);

            setLoadError(
                "Invoice tidak dapat dimuat. Silakan coba lagi."
            );

            setAlert({
                open: true,
                type: "error",
                title: "Gagal memuat invoice",
                message:
                    "Data invoice tidak dapat dimuat. Silakan coba lagi.",
                confirmText: "OK",
            });
        } finally {
            if (isMounted) {
                setLoading(false);
            }
        }
    }

    fetchInitialInvoices();

    return () => {
        isMounted = false;
    };
}, []);



    /*

    |--------------------------------------------------------------------------

    | Alert

    |--------------------------------------------------------------------------

    */



    function showAlert({

        type = "error",

        title = "",

        message = "",

        confirmText = "OK",

    }) {

        setAlert({

            open: true,

            type,

            title,

            message,

            confirmText,

        });

    }





    function closeAlert() {

        setAlert((current) => ({

            ...current,

            open: false,

        }));

    }





    /*

    |--------------------------------------------------------------------------

    | Delete

    |--------------------------------------------------------------------------

    */



    function handleDelete(invoice) {

        if (!invoice?.id) {

            return;

        }



        setDeleteTarget(invoice);

        setShowDeleteConfirm(true);

    }





    function closeDeleteModal() {
    if (deletingId !== null) {
        return;
    }

    setShowDeleteConfirm(false);
    setDeleteTarget(null);
}





    async function confirmDelete() {

    if (!deleteTarget?.id) {

        return;

    }



    const id = deleteTarget.id;



    try {

        setDeletingId(id);



        await deleteInvoice(id);



        setInvoices((current) =>

            current.filter(

                (invoice) => invoice.id !== id

            )

        );



         // Tutup confirmation delete
        setShowDeleteConfirm(false);
        setDeleteTarget(null);

        // Tampilkan toast setelah API berhasil menghapus
        showToast(
            "Invoice Berhasil Dihapus",
            "Invoice telah dihapus dari daftar."
        );



    } catch (error) {

        console.error(

            "Failed to delete invoice:",

            error

        );



        setDeleteTarget(null);

         setShowDeleteConfirm(false);



        const message =

            error?.response?.data?.message ||

            "Invoice gagal dihapus. Silakan coba lagi.";



        showAlert({

            type: "error",

            title: "Gagal menghapus invoice",

            message,

        });



    } finally {

        setDeletingId(null);

    }

}





    /*

    |--------------------------------------------------------------------------

    | Filter

    |--------------------------------------------------------------------------

    */



    const filteredInvoices = useMemo(() => {

        const keyword =

            search.trim().toLowerCase();



        return invoices.filter((invoice) => {

            const invoiceNumber = (

                invoice?.invoice_number ?? ""

            ).toLowerCase();



            const customerName = (

                invoice?.customer?.name ?? ""

            ).toLowerCase();



            const status = (

                invoice?.status ?? ""

            ).toLowerCase();



            const matchesSearch =

                !keyword ||

                invoiceNumber.includes(

                    keyword

                ) ||

                customerName.includes(

                    keyword

                );



            const matchesStatus =

                statusFilter === "all" ||

                status === statusFilter;

            const paymentStatus = (invoice?.payment_status ?? "unpaid").toLowerCase();

            const matchesPaymentStatus =
                paymentStatusFilter === "all" ||
                (paymentStatusFilter === "partially_paid"
                    ? (paymentStatus === "partially_paid" || paymentStatus === "partial")
                    : paymentStatus === paymentStatusFilter);

            return (

                matchesSearch &&

                matchesStatus &&

                matchesPaymentStatus

            );

        });

    }, [

        invoices,

        search,

        statusFilter,

        paymentStatusFilter,

    ]);





    /*

    |--------------------------------------------------------------------------

    | Summary

    |--------------------------------------------------------------------------

    */




const summary = useMemo(() => {
    let totalAmount = 0;
    let paidAmount = 0;
    let pendingAmount = 0;

    let paidCount = 0;
    let pendingCount = 0;

    invoices.forEach((invoice) => {
        const amount = Number(invoice?.total || 0);

        const paymentStatus = String(
            invoice?.payment_status || "unpaid"
        ).toLowerCase();

        const documentStatus = String(
            invoice?.status || ""
        ).toLowerCase();

        const amountPaid = Math.min(
            amount,
            Math.max(
                0,
                Number(
                    invoice?.amount_paid ??
                    (paymentStatus === "paid" ? amount : 0)
                )
            )
        );

        const balanceDue = Math.max(
            0,
            amount - amountPaid
        );

        totalAmount += amount;
        paidAmount += amountPaid;

        if (
            amount > 0 &&
            balanceDue === 0
        ) {
            paidCount += 1;
        }

        if (
            documentStatus !== "cancelled" &&
            balanceDue > 0
        ) {
            pendingAmount += balanceDue;
            pendingCount += 1;
        }
    });

    return {
        totalAmount,
        paidAmount,
        pendingAmount,
        paidCount,
        pendingCount,
    };
}, [invoices]);






    function formatCurrency(

        value,

        currency = "IDR"

    ) {

        return `${currency} ${Number(

            value || 0

        ).toLocaleString("id-ID")}`;

    }





    /*

    |--------------------------------------------------------------------------

    | Loading

    |--------------------------------------------------------------------------

    */

    if (loading) {
    return (
        <>
            <InvoicesLoading />

            <ToastNotification
                key={toast.id}
                open={toast.open}
                type={toast.type}
                title={toast.title}
                message={toast.message}
                onClose={closeToast}
            />
        </>
    );
}

    /*

    |--------------------------------------------------------------------------

    | Page

    |--------------------------------------------------------------------------

    */



    return (

        <div className="invoices-page space-y-5">



            {/* =================================================

                HEADER

            ================================================= */}



            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">



                <div>



                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">

                        Invoice Management

                    </p>



                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">

                        Invoices

                    </h1>



                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 dark:text-slate-500">

                        Track and manage your invoices.

                    </p>



                </div>





                <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={exporting || loading}
                    className="
                        inline-flex
                        h-10
                        shrink-0
                        items-center
                        justify-center
                        gap-2
                        rounded-xl
                        border
                        border-slate-200 dark:border-slate-700
                        bg-white dark:bg-slate-800
                        px-3.5
                        text-sm
                        font-semibold
                        text-slate-700 dark:text-slate-200
                        shadow-sm
                        transition
                        hover:bg-slate-50 dark:hover:bg-slate-700
                        disabled:opacity-50
                    "
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    {exporting ? "Mengekspor..." : "Export CSV (Pro)"}
                </button>

                <Link

                    to="/invoices/create"

                    className="

                        inline-flex

                        h-10

                        shrink-0

                        items-center

                        justify-center

                        gap-2

                        rounded-xl

                        bg-[var(--app-accent)]

                        px-4

                        text-sm

                        font-semibold

                        text-white

                        shadow-sm

                        transition

                        hover:bg-[var(--app-accent-hover)]

                    "

                >

                    <PlusIcon />

                    Create Invoice

                </Link>
            </div>



            </div>





            {/* =================================================

                SUMMARY

            ================================================= */}



            <div className="

                grid

                overflow-hidden

                rounded-2xl

                border

                border-slate-200 dark:border-slate-700

                bg-white dark:bg-slate-900

                sm:grid-cols-2

                xl:grid-cols-4

            ">



                <SummaryCard

                    title="Total Invoices"

                    value={invoices.length}

                    description="All invoices"

                    icon={<InvoiceIcon />}

                />



                <SummaryCard

                    title="Total Amount"

                    value={formatCurrency(

                        summary.totalAmount

                    )}

                    description="Combined value"

                    icon={<MoneyIcon />}

                />



                <SummaryCard

                    title="Paid"

                    value={formatCurrency(

                        summary.paidAmount

                    )}

                    description={`${summary.paidCount} paid invoice${

                        summary.paidCount === 1

                            ? ""

                            : "s"

                    }`}

                    icon={<CheckIcon />}

                />



                <SummaryCard

                    title="Pending"

                    value={formatCurrency(

                        summary.pendingAmount

                    )}

                    description={`${summary.pendingCount} invoice${

                        summary.pendingCount === 1

                            ? ""

                            : "s"

                    } awaiting payment`}

                    icon={<ClockIcon />}

                />



            </div>





            {/* =================================================

                ERROR RETRY

            ================================================= */}



            {loadError && (

                <div className="

                    flex

                    flex-col

                    gap-3

                    rounded-2xl

                    border

                    border-red-100

                    bg-red-50

                    p-4

                    sm:flex-row

                    sm:items-center

                    sm:justify-between

                ">



                    <div className="flex items-center gap-3">



                        <div className="

                            flex

                            h-9

                            w-9

                            shrink-0

                            items-center

                            justify-center

                            rounded-xl

                            bg-white dark:bg-slate-900

                            text-red-600

                        ">

                            <AlertIcon />

                        </div>



                        <p className="text-sm font-medium text-red-700">

                            {loadError}

                        </p>



                    </div>





                    <button

                        type="button"

                        onClick={loadInvoices}

                        className="

                            rounded-lg

                            border

                            border-red-200

                            bg-white dark:bg-slate-900

                            px-3

                            py-2

                            text-xs

                            font-semibold

                            text-red-700

                            transition

                            hover:bg-red-100

                        "

                    >

                        Try Again

                    </button>



                </div>

            )}





            {/* =================================================

                INVOICE LIST

            ================================================= */}



            <div className="

                overflow-hidden

                rounded-2xl

                border

                border-slate-200 dark:border-slate-700

                bg-white dark:bg-slate-900

            ">



                {/* TOOLBAR */}



                <div className="

                    border-b

                    border-slate-100 dark:border-slate-700

                    px-4

                    py-4

                    sm:px-5

                ">



                    <div className="

                        flex

                        flex-col

                        gap-3

                        lg:flex-row

                        lg:items-center

                        lg:justify-between

                    ">



                        <div>



                            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">

                                Invoice List

                            </h2>



                            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">

                                {filteredInvoices.length} of{" "}

                                {invoices.length} invoice

                                {invoices.length === 1

                                    ? ""

                                    : "s"}

                            </p>



                        </div>





                        <div className="

                            flex

                            w-full

                            flex-col

                            gap-2

                            sm:flex-row

                            lg:w-auto

                        ">



                            {/* SEARCH */}



                            <div className="relative w-full sm:w-64">



                                <div className="

                                    pointer-events-none

                                    absolute

                                    inset-y-0

                                    left-0

                                    flex

                                    items-center

                                    pl-3

                                    text-slate-400 dark:text-slate-500

                                ">

                                    <SearchIcon />

                                </div>





                                <input

                                    type="text"

                                    value={search}

                                    onChange={(event) =>

                                        setSearch(

                                            event.target

                                                .value

                                        )

                                    }

                                    placeholder="Search invoice or customer..."

                                    className="

                                        h-10

                                        w-full

                                        rounded-xl

                                        border

                                        border-slate-200 dark:border-slate-700

                                        bg-slate-50 dark:bg-slate-800

                                        pl-9

                                        pr-3

                                        text-sm

                                        text-slate-900 dark:text-slate-100

                                        outline-none

                                        transition

                                        placeholder:text-slate-400 dark:text-slate-500

                                        focus:border-slate-400

                                        focus:bg-white dark:focus:bg-slate-800

                                    "

                                />



                            </div>





                            {/* STATUS */}



                            <select

                                value={statusFilter}

                                onChange={(event) =>

                                    setStatusFilter(

                                        event.target.value

                                    )

                                }

                                className="

                                    h-10

                                    rounded-xl

                                    border

                                    border-slate-200 dark:border-slate-700

                                    bg-slate-50 dark:bg-slate-800

                                    px-3

                                    text-sm

                                    font-medium

                                    text-slate-700 dark:text-slate-200

                                    outline-none

                                    transition

                                    focus:border-slate-400

                                    focus:bg-white dark:focus:bg-slate-800

                                "

                            >



                                {STATUS_OPTIONS.map(

                                    (status) => (

                                        <option

                                            key={status}

                                            value={status}

                                        >

                                            {STATUS_LABELS[

                                                status

                                            ]}

                                        </option>

                                    )

                                )}



                            </select>

                            {/* PAYMENT STATUS */}

                            <select
                                value={paymentStatusFilter}
                                onChange={(event) => {
                                    const val = event.target.value;
                                    setPaymentStatusFilter(val);
                                    const next = new URLSearchParams(searchParams);
                                    if (val === "all") {
                                        next.delete("payment_status");
                                    } else {
                                        next.set("payment_status", val);
                                    }
                                    setSearchParams(next, { replace: true });
                                }}
                                className="
                                    h-10
                                    rounded-xl
                                    border
                                    border-slate-200 dark:border-slate-700
                                    bg-slate-50 dark:bg-slate-800
                                    px-3
                                    text-sm
                                    font-medium
                                    text-slate-700 dark:text-slate-200
                                    outline-none
                                    transition
                                    focus:border-slate-400
                                    focus:bg-white dark:focus:bg-slate-800
                                "
                            >
                                {PAYMENT_STATUS_OPTIONS.map((status) => (
                                    <option key={status} value={status}>
                                        {PAYMENT_STATUS_LABELS[status]}
                                    </option>
                                ))}
                            </select>



                        </div>



                    </div>



                </div>





                {/* =================================================

                    EMPTY

                ================================================= */}



                {filteredInvoices.length === 0 ? (

                    <EmptyState

                        hasFilter={

                            Boolean(

                                search.trim()

                            ) ||

                            statusFilter !== "all" || paymentStatusFilter !== "all"

                        }

                        onCreate={() =>

                           window.location.assign(

                                "/invoices/create"

                            )

                        }

                        onClear={() => {

                            setSearch("");

                            setStatusFilter("all");
                            setPaymentStatusFilter("all");
                            const next = new URLSearchParams(searchParams);
                            next.delete("payment_status");
                            setSearchParams(next, { replace: true });

                        }}

                    />

                ) : (

                    <>

                        {/* DESKTOP */}



                        <div className="hidden overflow-x-auto md:block">



                            <table className="w-full">



                                <thead>

                                    <tr className="

                                        border-b

                                        border-slate-100 dark:border-slate-700

                                        bg-slate-50 dark:bg-slate-800/80 dark:bg-slate-800

                                    ">



                                        <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">

                                            Invoice

                                        </th>



                                        <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">

                                            Customer

                                        </th>



                                        <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">

                                            Date

                                        </th>



                                        <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">

                                            Total

                                        </th>



                                        <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">

                                            Doc Status

                                        </th>



                                        <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">

                                            Payment

                                        </th>



                                        <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">

                                            Action

                                        </th>



                                    </tr>

                                </thead>





                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">



                                    {filteredInvoices.map(

                                        (invoice) => (

                                            <InvoiceRow

                                                key={

                                                    invoice.id

                                                }

                                                invoice={

                                                    invoice

                                                }

                                                formatCurrency={

                                                    formatCurrency

                                                }

                                                deletingId={

                                                    deletingId

                                                }

                                                onDelete={

                                                    handleDelete

                                                }

                                            />

                                        )

                                    )}



                                </tbody>



                            </table>



                        </div>





                        {/* MOBILE */}



                        <div className="divide-y divide-slate-100 dark:divide-slate-700 md:hidden">



                            {filteredInvoices.map(

                                (invoice) => (

                                    <MobileInvoice

                                        key={

                                            invoice.id

                                        }

                                        invoice={

                                            invoice

                                        }

                                        formatCurrency={

                                            formatCurrency

                                        }

                                        deletingId={

                                            deletingId

                                        }

                                        onDelete={

                                            handleDelete

                                        }

                                    />

                                )

                            )}



                        </div>

                    </>

                )}



            </div>





           {/* =================================================

                DELETE CONFIRMATION MODAL

            \================================================= */}



            {showDeleteConfirm && (

                <ConfirmModal

                    open={showDeleteConfirm}

                    type="delete"

                    title="Hapus Invoice?"

                    message={

                        <>

                            Apakah Anda yakin ingin menghapus invoice ini?

                            <br />

                            Data invoice yang dihapus tidak dapat dikembalikan.

                        </>

                    }

                    confirmText="Ya"

                    cancelText="Batal"

                    loading={deletingId !== null}

                    loadingText="Deleting..."

                    onConfirm={confirmDelete}

                    onCancel={closeDeleteModal}

                />

            )}





            {/* =================================================

                GENERAL ALERT

            ================================================= */}



            <AlertModal

                open={alert.open}

                type={alert.type}

                title={alert.title}

                message={alert.message}

                confirmText={

                    alert.confirmText

                }

                onConfirm={

                    closeAlert

                }

                onCancel={

                    closeAlert

                }

            />

            {/* TOAST NOTIFICATION INVOICE */}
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





/*

\|--------------------------------------------------------------------------

\| Summary Card

\|--------------------------------------------------------------------------

*/



function SummaryCard({

    title,

    value,

    description,

    icon,

}) {

    return (

        <div className="

            border-b

            border-slate-100 dark:border-slate-700

            p-4

            last:border-b-0

            sm:p-5

            sm:[&:nth-child(2)]:border-b-0

            xl:border-b-0

            xl:border-r

            xl:last:border-r-0

        ">



            <div className="flex items-start justify-between gap-3">



                <div className="min-w-0">



                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 dark:text-slate-500">

                        {title}

                    </p>



                    <p className="

                        mt-1.5

                        truncate

                        text-lg

                        font-bold

                        tracking-tight

                        text-slate-900 dark:text-slate-100

                    ">

                        {value}

                    </p>



                    <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">

                        {description}

                    </p>



                </div>





                <div className="

                    flex

                    h-9

                    w-9

                    shrink-0

                    items-center

                    justify-center

                    rounded-xl

                    bg-slate-50 dark:bg-slate-800

                    text-slate-600 dark:text-slate-300

                ">

                    {icon}

                </div>



            </div>



        </div>

    );

}





/*

\|--------------------------------------------------------------------------

\| Desktop Row

\|--------------------------------------------------------------------------

*/



function InvoiceRow({

    invoice,

    formatCurrency,

    deletingId,

    onDelete,

}) {

    return (

        <tr className="transition hover:bg-slate-50 dark:bg-slate-800/70 dark:bg-slate-800/70 dark:hover:bg-slate-800/70">



            {/* INVOICE */}



            <td className="px-5 py-3.5">



                <div className="flex items-center gap-3">



                    <InvoiceAvatar />



                    <div className="min-w-0">



                        <Link

                            to={`/invoices/${invoice.id}`}

                            className="

                                block

                                truncate

                                text-sm

                                font-semibold

                                text-slate-900 dark:text-slate-100

                                transition

                                hover:text-[var(--app-accent)]

                            "

                        >

                            {invoice.invoice_number ||

                                "No invoice number"}

                        </Link>



                        <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">

                            {getPaymentType(

                                invoice

                            )}

                        </p>



                    </div>



                </div>



            </td>





            {/* CUSTOMER */}



            <td className="px-5 py-3.5">



                <p className="

                    max-w-48

                    truncate

                    text-sm

                    font-medium

                    text-slate-700 dark:text-slate-200

                ">

                    {invoice.customer?.name ||

                        "No customer"}

                </p>



            </td>





            {/* DATE */}



            <td className="px-5 py-3.5">



                <p className="text-sm text-slate-600 dark:text-slate-300">

                    {formatDate(

                        invoice.issue_date

                    )}

                </p>



            </td>





            {/* TOTAL */}



            <td className="px-5 py-3.5 text-right">



                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">

                    {formatCurrency(

                        invoice.total,

                        invoice.currency ||

                            "IDR"

                    )}

                </p>



            </td>





            {/* STATUS */}



            <td className="px-5 py-3.5">



                <StatusBadge

                    status={

                        invoice.status

                    }

                />



            </td>


      {/* PAYMENT STATUS */}

      <td className="px-5 py-3.5">
    <PaymentStatusBadge
        status={invoice.payment_status ?? "unpaid"}
    />
</td>

            {/* ACTION */}



            <td className="px-5 py-3.5">



                <div className="flex justify-end gap-1.5">



                    <Link

                        to={`/invoices/${invoice.id}`}

                        className="

                            inline-flex

                            h-8

                            items-center

                            gap-1.5

                            rounded-lg

                            border

                            border-slate-200 dark:border-slate-700

                            bg-white dark:bg-slate-900

                            px-2.5

                            text-[11px]

                            font-semibold

                            text-slate-700 dark:text-slate-200

                            transition

                            hover:bg-slate-50 dark:bg-slate-800

                        "

                    >

                        <ViewIcon />

                        View

                    </Link>





                    <button

                        type="button"

                        onClick={() =>

                            onDelete(

                                invoice

                            )

                        }

                        disabled={

                            deletingId ===

                            invoice.id

                        }

                        className="

                            inline-flex

                            h-8

                            items-center

                            gap-1.5

                            rounded-lg

                            border

                            border-red-100

                            bg-red-50

                            px-2.5

                            text-[11px]

                            font-semibold

                            text-red-600

                            transition

                            hover:bg-red-100

                            disabled:cursor-not-allowed

                            disabled:opacity-50

                        "

                    >

                        <DeleteIcon />



                        {deletingId ===

                        invoice.id

                            ? "Deleting..."

                            : "Delete"}

                    </button>



                </div>



            </td>



        </tr>

    );

}





/*

\|--------------------------------------------------------------------------

\| Mobile Invoice

\|--------------------------------------------------------------------------

*/



function MobileInvoice({

    invoice,

    formatCurrency,

    deletingId,

    onDelete,

}) {

    return (

        <div className="p-4">



            <div className="flex items-start gap-3">



                <InvoiceAvatar />



                <div className="min-w-0 flex-1">



                    <Link

                        to={`/invoices/${invoice.id}`}

                        className="

                            block

                            truncate

                            text-sm

                            font-bold

                            text-slate-900 dark:text-slate-100

                            transition

                            hover:text-[var(--app-accent)]

                        "

                    >

                        {invoice.invoice_number ||

                            "No invoice number"}

                    </Link>



                    <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">

                        {invoice.customer?.name ||

                            "No customer"}

                    </p>



                </div>





                <StatusBadge

                    status={

                        invoice.status

                    }

                />



            </div>





            <div className="mt-3 grid grid-cols-2 gap-2">



                <InfoBox

                    label="Date"

                    value={formatDate(

                        invoice.issue_date

                    )}

                />



                <InfoBox

                    label="Total"

                    value={formatCurrency(

                        invoice.total,

                        invoice.currency ||

                            "IDR"

                    )}

                />



            </div>





            <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">

                {getPaymentType(

                    invoice

                )}

            </p>





            <div className="mt-3 grid grid-cols-2 gap-2">



                <Link

                    to={`/invoices/${invoice.id}`}

                    className="

                        flex

                        items-center

                        justify-center

                        gap-1.5

                        rounded-lg

                        border

                        border-slate-200 dark:border-slate-700

                        bg-white dark:bg-slate-900

                        px-3

                        py-2.5

                        text-xs

                        font-semibold

                        text-slate-700 dark:text-slate-200

                        transition

                        hover:bg-slate-50 dark:bg-slate-800

                    "

                >

                    <ViewIcon />

                    View Invoice

                </Link>





                <button

                    type="button"

                    onClick={() =>

                        onDelete(

                            invoice

                        )

                    }

                    disabled={

                        deletingId ===

                        invoice.id

                    }

                    className="

                        flex

                        items-center

                        justify-center

                        gap-1.5

                        rounded-lg

                        bg-red-50

                        px-3

                        py-2.5

                        text-xs

                        font-semibold

                        text-red-600

                        transition

                        hover:bg-red-100

                        disabled:cursor-not-allowed

                        disabled:opacity-50

                    "

                >

                    <DeleteIcon />



                    {deletingId ===

                    invoice.id

                        ? "Deleting..."

                        : "Delete"}

                </button>



            </div>



        </div>

    );

}





/*

\|--------------------------------------------------------------------------

\| Info Box

\|--------------------------------------------------------------------------

*/



function InfoBox({

    label,

    value,

}) {

    return (

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">



            <p className="

                text-[10px]

                font-bold

                uppercase

                tracking-wide

                text-slate-400 dark:text-slate-500

            ">

                {label}

            </p>



            <p className="

                mt-1

                truncate

                text-sm

                font-semibold

                text-slate-700 dark:text-slate-200

            ">

                {value}

            </p>



        </div>

    );

}





/*

\|--------------------------------------------------------------------------

\| Status

\|--------------------------------------------------------------------------

*/





function PaymentStatusBadge({ status }) {
    const s = (status || "unpaid").toLowerCase();
    const map = {
        paid:           { label: "Paid",           cls: "bg-emerald-50 text-emerald-700" },
        partially_paid: { label: "Partial",        cls: "bg-amber-50 text-amber-700" },
        unpaid:         { label: "Unpaid",         cls: "bg-red-50 text-red-600" },
        pending:        { label: "Pending",        cls: "bg-blue-50 text-blue-600" },
        overdue:        { label: "Overdue",        cls: "bg-red-100 text-red-700" },
        failed:         { label: "Failed",         cls: "bg-slate-100 text-slate-500" },
        expired:        { label: "Expired",        cls: "bg-slate-100 text-slate-400" },
    };
    const { label, cls } = map[s] || map.unpaid;
    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold ${cls}`}>
            {label}
        </span>
    );
}


function StatusBadge({

    status,

}) {

    const normalized =

        status?.toLowerCase() ||

        "draft";



    const className =

        STATUS_STYLES[

            normalized

        ] ||

        STATUS_STYLES.draft;



    const label =

        STATUS_LABELS[

            normalized

        ] ||

        normalized;



    return (

        <span

            className={`

                inline-flex

                items-center

                gap-1.5

                rounded-full

                px-2.5

                py-1

                text-[10px]

                font-bold

                ${className}

            `}

        >

            <span className="

                h-1.5

                w-1.5

                rounded-full

                bg-current

                opacity-70

            " />



            {label}

        </span>

    );

}





/*

\|--------------------------------------------------------------------------

\| Empty State

\|--------------------------------------------------------------------------

*/



function EmptyState({

    hasFilter,

    onCreate,

    onClear,

}) {

    return (

        <div className="px-5 py-14 text-center">



            <div className="

                mx-auto

                flex

                h-12

                w-12

                items-center

                justify-center

                rounded-2xl

                bg-slate-50 dark:bg-slate-800

                text-slate-400 dark:text-slate-500

            ">

                {hasFilter ? (

                    <SearchIcon />

                ) : (

                    <InvoiceIcon />

                )}

            </div>





            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-slate-100">

                {hasFilter

                    ? "No invoices found"

                    : "No invoices yet"}

            </h3>





            <p className="

                mx-auto

                mt-1.5

                max-w-sm

                text-xs

                leading-5

                text-slate-400 dark:text-slate-500

            ">

                {hasFilter

                    ? "Try changing your search or status filter."

                    : "Create your first invoice to start tracking your billing."}

            </p>





            {hasFilter ? (

                <button

                    type="button"

                    onClick={onClear}

                    className="

                        mt-4

                        rounded-lg

                        border

                        border-slate-200 dark:border-slate-700

                        bg-white dark:bg-slate-900

                        px-3.5

                        py-2

                        text-xs

                        font-semibold

                        text-slate-700 dark:text-slate-200

                        transition

                        hover:bg-slate-50 dark:bg-slate-800

                    "

                >

                    Clear Filters

                </button>

            ) : (

                <button

                    type="button"

                    onClick={onCreate}

                    className="

                        mt-4

                        inline-flex

                        items-center

                        gap-2

                        rounded-lg

                        bg-[var(--app-accent)]

                        px-3.5

                        py-2

                        text-xs

                        font-semibold

                        text-white

                        transition

                        hover:bg-[var(--app-accent-hover)]

                    "

                >

                    <PlusIcon />

                    Create Invoice

                </button>

            )}



        </div>

    );

}





/*

\|--------------------------------------------------------------------------

\| Loading

\|--------------------------------------------------------------------------

*/



function InvoicesLoading() {

    return (

        <div className="space-y-5">



            <div className="flex items-end justify-between">



                <div className="space-y-2">



                    <div className="

                        h-3

                        w-36

                        animate-pulse

                        rounded

                        bg-slate-200

                    " />



                    <div className="

                        h-8

                        w-44

                        animate-pulse

                        rounded-lg

                        bg-slate-200

                    " />



                    <div className="

                        h-3

                        w-64

                        animate-pulse

                        rounded

                        bg-slate-200

                    " />



                </div>





                <div className="

                    h-10

                    w-36

                    animate-pulse

                    rounded-xl

                    bg-slate-200

                " />



            </div>





            <div className="

                grid

                overflow-hidden

                rounded-2xl

                border

                border-slate-200 dark:border-slate-700

                bg-white dark:bg-slate-900

                sm:grid-cols-2

                xl:grid-cols-4

            ">

                <LoadingCard />

                <LoadingCard />

                <LoadingCard />

                <LoadingCard />

            </div>





            <div className="

                h-80

                animate-pulse

                rounded-2xl

                border

                border-slate-200 dark:border-slate-700

                bg-white dark:bg-slate-900

            " />



        </div>

    );

}





function LoadingCard() {

    return (

        <div className="

            h-28

            border-b

            border-slate-100 dark:border-slate-700

            p-5

        ">

            <div className="

                h-3

                w-24

                animate-pulse

                rounded

                bg-slate-200

            " />



            <div className="

                mt-3

                h-5

                w-32

                animate-pulse

                rounded

                bg-slate-200

            " />



            <div className="

                mt-2

                h-2.5

                w-20

                animate-pulse

                rounded

                bg-slate-200

            " />

        </div>

    );

}





/*

\|--------------------------------------------------------------------------

\| Helpers

\|--------------------------------------------------------------------------

*/



function formatDate(value) {

    if (!value) {

        return "—";

    }



    const date = new Date(value);



    if (Number.isNaN(date.getTime())) {

        return "—";

    }



    return date.toLocaleDateString(

        "id-ID",

        {

            day: "2-digit",

            month: "short",

            year: "numeric",

        }

    );

}





function getPaymentType(invoice) {

    return invoice?.payment_type ===

        "recurring"

        ? "Recurring"

        : "One Time";

}





/*

\|--------------------------------------------------------------------------

\| Avatar

\|--------------------------------------------------------------------------

*/



function InvoiceAvatar() {

    return (

        <div className="

            flex

            h-9

            w-9

            shrink-0

            items-center

            justify-center

            rounded-xl

            bg-[var(--app-accent)]

            text-white

        ">

            <InvoiceIcon />

        </div>

    );

}





/*

\|--------------------------------------------------------------------------

\| Icons

\|--------------------------------------------------------------------------

*/



function PlusIcon() {

    return (

        <svg

            width="15"

            height="15"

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





function InvoiceIcon() {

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

            <path d="M6 3h12v18H6z" />

            <path d="M9 7h6" />

            <path d="M9 11h6" />

            <path d="M9 15h4" />

        </svg>

    );

}





function MoneyIcon() {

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

            <rect

                x="3"

                y="6"

                width="18"

                height="12"

                rx="2"

            />



            <circle

                cx="12"

                cy="12"

                r="3"

            />



            <path d="M7 9h.01" />

            <path d="M17 15h.01" />

        </svg>

    );

}





function CheckIcon() {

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

                cx="12"

                cy="12"

                r="8"

            />



            <path d="m8.5 12 2.3 2.3 4.7-5" />

        </svg>

    );

}





function ClockIcon() {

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

                cx="12"

                cy="12"

                r="8"

            />



            <path d="M12 8v4l2.5 2" />

        </svg>

    );

}





function SearchIcon() {

    return (

        <svg

            width="16"

            height="16"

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





function ViewIcon() {

    return (

        <svg

            width="13"

            height="13"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.8"

            strokeLinecap="round"

            strokeLinejoin="round"

        >

            <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />



            <circle

                cx="12"

                cy="12"

                r="2.5"

            />

        </svg>

    );

}





function DeleteIcon() {

    return (

        <svg

            width="13"

            height="13"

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





function AlertIcon() {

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

            <path d="M12 4v9" />

            <path d="M12 17.5v.5" />

            <path d="M10.3 3.5 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 3.5a2 2 0 0 0-3.4 0Z" />

        </svg>

    );

}