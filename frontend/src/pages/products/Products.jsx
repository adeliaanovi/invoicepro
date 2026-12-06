import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "../../context/AuthContext";

import UpgradeModal from "../../components/UpgradeModal";
import ConfirmModal from "../../components/ConfirmModal";
import ToastNotification from "../../components/ToastNotification";

import {
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct,
} from "../../api/products";

/*
 * =========================================================
 * KONFIGURASI GAMBAR PRODUK
 * =========================================================
 *
 * Simpan gambar di:  public/images/products/
 *
 * Nama file = nama produk yang diubah jadi "slug":
 *   "Jasa Desain Logo"         -> jasa-desain-logo.jpg
 *   "Hosting & Domain 1 Tahun" -> hosting-domain-1-tahun.jpg
 *
 * Gambar juga bisa di-upload langsung lewat form Add / Edit Product.
 *
 * Urutan pencarian gambar:
 *   1. image_url / image / photo dari backend (kalau ada)
 *   2. Gambar hasil upload yang tersimpan di browser ini
 *   3. /images/products/<slug-nama-produk>.jpg
 *   4. /images/products/default.jpg
 *   5. Huruf awal nama produk (kalau semua gambar tidak ada)
 */

const PRODUCT_IMAGE_BASE = "/images/products";
const PRODUCT_IMAGE_EXT = "jpg";

const LOW_STOCK_LIMIT = 5;

// Upload gambar
const LOCAL_IMAGES_KEY = "invoicepro-product-images-v1";
const MAX_UPLOAD_MB = 5;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const IMAGE_MAX_SIDE = 600; // gambar diperkecil otomatis agar ringan

const emptyForm = {
    name: "",
    description: "",
    price: "",
    stock: "",
    image: "",
    imageChanged: false,
    _imageFile: null,
};

