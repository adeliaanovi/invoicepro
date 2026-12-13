import { useMemo, useState } from "react";
import { API_BASE_URL } from "../../api/axios";

function getProductName(product) {
    return (
        product?.name ||
        product?.product_name ||
        product?.title ||
        "Unnamed Product"
    );
}

function getProductPrice(product) {
    return Number(
        product?.price ??
            product?.unit_price ??
            product?.selling_price ??
            0
    );
}

function getProductStock(product) {
    return Number(product?.stock ?? 0);
}

/**
 * Mengembalikan URL gambar produk.
 * Prioritas: image_full_url (backend accessor) > local_image (localStorage) > null
 */
function resolveImageUrl(url) {
    if (!url || typeof url !== "string") return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    if (
        trimmed.startsWith("data:") ||
        trimmed.startsWith("blob:") ||
        trimmed.startsWith("http://") ||
        trimmed.startsWith("https://")
    ) {
        return trimmed;
    }
    const backendOrigin = API_BASE_URL.replace(/\/api\/?$/, "");
    if (trimmed.startsWith("/storage/")) {
        return backendOrigin + trimmed;
    }
    if (trimmed.startsWith("storage/")) {
        return backendOrigin + "/" + trimmed;
    }
    if (trimmed.startsWith("product-images/")) {
        return backendOrigin + "/storage/" + trimmed;
    }
    return trimmed;
}

/**
 * Mengembalikan URL gambar produk.
 * Mendukung image_full_url, local_image, image_url, image, photo,
 * resolusi path storage ke backend host, dan fallback localStorage.
 */
function getProductImage(product) {
    if (!product) return null;
    const raw =
        product.image_full_url ||
        product.local_image ||
        product.image_url ||
        product.image ||
        product.photo ||
        null;
    if (raw) {
        const resolved = resolveImageUrl(raw);
        if (resolved) return resolved;
    }
    if (product.id && typeof window !== "undefined") {
        try {
            const keys = [
                "invoicepro-product-images-v1",
                "invoicepro-product-images-v1-guest",
            ];
            for (let i = 0; i < window.localStorage.length; i++) {
                const k = window.localStorage.key(i);
                if (k && k.startsWith("invoicepro-product-images-v1")) {
                    keys.push(k);
                }
            }
            for (const key of keys) {
                const stored = window.localStorage.getItem(key);
                if (stored) {
                    const parsed = JSON.parse(stored);
                    if (parsed && parsed[product.id]) {
                        return parsed[product.id];
                    }
                }
            }
        } catch {}
    }
    return null;
}

function getCurrencySymbol(currency = "IDR") {
    const symbols = {
        IDR: "Rp",
        USD: "$",
        SGD: "S$",
        MYR: "RM",
        EUR: "€",
    };

    return symbols[currency] || currency;
}

function formatCurrency(value, currency = "IDR") {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
    }).format(Number(value || 0));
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

function MinusIcon() {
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
                d="M5 12h14"
            />
        </svg>
    );
}

function TrashIcon() {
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
                d="M4.5 7.5h15M9.5 11v6M14.5 11v6"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.25 7.5V5.25A1.75 1.75 0 0 1 10 3.5h4a1.75 1.75 0 0 1 1.75 1.75V7.5M6.5 7.5l.75 12.25A1.75 1.75 0 0 0 9 21.5h6a1.75 1.75 0 0 0 1.75-1.75L17.5 7.5"
            />
        </svg>
    );
}

function PackageIcon() {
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
                d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m4.5 7.5 7.5 4.25 7.5-4.25M12 11.75V21"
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
        </svg>
    );
}

