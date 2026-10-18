import { useEffect, useMemo, useState } from "react";

import UpgradeModal from "../../components/UpgradeModal";

import ConfirmModal from "../../components/ConfirmModal";

import ToastNotification from "../../components/ToastNotification";

import {

    getProducts,

    createProduct,

    updateProduct,

    deleteProduct,

} from "../../api/products";

const emptyForm = {

    name: "",

    description: "",

    price: "",

    stock: "",

};

export default function Products() {

    const [products, setProducts] = useState([]);

    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);

    const [editId, setEditId] = useState(null);

    const [search, setSearch] = useState("");

    const [saving, setSaving] = useState(false);

// Toast notification CRUD Products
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

const [showUpgradeModal, setShowUpgradeModal] = useState(false);

// Confirmation modal

const [showSaveConfirm, setShowSaveConfirm] = useState(false);

const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

const [deleteProductData, setDeleteProductData] = useState(null);

// Form validation

const [errors, setErrors] = useState({});

    const [form, setForm] = useState({

        ...emptyForm,

    });

    /*

 * =========================================================

 * LOAD PRODUCTS

 * =========================================================

 */

useEffect(() => {

    loadProducts();

}, []);

async function loadProducts() {

    try {

        setLoading(true);

        const data = await getProducts();

        console.log(

            "FIRST PRODUCT:",

            data.products?.[0]

        );

        setProducts(

            Array.isArray(data)

                ? data

                : data?.products ?? []

        );

    } catch (error) {

        console.error(

            "Failed to load products:",

            error

        );

        setProducts([]);

    } finally {

        setLoading(false);

    }

}

    /*

     * =========================================================

     * FORM HELPERS

     * =========================================================

     */

    function resetForm() {

        setForm({

            ...emptyForm,

        });

        setErrors({});

    }

    function openCreate() {

        setEditId(null);

        resetForm();

        setShowModal(true);

    }

    function openEdit(product) {

        setEditId(product.id);

        setForm({

            name: product.name ?? "",

            description: product.description ?? "",

            price: normalizeDisplayNumber(

                product.price

            ),

            stock: product.stock ?? 0,

        });

        setShowModal(true);

    }

    function closeModal() {

        if (saving) return;

        setShowModal(false);

        setEditId(null);

        resetForm();

    }

    /*

     * =========================================================

     * INPUT HANDLERS

     * =========================================================

     */

    function handleTextChange(field, value) {

        setForm((current) => ({

            ...current,

            [field]: value,

        }));

    }

    function handlePriceChange(value) {

        /*

         * Price is stored in the frontend as a clean numeric

         * string while typing.

         *

         * Example:

         * "10000"

         * "250000"

         * "1500000"

         */

        const cleanValue = value

            .replace(/[^\d]/g, "");

        setForm((current) => ({

            ...current,

            price: cleanValue,

        }));

    }

    function handleStockChange(value) {

        const cleanValue = value

            .replace(/[^\d]/g, "");

        setForm((current) => ({

            ...current,

            stock: cleanValue,

        }));

    }

    /* =========================================================

   SUBMIT / VALIDATION

========================================================= */

function handleSubmit(event) {

    event.preventDefault();

    const newErrors = {};

    const cleanName = form.name.trim();

    const cleanPrice = normalizeNumber(form.price);

    const cleanStock = normalizeNumber(form.stock);

    // Product name

    if (!cleanName) {

        newErrors.name = "Product name is required.";

    }

    // Price

    if (

        form.price === "" ||

        cleanPrice < 0

    ) {

        newErrors.price =

            "Please enter a valid product price.";

    }

    // Stock

    if (

        form.stock !== "" &&

        cleanStock < 0

    ) {

        newErrors.stock =

            "Please enter a valid stock amount.";

    }

    setErrors(newErrors);

    // Kalau ada error, jangan tampilkan popup

    if (Object.keys(newErrors).length > 0) {

        return;

    }

    // Validasi lolos → popup confirmation

    setShowSaveConfirm(true);

}