export default function Products() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editId, setEditId] = useState(null);
    const [search, setSearch] = useState("");
    const [saving, setSaving] = useState(false);

    // Tampilan daftar produk (hanya untuk UI): "grid" atau "table"
    const [viewMode, setViewMode] = useState("grid");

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

    const [form, setForm] = useState({ ...emptyForm });

    // Gambar hasil upload (disimpan per user di browser)
    const { user } = useAuth();
    const storageKey = `${LOCAL_IMAGES_KEY}-${user?.id ?? "guest"}`;
    const [localImages, setLocalImages] = useState({});

    useEffect(() => {
        setLocalImages(readLocalImages(storageKey));
    }, [storageKey]);

    function saveLocalImage(id, image) {
        setLocalImages((current) => {
            const next = { ...current };

            if (image) {
                next[id] = image;
            } else {
                delete next[id];
            }

            writeLocalImages(storageKey, next);

            return next;
        });
    }

    /*
     * =========================================================
     * LOAD PRODUCTS
     * =========================================================
     */

    useEffect(() => {
        loadProducts();
    }, []);

    /*
     * showSkeleton = true  -> pertama kali buka halaman (tampilkan skeleton)
     * showSkeleton = false -> refresh diam-diam setelah simpan / hapus,
     *                         tanpa halaman berkedip dan tanpa mengosongkan list
     */
    async function loadProducts(showSkeleton = true) {
        try {
            if (showSkeleton) setLoading(true);

            const data = await getProducts();

            const list = Array.isArray(data) ? data : data?.products ?? [];

            setProducts(list);

            return list;
        } catch (error) {
            console.error("Failed to load products:", error);

            if (showSkeleton) setProducts([]);

            return null;
        } finally {
            if (showSkeleton) setLoading(false);
        }
    }

    /*
     * =========================================================
     * FORM HELPERS
     * =========================================================
     */

    function resetForm() {
        setForm({ ...emptyForm });
        setErrors({});
    }

    function openCreate() {
        setEditId(null);
        resetForm();
        setShowModal(true);
    }

    function openEdit(product) {
        setEditId(product.id);
        setErrors({});

        setForm({
            name: product.name ?? "",
            description: product.description ?? "",
            price: normalizeDisplayNumber(product.price),
            stock: normalizeDisplayNumber(product.stock ?? 0),
            image:
                product.image_url ||
                product.image ||
                product.photo ||
                product.local_image ||
                "",
            imageChanged: false,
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

        // Hapus pesan error field ini saat user mulai mengetik lagi
        setErrors((current) =>
            current[field] ? { ...current, [field]: undefined } : current
        );
    }

    // Angka disimpan sebagai string digit bersih ("1500000"),
    // tampilannya diberi pemisah ribuan di input.
    function cleanDigits(value, maxLength) {
        return value
            .replace(/[^\d]/g, "")
            .replace(/^0+(?=\d)/, "")
            .slice(0, maxLength);
    }

    function handlePriceChange(value) {
        handleTextChange("price", cleanDigits(value, 12));
    }

    function handleStockChange(value) {
        handleTextChange("stock", cleanDigits(value, 9));
    }

    function handleImageChange(dataUrl, fileObj) {
        setForm((current) => ({
            ...current,
            image: dataUrl,
            _imageFile: fileObj || null,
            imageChanged: true,
        }));

        setErrors((current) =>
            current.image ? { ...current, image: undefined } : current
        );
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
        if (form.price === "" || cleanPrice < 0) {
            newErrors.price = "Please enter a valid product price.";
        }

        // Stock
        if (form.stock !== "" && cleanStock < 0) {
            newErrors.stock = "Please enter a valid stock amount.";
        }

        setErrors(newErrors);

        // Kalau ada error, jangan tampilkan popup
        if (Object.keys(newErrors).length > 0) {
            return;
        }

        // Validasi lolos -> popup confirmation
        setShowSaveConfirm(true);
    }

    async function confirmSave() {
        if (saving) return;

        // Gambar hanya dikirim kalau user mengubahnya
        const imageChanged = form.imageChanged;
        const imageValue = form.image; // base64 data URL atau null

        const previousIds = new Set(products.map((item) => item.id));

        try {
            setSaving(true);

            const isEditing = Boolean(editId);

            // Bangun FormData untuk mendukung upload file gambar
            const formData = new FormData();
            formData.append("name", form.name.trim());
            formData.append("description", form.description.trim());
            formData.append("price", normalizeNumber(form.price));
            formData.append("stock", normalizeNumber(form.stock));

            // Kirim gambar sebagai file jika user memilih file baru
            if (imageChanged) {
                if (form._imageFile) {
                    // Ada file baru yang dipilih
                    formData.append("image", form._imageFile);
                } else if (!imageValue) {
                    // User menghapus gambar
                    formData.append("remove_image", "1");
                }
                // Jika imageValue adalah base64 (bukan file), tetap
                // simpan di localStorage saja (backend path belum siap)
            }

            if (isEditing) {
                await updateProduct(editId, formData);
            } else {
                await createProduct(formData);
            }

            // Tutup confirmation + form
            setShowSaveConfirm(false);
            setShowModal(false);

            // Reset
            setEditId(null);
            resetForm();

            // Refresh (tanpa skeleton)
            const freshList = await loadProducts(false);

            // Simpan gambar di localStorage sebagai cadangan
            // (agar tampil di Create Invoice bahkan sebelum backend mendukung)
            if (imageChanged) {
                const targetId = isEditing
                    ? editId
                    : freshList?.find((item) => !previousIds.has(item.id))?.id;

                if (targetId !== undefined && targetId !== null) {
                    saveLocalImage(targetId, imageValue || null);
                }
            }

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

            const backendMessage = error?.response?.data?.message;

            // Plan limit
            if (backendMessage?.toLowerCase().includes("plan limit")) {
                setShowSaveConfirm(false);
                setShowModal(false);
                setShowUpgradeModal(true);
                return;
            }

            // Backend validation
            const validationErrors = error?.response?.data?.errors;

            if (validationErrors && typeof validationErrors === "object") {
                const formattedErrors = {};

                Object.entries(validationErrors).forEach(
                    ([field, messages]) => {
                        formattedErrors[field] = Array.isArray(messages)
                            ? messages[0]
                            : String(messages);
                    }
                );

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
        const product = products.find((item) => item.id === id);

        if (!product) return;

        setDeleteProductData(product);
        setShowDeleteConfirm(true);
    }

    async function confirmDelete() {
        if (saving || !deleteProductData) return;

        try {
            setSaving(true);

            await deleteProduct(deleteProductData.id);

            saveLocalImage(deleteProductData.id, "");

            setShowDeleteConfirm(false);
            setDeleteProductData(null);

            await loadProducts(false);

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

    const displayProducts = useMemo(
        () =>
            products.map((product) => ({
                ...product,
                local_image: localImages[product.id],
            })),
        [products, localImages]
    );

    const filteredProducts = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        if (!keyword) {
            return displayProducts;
        }

        return displayProducts.filter((product) => {
            const name = product.name ?? "";
            const description = product.description ?? "";

            return (
                name.toLowerCase().includes(keyword) ||
                description.toLowerCase().includes(keyword)
            );
        });
    }, [displayProducts, search]);

    /*
     * =========================================================
     * SUMMARY
     * =========================================================
     */

    const totalStock = products.reduce(
        (total, product) => total + normalizeNumber(product.stock),
        0
    );

    const totalValue = products.reduce(
        (total, product) =>
            total +
            normalizeNumber(product.price) * normalizeNumber(product.stock),
        0
    );

    // Ringkasan kondisi stok (hanya untuk tampilan)
    const outCount = products.filter(
        (product) => normalizeNumber(product.stock) === 0
    ).length;

    const lowCount = products.filter((product) => {
        const stock = normalizeNumber(product.stock);

        return stock !== 0 && stock <= LOW_STOCK_LIMIT;
    }).length;

    const okCount = products.length - outCount - lowCount;

    /*
     * =========================================================
     * FORMAT
     * =========================================================
     */

    function formatRupiah(value) {
        const number = normalizeNumber(value);

        return "Rp " + number.toLocaleString("id-ID");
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

    const isTable = viewMode === "table";

    return (
        <div className="products-page space-y-7">
            <UpgradeModal
                open={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                feature="products"
                limit={10}
            />

            {/* =================================================
                HEADER
            ================================================= */}

            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
                        Products
                    </h1>

                    <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                        Manage your products and services in one place.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex h-12 shrink-0 items-center justify-center gap-2.5 rounded-full theme-primary-button pl-4 pr-6 text-sm font-semibold shadow-lg shadow-black/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
                >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                        <PlusIcon />
                    </span>
                    Add Product
                </button>
            </div>

            {/* =================================================
                INVENTORY OVERVIEW
            ================================================= */}

            <section className="products-card overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="grid lg:grid-cols-[1.5fr_1fr]">
                    {/* HERO: INVENTORY VALUE */}

                    <div className="relative overflow-hidden p-6 sm:p-8">
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-current opacity-[0.04]"
                        />

                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -bottom-10 -right-4 h-32 w-32 rounded-full bg-current opacity-[0.05]"
                        />

                        <div className="relative">
                            <div className="flex items-center gap-2.5">
                                <span className="products-avatar flex h-9 w-9 items-center justify-center rounded-xl">
                                    <ValueIcon />
                                </span>

                                <p className="text-sm font-semibold text-slate-500">
                                    Inventory Value
                                </p>
                            </div>

                            <p className="mt-4 break-words text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-4xl lg:text-5xl">
                                {formatRupiah(totalValue)}
                            </p>

                            <p className="mt-2 text-xs text-slate-400">
                                Based on current stock
                            </p>

                            {/* STOCK HEALTH */}

                            <div className="mt-7">
                                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                                    {products.length > 0 && (
                                        <>
                                            <span
                                                className="bg-emerald-500 transition-all duration-500"
                                                style={{
                                                    width: `${(okCount / products.length) * 100}%`,
                                                }}
                                            />

                                            <span
                                                className="bg-amber-400 transition-all duration-500"
                                                style={{
                                                    width: `${(lowCount / products.length) * 100}%`,
                                                }}
                                            />

                                            <span
                                                className="bg-red-500 transition-all duration-500"
                                                style={{
                                                    width: `${(outCount / products.length) * 100}%`,
                                                }}
                                            />
                                        </>
                                    )}
                                </div>

                                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
                                    <LegendItem
                                        dot="bg-emerald-500"
                                        label="In stock"
                                        value={okCount}
                                    />

                                    <LegendItem
                                        dot="bg-amber-400"
                                        label="Low"
                                        value={lowCount}
                                    />

                                    <LegendItem
                                        dot="bg-red-500"
                                        label="Out"
                                        value={outCount}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* SIDE FIGURES */}

                    <div className="grid grid-cols-2 border-t border-slate-100 lg:grid-cols-1 lg:border-l lg:border-t-0">
                        <SideFigure
                            icon={<ProductIcon />}
                            label="Total Products"
                            value={products.length}
                            description="Products and services"
                        />

                        <SideFigure
                            icon={<StockIcon />}
                            label="Total Stock"
                            value={totalStock.toLocaleString("id-ID")}
                            description="Available stock units"
                            bordered
                        />
                    </div>
                </div>
            </section>

            {/* =================================================
                TOOLBAR
            ================================================= */}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                        <SearchIcon />
                    </div>

                    <input
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search products..."
                        className="h-12 w-full rounded-full border border-slate-200 bg-white pl-11 pr-11 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:shadow-md"
                    />

                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            className="absolute inset-y-0 right-2.5 my-auto flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                        >
                            <CloseIcon size={14} />
                        </button>
                    )}
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <p className="text-xs font-medium text-slate-400">
                        <span className="font-bold tabular-nums text-slate-700">
                            {filteredProducts.length}
                        </span>{" "}
                        {filteredProducts.length === 1 ? "item" : "items"}
                    </p>

                    {/* VIEW TOGGLE (desktop) */}

                    <div className="hidden items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm md:flex">
                        <button
                            type="button"
                            onClick={() => setViewMode("grid")}
                            aria-label="Grid view"
                            aria-pressed={!isTable}
                            className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                                !isTable
                                    ? "theme-primary-button shadow-sm"
                                    : "text-slate-400 hover:text-slate-700"
                            }`}
                        >
                            <GridIcon />
                        </button>

                        <button
                            type="button"
                            onClick={() => setViewMode("table")}
                            aria-label="Table view"
                            aria-pressed={isTable}
                            className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                                isTable
                                    ? "theme-primary-button shadow-sm"
                                    : "text-slate-400 hover:text-slate-700"
                            }`}
                        >
                            <ListIcon />
                        </button>
                    </div>
                </div>
            </div>

            {/* =================================================
                PRODUCT LIST
            ================================================= */}

            {filteredProducts.length === 0 ? (
                <EmptyState
                    hasSearch={Boolean(search)}
                    onCreate={openCreate}
                    onClear={() => setSearch("")}
                />
            ) : (
                <>
                    {/* GRID (selalu di mobile, pilihan di desktop) */}

                    <div
                        className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 ${
                            isTable ? "md:hidden" : ""
                        }`}
                    >
                        {!search && <AddProductCard onCreate={openCreate} />}

                        {filteredProducts.map((product) => (
                            <ProductCard
                                key={product.id}
                                product={product}
                                formatRupiah={formatRupiah}
                                onEdit={openEdit}
                                onDelete={handleDelete}
                            />
                        ))}
                    </div>

                    {/* TABLE (desktop) */}

                    {isTable && (
                        <div className="products-card hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:block">
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="products-table-head border-b border-slate-100 bg-slate-50">
                                            <th className="px-6 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                                Product
                                            </th>

                                            <th className="px-6 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                                Description
                                            </th>

                                            <th className="px-6 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                                Price
                                            </th>

                                            <th className="px-6 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                                Stock
                                            </th>

                                            <th className="px-6 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {filteredProducts.map((product) => (
                                            <ProductRow
                                                key={product.id}
                                                product={product}
                                                formatRupiah={formatRupiah}
                                                onEdit={openEdit}
                                                onDelete={handleDelete}
                                            />
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* =================================================
                MODAL
            ================================================= */}

            {showModal && (
                <ProductModal
                    editId={editId}
                    form={form}
                    errors={errors}
                    saving={saving}
                    onClose={closeModal}
                    onSubmit={handleSubmit}
                    onPriceChange={handlePriceChange}
                    onStockChange={handleStockChange}
                    onTextChange={handleTextChange}
                    onImageChange={handleImageChange}
                />
            )}

            {/* =================================================
                SAVE CONFIRMATION MODAL
            ================================================= */}

            {showSaveConfirm && (
                <ConfirmModal
                    open={showSaveConfirm}
                    type="save"
                    title={editId ? "Simpan Perubahan?" : "Simpan Produk?"}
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
   OVERVIEW PARTS
========================================================= */

function LegendItem({ dot, label, value }) {
    return (
        <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${dot}`} />

            {label}

            <span className="font-bold tabular-nums text-slate-700">
                {value}
            </span>
        </span>
    );
}

function SideFigure({ icon, label, value, description, bordered = false }) {
    return (
        <div
            className={`flex flex-col justify-center p-6 sm:p-8 ${
                bordered ? "border-l border-slate-100 lg:border-l-0 lg:border-t" : ""
            }`}
        >
            <div className="flex items-center gap-2.5">
                <span className="products-avatar flex h-9 w-9 items-center justify-center rounded-xl">
                    {icon}
                </span>

                <p className="text-sm font-semibold text-slate-500">{label}</p>
            </div>

            <p className="mt-3 truncate text-3xl font-extrabold tracking-tight tabular-nums text-slate-900">
                {value}
            </p>

            <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>
    );
}

/* =========================================================
   STOCK STATUS
========================================================= */

function getStockStatus(stock) {
    if (stock === 0) {
        return {
            label: "Out of stock",
            className: "bg-red-50 text-red-700",
            dot: "bg-red-500",
        };
    }

    if (stock <= LOW_STOCK_LIMIT) {
        return {
            label: "Low stock",
            className: "bg-amber-50 text-amber-700",
            dot: "bg-amber-500",
        };
    }

    return {
        label: "In stock",
        className: "bg-emerald-50 text-emerald-700",
        dot: "bg-emerald-500",
    };
}

/* =========================================================
   PRODUCT CARD (GRID)
========================================================= */

function ProductCard({ product, formatRupiah, onEdit, onDelete }) {
    const stock = normalizeNumber(product.stock);
    const status = getStockStatus(stock);

    return (
        <article className="products-card group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
            {/* IMAGE */}

            <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <ProductImage
                    product={product}
                    sizeClass="h-full w-full"
                    roundedClass="rounded-none"
                    textClass="text-6xl"
                />

                {/* stock badge */}

                <span
                    className={`absolute left-3 top-3 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm ring-1 ring-black/5 ${status.className}`}
                >
                    <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                    {status.label}
                </span>

                {/* quick actions */}

                <div className="absolute right-3 top-3 flex gap-1.5 transition-all duration-200 md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100">
                    <button
                        type="button"
                        onClick={() => onEdit(product)}
                        aria-label="Edit product"
                        title="Edit"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-md ring-1 ring-black/5 transition hover:bg-white hover:text-slate-900"
                    >
                        <EditIcon />
                    </button>

                    <button
                        type="button"
                        onClick={() => onDelete(product.id)}
                        aria-label="Delete product"
                        title="Delete"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-red-500 shadow-md ring-1 ring-black/5 transition hover:bg-red-50 hover:text-red-600"
                    >
                        <DeleteIcon />
                    </button>
                </div>
            </div>

            {/* INFO */}

            <div className="flex flex-1 flex-col p-5">
                <h3 className="truncate text-base font-bold tracking-tight text-slate-900">
                    {product.name || "Unnamed Product"}
                </h3>

                <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-slate-400">
                    {product.description || "No description"}
                </p>

                <div className="mt-4 flex items-end justify-between gap-3 border-t border-dashed border-slate-200 pt-4">
                    <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Price
                        </p>

                        <p className="mt-0.5 truncate text-lg font-extrabold tracking-tight tabular-nums text-slate-900">
                            {formatRupiah(product.price)}
                        </p>
                    </div>

                    <div className="shrink-0 text-right">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Stock
                        </p>

                        <p className="mt-0.5 text-lg font-extrabold tracking-tight tabular-nums text-slate-700">
                            {stock.toLocaleString("id-ID")}
                        </p>
                    </div>
                </div>
            </div>
        </article>
    );
}

/* =========================================================
   ADD PRODUCT CARD (GRID)
========================================================= */

function AddProductCard({ onCreate }) {
    return (
        <button
            type="button"
            onClick={onCreate}
            className="group flex min-h-[18rem] flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-300 bg-transparent p-6 text-center transition-all duration-200 hover:-translate-y-1 hover:border-slate-400 hover:bg-white hover:shadow-lg"
        >
            <span className="theme-primary-button flex h-14 w-14 items-center justify-center rounded-full shadow-lg shadow-black/10 transition-transform duration-200 group-hover:scale-110">
                <PlusIcon size={22} />
            </span>

            <span>
                <span className="block text-sm font-bold text-slate-900">
                    Add a new product
                </span>

                <span className="mt-1 block text-xs text-slate-400">
                    Grow your catalog
                </span>
            </span>
        </button>
    );
}

/* =========================================================
   PRODUCT ROW (TABLE)
========================================================= */

function ProductRow({ product, formatRupiah, onEdit, onDelete }) {
    const stock = normalizeNumber(product.stock);
    const status = getStockStatus(stock);

    return (
        <tr className="products-table-row transition hover:bg-slate-50">
            <td className="px-6 py-4">
                <div className="flex items-center gap-3.5">
                    <ProductImage product={product} sizeClass="h-12 w-12" />

                    <p className="truncate text-sm font-semibold text-slate-900">
                        {product.name || "Unnamed Product"}
                    </p>
                </div>
            </td>

            <td className="px-6 py-4">
                <p className="max-w-xs truncate text-sm text-slate-500">
                    {product.description || "No description"}
                </p>
            </td>

            <td className="px-6 py-4">
                <p className="whitespace-nowrap text-sm font-bold tabular-nums text-slate-900">
                    {formatRupiah(product.price)}
                </p>
            </td>

            <td className="px-6 py-4">
                <div className="flex items-center gap-2.5">
                    <span className="min-w-[2rem] text-sm font-bold tabular-nums text-slate-700">
                        {stock.toLocaleString("id-ID")}
                    </span>

                    <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${status.className}`}
                    >
                        <span
                            className={`h-1.5 w-1.5 rounded-full ${status.dot}`}
                        />
                        {status.label}
                    </span>
                </div>
            </td>

            <td className="px-6 py-4">
                <div className="flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={() => onEdit(product)}
                        className="inline-flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                        <EditIcon />
                        Edit
                    </button>

                    <button
                        type="button"
                        onClick={() => onDelete(product.id)}
                        className="inline-flex h-9 items-center gap-2 rounded-full border border-red-100 bg-red-50 px-3.5 text-xs font-semibold text-red-600 transition hover:border-red-200 hover:bg-red-100"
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
   PRODUCT IMAGE
========================================================= */

/*
 * Menampilkan gambar produk dengan fallback berlapis:
 * gambar dari backend -> gambar sesuai nama produk -> default.jpg
 * -> huruf awal nama produk.
 */
function ProductImage({
    product,
    sizeClass = "h-11 w-11",
    textClass = "text-sm",
    roundedClass = "rounded-2xl",
}) {
    const { name, image_url, image, photo, local_image } = product || {};

    const sources = useMemo(
        () => getImageSources({ name, image_url, image, photo, local_image }),
        [name, image_url, image, photo, local_image]
    );

    const [index, setIndex] = useState(0);

    // Kalau nama / gambar berubah, mulai lagi dari kandidat pertama
    useEffect(() => {
        setIndex(0);
    }, [sources]);

    const src = sources[index];

    if (!src) {
        const initial = name?.trim()?.charAt(0)?.toUpperCase() || "P";

        return (
            <div
                className={`products-avatar flex ${sizeClass} shrink-0 items-center justify-center ${roundedClass} font-extrabold ${textClass}`}
            >
                {initial}
            </div>
        );
    }

    return (
        <div
            className={`products-inset ${sizeClass} shrink-0 overflow-hidden ${roundedClass} bg-slate-100`}
        >
            <img
                key={src}
                src={src}
                alt={name || "Product"}
                loading="lazy"
                decoding="async"
                onError={() => setIndex((current) => current + 1)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
        </div>
    );
}

function getImageSources(product) {
    const list = [];

    // image_full_url: URL lengkap dari backend (Laravel accessor)
    const fullUrl = product.image_full_url;
    if (typeof fullUrl === "string" && fullUrl.trim()) {
        list.push(fullUrl.trim());
    }

    // local_image: dari localStorage (cadangan sementara)
    if (typeof product.local_image === "string" && product.local_image) {
        list.push(product.local_image);
    }

    // image_url/image/photo: path relatif atau URL lain
    const own = product.image_url || product.image || product.photo;
    if (typeof own === "string" && own.trim() && !own.startsWith("product-images/")) {
        list.push(own.trim());
    }

    const slug = slugify(product.name);

    if (slug) {
        list.push(`${PRODUCT_IMAGE_BASE}/${slug}.${PRODUCT_IMAGE_EXT}`);
    }

    list.push(`${PRODUCT_IMAGE_BASE}/default.${PRODUCT_IMAGE_EXT}`);

    return list;
}

/*
 * "Hosting & Domain 1 Tahun" -> "hosting-domain-1-tahun"
 */
function slugify(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

/* =========================================================
   EMPTY STATE
========================================================= */

function EmptyState({ hasSearch, onCreate, onClear }) {
    return (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 px-6 py-20 text-center">
            <div className="relative mx-auto h-24 w-24">
                <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-slate-100"
                />

                <span
                    aria-hidden="true"
                    className="absolute inset-3 rounded-full bg-slate-200/70"
                />

                <span className="products-avatar absolute inset-6 flex items-center justify-center rounded-full">
                    {hasSearch ? <SearchIcon /> : <ProductIcon size={22} />}
                </span>
            </div>

            <h3 className="mt-6 text-base font-bold text-slate-900">
                {hasSearch ? "No products found" : "No products yet"}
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
                    className="mt-6 rounded-full border border-slate-200 bg-white px-6 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                    Clear Search
                </button>
            ) : (
                <button
                    type="button"
                    onClick={onCreate}
                    className="mt-6 inline-flex items-center gap-2 rounded-full theme-primary-button px-6 py-2.5 text-xs font-semibold shadow-lg shadow-black/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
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
    saving,
    onClose,
    onSubmit,
    onPriceChange,
    onStockChange,
    onTextChange,
    onImageChange,
}) {
    // Tutup dengan tombol Esc
    useEffect(() => {
        function handleKeyDown(event) {
            if (event.key === "Escape") onClose();
        }

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    const inputClass =
        "w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

    return (
        <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
        >
            <form
                onSubmit={onSubmit}
                noValidate
                className="products-modal w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/5"
            >
                {/* accent strip */}

                <div className="theme-primary-button h-1.5 w-full" />

                {/* =================================================
                    HEADER
                ================================================= */}

                <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6 sm:px-8">
                    <div>
                        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                            {editId ? "Edit Product" : "Add Product"}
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
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <CloseIcon />
                    </button>
                </div>

                {/* =================================================
                    FORM
                ================================================= */}

                <div className="max-h-[68vh] overflow-y-auto px-6 py-5 sm:px-8">
                    <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
                        {/* PRODUCT IMAGE */}

                        <ImageUpload
                            name={form.name}
                            value={form.image}
                            error={errors?.image}
                            onChange={onImageChange}
                        />

                        <div className="space-y-5">
                            {/* PRODUCT NAME */}

                            <Field label="Product Name" required>
                                <input
                                    type="text"
                                    value={form.name}
                                    onChange={(event) =>
                                        onTextChange("name", event.target.value)
                                    }
                                    placeholder="Enter product name"
                                    maxLength={255}
                                    className={`${inputClass} ${
                                        errors?.name
                                            ? "border-red-300 bg-red-50 focus:border-red-400"
                                            : "border-slate-200"
                                    }`}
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
                                    value={form.description}
                                    onChange={(event) =>
                                        onTextChange(
                                            "description",
                                            event.target.value
                                        )
                                    }
                                    placeholder="Describe your product or service"
                                    rows={3}
                                    className={`${inputClass} resize-none border-slate-200`}
                                />

                                {errors?.description && (
                                    <p className="mt-1.5 text-xs font-medium text-red-500">
                                        {errors.description}
                                    </p>
                                )}
                            </Field>

                            {/* PRICE + STOCK */}

                            <div className="grid gap-5 sm:grid-cols-2">
                                {/* PRICE */}

                                <Field label="Price" required>
                                    <div>
                                        <div
                                            className={`flex h-11 w-full overflow-hidden rounded-xl border bg-white transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-100 ${
                                                errors?.price
                                                    ? "border-red-300"
                                                    : "border-slate-200"
                                            }`}
                                        >
                                            <div className="flex w-11 shrink-0 items-center justify-center border-r border-slate-200 bg-slate-50 text-sm font-semibold text-slate-500">
                                                Rp
                                            </div>

                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={formatThousands(form.price)}
                                                onChange={(event) =>
                                                    onPriceChange(
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="0"
                                                className="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"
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
                                        <div
                                            className={`flex h-11 w-full overflow-hidden rounded-xl border bg-white transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-100 ${
                                                errors?.stock
                                                    ? "border-red-300"
                                                    : "border-slate-200"
                                            }`}
                                        >
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={formatThousands(form.stock)}
                                                onChange={(event) =>
                                                    onStockChange(
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="0"
                                                className="min-w-0 flex-1 border-0 bg-transparent px-3.5 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"
                                            />

                                            <div className="flex w-14 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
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
                    </div>
                </div>

                {/* =================================================
                    FOOTER
                ================================================= */}

                <div className="products-modal-footer flex justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:px-8">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="rounded-full border border-slate-200 bg-white px-6 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={saving}
                        className="theme-primary-button min-w-36 rounded-full px-6 py-2.5 text-sm font-semibold shadow-md shadow-black/10 transition-all duration-200 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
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
   IMAGE UPLOAD
========================================================= */

function ImageUpload({ name, value, error, onChange }) {
    const inputRef = useRef(null);
    const [processing, setProcessing] = useState(false);
    const [localError, setLocalError] = useState("");

    async function handleFile(event) {
        const file = event.target.files?.[0];

        // Reset supaya file yang sama bisa dipilih lagi
        event.target.value = "";

        if (!file) return;

        setLocalError("");

        if (!file.type?.startsWith("image/")) {
            setLocalError("Please choose an image file (JPG, PNG, or WEBP).");
            return;
        }

        if (file.size > MAX_UPLOAD_BYTES) {
            setLocalError(
                `Image is too large. Maximum size is ${MAX_UPLOAD_MB} MB.`
            );
            return;
        }

        try {
            setProcessing(true);

            const dataUrl = await compressImage(file);
            // Kirim dataUrl (untuk preview/localStorage) DAN file asli (untuk upload backend)
            onChange(dataUrl, file);
        } catch {
            setLocalError("Image could not be read. Please try another file.");
        } finally {
            setProcessing(false);
        }
    }

    const shownError = localError || error;
    const hasImage = Boolean(value);

    return (
        <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700">
                Product Image
            </p>

            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-2">
                <ProductImage
                    product={{ name, image_url: value }}
                    sizeClass="aspect-square w-full"
                    textClass="text-6xl"
                    roundedClass="rounded-xl"
                />
            </div>

            <div className="mt-3 flex gap-2">
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={processing}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <UploadIcon />
                    {processing
                        ? "Processing..."
                        : hasImage
                          ? "Change"
                          : "Upload"}
                </button>

                {hasImage && (
                    <button
                        type="button"
                        onClick={() => {
                            setLocalError("");
                            onChange("");
                        }}
                        className="inline-flex h-9 items-center rounded-full border border-red-100 bg-red-50 px-3.5 text-xs font-semibold text-red-600 transition hover:bg-red-100"
                    >
                        Remove
                    </button>
                )}
            </div>

            <p className="mt-2 text-[11px] leading-4 text-slate-400">
                JPG, PNG, or WEBP. Max {MAX_UPLOAD_MB} MB.
            </p>

            {shownError && (
                <p className="mt-1.5 text-xs font-medium text-red-500">
                    {shownError}
                </p>
            )}

            <input
                ref={inputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFile}
            />
        </div>
    );
}

/*
 * Memperkecil gambar (maks. IMAGE_MAX_SIDE px) lalu mengubahnya
 * menjadi JPEG data URL, supaya ringan disimpan dan dikirim.
 */
function compressImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onerror = () => reject(new Error("read-failed"));

        reader.onload = () => {
            const img = new Image();

            img.onerror = () => reject(new Error("decode-failed"));

            img.onload = () => {
                const scale = Math.min(
                    1,
                    IMAGE_MAX_SIDE / Math.max(img.width, img.height)
                );

                const width = Math.max(1, Math.round(img.width * scale));
                const height = Math.max(1, Math.round(img.height * scale));

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");

                // Latar putih supaya PNG transparan tidak jadi hitam
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);

                resolve(canvas.toDataURL("image/jpeg", 0.82));
            };

            img.src = reader.result;
        };

        reader.readAsDataURL(file);
    });
}

function readLocalImages(key) {
    if (typeof window === "undefined") return {};

    try {
        const raw = window.localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : {};

        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

function writeLocalImages(key, images) {
    if (typeof window === "undefined") return false;

    try {
        window.localStorage.setItem(key, JSON.stringify(images));

        return true;
    } catch {
        // Penyimpanan browser penuh: abaikan, gambar tetap dikirim ke backend.
        return false;
    }
}

/* =========================================================
   FIELD
========================================================= */

function Field({ label, required = false, children }) {
    return (
        <label className="products-label block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                {label}

                {required && <span className="ml-1 text-red-500">*</span>}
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
        <div className="products-page space-y-7">
            <div className="flex items-end justify-between gap-4">
                <div className="space-y-3">
                    <div className="h-10 w-56 animate-pulse rounded-xl bg-slate-200" />
                    <div className="h-4 w-72 max-w-full animate-pulse rounded-full bg-slate-200" />
                </div>

                <div className="hidden h-12 w-40 animate-pulse rounded-full bg-slate-200 sm:block" />
            </div>

            <div className="h-56 animate-pulse rounded-3xl border border-slate-200 bg-white" />

            <div className="h-12 animate-pulse rounded-full border border-slate-200 bg-white" />

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                <LoadingCard />
                <LoadingCard />
                <LoadingCard />
                <LoadingCard />
            </div>
        </div>
    );
}

function LoadingCard() {
    return (
        <div className="h-80 animate-pulse overflow-hidden rounded-3xl border border-slate-200 bg-white">
            <div className="aspect-[4/3] bg-slate-100" />

            <div className="space-y-3 p-5">
                <div className="h-4 w-2/3 rounded-full bg-slate-200" />
                <div className="h-3 w-full rounded-full bg-slate-100" />
                <div className="h-3 w-1/2 rounded-full bg-slate-100" />
            </div>
        </div>
    );
}

/* =========================================================
   DATA HELPERS
========================================================= */

/*
 * Mengubah nilai dari API menjadi string bersih untuk input.
 *
 * 10000       -> "10000"
 * "10000.00"  -> "10000"
 * null        -> ""
 */
function normalizeDisplayNumber(value) {
    if (value === null || value === undefined || value === "") {
        return "";
    }

    const number = Number(value);

    if (Number.isNaN(number)) {
        return "";
    }

    return String(Math.max(0, number));
}

/*
 * Mengubah input frontend menjadi number.
 *
 * "10000"      -> 10000
 * "Rp 10.000"  -> 10000
 * ""           -> 0
 */
function normalizeNumber(value) {
    if (value === null || value === undefined || value === "") {
        return 0;
    }

    if (typeof value === "number") {
        return Number.isFinite(value) ? value : 0;
    }

    const cleaned = String(value).replace(/[^\d.-]/g, "");
    const number = Number(cleaned);

    return Number.isFinite(number) ? number : 0;
}

/*
 * "1500000" -> "1.500.000" (hanya untuk tampilan di input)
 */
function formatThousands(value) {
    if (value === "" || value === null || value === undefined) {
        return "";
    }

    const number = Number(value);

    return Number.isFinite(number) ? number.toLocaleString("id-ID") : "";
}

/* =========================================================
   ICONS
========================================================= */

function PlusIcon({ size = 16 }) {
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
            <path d="M12 5v14" />
            <path d="M5 12h14" />
        </svg>
    );
}

function ProductIcon({ size = 18 }) {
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
            <circle cx="12" cy="12" r="8" />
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
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
        </svg>
    );
}

function GridIcon() {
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
            <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </svg>
    );
}

function ListIcon() {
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
            <path d="M4 6h16" />
            <path d="M4 12h16" />
            <path d="M4 18h16" />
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

function UploadIcon() {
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
            <path d="M12 16V4" />
            <path d="M7 9l5-5 5 5" />
            <path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" />
        </svg>
    );
}

function CloseIcon({ size = 17 }) {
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
            <path d="M6 6l12 12" />
            <path d="M18 6L6 18" />
        </svg>
    );
}