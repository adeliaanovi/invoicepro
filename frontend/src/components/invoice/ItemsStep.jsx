import { useMemo, useState } from "react";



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



        const productName =

            getProductName(product);



        const newItem = {

            product_id: product.id,

            product_name: productName,

            description: productName,

            quantity: 1,

            unit_price: getProductPrice(product),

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

        const numericValue =

            value.replace(/\D/g, "");



        updateItem(

            index,

            "unit_price",

            numericValue === ""

                ? 0

                : Number(numericValue)

        );

    }



    function removeItem(index) {

        setForm((current) => ({

            ...current,

            items: (

                current.items ?? []

            ).filter(

                (_, itemIndex) =>

                    itemIndex !== index

            ),

        }));

    }



    return (

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[0.9fr_1.1fr]">

            {/* =====================================================

                PRODUCT CATALOG

            ====================================================== */}

            <section className="min-w-0 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]">

                <div className="border-b border-[var(--app-border)] px-5 py-5 sm:px-6">

                    <div className="flex items-start gap-3">

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-white">

                            <PackageIcon />

                        </div>



                        <div className="min-w-0">

                            <h2 className="text-base font-bold text-[var(--app-text)]">

                                Product

                            </h2>



                            <p className="mt-1 text-sm leading-5 text-[var(--app-text-secondary)]">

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

                                setSearch(

                                    event.target.value

                                )

                            }

                            placeholder="Cari produk atau layanan..."

                            className="h-12 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] pl-11 pr-4 text-sm text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-text-secondary)] hover:border-[var(--app-border)] hover:bg-[var(--app-surface)] focus:border-[var(--app-accent)] focus:bg-[var(--app-surface)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"

                        />

                    </div>



                    {/* Catalog header */}

                    <div className="mb-3 mt-5 flex items-center justify-between gap-3">

                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">

                            Daftar Produk

                        </p>



                        <span className="text-xs text-[var(--app-text-secondary)]">

                            {filteredProducts.length} produk

                        </span>

                    </div>



                    {/* Product list */}

                    <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">

                        {filteredProducts.length > 0 ? (

                            filteredProducts.map(

                                (product) => {

                                    const selected =

                                        isProductSelected(

                                            product.id

                                        );



                                    const stock =

                                        getProductStock(

                                            product

                                        );



                                    return (

                                        <button

                                            key={

                                                product.id

                                            }

                                            type="button"

                                            onClick={() =>

                                                addProduct(

                                                    product

                                                )

                                            }

                                            className={`group flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition ${

                                                selected

                                                    ? "border-slate-900 bg-[var(--app-surface-secondary)]"

                                                    : "border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-border)] hover:bg-[var(--app-surface-secondary)]"

                                            }`}

                                        >

                                            <div

                                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${

                                                    selected

                                                        ? "bg-[var(--app-accent)] text-white"

                                                        : "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"

                                                }`}

                                            >

                                                {getProductName(

                                                    product

                                                )

                                                    .charAt(

                                                        0

                                                    )

                                                    .toUpperCase()}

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



                                                    {stock >

                                                        0 && (

                                                        <span className="shrink-0 text-[10px] font-medium text-[var(--app-text-secondary)]">

                                                            Stock{" "}

                                                            {

                                                                stock

                                                            }

                                                        </span>

                                                    )}

                                                </div>

                                            </div>



                                            <div className="shrink-0 text-right">

                                                <p className="text-sm font-bold text-[var(--app-text)]">

                                                    {formatCurrency(

                                                        getProductPrice(

                                                            product

                                                        ),

                                                        form.currency

                                                    )}

                                                </p>



                                                <div

                                                    className={`mt-1 inline-flex items-center gap-1 text-[10px] font-semibold ${

                                                        selected

                                                            ? "text-[var(--app-text)]"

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

                                }

                            )

                        ) : (

                            <div className="rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-5 py-10 text-center">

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

            <section className="min-w-0 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]">

                <div className="border-b border-[var(--app-border)] px-5 py-5 sm:px-6">

                    <div className="flex items-start justify-between gap-4">

                        <div className="flex items-start gap-3">

                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-surface-secondary)] text-[var(--app-text)]">

                                <FileTextIcon />

                            </div>



                            <div className="min-w-0">

                                <h2 className="text-base font-bold text-[var(--app-text)]">

                                    Invoice Items

                                </h2>



                                <p className="mt-1 text-sm leading-5 text-[var(--app-text-secondary)]">

                                    Atur produk, jumlah, dan harga.

                                </p>

                            </div>

                        </div>



                        <div className="shrink-0 rounded-full bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)]">

                            {items.length}{" "}

                            {items.length === 1

                                ? "item"

                                : "items"}

                        </div>

                    </div>

                </div>



                <div className="p-5 sm:p-6">

                    {items.length > 0 ? (

                        <div className="space-y-3">

                            {items.map(

                                (item, index) => {

                                    const quantity =

                                        Number(

                                            item.quantity ||

                                                0

                                        );



                                    const price =

                                        Number(

                                            item.unit_price ||

                                                0

                                        );



                                    const amount =

                                        quantity * price;



                                    return (

                                        <div

                                            key={`${item.product_id}-${index}`}

                                            className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 transition hover:border-[var(--app-border)]"

                                        >

                                            {/* Item header */}

                                            <div className="flex items-start gap-3">

                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--app-surface-secondary)] text-xs font-bold text-[var(--app-text-secondary)]">

                                                    {String(

                                                        index +

                                                            1

                                                    ).padStart(

                                                        2,

                                                        "0"

                                                    )}

                                                </div>



                                                <div className="min-w-0 flex-1">

                                                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                                        Produk /

                                                        Layanan

                                                    </label>



                                                    <input

                                                        type="text"

                                                        value={

                                                            item.product_name ||

                                                            item.description ||

                                                            ""

                                                        }

                                                        onChange={(

                                                            event

                                                        ) =>

                                                            updateItemName(

                                                                index,

                                                                event

                                                                    .target

                                                                    .value

                                                            )

                                                        }

                                                        className="h-10 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-sm font-semibold text-[var(--app-text)] outline-none transition hover:bg-[var(--app-surface)] focus:border-[var(--app-accent)] focus:bg-[var(--app-surface)] focus:ring-2 focus:ring-[var(--app-accent-soft)]"

                                                    />

                                                </div>



                                                <button

                                                    type="button"

                                                    onClick={() =>

                                                        removeItem(

                                                            index

                                                        )

                                                    }

                                                    title="Hapus item"

                                                    className="mt-5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--app-border)] text-[var(--app-text-secondary)] transition hover:border-red-200 hover:bg-red-50 hover:text-red-500"

                                                >

                                                    <TrashIcon />

                                                </button>

                                            </div>



                                            {/* Item controls */}

                                            <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[0.8fr_1fr_1fr]">

                                                {/* Quantity */}

                                                <div className="min-w-0">

                                                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                                        Quantity

                                                    </label>



                                                    <div className="flex h-10 items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">

                                                        <button

                                                            type="button"

                                                            onClick={() =>

                                                                decreaseQuantity(

                                                                    index

                                                                )

                                                            }

                                                            disabled={

                                                                quantity <=

                                                                1

                                                            }

                                                            className="flex h-full w-10 items-center justify-center text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text)] disabled:cursor-not-allowed disabled:opacity-30"

                                                        >

                                                            <MinusIcon />

                                                        </button>



                                                        <input

                                                            type="number"

                                                            min="1"

                                                            value={

                                                                item.quantity

                                                            }

                                                            onChange={(

                                                                event

                                                            ) =>

                                                                updateQuantity(

                                                                    index,

                                                                    event

                                                                        .target

                                                                        .value

                                                                )

                                                            }

                                                            className="

                                                                h-full

                                                                min-w-0

                                                                flex-1

                                                                border-x

                                                                border-[var(--app-border)]

                                                                bg-transparent

                                                                px-2

                                                                text-center

                                                                text-sm

                                                                font-bold

                                                                text-[var(--app-text)]

                                                                outline-none

                                                            "

                                                        />



                                                        <button

                                                            type="button"

                                                            onClick={() =>

                                                                increaseQuantity(

                                                                    index

                                                                )

                                                            }

                                                            className="flex h-full w-10 items-center justify-center text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text)]"

                                                        >

                                                            <PlusIcon />

                                                        </button>

                                                    </div>

                                                </div>



                                                {/* Unit price */}

                                                <div className="min-w-0">

                                                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                                        Harga Satuan

                                                    </label>



                                                    <div className="flex h-10 items-center overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] focus-within:border-[var(--app-accent)] focus-within:ring-2 focus-within:ring-[var(--app-accent-soft)]">

                                                        <span className="flex h-full items-center border-r border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)]">

                                                            {getCurrencySymbol(form.currency)}

                                                        </span>



                                                        <input

                                                            type="text"

                                                            inputMode="numeric"

                                                            value={

                                                                price.toLocaleString(

                                                                    "id-ID"

                                                                )

                                                            }

                                                            onChange={(

                                                                event

                                                            ) =>

                                                                updatePrice(

                                                                    index,

                                                                    event

                                                                        .target

                                                                        .value

                                                                )

                                                            }

                                                            className="

                                                                h-full

                                                                min-w-0

                                                                flex-1

                                                                bg-transparent

                                                                px-3

                                                                text-center

                                                                text-sm

                                                                font-semibold

                                                                text-[var(--app-text)]

                                                                outline-none

                                                            "

                                                        />

                                                    </div>

                                                </div>



                                                {/* Amount */}

                                                <div className="min-w-0 overflow-hidden">

                                                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                                            Jumlah

                                                        </label>



                                                    <div

                                                        className="

                                                            flex

                                                            h-10

                                                            w-full

                                                            min-w-0

                                                            items-center

                                                            justify-center

                                                            overflow-hidden

                                                            rounded-lg

                                                            bg-[var(--app-accent)]

                                                            px-3

                                                            text-sm

                                                            font-bold

                                                            text-white

                                                        "

                                                    >

                                                        <span className="truncate">

                                                            {formatCurrency(

                                                                amount,

                                                                form.currency

                                                            )}

                                                        </span>

                                                    </div>

                                                </div>

                                            </div>

                                        </div>

                                    );

                                }

                            )}

                        </div>

                    ) : (

                        <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-5 py-14 text-center">

                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--app-surface)] text-[var(--app-text-secondary)] shadow-sm">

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

                                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">

                                    Subtotal Invoice

                                </p>



                                <p className="mt-1 text-xs text-[var(--app-text-secondary)]">

                                    {items.length}{" "}

                                    {items.length === 1

                                        ? "jenis item"

                                        : "jenis item"}

                                </p>

                            </div>



                            <p className="text-xl font-black tracking-tight text-[var(--app-text)]">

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