export default function ItemsStep({
    products = [],
    taxTypes = [],
    form,
    setForm,
}) {
    const [search, setSearch] = useState("");

    const items = form.items ?? [];

    const filteredProducts = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        if (!keyword) {
            return products;
        }

        return products.filter((product) => {
            const name =
                getProductName(product).toLowerCase();

            const description =
                product?.description?.toLowerCase() || "";

            return (
                name.includes(keyword) ||
                description.includes(keyword)
            );
        });
    }, [products, search]);

    const subtotal = useMemo(() => {
        return items.reduce(
            (total, item) =>
                total +
                Number(item.quantity || 0) *
                    Number(item.unit_price || 0),
            0
        );
    }, [items]);

    const availableTaxTypes = useMemo(() => {
        if (!form.issue_date) return [];

        return (taxTypes || [])
            .filter((taxType) => taxType.is_active)
            .map((taxType) => {
                const applicableRate = (taxType.rates || []).find(
                    (rate) =>
                        rate.is_active &&
                        (!rate.effective_from ||
                            rate.effective_from <= form.issue_date) &&
                        (!rate.effective_until ||
                            rate.effective_until >= form.issue_date)
                );

                return {
                    ...taxType,
                    applicable_rate: applicableRate || null,
                };
            })
            .filter((taxType) => taxType.applicable_rate);
    }, [taxTypes, form.issue_date]);

    function isProductSelected(productId) {
        return items.some(
            (item) =>
                String(item.product_id) ===
                String(productId)
        );
    }

    function addProduct(product) {
        const existingIndex = items.findIndex(
            (item) =>
                String(item.product_id) ===
                String(product.id)
        );

        if (existingIndex !== -1) {
            const updatedItems = [...items];

            updatedItems[existingIndex] = {
                ...updatedItems[existingIndex],
                quantity:
                    Number(
                        updatedItems[existingIndex]
                            .quantity || 0
                    ) + 1,
            };

            setForm((current) => ({
                ...current,
                items: updatedItems,
            }));

            return;
        }

        const productName = getProductName(product);

        const newItem = {
            product_id: product.id,
            product_name: productName,
            description: productName,
            quantity: 1,
            unit_price: getProductPrice(product),
            image_url: product.image_url || null,
            image_full_url: product.image_full_url || null,
            local_image: product.local_image || null,

            // Otomatis pilih semua pajak aktif yang berlaku
            taxes: availableTaxTypes.map((taxType) => ({
                tax_type_id: Number(taxType.id),
                price_mode: "exclusive",
            })),
        };

        setForm((current) => ({
            ...current,
            items: [
                ...(current.items ?? []),
                newItem,
            ],
        }));
    }

    function updateItem(index, field, value) {
        const updatedItems = [...items];

        updatedItems[index] = {
            ...updatedItems[index],
            [field]: value,
        };

        setForm((current) => ({
            ...current,
            items: updatedItems,
        }));
    }

    function updateQuantity(index, value) {
        const quantity = Math.max(
            1,
            Number(value || 1)
        );

        updateItem(
            index,
            "quantity",
            quantity
        );
    }

    function decreaseQuantity(index) {
        const currentQuantity = Number(
            items[index]?.quantity || 1
        );

        updateQuantity(
            index,
            currentQuantity - 1
        );
    }

    function increaseQuantity(index) {
        const currentQuantity = Number(
            items[index]?.quantity || 0
        );

        updateQuantity(
            index,
            currentQuantity + 1
        );
    }

    function updateItemName(index, value) {
        const updatedItems = [...items];

        updatedItems[index] = {
            ...updatedItems[index],
            product_name: value,
            description: value,
        };

        setForm((current) => ({
            ...current,
            items: updatedItems,
        }));
    }

    function updatePrice(index, value) {
        const numericValue = value.replace(/\D/g, "");

        updateItem(
            index,
            "unit_price",
            numericValue === ""
                ? 0
                : Number(numericValue)
        );
    }

    function toggleItemTax(index, taxType, checked) {
        const currentTaxes = items[index]?.taxes || [];

        const updatedTaxes = checked
            ? [
                  ...currentTaxes,
                  {
                      tax_type_id: Number(taxType.id),
                      price_mode: "exclusive",
                  },
              ]
            : currentTaxes.filter(
                  (tax) =>
                      Number(tax.tax_type_id) !==
                      Number(taxType.id)
              );

        updateItem(index, "taxes", updatedTaxes);
    }

    function updateItemTaxMode(index, taxTypeId, priceMode) {
        const updatedTaxes = (items[index]?.taxes || []).map(
            (tax) =>
                Number(tax.tax_type_id) === Number(taxTypeId)
                    ? { ...tax, price_mode: priceMode }
                    : tax
        );

        updateItem(index, "taxes", updatedTaxes);
    }

    function removeItem(index) {
        setForm((current) => ({
            ...current,
            items: (current.items ?? []).filter(
                (_, itemIndex) => itemIndex !== index
            ),
        }));
    }

    return (
        <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            {/* =====================================================
                PRODUCT CATALOG
            ====================================================== */}
            <section className="min-w-0 overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-xs">
                <div className="border-b border-[var(--app-border)] px-5 py-5 sm:px-6">
                    <div className="flex items-start gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]">
                            <PackageIcon />
                        </div>

                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-[var(--app-text)]">
                                Product
                            </h2>

                            <p className="mt-0.5 text-xs leading-5 text-[var(--app-text-secondary)] sm:text-sm">
                                Pilih produk yang ingin dimasukkan
                                ke invoice.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="p-5 sm:p-6">
                    {/* Search */}
                    <div className="relative">
                        <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--app-text-secondary)]">
                            <SearchIcon />
                        </div>

                        <input
                            type="text"
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder="Cari produk atau layanan..."
                            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] pl-11 pr-4 text-sm text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-text-secondary)] hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
                        />
                    </div>

                    {/* Catalog header */}
                    <div className="mb-3 mt-5 flex items-center justify-between gap-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                            Daftar Produk
                        </p>

                        <span className="text-xs text-[var(--app-text-secondary)] tabular-nums">
                            {filteredProducts.length} produk
                        </span>
                    </div>

                    {/* Product list */}
                    <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
                        {filteredProducts.length > 0 ? (
                            filteredProducts.map((product) => {
                                const selected =
                                    isProductSelected(product.id);

                                const stock =
                                    getProductStock(product);

                                const productImg =
                                    getProductImage(product);

                                return (
                                    <button
                                        key={product.id}
                                        type="button"
                                        onClick={() =>
                                            addProduct(product)
                                        }
                                        className={`group flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                                            selected
                                                ? "border-[var(--app-effective-accent)]/50 bg-[var(--app-accent-soft)]/50"
                                                : "border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-hover)]"
                                        }`}
                                    >
                                        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
                                            {productImg ? (
                                                <img
                                                    src={productImg}
                                                    alt={getProductName(
                                                        product
                                                    )}
                                                    className="h-full w-full object-cover"
                                                    onError={(e) => {
                                                        e.currentTarget.style.display =
                                                            "none";
                                                        if (
                                                            e
                                                                .currentTarget
                                                                .nextElementSibling
                                                        ) {
                                                            e.currentTarget.nextElementSibling.style.display =
                                                                "flex";
                                                        }
                                                    }}
                                                />
                                            ) : null}

                                            <div
                                                className={`${
                                                    productImg
                                                        ? "hidden"
                                                        : "flex"
                                                } h-full w-full items-center justify-center text-sm font-bold ${
                                                    selected
                                                        ? "bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)]"
                                                        : "text-[var(--app-text-secondary)]"
                                                }`}
                                            >
                                                {getProductName(
                                                    product
                                                )
                                                    .charAt(0)
                                                    .toUpperCase()}
                                            </div>
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-[var(--app-text)]">
                                                {getProductName(
                                                    product
                                                )}
                                            </p>

                                            <div className="mt-1 flex items-center gap-2">
                                                {product.description && (
                                                    <p className="truncate text-xs text-[var(--app-text-secondary)]">
                                                        {
                                                            product.description
                                                        }
                                                    </p>
                                                )}

                                                {stock > 0 && (
                                                    <span className="shrink-0 text-[10px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
                                                        Stock {stock}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="shrink-0 text-right">
                                            <p className="text-sm font-bold text-[var(--app-text)] tabular-nums">
                                                {formatCurrency(
                                                    getProductPrice(
                                                        product
                                                    ),
                                                    form.currency
                                                )}
                                            </p>

                                            <div
                                                className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
                                                    selected
                                                        ? "text-[var(--app-effective-accent)]"
                                                        : "text-[var(--app-text-secondary)] group-hover:text-[var(--app-text)]"
                                                }`}
                                            >
                                                {selected ? (
                                                    <>
                                                        <svg
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="2.2"
                                                            className="h-3.5 w-3.5"
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                d="m5 12.5 4.2 4.2L19 7"
                                                            />
                                                        </svg>
                                                        Ditambahkan
                                                    </>
                                                ) : (
                                                    <>
                                                        <PlusIcon />
                                                        Tambahkan
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })
                        ) : (
                            <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-5 py-10 text-center">
                                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[var(--app-surface)] text-[var(--app-text-secondary)]">
                                    <SearchIcon />
                                </div>

                                <p className="mt-3 text-sm font-semibold text-[var(--app-text)]">
                                    Produk tidak ditemukan
                                </p>

                                <p className="mt-1 text-xs leading-5 text-[var(--app-text-secondary)]">
                                    Coba gunakan kata kunci
                                    pencarian yang berbeda.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* =====================================================
                INVOICE ITEMS
            ====================================================== */}
            <section className="min-w-0 overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-xs">
                <div className="border-b border-[var(--app-border)] px-5 py-5 sm:px-6">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text)]">
                                <FileTextIcon />
                            </div>

                            <div className="min-w-0">
                                <h2 className="text-base font-bold text-[var(--app-text)]">
                                    Invoice Items
                                </h2>

                                <p className="mt-0.5 text-xs leading-5 text-[var(--app-text-secondary)] sm:text-sm">
                                    Atur produk, jumlah, dan harga.
                                </p>
                            </div>
                        </div>

                        <div className="shrink-0 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--app-effective-accent)] tabular-nums">
                            {items.length}{" "}
                            {items.length === 1
                                ? "item"
                                : "items"}
                        </div>
                    </div>
                </div>

                <div className="p-5 sm:p-6">
                    {items.length > 0 ? (
                        <div className="space-y-4">
                            {items.map((item, index) => {
                                const quantity = Number(
                                    item.quantity || 0
                                );

                                const price = Number(
                                    item.unit_price || 0
                                );

                                const amount = quantity * price;

                                const matchingProduct = (
                                    products || []
                                ).find(
                                    (p) =>
                                        String(p.id) ===
                                        String(item.product_id)
                                );
                                const itemImage =
                                    getProductImage(matchingProduct) ||
                                    getProductImage(item);

                                return (
                                    <div
                                        key={`${item.product_id}-${index}`}
                                        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 transition"
                                    >
                                        {/* Item header */}
                                        <div className="flex items-end gap-3">
                                            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
                                                {itemImage ? (
                                                    <img
                                                        src={itemImage}
                                                        alt={
                                                            item.product_name ||
                                                            "Produk"
                                                        }
                                                        className="h-full w-full object-cover"
                                                        onError={(e) => {
                                                            e.currentTarget.style.display =
                                                                "none";
                                                            if (
                                                                e
                                                                    .currentTarget
                                                                    .nextElementSibling
                                                            ) {
                                                                e.currentTarget.nextElementSibling.style.display =
                                                                    "flex";
                                                            }
                                                        }}
                                                    />
                                                ) : null}
                                                <div
                                                    className={`${
                                                        itemImage
                                                            ? "hidden"
                                                            : "flex"
                                                    } h-full w-full items-center justify-center text-xs font-bold text-[var(--app-text-secondary)] tabular-nums`}
                                                >
                                                    {String(
                                                        index + 1
                                                    ).padStart(2, "0")}
                                                </div>
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                                                    Produk / Layanan
                                                </label>

                                                <input
                                                    type="text"
                                                    value={
                                                        item.product_name ||
                                                        item.description ||
                                                        ""
                                                    }
                                                    onChange={(event) =>
                                                        updateItemName(
                                                            index,
                                                            event.target
                                                                .value
                                                        )
                                                    }
                                                    className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-sm font-semibold text-[var(--app-text)] outline-none transition hover:bg-[var(--app-surface)] focus:border-[var(--app-effective-accent)] focus:bg-[var(--app-surface)] focus:ring-2 focus:ring-[var(--app-accent-soft)]"
                                                />
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeItem(index)
                                                }
                                                title="Hapus item"
                                                className="mt-5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] text-[var(--app-text-secondary)] transition hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                                            >
                                                <TrashIcon />
                                            </button>
                                        </div>

                                        {/* Item controls */}
                                        <div className="mt-3.5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                                            {/* Quantity */}
                                            <div className="min-w-0">
                                                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                                                    Quantity
                                                </label>

                                                <div className="flex h-10 w-full overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            decreaseQuantity(
                                                                index
                                                            )
                                                        }
                                                        disabled={
                                                            quantity <= 1
                                                        }
                                                        className="flex h-full w-10 shrink-0 items-center justify-center border-r border-[var(--app-border)] text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)] disabled:cursor-not-allowed disabled:opacity-30"
                                                    >
                                                        <MinusIcon />
                                                    </button>

                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={item.quantity}
                                                        onChange={(event) =>
                                                            updateQuantity(
                                                                index,
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        className="h-full min-w-0 w-full flex-1 bg-transparent px-1 text-center text-sm font-semibold text-[var(--app-text)] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                                    />

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            increaseQuantity(
                                                                index
                                                            )
                                                        }
                                                        className="flex h-full w-10 shrink-0 items-center justify-center border-l border-[var(--app-border)] text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                                                    >
                                                        <PlusIcon />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Harga Satuan */}
                                            <div className="min-w-0">
                                                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                                                    Harga Satuan
                                                </label>

                                                <div className="relative flex h-10 w-full items-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] focus-within:border-[var(--app-effective-accent)] focus-within:ring-2 focus-within:ring-[var(--app-accent-soft)]">
                                                    <span className="pointer-events-none absolute left-3 text-xs font-semibold text-[var(--app-text-secondary)]">
                                                        {getCurrencySymbol(
                                                            form.currency
                                                        )}
                                                    </span>

                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={price.toLocaleString(
                                                            "id-ID"
                                                        )}
                                                        onChange={(event) =>
                                                            updatePrice(
                                                                index,
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        className="h-full w-full min-w-0 bg-transparent px-9 text-center text-sm font-semibold text-[var(--app-text)] tabular-nums outline-none"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Pajak Item */}
                                        <div className="mt-4 border-t border-[var(--app-border)] pt-3">
                                            <div className="mb-2">
                                                <p className="text-xs font-bold text-[var(--app-text)]">
                                                    Pajak Item
                                                </p>
                                                <p className="text-[10px] text-[var(--app-text-secondary)]">
                                                    Pilih pajak yang diterapkan
                                                    pada produk ini.
                                                </p>
                                            </div>

                                            {availableTaxTypes.length > 0 ? (
                                                <div className="space-y-2">
                                                    {availableTaxTypes.map(
                                                        (taxType) => {
                                                            const selectedTax = (
                                                                item.taxes ||
                                                                []
                                                            ).find(
                                                                (tax) =>
                                                                    Number(
                                                                        tax.tax_type_id
                                                                    ) ===
                                                                    Number(
                                                                        taxType.id
                                                                    )
                                                            );

                                                            const isWithholding =
                                                                taxType.calculation_type ===
                                                                "withholding";

                                                            return (
                                                                <div
                                                                    key={
                                                                        taxType.id
                                                                    }
                                                                    className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 p-3"
                                                                >
                                                                    <div className="flex items-center justify-between gap-3">
                                                                        <label className="flex min-w-0 cursor-pointer items-center gap-2">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={Boolean(
                                                                                    selectedTax
                                                                                )}
                                                                                onChange={(
                                                                                    event
                                                                                ) =>
                                                                                    toggleItemTax(
                                                                                        index,
                                                                                        taxType,
                                                                                        event
                                                                                            .target
                                                                                            .checked
                                                                                    )
                                                                                }
                                                                                className="h-4 w-4 accent-[var(--app-effective-accent)]"
                                                                            />

                                                                            <span className="min-w-0">
                                                                                <span className="block text-xs font-semibold text-[var(--app-text)]">
                                                                                    {
                                                                                        taxType.name
                                                                                    }
                                                                                </span>

                                                                                <span className="block text-[10px] text-[var(--app-text-secondary)] tabular-nums">
                                                                                    {
                                                                                        taxType
                                                                                            .applicable_rate
                                                                                            .rate
                                                                                    }
                                                                                    %
                                                                                    {" · "}
                                                                                    {isWithholding
                                                                                        ? "Withholding"
                                                                                        : "Additive"}
                                                                                </span>
                                                                            </span>
                                                                        </label>

                                                                        {selectedTax && !isWithholding && (
    <div className="relative shrink-0">
        <select
            value={
                selectedTax.price_mode ||
                "exclusive"
            }
            onChange={(event) =>
                updateItemTaxMode(
                    index,
                    taxType.id,
                    event.target.value
                )
            }
            className="h-8 cursor-pointer appearance-none rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] pl-2.5 pr-7 text-xs font-medium text-[var(--app-text)] outline-none transition hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-2 focus:ring-[var(--app-accent-soft)]"
        >
            <option value="exclusive">
                Exclusive
            </option>
            <option value="inclusive">
                Inclusive
            </option>
        </select>

        <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[var(--app-text-secondary)]">
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-3.5 w-3.5"
            >
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m6 9 6 6 6-6"
                />
            </svg>
        </span>
    </div>
)}

                                                                        {selectedTax &&
                                                                            isWithholding && (
                                                                                <span className="text-[10px] font-semibold text-[var(--app-text-secondary)]">
                                                                                    Exclusive
                                                                                </span>
                                                                            )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        }
                                                    )}
                                                </div>
                                            ) : (
                                                <p className="rounded-xl bg-[var(--app-surface-secondary)] p-3 text-xs text-[var(--app-text-secondary)]">
                                                    Tidak ada tarif pajak aktif
                                                    yang berlaku pada tanggal
                                                    invoice.
                                                </p>
                                            )}
                                        </div>

                                        {/* Jumlah Item */}
                                        <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[var(--app-border)] pt-3">
                                            <span className="text-xs font-medium text-[var(--app-text-secondary)]">
                                                Jumlah
                                            </span>

                                            <span className="text-base font-bold text-[var(--app-text)] tabular-nums">
                                                {formatCurrency(
                                                    amount,
                                                    form.currency
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-5 py-14 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-surface)] text-[var(--app-text-secondary)]">
                                <PackageIcon />
                            </div>

                            <p className="mt-4 text-sm font-bold text-[var(--app-text)]">
                                Belum ada item
                            </p>

                            <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-[var(--app-text-secondary)]">
                                Pilih produk dari katalog di sebelah
                                kiri untuk menambahkannya ke invoice.
                            </p>
                        </div>
                    )}

                    {/* Summary */}
                    <div className="mt-5 border-t border-[var(--app-border)] pt-5">
                        <div className="flex items-end justify-between gap-4">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                                    Subtotal Invoice
                                </p>

                                <p className="mt-1 text-xs text-[var(--app-text-secondary)] tabular-nums">
                                    {items.length}{" "}
                                    {items.length === 1
                                        ? "jenis item"
                                        : "jenis item"}
                                </p>
                            </div>

                            <p className="text-xl font-bold tracking-tight text-[var(--app-text)] tabular-nums">
                                {formatCurrency(
                                    subtotal,
                                    form.currency
                                )}
                            </p>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}