async function confirmSave() {

    if (saving) return;

    const payload = {

        name: form.name.trim(),

        description: form.description.trim(),

        price: normalizeNumber(form.price),

        stock: Number(form.stock),

    };

    try {

        setSaving(true);

        const isEditing = Boolean(editId);

if (isEditing) {
    await updateProduct(editId, payload);
} else {
    await createProduct(payload);
}

        // Tutup confirmation

        setShowSaveConfirm(false);

        // Tutup form

        setShowModal(false);

        // Reset

        setEditId(null);

        resetForm();

        setErrors({});

        // Refresh

        await loadProducts();

        showToast(
    isEditing
        ? "Produk Berhasil Diperbarui"
        : "Produk Berhasil Ditambahkan",
    isEditing
        ? "Perubahan data produk berhasil disimpan."
        : "Produk baru berhasil ditambahkan ke daftar."
);

    } catch (error) {

        console.error(

            "Failed to save product:",

            error?.response?.data || error

        );

        const backendMessage =

            error?.response?.data?.message;

        // Plan limit

        if (

            backendMessage

                ?.toLowerCase()

                .includes("plan limit")

        ) {

            setShowSaveConfirm(false);

            setShowModal(false);

            setShowUpgradeModal(true);

            return;

        }

        // Backend validation

        const validationErrors =

            error?.response?.data?.errors;

        if (

            validationErrors &&

            typeof validationErrors === "object"

        ) {

            const formattedErrors = {};

            Object.entries(

                validationErrors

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

        setShowSaveConfirm(false);

        showToast(
    "Gagal Menyimpan Produk",
    backendMessage ||
        "Produk gagal disimpan. Silakan coba kembali.",
    "error"
);

    } finally {

        setSaving(false);

    }

}

    /* =========================================================

   DELETE

========================================================= */

function handleDelete(id) {

    const product = products.find(

        (item) => item.id === id

    );

    if (!product) return;

    setDeleteProductData(product);

    setShowDeleteConfirm(true);

}

async function confirmDelete() {

    if (saving || !deleteProductData) return;

    try {

        setSaving(true);

        await deleteProduct(

            deleteProductData.id

        );

        setShowDeleteConfirm(false);

        setDeleteProductData(null);

        await loadProducts();

        showToast(
    "Produk Berhasil Dihapus",
    "Data produk berhasil dihapus dari daftar."
);

    } catch (error) {

        console.error(

            "Failed to delete product:",

            error?.response?.data || error

        );

        setShowDeleteConfirm(false);

        showToast(
    "Gagal Menghapus Produk",
    error?.response?.data?.message ||
        "Produk gagal dihapus. Silakan coba kembali.",
    "error"
);

    } finally {

        setSaving(false);

    }

}

    /*

     * =========================================================

     * SEARCH

     * =========================================================

     */

    const filteredProducts = useMemo(() => {

        const keyword =

            search.trim().toLowerCase();

        if (!keyword) {

            return products;

        }

        return products.filter(

            (product) => {

                const name =

                    product.name ?? "";

                const description =

                    product.description ??

                    "";

                return (

                    name

                        .toLowerCase()

                        .includes(keyword) ||

                    description

                        .toLowerCase()

                        .includes(keyword)

                );

            }

        );

    }, [products, search]);

    /*

     * =========================================================

     * SUMMARY

     * =========================================================

     */

    const totalStock =

        products.reduce(

            (total, product) =>

                total +

                normalizeNumber(

                    product.stock

                ),

            0

        );

    const totalValue =

        products.reduce(

            (total, product) =>

                total +

                normalizeNumber(

                    product.price

                ) *

                    normalizeNumber(

                        product.stock

                    ),

            0

        );

    /*

     * =========================================================

     * FORMAT

     * =========================================================

     */

    function formatRupiah(value) {

        const number =

            normalizeNumber(value);

        return (

            "Rp " +

            number.toLocaleString(

                "id-ID"

            )

        );

    }

    /*

     * =========================================================

     * LOADING

     * =========================================================

     */

    if (loading) {

        return <ProductsLoading />;

    }

    /*

     * =========================================================

     * PAGE

     * =========================================================

     */

return (

    <div className="products-page space-y-6">

        <UpgradeModal

            open={showUpgradeModal}

            onClose={() => setShowUpgradeModal(false)}

            feature="products"

            limit={20}

        />

            {/* =================================================

                HEADER

            ================================================= */}

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

                <div>

                    <p className="text-sm font-medium text-slate-500">

                        Product Management

                    </p>

                    <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">

                        Products

                    </h1>

                    <p className="mt-2 text-sm text-slate-500">

                        Manage your products and services in one place.

                    </p>

                </div>

                <button

                    type="button"

                    onClick={openCreate}

                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl theme-primary-button px-5 text-sm font-semibold transition"

                >

                    <PlusIcon />

                    Add Product

                </button>

            </div>

            {/* =================================================

                SUMMARY

            ================================================= */}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                <SummaryCard

                    title="Total Products"

                    value={

                        products.length

                    }

                    description="Products and services"

                    icon={

                        <ProductIcon />

                    }

                />

                <SummaryCard

                    title="Total Stock"

                    value={totalStock.toLocaleString(

                        "id-ID"

                    )}

                    description="Available stock units"

                    icon={

                        <StockIcon />

                    }

                />

                <SummaryCard

                    title="Inventory Value"

                    value={formatRupiah(

                        totalValue

                    )}

                    description="Based on current stock"

                    icon={

                        <ValueIcon />

                    }

                />

            </div>

            {/* =================================================

                PRODUCT LIST

            ================================================= */}

            <div className="products-card overflow-hidden rounded-2xl border border-slate-200 bg-white">

                {/* TOOLBAR */}

                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">

                    <div>

                        <h2 className="text-base font-bold text-slate-900">

                            Product List

                        </h2>

                        <p className="mt-1 text-xs text-slate-400">

                            View and manage all your products.

                        </p>

                    </div>

                    <div className="relative w-full sm:w-72">

                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">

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

                            placeholder="Search products..."

                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 focus:bg-white"

                        />

                    </div>

                </div>

                {/* EMPTY */}

                {filteredProducts.length ===

                0 ? (

                    <EmptyState

                        hasSearch={Boolean(

                            search

                        )}

                        onCreate={

                            openCreate

                        }

                        onClear={() =>

                            setSearch("")

                        }

                    />

                ) : (

                    <>

                        {/* =================================================

                            DESKTOP

                        ================================================= */}

                        <div className="hidden overflow-x-auto md:block">

                            <table className="w-full">

                                <thead>

                                    <tr className="products-table-head border-b border-slate-100 bg-slate-50">

                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Product

                                        </th>

                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Description

                                        </th>

                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Price

                                        </th>

                                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Stock

                                        </th>

                                        <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-400">

                                            Actions

                                        </th>

                                    </tr>

                                </thead>

                                <tbody className="divide-y divide-slate-100">

                                    {filteredProducts.map(

                                        (

                                            product

                                        ) => (

                                            <ProductRow

                                                key={

                                                    product.id

                                                }

                                                product={

                                                    product

                                                }

                                                formatRupiah={

                                                    formatRupiah

                                                }

                                                onEdit={

                                                    openEdit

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

                        {/* =================================================

                            MOBILE

                        ================================================= */}

                        <div className="divide-y divide-slate-100 md:hidden">

                            {filteredProducts.map(

                                (

                                    product

                                ) => (

                                    <MobileProduct

                                        key={

                                            product.id

                                        }

                                        product={

                                            product

                                        }

                                        formatRupiah={

                                            formatRupiah

                                        }

                                        onEdit={

                                            openEdit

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

                MODAL

            ================================================= */}

            {showModal && (

                <ProductModal

                    editId={editId}

                    form={form}

                    errors={errors}

                    setForm={setForm}

                    saving={saving}

                    onClose={closeModal}

                    onSubmit={handleSubmit}

                    onPriceChange={handlePriceChange}

                    onStockChange={handleStockChange}

                    onTextChange={handleTextChange}

                />

            )}

            {/* =================================================

    SAVE CONFIRMATION MODAL

================================================= */}

{showSaveConfirm && (

    <ConfirmModal

        open={showSaveConfirm}

        type="save"

        title={

            editId

                ? "Simpan Perubahan?"

                : "Simpan Produk?"

        }

        message={

            editId

                ? `Apakah Anda yakin ingin menyimpan perubahan produk ${form.name || "ini"}?`

                : `Apakah Anda yakin ingin menambahkan produk ${form.name || "ini"}?`

        }

        confirmText="Ya"

        cancelText="Batal"

        loading={saving}

        loadingText="Saving..."

        onConfirm={confirmSave}

        onCancel={() => {

            if (!saving) {

                setShowSaveConfirm(false);

            }

        }}

    />

)}

{/* =================================================

    DELETE CONFIRMATION MODAL

================================================= */}

{showDeleteConfirm && (

    <ConfirmModal

        open={showDeleteConfirm}

        type="delete"

        title="Hapus Produk?"

        message={

            <>

                Apakah Anda yakin ingin menghapus{" "}

                <strong>

                    {deleteProductData?.name || "produk ini"}

                </strong>

                ?

                <br />

                Data produk yang dihapus tidak dapat dikembalikan.

            </>

        }

        confirmText="Ya"

        cancelText="Batal"

        loading={saving}

        loadingText="Deleting..."

        onConfirm={confirmDelete}

        onCancel={() => {

            if (!saving) {

                setShowDeleteConfirm(false);

                setDeleteProductData(null);

            }

        }}

    />

)}

{/* TOAST NOTIFICATION CRUD PRODUCTS */}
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

        <div className="products-card rounded-2xl border border-slate-200 bg-white p-5">

            <div className="flex items-start justify-between gap-4">

                <div className="min-w-0">

                    <p className="text-sm font-medium text-slate-500">

                        {title}

                    </p>

                    <p className="mt-2 truncate text-2xl font-bold text-slate-900">

                        {value}

                    </p>

                </div>

                <div className="products-avatar flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">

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

   PRODUCT ROW

========================================================= */

function ProductRow({

    product,

    formatRupiah,

    onEdit,

    onDelete,

}) {

    const stock =

        normalizeNumber(

            product.stock

        );

    let stockClass =

        "bg-emerald-50 text-emerald-700";

    let stockLabel =

        "In stock";

    if (stock === 0) {

        stockClass =

            "bg-red-50 text-red-700";

        stockLabel =

            "Out of stock";

    } else if (stock <= 5) {

        stockClass =

            "bg-amber-50 text-amber-700";

        stockLabel =

            "Low stock";

    }

    return (

        <tr className="products-table-row transition hover:bg-slate-50">

            <td className="px-6 py-4">

                <div className="flex items-center gap-3">

                    <ProductAvatar

                        name={product.name}

                    />

                    <div className="min-w-0">

                        <p className="truncate text-sm font-semibold text-slate-900">

                            {product.name ||

                                "Unnamed Product"}

                        </p>

                        <p className="text-xs text-slate-400">

                            Product

                        </p>

                    </div>

                </div>

            </td>

            <td className="px-6 py-4">

                <p className="max-w-sm truncate text-sm text-slate-500">

                    {product.description ||

                        "No description"}

                </p>

            </td>

            <td className="px-6 py-4">

                <p className="whitespace-nowrap text-sm font-semibold text-slate-900">

                    {formatRupiah(

                        product.price

                    )}

                </p>

            </td>

            <td className="px-6 py-4">

                <div className="flex items-center gap-2">

                    <span className="text-sm font-semibold text-slate-700">

                        {stock.toLocaleString(

                            "id-ID"

                        )}

                    </span>

                    <span

                        className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${stockClass}`}

                    >

                        {stockLabel}

                    </span>

                </div>

            </td>

            <td className="px-6 py-4">

                <div className="flex justify-end gap-2">

                    <button

                        type="button"

                        onClick={() =>

                            onEdit(

                                product

                            )

                        }

                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"

                    >

                        <EditIcon />

                        Edit

                    </button>

                    <button

                        type="button"

                        onClick={() =>

                            onDelete(

                                product.id

                            )

                        }

                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-100 bg-red-50 px-3 text-xs font-semibold text-red-600 transition hover:bg-red-100"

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

   MOBILE PRODUCT

========================================================= */

function MobileProduct({

    product,

    formatRupiah,

    onEdit,

    onDelete,

}) {

    const stock =

        normalizeNumber(

            product.stock

        );

    let stockClass =

        "bg-emerald-50 text-emerald-700";

    let stockLabel =

        "In stock";

    if (stock === 0) {

        stockClass =

            "bg-red-50 text-red-700";

        stockLabel =

            "Out of stock";

    } else if (stock <= 5) {

        stockClass =

            "bg-amber-50 text-amber-700";

        stockLabel =

            "Low stock";

    }

    return (

        <div className="p-5">

            <div className="flex items-center gap-3">

                <ProductAvatar

                    name={product.name}

                />

                <div className="min-w-0 flex-1">

                    <p className="truncate text-sm font-semibold text-slate-900">

                        {product.name ||

                            "Unnamed Product"}

                    </p>

                    <p className="mt-0.5 truncate text-xs text-slate-400">

                        {product.description ||

                            "No description"}

                    </p>

                </div>

            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">

                <div className="products-inset rounded-xl bg-slate-50 p-3">

                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">

                        Price

                    </p>

                    <p className="mt-1 whitespace-nowrap text-sm font-bold text-slate-900">

                        {formatRupiah(

                            product.price

                        )}

                    </p>

                </div>

                <div className="products-inset rounded-xl bg-slate-50 p-3">

                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">

                        Stock

                    </p>

                    <div className="mt-1 flex items-center gap-2">

                        <p className="text-sm font-bold text-slate-900">

                            {stock.toLocaleString(

                                "id-ID"

                            )}

                        </p>

                        <span

                            className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-bold ${stockClass}`}

                        >

                            {stockLabel}

                        </span>

                    </div>

                </div>

            </div>

            <div className="mt-4 flex gap-2">

                <button

                    type="button"

                    onClick={() =>

                        onEdit(

                            product

                        )

                    }

                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"

                >

                    <EditIcon />

                    Edit

                </button>

                <button

                    type="button"

                    onClick={() =>

                        onDelete(

                            product.id

                        )

                    }

                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-100"

                >

                    <DeleteIcon />

                    Delete

                </button>

            </div>

        </div>

    );

}

/* =========================================================

   PRODUCT AVATAR

========================================================= */

function ProductAvatar({

    name,

}) {

    const initial =

        name

            ?.trim()

            ?.charAt(0)

            ?.toUpperCase() ||

        "P";

    return (

        <div className="products-avatar flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold">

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

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">

                {hasSearch ? (

                    <SearchIcon />

                ) : (

                    <ProductIcon />

                )}

            </div>

            <h3 className="mt-4 text-sm font-semibold text-slate-900">

                {hasSearch

                    ? "No products found"

                    : "No products yet"}

            </h3>

            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-400">

                {hasSearch

                    ? "Try a different search keyword."

                    : "Add your first product or service to start managing your catalog."}

            </p>

            {hasSearch ? (

                <button

                    type="button"

                    onClick={onClear}

                    className="mt-5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"

                >

                    Clear Search

                </button>

            ) : (

                <button

                    type="button"

                    onClick={onCreate}

                    className="mt-5 inline-flex items-center gap-2 rounded-xl theme-primary-button px-4 py-2.5 text-xs font-semibold transition"

                >

                    <PlusIcon />

                    Add Product

                </button>

            )}

        </div>

    );

}

/* =========================================================

   PRODUCT MODAL

========================================================= */

function ProductModal({

    editId,

    form,

    errors,

    setForm,

    saving,

    onClose,

    onSubmit,

    onPriceChange,

    onStockChange,

    onTextChange,

}) {

    return (
<div className="fixed inset-0 z-50 flex items-center justify-center bg-
        slate-950/45 p-4 backdrop-blur-sm">

            <form

                onSubmit={onSubmit}

                className="products-modal w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"

            >

                {/* =================================================

                    HEADER

                ================================================= */}

                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">

                    <div>

                        <h2 className="text-lg font-bold text-slate-900">

                            {editId

                                ? "Edit Product"

                                : "Add Product"}

                        </h2>

                        <p className="mt-1 text-xs text-slate-400">

                            {editId

                                ? "Update your product information."

                                : "Add a new product to your catalog."}

                        </p>

                    </div>

                    <button

                        type="button"

                        onClick={onClose}

                        disabled={saving}

                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"

                    >

                        <CloseIcon />

                    </button>

                </div>

                {/* =================================================

                    FORM

                ================================================= */}

                <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-6">

                    {/* PRODUCT NAME */}

                    <Field

                        label="Product Name"

                        required

                    >

                        <input

                            type="text"

                            value={

                                form.name

                            }

                            onChange={(

                                event

                            ) =>

                                onTextChange(

                                    "name",

                                    event.target

                                        .value

                                )

                            }

                            placeholder="Enter product name"

                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"

                            required

                        />

                            {errors?.name && (

                                <p className="mt-1.5 text-xs font-medium text-red-500">

                                    {errors.name}

                                </p>

                            )}

                    </Field>

                    {/* DESCRIPTION */}

                    <Field label="Description">

                        <textarea

                            value={

                                form.description

                            }

                            onChange={(

                                event

                            ) =>

                                onTextChange(

                                    "description",

                                    event.target

                                        .value

                                )

                            }

                            placeholder="Describe your product or service"

                            rows={3}

                            className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"

                        />

                    </Field>

                    {/* PRICE + STOCK */}

                    <div className="grid gap-4 sm:grid-cols-2">

                        {/* PRICE */}

                        <Field

                            label="Price"

                            required

                        >

                            <div>

                                <div className="flex h-11 w-full overflow-hidden rounded-xl border border-slate-200 bg-white transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-100">

                                    <div className="flex w-12 shrink-0 items-center justify-center border-r border-slate-200 bg-slate-50 text-sm font-semibold text-slate-500">

                                        Rp

                                    </div>

                                    <input

                                        type="text"

                                        inputMode="numeric"

                                        value={

                                            form.price

                                        }

                                        onChange={(

                                            event

                                        ) =>

                                            onPriceChange(

                                                event

                                                    .target

                                                    .value

                                            )

                                        }

                                        placeholder="0"

                                        className="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"

                                        required

                                    />

                                </div>

                                <p className="mt-1.5 text-[10px] text-slate-400">

                                    Enter the price in Indonesian Rupiah.

                                </p>

                                        {errors?.price && (

    <p className="mt-1.5 text-xs font-medium text-red-500">

        {errors.price}

    </p>

)}

                            </div>

                        </Field>

                        {/* STOCK */}

                        <Field label="Stock">

                            <div>

                                <div className="flex h-11 w-full overflow-hidden rounded-xl border border-slate-200 bg-white transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-100">

                                    <input

                                        type="text"

                                        inputMode="numeric"

                                        value={

                                            form.stock

                                        }

                                        onChange={(

                                            event

                                        ) =>

                                            onStockChange(

                                                event

                                                    .target

                                                    .value

                                            )

                                        }

                                        placeholder="0"

                                        className="min-w-0 flex-1 border-0 bg-transparent px-3.5 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"

                                    />

                                    <div className="flex w-16 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-400">

                                        Units

                                    </div>

                                </div>

                                <p className="mt-1.5 text-[10px] text-slate-400">

                                    Number of available units.

                                </p>

                                        {errors?.stock && (

    <p className="mt-1.5 text-xs font-medium text-red-500">

        {errors.stock}

    </p>

)}

                            </div>

                        </Field>

                    </div>

                </div>

                {/* =================================================

                    FOOTER

                ================================================= */}

                <div className="products-modal-footer flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-4">

                    <button

                        type="button"

                        onClick={onClose}

                        disabled={saving}

                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"

                    >

                        Cancel

                    </button>

                    <button

                        type="submit"

                        disabled={saving}

                        className="theme-primary-button min-w-32 rounded-xl px-5 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"

                    >

                        {saving

                            ? "Saving..."

                            : editId

                            ? "Save Changes"

                            : "Add Product"}

                    </button>

                </div>

            </form>

        </div>

    );

}

/* =========================================================

   FIELD

========================================================= */

function Field({

    label,

    required = false,

    children,

}) {

    return (

        <label className="products-label block">

            <span className="mb-1.5 block text-xs font-semibold text-slate-700">

                {label}

                {required && (

                    <span className="ml-1 text-red-500">

                        *

                    </span>

                )}

            </span>

            {children}

        </label>

    );

}

/* =========================================================

   LOADING

========================================================= */

function ProductsLoading() {

    return (

        <div className="products-page space-y-6">

            <div className="space-y-3">

                <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />

                <div className="h-9 w-48 animate-pulse rounded-lg bg-slate-200" />

                <div className="h-4 w-80 max-w-full animate-pulse rounded bg-slate-200" />

            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                <LoadingCard />

                <LoadingCard />

                <LoadingCard />

            </div>

            <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />

        </div>

    );

}

function LoadingCard() {

    return (

        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />

    );

}

/* =========================================================

   DATA HELPERS

========================================================= */

/*

 * Converts values from the API into a clean string

 * for the input.

 *

 * Examples:

 * 10000       -> "10000"

 * "10000"     -> "10000"

 * "10000.00"  -> "10000"

 * null        -> ""

 */

function normalizeDisplayNumber(

    value

) {

    if (

        value === null ||

        value === undefined ||

        value === ""

    ) {

        return "";

    }

    const number =

        Number(value);

    if (

        Number.isNaN(number)

    ) {

        return "";

    }

    return String(

        Math.max(0, number)

    );

}

/*

 * Converts frontend input into a number.

 *

 * Examples:

 * "10000"      -> 10000

 * "10,000"     -> 10000

 * "Rp 10.000"  -> 10000

 * ""           -> 0

 */

function normalizeNumber(

    value

) {

    if (

        value === null ||

        value === undefined ||

        value === ""

    ) {

        return 0;

    }

    if (

        typeof value ===

        "number"

    ) {

        return Number.isFinite(

            value

        )

            ? value

            : 0;

    }

    const cleaned = String(

        value

    ).replace(/[^\d.-]/g, "");

    const number =

        Number(cleaned);

    return Number.isFinite(

        number

    )

        ? number

        : 0;

}

/* =========================================================

   ICONS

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

function ProductIcon() {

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

            <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />

            <path d="M4 7.5L12 12l8-4.5" />

            <path d="M12 12v9" />

        </svg>

    );

}

function StockIcon() {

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

            <path d="M4 7h16" />

            <path d="M4 12h16" />

            <path d="M4 17h16" />

            <path d="M7 4v16" />

            <path d="M17 4v16" />

        </svg>

    );

}

function ValueIcon() {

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

                cy="12"

                r="8"

            />

            <path d="M12 8v8" />

            <path d="M15 10c0-1.1-1.3-2-3-2s-3 .9-3 2 1.3 2 3 2 3 .9 3 2-1.3 2-3 2-3-.9-3-2" />

        </svg>

    );

}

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

function DeleteIcon() {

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

            <path d="M3 6h18" />

            <path d="M8 6V4h8v2" />

            <path d="M19 6l-1 15H6L5 6" />

            <path d="M10 11v6" />

            <path d="M14 11v6" />

        </svg>

    );

}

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