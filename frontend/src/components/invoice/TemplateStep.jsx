import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";

/* =========================================================
   TEMPLATE DATA
========================================================= */

export const TEMPLATES = [
    {
        id: 1,
        name: "Aurora",
        category: "Modern",
        type: "aurora",
        description: "Diagonal navy header",
        primary: "#17335E",
        accent: "#DCEBFA",
    },
    {
        id: 2,
        name: "Skyline",
        category: "Modern",
        type: "skyline",
        description: "Clean top banner",
        primary: "#16324F",
        accent: "#E8F1FB",
    },
    {
        id: 3,
        name: "Minimalist",
        category: "Minimal",
        type: "minimalist",
        description: "White space editorial",
        primary: "#1F2937",
        accent: "#F1F5F9",
    },
    {
        id: 4,
        name: "Corporate",
        category: "Corporate",
        type: "corporate",
        description: "Professional sidebar",
        primary: "#17335E",
        accent: "#EAF1FB",
    },
    {
        id: 5,
        name: "Blossom",
        category: "Creative",
        type: "blossom",
        description: "Soft rounded layout",
        primary: "#9F365A",
        accent: "#FCEAF0",
    },
    {
        id: 6,
        name: "Elegant",
        category: "Creative",
        type: "elegant",
        description: "Refined serif style",
        primary: "#49392F",
        accent: "#F3EADF",
    },
    {
        id: 7,
        name: "Modern Pro",
        category: "Modern",
        type: "modern-pro",
        description: "Structured business card",
        primary: "#124E5B",
        accent: "#DDF3F1",
    },
    {
        id: 8,
        name: "Gradient",
        category: "Creative",
        type: "gradient",
        description: "Contemporary gradient",
        primary: "#4338CA",
        accent: "#EDE9FE",
    },
    {
        id: 9,
        name: "Classic",
        category: "Classic",
        type: "classic",
        description: "Traditional invoice",
        primary: "#26364D",
        accent: "#EEF1F4",
    },
    {
        id: 10,
        name: "Premium",
        category: "Corporate",
        type: "premium",
        description: "Premium dark header",
        primary: "#111827",
        accent: "#F0E7D8",
    },
    {
        id: 11,
        name: "Bold",
        category: "Creative",
        type: "bold",
        description: "Strong typography",
        primary: "#18181B",
        accent: "#FEE2E2",
    },
    {
        id: 12,
        name: "Simple",
        category: "Minimal",
        type: "simple",
        description: "Compact clean invoice",
        primary: "#334155",
        accent: "#F1F5F9",
    },
    {
        id: 13,
        name: "Business",
        category: "Corporate",
        type: "business",
        description: "Business information grid",
        primary: "#164E63",
        accent: "#E0F2FE",
    },
    {
        id: 14,
        name: "Artistic",
        category: "Creative",
        type: "artistic",
        description: "Asymmetric creative",
        primary: "#312E81",
        accent: "#FEF3C7",
    },
    {
        id: 15,
        name: "Dark Mode",
        category: "Modern",
        type: "dark",
        description: "Dark modern invoice",
        primary: "#0F172A",
        accent: "#1E293B",
    },
    {
        id: 16,
        name: "Colorful",
        category: "Creative",
        type: "colorful",
        description: "Color block composition",
        primary: "#1D4ED8",
        accent: "#FEF3C7",
    },
    {
        id: 17,
        name: "Editorial",
        category: "Classic",
        type: "editorial",
        description: "Magazine inspired",
        primary: "#292524",
        accent: "#F5F5F4",
    },
    {
        id: 18,
        name: "Luxury",
        category: "Corporate",
        type: "luxury",
        description: "Black luxury paper",
        primary: "#18181B",
        accent: "#27272A",
    },
    {
        id: 19,
        name: "Modernist",
        category: "Modern",
        type: "modernist",
        description: "Modular grid design",
        primary: "#172554",
        accent: "#DBEAFE",
    },
    {
        id: 20,
        name: "Geometric",
        category: "Creative",
        type: "geometric",
        description: "Sharp geometric blocks",
        primary: "#0F766E",
        accent: "#CCFBF1",
    },
    {
        id: 21,
        name: "Organic",
        category: "Creative",
        type: "organic",
        description: "Soft natural shapes",
        primary: "#365314",
        accent: "#ECFCCB",
    },
    {
        id: 22,
        name: "Abstract",
        category: "Creative",
        type: "abstract",
        description: "Layered visual cards",
        primary: "#3730A3",
        accent: "#E0E7FF",
    },
    {
        id: 23,
        name: "Vintage",
        category: "Classic",
        type: "vintage",
        description: "Paper frame classic",
        primary: "#634832",
        accent: "#EFE2CF",
    },
    {
        id: 24,
        name: "Tech",
        category: "Modern",
        type: "tech",
        description: "Technology dashboard",
        primary: "#0F172A",
        accent: "#083344",
    },
    {
        id: 25,
        name: "Neon",
        category: "Creative",
        type: "neon",
        description: "Futuristic contrast",
        primary: "#18181B",
        accent: "#581C87",
    },
    {
        id: 26,
        name: "Clean",
        category: "Minimal",
        type: "clean",
        description: "Balanced professional",
        primary: "#0F3D5E",
        accent: "#E2E8F0",
    },
    {
        id: 27,
        name: "Template X",
        category: "Classic",
        type: "template-x",
        description: "Split boxed layout",
        primary: "#365314",
        accent: "#ECFCCB",
    },
    {
        id: 28,
        name: "Wave",
        category: "Modern",
        type: "wave",
        description: "Curved modern header",
        primary: "#172554",
        accent: "#DBEAFE",
    },
    {
        id: 29,
        name: "Magazine",
        category: "Creative",
        type: "magazine",
        description: "Editorial split layout",
        primary: "#7C2D12",
        accent: "#FFEDD5",
    },
    {
        id: 30,
        name: "Elite",
        category: "Corporate",
        type: "elite",
        description: "Executive invoice",
        primary: "#172033",
        accent: "#EEE8DA",
    },
];

export const CATEGORIES = [
    "All",
    "Modern",
    "Minimal",
    "Corporate",
    "Creative",
    "Classic",
];

export const DEFAULT_CONFIG = {
    header_color: "#17335E",
    accent_color: "#DCEBFA",
    text_color: "#26364D",
    table_color: "#EEF3F8",

    business_name: "InvoicePro",
    business_address: "Jl. Sudirman No. 123, Jakarta",
    business_phone: "+62 812 3456 7890",
    business_email: "hello@invoicepro.id",
    business_website: "www.invoicepro.id",

    invoice_title: "INVOICE",
    invoice_subtitle: "Tagihan Pembayaran",
    invoice_number: "INV-2026-001",

    customer_name: "CV Sejahtera",
    customer_address: "Jl. Gatot Subroto No. 45",
    customer_email: "customer@example.com",

    footer_title: "Terima kasih",
    footer_text: "Terima kasih atas kepercayaannya.",

    logo_url: "",
    show_logo: true,

    signature_url: "",
    show_signature: true,
    signature_name: "Nama Penanda Tangan",
    signature_position: "Direktur",

    show_customer: true,
    show_items: true,
    show_totals: true,
    show_notes: true,
    show_footer: true,

    header_align: "left",
    density: "comfortable",
    border_radius: "medium",
    table_style: "striped",
};

/* =========================================================
   HELPERS
========================================================= */

function cn(...classes) {
    return classes.filter(Boolean).join(" ");
}

function formatCurrency(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(value);
}

function readImage(file, callback) {
    if (!file) return;

    if (!file.type?.startsWith("image/")) {
        window.alert("File harus berupa gambar.");
        return;
    }

    // Data URL disimpan ke template_config. Agar benar-benar permanen
    // setelah invoice disimpan, backend juga harus menyimpan template_config.
    const maxSize = 2 * 1024 * 1024;
    if (file.size > maxSize) {
        window.alert("Ukuran gambar maksimal 2 MB. Kompres gambar lalu unggah lagi.");
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        if (typeof reader.result === "string") callback(reader.result);
    };
    reader.onerror = () => window.alert("Gambar gagal dibaca. Coba pilih file lain.");
    reader.readAsDataURL(file);
}

const TEMPLATE_ASSETS_STORAGE_KEY = "invoicepro-template-assets-v1";

function readSavedTemplateAssets() {
    if (typeof window === "undefined") return {};
    try {
        const raw = window.localStorage.getItem(TEMPLATE_ASSETS_STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function saveTemplateAssets(assets) {
    if (typeof window === "undefined") return false;
    try {
        window.localStorage.setItem(
            TEMPLATE_ASSETS_STORAGE_KEY,
            JSON.stringify(assets)
        );
        return true;
    } catch {
        // Browser storage can be full; keep the current form state regardless.
        return false;
    }
}

/* =========================================================
   FORM COMPONENTS
========================================================= */

function Toggle({ label, checked, onChange }) {
    return (
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-white px-3 py-2.5">
            <span className="text-[11px] font-semibold text-slate-700">
                {label}
            </span>

            <button
                type="button"
                onClick={() => onChange(!checked)}
                className={cn(
                    "relative h-5 w-9 rounded-full transition-colors",
                    checked ? "bg-[#17335E]" : "bg-slate-200"
                )}
            >
                <span
                    className={cn(
                        "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all",
                        checked ? "left-[18px]" : "left-0.5"
                    )}
                />
            </button>
        </div>
    );
}

function InputField({
    label,
    value,
    onChange,
    placeholder = "",
}) {
    return (
        <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                {label}
            </label>

            <input
                type="text"
                value={value ?? ""}
                onChange={(event) =>
                    onChange(event.target.value)
                }
                placeholder={placeholder}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-medium text-slate-800 outline-none transition focus:border-[#17335E] focus:ring-4 focus:ring-[#17335E]/5"
            />
        </div>
    );
}

function ColorInput({ label, value, onChange }) {
    return (
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-white px-3 py-2.5">
            <span className="text-[11px] font-semibold text-slate-700">
                {label}
            </span>

            <div className="flex items-center gap-2">
                <input
                    type="color"
                    value={value || "#17335E"}
                    onChange={(event) =>
                        onChange(event.target.value)
                    }
                    className="h-7 w-8 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                />

                <span className="w-[60px] text-right text-[9px] font-semibold uppercase text-slate-400">
                    {value}
                </span>
            </div>
        </div>
    );
}

function UploadImage({
    label,
    value,
    onChange,
}) {
    const inputRef = useRef(null);

    return (
        <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                {label}
            </p>

            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-3">
                {value ? (
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
                            <img
                                src={value}
                                alt={label}
                                className="max-h-full max-w-full object-contain"
                            />
                        </div>

                        <div className="min-w-0">
                            <p className="text-[10px] font-bold text-slate-700">
                                Gambar terpasang
                            </p>

                            <div className="mt-1 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        inputRef.current?.click()
                                    }
                                    className="text-[10px] font-bold text-[#17335E]"
                                >
                                    Ganti
                                </button>

                                <button
                                    type="button"
                                    onClick={() => onChange("")}
                                    className="text-[10px] font-bold text-red-500"
                                >
                                    Hapus
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() =>
                            inputRef.current?.click()
                        }
                        className="w-full rounded-lg px-3 py-4 text-center transition hover:bg-slate-50"
                    >
                        <p className="text-[11px] font-bold text-slate-600">
                            Upload gambar
                        </p>

                        <p className="mt-1 text-[9px] text-slate-400">
                            PNG, JPG, WEBP
                        </p>
                    </button>
                )}

                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                        readImage(event.target.files?.[0], onChange);
                        event.target.value = "";
                    }}
                />
            </div>
        </div>
    );
}

/* =========================================================
   PREVIEW ELEMENTS
========================================================= */

function Logo({ config, light = false }) {
    if (!config.show_logo) return null;

    return config.logo_url ? (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
            <img
                src={config.logo_url}
                alt="Logo"
                className="max-h-full max-w-full object-contain"
            />
        </div>
    ) : (
        <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[9px] font-black"
            style={{
                backgroundColor: light
                    ? "rgba(255,255,255,.14)"
                    : config.accent_color,
                color: light
                    ? "#ffffff"
                    : config.header_color,
            }}
        >
            IP
        </div>
    );
}

function Business({
    config,
    light = false,
}) {
    return (
        <div className="min-w-0">
            <p
                className={cn(
                    "truncate text-[11px] font-black",
                    light
                        ? "text-white"
                        : "text-slate-900"
                )}
            >
                {config.business_name}
            </p>

            <p
                className={cn(
                    "mt-1 max-w-[230px] text-[6px] leading-3",
                    light
                        ? "text-white/55"
                        : "text-slate-400"
                )}
            >
                {config.business_address}
            </p>

            <p
                className={cn(
                    "text-[6px]",
                    light
                        ? "text-white/55"
                        : "text-slate-400"
                )}
            >
                {config.business_phone}
                {" · "}
                {config.business_email}
            </p>
        </div>
    );
}

function Customer({
    config,
    dark = false,
    customer = null,
}) {
    if (!config.show_customer) return null;

    return (
        <div>
            <p
                className={cn(
                    "text-[6px] font-bold uppercase tracking-[0.18em]",
                    dark
                        ? "text-white/40"
                        : "text-slate-400"
                )}
            >
                Bill To
            </p>

            <p
                className={cn(
                    "mt-2 text-[9px] font-bold",
                    dark
                        ? "text-white"
                        : "text-slate-800"
                )}
            >
                {customer?.company_name || customer?.name || config.customer_name}
            </p>

            <p
                className={cn(
                    "mt-1 text-[6px] leading-3",
                    dark
                        ? "text-white/55"
                        : "text-slate-400"
                )}
            >
                {customer?.address || config.customer_address}
                <br />
                {customer?.email || config.customer_email}
            </p>
        </div>
    );
}

function Meta({
    config,
    dark = false,
}) {
    return (
        <div className="text-right">
            <p
                className={cn(
                    "text-[6px] font-bold uppercase tracking-[0.18em]",
                    dark
                        ? "text-white/40"
                        : "text-slate-400"
                )}
            >
                Invoice Number
            </p>

            <p
                className={cn(
                    "mt-2 text-[9px] font-bold",
                    dark
                        ? "text-white"
                        : "text-slate-800"
                )}
            >
                {config.invoice_number}
            </p>

            <p
                className={cn(
                    "mt-1 text-[6px]",
                    dark
                        ? "text-white/50"
                        : "text-slate-400"
                )}
            >
                19 September 2026
            </p>
        </div>
    );
}

function Items({
    config,
    items = [],
    dark = false,
}) {

    if (!config.show_items) return null;

    const border =
        config.table_style === "bordered";

    return (
        <div className="mt-7">
            <div
                className={cn(
                    "grid grid-cols-[1fr_65px_90px] gap-3 px-3 py-2",
                    border &&
                        "border border-b-0"
                )}
                style={{
                    backgroundColor:
                        config.table_style ===
                        "clean"
                            ? "transparent"
                            : config.table_color,
                    borderColor: config.table_color,
                }}
            >
                <span
                    className={cn(
                        "text-[6px] font-bold uppercase tracking-wider",
                        dark
                            ? "text-white/55"
                            : "text-slate-500"
                    )}
                >
                    Description
                </span>

                <span
                    className={cn(
                        "text-right text-[6px] font-bold uppercase tracking-wider",
                        dark
                            ? "text-white/55"
                            : "text-slate-500"
                    )}
                >
                    Qty
                </span>

                <span
                    className={cn(
                        "text-right text-[6px] font-bold uppercase tracking-wider",
                        dark
                            ? "text-white/55"
                            : "text-slate-500"
                    )}
                >
                    Amount
                </span>
            </div>

            {items.map((item,index)=>(
                <div
                    key={item}
                    className={cn(
                        "grid grid-cols-[1fr_65px_90px] gap-3 px-3 py-3",
                        config.table_style ===
                            "striped" &&
                            index % 2 === 0 &&
                            !dark &&
                            "bg-slate-50/80",
                        border &&
                            "border-x border-b"
                    )}
                    style={{
                        borderColor: dark
                            ? "rgba(255,255,255,.1)"
                            : config.table_color,
                    }}
                >
                    <div>
                        <p
                            className={cn(
                                "text-[7px] font-bold",
                                dark
                                    ? "text-white"
                                    : "text-slate-700"
                            )}
                        >
                            {item.name || item.product_name}
                        </p>

                        <p
                            className={cn(
                                "mt-0.5 text-[5px]",
                                dark
                                    ? "text-white/35"
                                    : "text-slate-400"
                            )}
                        >
                            Deskripsi item
                        </p>
                    </div>

                    <p
                        className={cn(
                            "text-right text-[7px]",
                            dark
                                ? "text-white/60"
                                : "text-slate-500"
                        )}
                    >
                        {item.quantity}
                    </p>

                    <p
                        className={cn(
                            "text-right text-[7px] font-bold",
                            dark
                                ? "text-white"
                                : "text-slate-700"
                        )}
                    >
                        {formatCurrency(
                        item.quantity * (item.price ?? item.unit_price),
                        config.currency
                        )}
                    </p>
                </div>
            ))}
        </div>
    );
}

function Totals({
    config,
    items = [],
    dark = false,
    subtotal: propSubtotal,
    discount: propDiscount,
    tax: propTax,
    total: propTotal,
}) {
    if (!config?.show_totals) return null;

    const effectiveSubtotal = propSubtotal ?? config?.subtotal;
    const effectiveDiscount = propDiscount ?? config?.discount;
    const effectiveTax = propTax ?? config?.tax;
    const effectiveTotal = propTotal ?? config?.total;

    const subtotal =
        effectiveSubtotal !== undefined && effectiveSubtotal !== null
            ? Number(effectiveSubtotal)
            : items.reduce(
                (total, item) =>
                    total +
                    (
                        Number(item.quantity || 0) *
                        Number(item.price ?? item.unit_price ?? 0)
                    ),
                0
            );

    const discount =
        effectiveDiscount !== undefined && effectiveDiscount !== null
            ? Number(effectiveDiscount)
            : 0;

    const tax =
        effectiveTax !== undefined && effectiveTax !== null
            ? Number(effectiveTax)
            : 0;

    const grandTotal =
        effectiveTotal !== undefined && effectiveTotal !== null
            ? Number(effectiveTotal)
            : Math.max(0, subtotal - discount + tax);

    return (
        <div className="mt-5 flex justify-end">
            <div className="w-[205px] space-y-2">
                <div className="flex justify-between text-[7px]">
                    <span
                        className={
                            dark
                                ? "text-white/45"
                                : "text-slate-400"
                        }
                    >
                        Subtotal
                    </span>

                    <span
                        className={
                            dark
                                ? "text-white/75"
                                : "text-slate-600"
                        }
                    >
                        {formatCurrency(subtotal)}
                    </span>
                </div>

                {discount > 0 && (
                    <div className="flex justify-between text-[7px]">
                        <span
                            className={
                                dark
                                    ? "text-white/45"
                                    : "text-slate-400"
                            }
                        >
                            Diskon
                        </span>

                        <span className="font-semibold text-red-500">
                            -{formatCurrency(discount)}
                        </span>
                    </div>
                )}

                {tax > 0 && (
                    <div className="flex justify-between text-[7px]">
                        <span
                            className={
                                dark
                                    ? "text-white/45"
                                    : "text-slate-400"
                            }
                        >
                            Pajak
                        </span>

                        <span
                            className={
                                dark
                                    ? "text-white/75"
                                    : "text-slate-600"
                            }
                        >
                            {formatCurrency(tax)}
                        </span>
                    </div>
                )}

                <div
                    className="flex justify-between rounded-lg px-3 py-2.5"
                    style={{
                        backgroundColor:
                            config.accent_color,
                        color: dark
                            ? "#ffffff"
                            : config.header_color,
                    }}
                >
                    <span className="text-[8px] font-black">
                        Total
                    </span>

                    <span className="text-[9px] font-black">
                        {formatCurrency(grandTotal)}
                    </span>
                </div>
            </div>
        </div>
    );
}

function Signature({
    config,
    dark = false,
}) {
    if (!config.show_signature) return null;

    return (
        <div className="w-[135px] text-center">
            <p
                className={cn(
                    "text-[6px]",
                    dark
                        ? "text-white/45"
                        : "text-slate-400"
                )}
            >
                Hormat kami,
            </p>

            <div className="my-2 flex h-11 items-center justify-center">
                {config.signature_url ? (
                    <img
                        src={config.signature_url}
                        alt="Tanda tangan"
                        className="max-h-11 max-w-[100px] object-contain"
                    />
                ) : (
                    <span
                        className={cn(
                            "font-serif text-lg italic",
                            dark
                                ? "text-white/60"
                                : "text-slate-400"
                        )}
                    >
                        Signature
                    </span>
                )}
            </div>

            <div
                className="border-t pt-1"
                style={{
                    borderColor: dark
                        ? "rgba(255,255,255,.15)"
                        : "#e2e8f0",
                }}
            >
                <p
                    className={cn(
                        "text-[7px] font-bold",
                        dark
                            ? "text-white"
                            : "text-slate-700"
                    )}
                >
                    {config.signature_name}
                </p>

                <p
                    className={cn(
                        "text-[6px]",
                        dark
                            ? "text-white/45"
                            : "text-slate-400"
                    )}
                >
                    {config.signature_position}
                </p>
            </div>
        </div>
    );
}

function Footer({
    config,
    dark = false,
}) {
    if (!config.show_footer) return null;

    return (
        <div
            className="mt-7 border-t pt-4 text-center"
            style={{
                borderColor: dark
                    ? "rgba(255,255,255,.12)"
                    : "#e2e8f0",
            }}
        >
            <p
                className={cn(
                    "text-[7px] font-bold",
                    dark
                        ? "text-white"
                        : "text-slate-700"
                )}
            >
                {config.footer_title}
            </p>

            <p
                className={cn(
                    "mt-1 text-[6px]",
                    dark
                        ? "text-white/40"
                        : "text-slate-400"
                )}
            >
                {config.footer_text}
            </p>
        </div>
    );
}

/* =========================================================
   INVOICE CONTENT
========================================================= */

function InvoiceBody({
    config,
    dark = false,
    items = [],
    customer = null,
    boxed = false,
    subtotal = config?.subtotal,
    discount = config?.discount,
    tax = config?.tax,
    total = config?.total,
}) {
    return (
        <div
            className={cn(
                boxed &&
                    "rounded-2xl border p-4"
            )}
            style={{
                borderColor: dark
                    ? "rgba(255,255,255,.12)"
                    : "#E2E8F0",
            }}
        >
            <div className="mt-6 grid grid-cols-2 gap-8 border-y py-5"
                style={{
                    borderColor: dark
                        ? "rgba(255,255,255,.1)"
                        : "#E2E8F0",
                }}
            >
                <Customer
                    config={config}
                    dark={dark}
                    customer={customer}
                />

                <Meta
                    config={config}
                    dark={dark}
                />
            </div>

            <Items
                config={config}
                items={items}
                dark={dark}
            />

            <Totals
                config={config}
                items={items}
                dark={dark}
                subtotal={subtotal}
                discount={discount}
                tax={tax}
                total={total}
            />

            {config.show_notes && (
                <div
                    className={cn(
                        "mt-6 rounded-xl p-3",
                        dark
                            ? "bg-white/[.03]"
                            : "bg-slate-50"
                    )}
                >
                    <p
                        className={cn(
                            "text-[6px] font-bold uppercase tracking-wider",
                            dark
                                ? "text-white/45"
                                : "text-slate-400"
                        )}
                    >
                        Catatan
                    </p>

                    <p
                        className={cn(
                            "mt-1 text-[6px] leading-4",
                            dark
                                ? "text-white/40"
                                : "text-slate-400"
                        )}
                    >
                        Pembayaran dapat dilakukan
                        melalui rekening perusahaan
                        sesuai ketentuan invoice.
                    </p>
                </div>
            )}

            <div className="mt-6 flex justify-end">
                <Signature
                    config={config}
                    dark={dark}
                />
            </div>

            <Footer
                config={config}
                dark={dark}
            />
        </div>
    );
}

/* =========================================================
   30 TEMPLATE PREVIEW
========================================================= */

const INVOICE_CANVAS_STYLE = `
.invoice-template-canvas { color-scheme: light; }
.invoice-template-canvas .bg-white { background-color: #fff !important; }
.invoice-template-canvas .text-slate-900 { color: #0f172a !important; }
.invoice-template-canvas .text-slate-800 { color: #1e293b !important; }
.invoice-template-canvas .text-slate-700 { color: #334155 !important; }
.invoice-template-canvas .text-slate-600 { color: #475569 !important; }
.invoice-template-canvas .text-slate-500 { color: #64748b !important; }
.invoice-template-canvas .text-slate-400 { color: #94a3b8 !important; }
.invoice-template-canvas .border-slate-100 { border-color: #f1f5f9 !important; }
.invoice-template-canvas .border-slate-200 { border-color: #e2e8f0 !important; }
`;

export function InvoiceTemplatePreview({
    template,
    config: rawConfig,
    items = [],
    customer,
    subtotal,
    discount,
    tax,
    total,
}) {
    const config = {
        ...rawConfig,
        subtotal: subtotal ?? rawConfig?.subtotal,
        discount: discount ?? rawConfig?.discount,
        tax: tax ?? rawConfig?.tax,
        total: total ?? rawConfig?.total,
    };
    const p = config.header_color;
    const a = config.accent_color;

    const dark = [
        "dark",
        "premium",
        "luxury",
        "tech",
        "neon",
    ].includes(template.type);

    const radius =
        config.border_radius === "small"
            ? "10px"
            : config.border_radius === "large"
              ? "26px"
              : "16px";

    // Invoice canvas is intentionally independent from the application's
    // Light/Dark Mode. Only template.type controls whether this design is dark.
    const shell = cn(
        "invoice-template-canvas relative min-h-[720px] overflow-hidden px-8 py-8",
        dark ? "text-white" : "text-slate-900",
        config.density === "compact" && "py-6",
        config.density === "spacious" && "py-10"
    );

    const canvasStyle = {
        backgroundColor: dark ? "#0B1220" : "#FFFFFF",
        color: dark ? "#FFFFFF" : "#0F172A",
        colorScheme: "light",
        isolation: "isolate",
    };

    const standardHeader = (
        <div
            className="flex items-start justify-between gap-8"
            style={{
                textAlign:
                    config.header_align ===
                    "center"
                        ? "center"
                        : undefined,
            }}
        >
            <div
                className={cn(
                    "flex min-w-0 items-start gap-3",
                    config.header_align ===
                        "center" &&
                        "flex-col items-center"
                )}
            >
                <Logo
                    config={config}
                    light={dark}
                />

                <Business
                    config={config}
                    light={dark}
                />
            </div>

            <div className="shrink-0 text-right">
                <p
                    className={cn(
                        "text-[6px] font-bold uppercase tracking-[0.25em]",
                        dark
                            ? "text-white/40"
                            : "text-slate-400"
                    )}
                >
                    {config.invoice_subtitle}
                </p>

                <h1
                    className="mt-1 text-3xl font-black"
                    style={{
                        color: dark
                            ? "#ffffff"
                            : p,
                    }}
                >
                    {config.invoice_title}
                </h1>

                <p
                    className={cn(
                        "mt-1 text-[7px] font-semibold",
                        dark
                            ? "text-white/45"
                            : "text-slate-400"
                    )}
                >
                    {config.invoice_number}
                </p>
            </div>
        </div>
    );

    const canvasStyleTag = <style>{INVOICE_CANVAS_STYLE}</style>;

    /* 1 */
    if (template.type === "aurora") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="absolute -left-16 -top-24 h-64 w-[115%] -rotate-3"
                    style={{
                        backgroundColor: p,
                    }}
                />

                <div
                    className="absolute right-0 top-0 h-36 w-1/3"
                    style={{
                        backgroundColor: a,
                    }}
                />

                <div className="relative">
                    {standardHeader}
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 2 */
    if (template.type === "skyline") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="-mx-8 -mt-8 px-8 py-7 text-white"
                    style={{
                        backgroundColor: p,
                    }}
                >
                    <div className="flex items-start justify-between gap-8">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <div className="text-right">
                            <p className="text-[6px] uppercase tracking-widest text-white/50">
                                {config.invoice_subtitle}
                            </p>

                            <h1 className="mt-1 text-3xl font-black">
                                {config.invoice_title}
                            </h1>
                        </div>
                    </div>
                </div>

                <InvoiceBody
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 3 */
    if (template.type === "minimalist") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="border-b border-slate-200 pb-7">
                    <div className="flex items-start justify-between">
                        <Business config={config} />

                        <div className="text-right">
                            <p className="text-[6px] uppercase tracking-widest text-slate-400">
                                {config.invoice_subtitle}
                            </p>

                            <h1
                                className="mt-1 text-4xl font-light"
                                style={{ color: p }}
                            >
                                {config.invoice_title}
                            </h1>
                        </div>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 4 */
    if (template.type === "corporate") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="grid grid-cols-[155px_1fr] gap-7">
                    <div
                        className="rounded-2xl p-5 text-white"
                        style={{
                            backgroundColor: p,
                            borderRadius: radius,
                        }}
                    >
                        <Logo
                            config={config}
                            light
                        />

                        <p className="mt-6 text-[11px] font-black">
                            {config.business_name}
                        </p>

                        <p className="mt-2 text-[6px] leading-4 text-white/55">
                            {config.business_address}
                            <br />
                            {config.business_phone}
                            <br />
                            {config.business_email}
                        </p>

                        <div className="mt-12 border-t border-white/10 pt-4">
                            <p className="text-[6px] uppercase tracking-widest text-white/40">
                                Invoice
                            </p>

                            <p className="mt-1 text-[8px] font-bold">
                                {config.invoice_number}
                            </p>
                        </div>
                    </div>

                    <div>
                        {standardHeader}

                        <InvoiceBody 
                            config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                        />
                    </div>
                </div>
            </div>
        );
    }

    /* 5 */
    if (template.type === "blossom") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="rounded-[28px] p-6"
                    style={{
                        backgroundColor: a,
                    }}
                >
                    {standardHeader}
                </div>

                <div
                    className="mt-5 rounded-[28px] p-4"
                    style={{
                        backgroundColor: "#FFF8FA",
                    }}
                >
                    <InvoiceBody 
                    config={config}
                    dark={dark}
                    items={items}
                    customer={customer}
                />
                </div>
            </div>
        );
    }

    /* 6 */
    if (template.type === "elegant") {
        return (
            <div
                className={cn(
                    shell,
                    "font-serif"
                )}
            >
                <div
                    className="border px-7 py-6"
                    style={{
                        borderColor: p,
                    }}
                >
                    <div className="text-center">
                        <Logo config={config} />

                        <p className="mt-3 text-[7px] uppercase tracking-[0.3em] text-slate-400">
                            {config.business_name}
                        </p>

                        <h1
                            className="mt-3 text-4xl font-semibold"
                            style={{ color: p }}
                        >
                            {config.invoice_title}
                        </h1>

                        <p className="mt-2 text-[7px] text-slate-400">
                            {config.invoice_subtitle}
                        </p>
                    </div>

                    <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
                </div>
            </div>
        );
    }

    /* 7 */
    if (template.type === "modern-pro") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                {standardHeader}

                <div className="mt-6 grid grid-cols-3 gap-3">
                    {[
                        ["STATUS", "UNPAID"],
                        ["DATE", "19 SEP"],
                        ["TOTAL", "1.665M"],
                    ].map(([label, value]) => (
                        <div
                            key={label}
                            className="rounded-2xl p-4"
                            style={{
                                backgroundColor: a,
                            }}
                        >
                            <p className="text-[6px] font-bold tracking-widest text-slate-400">
                                {label}
                            </p>

                            <p
                                className="mt-2 text-[9px] font-black"
                                style={{ color: p }}
                            >
                                {value}
                            </p>
                        </div>
                    ))}
                </div>

                <InvoiceBody
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 8 */
    if (template.type === "gradient") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="-mx-8 -mt-8 rounded-b-[36px] px-8 py-8 text-white"
                    style={{
                        background: `linear-gradient(135deg, ${p}, ${p}DD, #64748B)`,
                    }}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <h1 className="text-3xl font-black">
                            {config.invoice_title}
                        </h1>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 9 */
    if (template.type === "classic") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="border-2 p-6"
                    style={{
                        borderColor: p,
                    }}
                >
                    {standardHeader}

                    <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                    />
                </div>
            </div>
        );
    }

    /* 10 */
    if (template.type === "premium") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="rounded-2xl p-7 text-white"
                    style={{
                        backgroundColor: p,
                    }}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <div className="text-right">
                            <p className="text-[6px] uppercase tracking-widest text-white/40">
                                {config.invoice_number}
                            </p>

                            <h1 className="mt-2 text-3xl font-black">
                                {config.invoice_title}
                            </h1>
                        </div>
                    </div>
                </div>

                <div className="mt-5">
                    <InvoiceBody
                        config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                    />
                </div>
            </div>
        );
    }

    /* 11 */
    if (template.type === "bold") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="border-b-4 pb-6">
                    <Business config={config} />

                    <div className="mt-5 flex items-end justify-between">
                        <h1
                            className="text-5xl font-black"
                            style={{ color: p }}
                        >
                            {config.invoice_title}
                        </h1>

                        <Meta config={config} />
                    </div>
                </div>

               <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 12 */
    if (template.type === "simple") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                {standardHeader}

                <div className="mt-5">
                    <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
                </div>
            </div>
        );
    }

    /* 13 */
    if (template.type === "business") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="rounded-2xl p-6"
                    style={{
                        backgroundColor: a,
                    }}
                >
                    {standardHeader}
                </div>

                <InvoiceBody
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 14 */
    if (template.type === "artistic") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="grid grid-cols-[1.2fr_.8fr] gap-4">
                    <div
                        className="rounded-[36px] p-7 text-white"
                        style={{
                            backgroundColor: p,
                        }}
                    >
                        <Logo
                            config={config}
                            light
                        />

                        <h1 className="mt-12 text-4xl font-black">
                            {config.invoice_title}
                        </h1>

                        <p className="mt-2 text-[7px] text-white/50">
                            {config.invoice_subtitle}
                        </p>
                    </div>

                    <div
                        className="rounded-[36px] p-6"
                        style={{
                            backgroundColor: a,
                        }}
                    >
                        <Business config={config} />

                        <div className="mt-12">
                            <Customer config={config} />
                        </div>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 15 */
    if (template.type === "dark") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="rounded-2xl p-7 text-white"
                    style={{
                        backgroundColor: p,
                    }}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <div className="text-right">
                            <p className="text-[6px] uppercase tracking-widest text-white/40">
                                {config.invoice_number}
                            </p>

                            <h1 className="mt-2 text-3xl font-black">
                                {config.invoice_title}
                            </h1>
                        </div>
                    </div>
                </div>

                <InvoiceBody
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 16 */
    if (template.type === "colorful") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="grid grid-cols-[1fr_155px] gap-3">
                    <div
                        className="rounded-2xl p-7 text-white"
                        style={{
                            backgroundColor: p,
                        }}
                    >
                        <Logo
                            config={config}
                            light
                        />

                        <h1 className="mt-8 text-4xl font-black">
                            {config.invoice_title}
                        </h1>

                        <p className="mt-2 text-[7px] text-white/55">
                            {config.invoice_subtitle}
                        </p>
                    </div>

                    <div
                        className="rounded-2xl p-5"
                        style={{
                            backgroundColor: a,
                        }}
                    >
                        <p className="text-[6px] font-bold uppercase tracking-widest">
                            Status
                        </p>

                        <p
                            className="mt-3 text-xl font-black"
                            style={{ color: p }}
                        >
                            UNPAID
                        </p>

                        <p className="mt-2 text-[6px] text-slate-500">
                            {config.invoice_number}
                        </p>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 17 */
    if (template.type === "editorial") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="grid grid-cols-[1fr_180px] gap-8 border-b-4 pb-7">
                    <div>
                        <Business config={config} />

                        <h1
                            className="mt-8 text-5xl font-light"
                            style={{ color: p }}
                        >
                            {config.invoice_title}
                        </h1>

                        <p className="mt-2 text-[7px] uppercase tracking-[0.2em] text-slate-400">
                            {config.invoice_subtitle}
                        </p>
                    </div>

                    <Meta config={config} />
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 18 */
    if (template.type === "luxury") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="border border-white/15 p-7"
                    style={{
                        backgroundColor: "#18181B",
                    }}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <div className="text-right">
                            <p className="text-[6px] uppercase tracking-[.25em] text-white/40">
                                {config.invoice_subtitle}
                            </p>

                            <h1 className="mt-2 text-3xl font-black text-white">
                                {config.invoice_title}
                            </h1>
                        </div>
                    </div>

                    <InvoiceBody
                        config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                    />
                </div>
            </div>
        );
    }

    /* 19 */
    if (template.type === "modernist") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="grid grid-cols-[1fr_125px] gap-4">
                    <div>{standardHeader}</div>

                    <div
                        className="flex items-center justify-center rounded-2xl text-4xl font-black text-white"
                        style={{
                            backgroundColor: p,
                        }}
                    >
                        01
                    </div>
                </div>

                <InvoiceBody
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 20 */
    if (template.type === "geometric") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="relative overflow-hidden rounded-2xl p-7 text-white"
                    style={{
                        backgroundColor: p,
                    }}
                >
                    <div
                        className="absolute right-[-80px] top-[-30px] h-56 w-72 rotate-12"
                        style={{
                            backgroundColor: a,
                        }}
                    />

                    <div className="relative">
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                                <Logo
                                    config={config}
                                    light
                                />

                                <Business
                                    config={config}
                                    light
                                />
                            </div>

                            <h1 className="text-3xl font-black">
                                {config.invoice_title}
                            </h1>
                        </div>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 21 */
    if (template.type === "organic") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="rounded-[45px] p-7"
                    style={{
                        backgroundColor: a,
                    }}
                >
                    {standardHeader}

                    <div className="mt-5 rounded-[35px] bg-white p-4">
                        <InvoiceBody 
                            config={config}
                            items={items}
                            customer={customer}
                            dark={dark}
                        />
                    </div>
                </div>
            </div>
        );
    }

    /* 22 */
    if (template.type === "abstract") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="rounded-[26px] p-6"
                    style={{
                        backgroundColor: a,
                    }}
                >
                    {standardHeader}
                </div>

                <div className="-mt-1 px-4">
                    <InvoiceBody
                        config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                    />
                </div>
            </div>
        );
    }

    /* 23 */
    if (template.type === "vintage") {
        return (
            <div
                className={cn(
                    shell,
                    "bg-[#FFFDF8]"
                )}
            >
                <div
                    className="border-4 p-5"
                    style={{
                        borderColor: a,
                    }}
                >
                    <div
                        className="border p-6"
                        style={{
                            borderColor: p,
                        }}
                    >
                        <div className="text-center">
                            <Business config={config} />

                            <h1
                                className="mt-4 font-serif text-4xl font-bold"
                                style={{ color: p }}
                            >
                                {config.invoice_title}
                            </h1>

                            <p className="mt-1 text-[7px] uppercase tracking-widest text-slate-400">
                                {config.invoice_subtitle}
                            </p>
                        </div>

                        <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
                    </div>
                </div>
            </div>
        );
    }

    /* 24 */
    if (template.type === "tech") {
        return (
            <div
                className={cn(
                    shell,
                    "bg-[#020617]"
                )}
            >
                <div
                    className="border border-cyan-900 bg-[#0F172A] p-6"
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <div className="text-right">
                            <p className="text-[6px] text-cyan-400">
                                SYSTEM / INVOICE
                            </p>

                            <h1 className="mt-2 text-3xl font-black text-white">
                                {config.invoice_title}
                            </h1>
                        </div>
                    </div>

                    <div className="mt-5 grid grid-cols-4 gap-2">
                        {["01", "02", "03", "04"].map(
                            (item) => (
                                <div
                                    key={item}
                                    className="border border-cyan-900 bg-cyan-950/60 p-3"
                                >
                                    <p className="text-[5px] text-cyan-400">
                                        MODULE
                                    </p>

                                    <p className="mt-2 text-xs font-black text-white">
                                        {item}
                                    </p>
                                </div>
                            )
                        )}
                    </div>

                    <InvoiceBody
                        config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                    />
                </div>
            </div>
        );
    }

    /* 25 */
    if (template.type === "neon") {
        return (
            <div
                className={cn(
                    shell,
                    "bg-[#09090B]"
                )}
            >
                <div
                    className="rounded-2xl border p-7"
                    style={{
                        borderColor: "#A855F7",
                        boxShadow:
                            "0 0 30px rgba(168,85,247,.15)",
                    }}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <h1 className="text-3xl font-black text-white">
                            {config.invoice_title}
                        </h1>
                    </div>

                    <InvoiceBody
                        config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                    />
                </div>
            </div>
        );
    }

    /* 26 */
    if (template.type === "clean") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="flex items-start justify-between border-b border-slate-200 pb-6">
                    <Business config={config} />

                    <div className="text-right">
                        <p className="text-[6px] uppercase tracking-widest text-slate-400">
                            {config.invoice_subtitle}
                        </p>

                        <h1
                            className="mt-1 text-3xl font-black"
                            style={{ color: p }}
                        >
                            {config.invoice_title}
                        </h1>
                    </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4">
                    <Customer config={config} />

                    <div
                        className="rounded-xl p-4"
                        style={{
                            backgroundColor: a,
                        }}
                    >
                        <Meta config={config} />
                    </div>
                </div>

                <Items config={config} />

                <Totals
                    config={config}
                    items={items}
                    dark={dark}
                    subtotal={subtotal}
                    discount={discount}
                    tax={tax}
                    total={total}
                />

                <div className="mt-6 flex justify-end">
                    <Signature config={config} />
                </div>

                <Footer config={config} />
            </div>
        );
    }

    /* 27 */
    if (template.type === "template-x") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="grid grid-cols-2">
                    <div
                        className="p-7 text-white"
                        style={{
                            backgroundColor: p,
                        }}
                    >
                        <Logo
                            config={config}
                            light
                        />

                        <h1 className="mt-10 text-4xl font-black">
                            {config.invoice_title}
                        </h1>

                        <p className="mt-2 text-[7px] text-white/50">
                            {config.invoice_subtitle}
                        </p>
                    </div>

                    <div
                        className="p-7"
                        style={{
                            backgroundColor: a,
                        }}
                    >
                        <Business config={config} />

                        <div className="mt-10">
                            <Meta config={config} />
                        </div>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 28 */
    if (template.type === "wave") {
        return (
            <div className={cn(shell, "pt-0")}>
                <div className="relative -mx-8 h-40 overflow-hidden">
                    <div
                        className="absolute inset-0"
                        style={{
                            backgroundColor: p,
                        }}
                    />

                    <div
                        className="absolute -bottom-20 left-0 h-40 w-full rounded-[50%] bg-white"
                    />

                    <div className="relative flex items-start justify-between px-8 py-7 text-white">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <h1 className="text-3xl font-black">
                            {config.invoice_title}
                        </h1>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 29 */
    if (template.type === "magazine") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div className="grid grid-cols-[1.35fr_.65fr] gap-6 border-b-4 pb-7">
                    <div>
                        <Business config={config} />

                        <h1
                            className="mt-7 text-5xl font-black"
                            style={{ color: p }}
                        >
                            {config.invoice_title}
                        </h1>

                        <p className="mt-2 text-[7px] uppercase tracking-[.2em] text-slate-400">
                            {config.invoice_subtitle}
                        </p>
                    </div>

                    <div
                        className="rounded-2xl p-5"
                        style={{
                            backgroundColor: a,
                        }}
                    >
                        <Meta config={config} />
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />
            </div>
        );
    }

    /* 30 */
    if (template.type === "elite") {
        return (
            <div className={shell} style={canvasStyle}>{canvasStyleTag}
                <div
                    className="rounded-2xl p-7 text-white"
                    style={{
                        backgroundColor: p,
                    }}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <Logo
                                config={config}
                                light
                            />

                            <Business
                                config={config}
                                light
                            />
                        </div>

                        <div className="text-right">
                            <p className="text-[6px] uppercase tracking-[.25em] text-white/40">
                                EXECUTIVE DOCUMENT
                            </p>

                            <h1 className="mt-2 text-3xl font-black">
                                {config.invoice_title}
                            </h1>

                            <p className="mt-1 text-[6px] text-white/45">
                                {config.invoice_number}
                            </p>
                        </div>
                    </div>
                </div>

                <InvoiceBody 
                    config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
                />

                <div className="mt-3 flex justify-end">
                    <Signature config={config} />
                </div>
            </div>
        );
    }

    return (
        <div className={shell} style={canvasStyle}>{canvasStyleTag}
            {standardHeader}

            <InvoiceBody 
                config={config}
                    items={items}
                    customer={customer}
                    dark={dark}
            />
        </div>
    );
}

/* =========================================================
   MAIN TEMPLATE STEP
========================================================= */

const Preview = InvoiceTemplatePreview;

export default function TemplateStep({
    form,
    setForm,
    customer
}) {
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("All");
    const [editTab, setEditTab] =
        useState("branding");
    const [zoom, setZoom] = useState(65);

    const { user } = useAuth();
    const userId = user?.id;

    const savedAssets = useMemo(
        () => readSavedTemplateAssets(userId),
        [userId]
    );

    const config = useMemo(
    () => ({
        ...DEFAULT_CONFIG,
        ...(form?.template_config || {}),
        logo_url:
            form?.company_profile?.logo ||
            form?.template_config?.logo_url ||
            savedAssets.logo_url ||
            DEFAULT_CONFIG.logo_url,

        signature_url:
            form?.company_profile?.signature ||
            form?.template_config?.signature_url ||
            savedAssets.signature_url ||
            DEFAULT_CONFIG.signature_url,

        business_name:
            form?.company_profile?.business_name ||
            DEFAULT_CONFIG.business_name,

        business_address:
            form?.company_profile?.address ||
            DEFAULT_CONFIG.business_address,

        business_phone:
            form?.company_profile?.phone ||
            DEFAULT_CONFIG.business_phone,

        business_email:
            form?.company_profile?.email ||
            DEFAULT_CONFIG.business_email,

        business_website:
            form?.company_profile?.website ||
            DEFAULT_CONFIG.business_website,

    }),
    [
        form?.template_config,
        form?.company_profile,
        savedAssets,
    ]
);

    useEffect(() => {
    if (userId === null || userId === undefined) {
        return;
    }

    const nextAssets = {
        logo_url: config.logo_url || "",
        signature_url: config.signature_url || "",
    };

    saveTemplateAssets(userId, nextAssets);
}, [userId, config.logo_url, config.signature_url]);

    const selectedTemplate = useMemo(() => {
        const selectedId =
            form?.template_config
                ?.template_id ??
            form?.template_id ??
            1;

        return (
            TEMPLATES.find(
                (template) =>
                    template.id ===
                    Number(selectedId)
            ) || TEMPLATES[0]
        );
    }, [
        form?.template_config?.template_id,
        form?.template_id,
    ]);

    const filteredTemplates = useMemo(() => {
        const keyword =
            search.trim().toLowerCase();

        return TEMPLATES.filter(
            (template) => {
                const categoryMatch =
                    category === "All" ||
                    template.category ===
                        category;

                const searchMatch =
                    !keyword ||
                    template.name
                        .toLowerCase()
                        .includes(keyword) ||
                    template.description
                        .toLowerCase()
                        .includes(keyword);

                return (
                    categoryMatch &&
                    searchMatch
                );
            }
        );
    }, [search, category]);

    function updateConfig(
        field,
        value
    ) {
        setForm((current) => ({
            ...current,
            template_config: {
                ...DEFAULT_CONFIG,
                ...(current.template_config ||
                    {}),
                [field]: value,
            },
        }));
    }

    function selectTemplate(
        template
    ) {
        setForm((current) => ({
            ...current,

            /*
             * Backend lama hanya mempunyai
             * template ID utama.
             *
             * Template sebenarnya disimpan
             * lengkap melalui template_config.
             */
            template_id:
                template.id <= 5
                    ? template.id
                    : 1,

            template_config: {
                ...DEFAULT_CONFIG,
                ...(current.template_config ||
                    {}),

                template_id:
                    template.id,

                template_name:
                    template.name,

                template_category:
                    template.category,

                template_type:
                    template.type,

                header_color:
                    template.primary,

                accent_color:
                    template.accent,

                text_color:
                    template.primary,

                table_color:
                    template.accent,
            },
        }));
    }

    function resetConfig() {
        setForm((current) => ({
            ...current,

            template_config: {
                ...DEFAULT_CONFIG,

                template_id:
                    selectedTemplate.id,

                template_name:
                    selectedTemplate.name,

                template_category:
                    selectedTemplate.category,

                template_type:
                    selectedTemplate.type,

                header_color:
                    selectedTemplate.primary,

                accent_color:
                    selectedTemplate.accent,

                text_color:
                    selectedTemplate.primary,

                table_color:
                    selectedTemplate.accent,
            },
        }));
    }

    return (
        <>
        <style>{`
            /* Invoice previews are intentionally isolated from the app theme. */
            .invoice-template-preview,
            .invoice-template-preview * {
                color-scheme: light;
            }
            .invoice-template-preview .bg-white { background-color: #ffffff !important; }
            .invoice-template-preview .bg-slate-50 { background-color: #f8fafc !important; }
            .invoice-template-preview .text-slate-900 { color: #0f172a !important; }
            .invoice-template-preview .text-slate-800 { color: #1e293b !important; }
            .invoice-template-preview .text-slate-700 { color: #334155 !important; }
            .invoice-template-preview .text-slate-600 { color: #475569 !important; }
            .invoice-template-preview .text-slate-500 { color: #64748b !important; }
            .invoice-template-preview .text-slate-400 { color: #94a3b8 !important; }
            .invoice-template-preview .border-slate-200 { border-color: #e2e8f0 !important; }
            .invoice-template-preview .border-slate-100 { border-color: #f1f5f9 !important; }
        `}</style>
        <div className="w-full">
            {/* =================================================
                PAGE HEADER
            ================================================= */}

            <div className="mb-5 flex items-end justify-between gap-5">
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                        Step 3 of 4
                    </p>

                    <h2 className="mt-1 text-2xl font-black tracking-tight text-[var(--app-text)]">
                        Template Invoice
                    </h2>

                    <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                        Pilih desain, lihat preview,
                        lalu sesuaikan invoice sesuai
                        kebutuhan.
                    </p>
                </div>

                <div className="hidden items-center gap-2 md:flex">
                    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                            Templates
                        </p>

                        <p className="text-sm font-black text-[var(--app-text)]">
                            30
                        </p>
                    </div>

                    <div className="rounded-xl bg-[var(--app-accent)] px-4 py-2.5 text-white">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-white/50">
                            Selected
                        </p>

                        <p className="text-xs font-bold">
                            {selectedTemplate.name}
                        </p>
                    </div>
                </div>
            </div>

            {/* =================================================
                HORIZONTAL TEMPLATE GALLERY
            ================================================= */}
            <section className="mb-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-[var(--app-text)]">Template Invoice</h3>
                    <span className="text-xs text-[var(--app-text-secondary)]">30 template</span>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-2">
                    {TEMPLATES.map((template) => {
                        const selected = template.id === selectedTemplate.id;
                        const previewConfig = {
                            ...DEFAULT_CONFIG,
                            header_color: template.primary,
                            accent_color: template.accent,
                            text_color: template.primary,
                            table_color: template.accent,
                            show_logo: false,
                            show_signature: false,
                            show_footer: false,
                        };
                        return (
                            <button
                                key={template.id}
                                type="button"
                                onClick={() => selectTemplate(template)}
                                aria-pressed={selected}
                                className={cn(
                                    "group w-[180px] shrink-0 overflow-hidden rounded-xl border text-left transition",
                                    selected
                                        ? "border-[var(--app-accent)] ring-2 ring-[var(--app-accent)]/15"
                                        : "border-[var(--app-border)] hover:border-slate-400"
                                )}
                            >
                                <div className="invoice-template-preview relative h-[76px] overflow-hidden bg-white" style={{ backgroundColor: "#fff", colorScheme: "light" }}>
                                    <div className="absolute left-0 top-0 origin-top-left" style={{ width: "158%", transform: "scale(.48)" }}>
                                        <Preview template={template} config={previewConfig} />
                                    </div>
                                    {selected && <span className="absolute right-2 top-2 rounded-full bg-[var(--app-accent)] px-2 py-0.5 text-[9px] font-bold text-white">Dipilih</span>}
                                </div>
                                <div className="border-t border-[var(--app-border)] px-2.5 py-2">
                                    <p className="truncate text-xs font-bold text-[var(--app-text)]">{template.name}</p>
                                </div>
                            </button>
                        );
                    })}
                </div>
                <p className="mt-1 text-xs text-[var(--app-text-secondary)]">Geser ke kiri atau kanan untuk melihat template lainnya.</p>
            </section>

            {/* =================================================
                WORKSPACE
            ================================================= */}

           <div
    className="
        grid
        h-auto
        min-h-0
        grid-cols-1
        overflow-visible
        rounded-2xl
        border
        border-[var(--app-border)]
        bg-[var(--app-surface)]
        shadow-[0_12px_40px_rgba(15,23,42,0.06)]
        lg:min-h-[420px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]
    "
>
            
                {/* =================================================
                    LEFT - TEMPLATE LIST
                ================================================= */}

               <aside className="hidden">
                    <div className="shrink-0 border-b border-[var(--app-border)] bg-[var(--app-surface)] p-3">
                        <div className="relative">
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            >
                                <circle
                                    cx="11"
                                    cy="11"
                                    r="7"
                                />

                                <path d="m20 20-4-4" />
                            </svg>

                            <input
                                type="text"
                                value={search}
                                onChange={(event) =>
                                    setSearch(
                                        event.target.value
                                    )
                                }
                                placeholder="Cari template..."
                                className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] pl-9 pr-3 text-[11px] outline-none transition focus:border-[var(--app-accent)] focus:bg-[var(--app-surface)]"
                            />
                        </div>

                        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
                            {CATEGORIES.map(
                                (item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() =>
                                            setCategory(
                                                item
                                            )
                                        }
                                        className={cn(
                                            "shrink-0 rounded-full px-2.5 py-1.5 text-[9px] font-bold transition",
                                            category ===
                                                item
                                                ? "bg-[var(--app-accent)] text-white"
                                                : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                                        )}
                                    >
                                        {item}
                                    </button>
                                )
                            )}
                        </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto p-3">
                        <div className="mb-3 flex items-center justify-between">
                            <p className="text-xs font-black text-[var(--app-text)]">
                                Pilih Template
                            </p>

                            <span className="rounded-full bg-[var(--app-surface-secondary)] px-2 py-1 text-[9px] font-bold text-slate-400">
                                {
                                    filteredTemplates.length
                                }
                            </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            {filteredTemplates.map(
                                (template) => {
                                    const selected =
                                        template.id ===
                                        selectedTemplate.id;

                                    const previewConfig =
                                        {
                                            ...DEFAULT_CONFIG,
                                            header_color:
                                                template.primary,
                                            accent_color:
                                                template.accent,
                                            text_color:
                                                template.primary,
                                            table_color:
                                                template.accent,
                                            show_logo:
                                                false,
                                            show_signature:
                                                false,
                                            show_footer:
                                                false,
                                        };

                                    return (
                                        <button
                                            key={
                                                template.id
                                            }
                                            type="button"
                                            onClick={() =>
                                                selectTemplate(
                                                    template
                                                )
                                            }
                                            className={cn(
                                                "group overflow-hidden rounded-xl border bg-[var(--app-surface)] text-left transition-all",
                                                selected
                                                    ? "border-[var(--app-accent)] ring-2 ring-[#17335E]/10"
                                                    : "border-[var(--app-border)] hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                                            )}
                                        >
                                            <div className="invoice-template-preview relative h-[102px] overflow-hidden bg-white" style={{ backgroundColor: "#FFFFFF", colorScheme: "light" }}>
                                                <div
                                                    className="absolute left-0 top-0 origin-top-left"
                                                    style={{
                                                        width: "158%",
                                                        transform:
                                                            "scale(.63)",
                                                    }}
                                                >
                                                    <Preview
                                                        template={
                                                            template
                                                        }
                                                        config={
                                                            previewConfig
                                                        }
                                                    />
                                                </div>

                                                {selected && (
                                                    <div className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--app-accent)] text-white shadow">
                                                        <svg
                                                            width="11"
                                                            height="11"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="3"
                                                        >
                                                            <path d="m5 12 4 4L19 6" />
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="border-t border-[var(--app-border)] px-2.5 py-2.5">
                                                <p className="truncate text-[10px] font-black text-[var(--app-text)]">
                                                    {String(
                                                        template.id
                                                    ).padStart(
                                                        2,
                                                        "0"
                                                    )}{" "}
                                                    {
                                                        template.name
                                                    }
                                                </p>

                                                <p className="mt-0.5 truncate text-[9px] text-slate-400">
                                                    {
                                                        template.category
                                                    }
                                                </p>
                                            </div>
                                        </button>
                                    );
                                }
                            )}
                        </div>

                        {filteredTemplates.length ===
                            0 && (
                            <div className="rounded-xl border border-dashed border-[var(--app-border)] px-4 py-10 text-center">
                                <p className="text-xs font-bold text-[var(--app-text-secondary)]">
                                    Template tidak ditemukan
                                </p>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch(
                                            ""
                                        );
                                        setCategory(
                                            "All"
                                        );
                                    }}
                                    className="mt-2 text-[10px] font-bold text-[var(--app-accent)]"
                                >
                                    Reset pencarian
                                </button>
                            </div>
                        )}
                    </div>
                </aside>

                {/* =================================================
                    CENTER - LIVE PREVIEW
                ================================================= */}

                <main className="flex min-h-[250px] min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] lg:min-h-[250px]">
                    <div className="flex shrink-0 items-center justify-between border-b border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-3">
                        <div className="min-w-0">
                            <p className="text-xs font-black text-[var(--app-text)]">
                                Live Preview
                            </p>

                            <p className="truncate text-[10px] text-slate-400">
                                {selectedTemplate.name}
                                {" · "}
                                {
                                    selectedTemplate.description
                                }
                            </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() =>
                                    setZoom(
                                        (value) =>
                                            Math.max(
                                                50,
                                                value -
                                                    10
                                            )
                                    )
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                            >
                                −
                            </button>

                            <button
                                type="button"
                                onClick={() =>
                                    setZoom(100)
                                }
                                className="h-8 min-w-[52px] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-2 text-[10px] font-black text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                            >
                                {zoom}%
                            </button>

                            <button
                                type="button"
                                onClick={() =>
                                    setZoom(
                                        (value) =>
                                            Math.min(
                                                150,
                                                value +
                                                    10
                                            )
                                    )
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                            >
                                +
                            </button>

                            <button
                                type="button"
                                onClick={() =>
                                    setZoom(65)
                                }
                                className="ml-1 h-8 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-3 text-[10px] font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                            >
                                Fit
                            </button>
                        </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-auto bg-[#F4F5F7]">
    <div className="flex min-h-full items-start justify-center p-6">
        <div
            className="shrink-0 origin-top"
            style={{
                width: "794px",
                zoom: zoom / 100,
            }}
        >
            <div className="invoice-template-preview overflow-hidden rounded-lg border border-[var(--app-border)] bg-white shadow-[0_18px_50px_rgba(15,23,42,0.12)]">
                <Preview
                    template={selectedTemplate}
                    config={config}
                    items={form.items}
                    subtotal={form.subtotal}
                    discount={form.discount}
                    tax={form.tax}
                    total={form.total}
                />
            </div>
        </div>
    </div>
</div>
                </main>

                {/* =================================================
                    RIGHT - CUSTOMIZER
                ================================================= */}
<aside className="flex min-h-[250px] min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]">
                
                    <div className="shrink-0 border-b border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black text-[var(--app-text)]">
                                    Customize
                                </p>

                                <p className="mt-0.5 text-[10px] text-slate-400">
                                    Sesuaikan tampilan invoice
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={resetConfig}
                                className="rounded-lg px-2 py-1.5 text-[10px] font-bold text-slate-400 hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text)]"
                            >
                                Reset
                            </button>
                        </div>

                        <div className="mt-3 grid grid-cols-5 gap-1">
                            {[
                                [
                                    "branding",
                                    "Brand",
                                ],
                                ["content", "Isi"],
                                [
                                    "layout",
                                    "Layout",
                                ],
                                [
                                    "colors",
                                    "Warna",
                                ],
                                [
                                    "elements",
                                    "Elemen",
                                ],
                            ].map(
                                ([
                                    value,
                                    label,
                                ]) => (
                                    <button
                                        key={
                                            value
                                        }
                                        type="button"
                                        onClick={() =>
                                            setEditTab(
                                                value
                                            )
                                        }
                                        className={cn(
                                            "rounded-lg px-1 py-2 text-[9px] font-bold transition",
                                            editTab ===
                                                value
                                                ? "bg-[var(--app-accent)] text-white"
                                                : "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                                        )}
                                    >
                                        {label}
                                    </button>
                                )
                            )}
                        </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto p-4">
                        {/* =================================================
                            BRANDING
                        ================================================= */}

                        {editTab ===
                            "branding" && (
                            <div className="space-y-4">
                                <UploadImage
                                    label="Logo"
                                    value={
                                        config.logo_url
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "logo_url",
                                            value
                                        )
                                    }
                                />

                                <Toggle
                                    label="Tampilkan logo"
                                    checked={
                                        config.show_logo
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_logo",
                                            value
                                        )
                                    }
                                />

                                <div className="border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Informasi Bisnis
                                    </p>

                                    <div className="space-y-3">
                                        <InputField
                                            label="Nama bisnis"
                                            value={
                                                config.business_name
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "business_name",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Alamat"
                                            value={
                                                config.business_address
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "business_address",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Telepon"
                                            value={
                                                config.business_phone
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "business_phone",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Email"
                                            value={
                                                config.business_email
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "business_email",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Website"
                                            value={
                                                config.business_website
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "business_website",
                                                    value
                                                )
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Tanda Tangan
                                    </p>

                                    <UploadImage
                                        label="Signature / TTD"
                                        value={
                                            config.signature_url
                                        }
                                        onChange={(
                                            value
                                        ) =>
                                            updateConfig(
                                                "signature_url",
                                                value
                                            )
                                        }
                                    />

                                    <div className="mt-3 space-y-3">
                                        <Toggle
                                            label="Tampilkan TTD"
                                            checked={
                                                config.show_signature
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "show_signature",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Nama"
                                            value={
                                                config.signature_name
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "signature_name",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Jabatan"
                                            value={
                                                config.signature_position
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "signature_position",
                                                    value
                                                )
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* =================================================
                            CONTENT
                        ================================================= */}

                        {editTab ===
                            "content" && (
                            <div className="space-y-4">
                                <div>
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Konten Invoice
                                    </p>

                                    <div className="space-y-3">
                                        <InputField
                                            label="Judul invoice"
                                            value={
                                                config.invoice_title
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "invoice_title",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Subtitle"
                                            value={
                                                config.invoice_subtitle
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "invoice_subtitle",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Customer"
                                            value={
                                                config.customer_name
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "customer_name",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Alamat customer"
                                            value={
                                                config.customer_address
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "customer_address",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Email customer"
                                            value={
                                                config.customer_email
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "customer_email",
                                                    value
                                                )
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Bagian Invoice
                                    </p>

                                    <div className="space-y-2">
                                        <Toggle
                                            label="Customer"
                                            checked={
                                                config.show_customer
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "show_customer",
                                                    value
                                                )
                                            }
                                        />

                                        <Toggle
                                            label="Items"
                                            checked={
                                                config.show_items
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "show_items",
                                                    value
                                                )
                                            }
                                        />

                                        <Toggle
                                            label="Total"
                                            checked={
                                                config.show_totals
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "show_totals",
                                                    value
                                                )
                                            }
                                        />

                                        <Toggle
                                            label="Catatan"
                                            checked={
                                                config.show_notes
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "show_notes",
                                                    value
                                                )
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* =================================================
                            LAYOUT
                        ================================================= */}

                        {editTab ===
                            "layout" && (
                            <div className="space-y-5">
                                <div>
                                    <p className="mb-2 text-xs font-black text-[var(--app-text)]">
                                        Posisi Header
                                    </p>

                                    <div className="grid grid-cols-3 gap-1.5">
                                        {[
                                            [
                                                "left",
                                                "Kiri",
                                            ],
                                            [
                                                "center",
                                                "Tengah",
                                            ],
                                            [
                                                "right",
                                                "Kanan",
                                            ],
                                        ].map(
                                            ([
                                                value,
                                                label,
                                            ]) => (
                                                <button
                                                    key={
                                                        value
                                                    }
                                                    type="button"
                                                    onClick={() =>
                                                        updateConfig(
                                                            "header_align",
                                                            value
                                                        )
                                                    }
                                                    className={cn(
                                                        "rounded-xl border px-2 py-2.5 text-[10px] font-bold",
                                                        config.header_align ===
                                                            value
                                                            ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                                                            : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)]"
                                                    )}
                                                >
                                                    {
                                                        label
                                                    }
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-2 text-xs font-black text-[var(--app-text)]">
                                        Kepadatan
                                    </p>

                                    <div className="grid grid-cols-3 gap-1.5">
                                        {[
                                            [
                                                "compact",
                                                "Compact",
                                            ],
                                            [
                                                "comfortable",
                                                "Normal",
                                            ],
                                            [
                                                "spacious",
                                                "Spacious",
                                            ],
                                        ].map(
                                            ([
                                                value,
                                                label,
                                            ]) => (
                                                <button
                                                    key={
                                                        value
                                                    }
                                                    type="button"
                                                    onClick={() =>
                                                        updateConfig(
                                                            "density",
                                                            value
                                                        )
                                                    }
                                                    className={cn(
                                                        "rounded-xl border px-2 py-2.5 text-[10px] font-bold",
                                                        config.density ===
                                                            value
                                                            ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                                                            : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)]"
                                                    )}
                                                >
                                                    {
                                                        label
                                                    }
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-2 text-xs font-black text-[var(--app-text)]">
                                        Bentuk Sudut
                                    </p>

                                    <div className="grid grid-cols-3 gap-1.5">
                                        {[
                                            [
                                                "small",
                                                "Small",
                                            ],
                                            [
                                                "medium",
                                                "Medium",
                                            ],
                                            [
                                                "large",
                                                "Large",
                                            ],
                                        ].map(
                                            ([
                                                value,
                                                label,
                                            ]) => (
                                                <button
                                                    key={
                                                        value
                                                    }
                                                    type="button"
                                                    onClick={() =>
                                                        updateConfig(
                                                            "border_radius",
                                                            value
                                                        )
                                                    }
                                                    className={cn(
                                                        "rounded-xl border px-2 py-2.5 text-[10px] font-bold",
                                                        config.border_radius ===
                                                            value
                                                            ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                                                            : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)]"
                                                    )}
                                                >
                                                    {
                                                        label
                                                    }
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* =================================================
                            COLORS
                        ================================================= */}

                        {editTab ===
                            "colors" && (
                            <div className="space-y-3">
                                <p className="mb-1 text-xs font-black text-[var(--app-text)]">
                                    Warna Invoice
                                </p>

                                <ColorInput
                                    label="Header"
                                    value={
                                        config.header_color
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "header_color",
                                            value
                                        )
                                    }
                                />

                                <ColorInput
                                    label="Accent"
                                    value={
                                        config.accent_color
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "accent_color",
                                            value
                                        )
                                    }
                                />

                                <ColorInput
                                    label="Text"
                                    value={
                                        config.text_color
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "text_color",
                                            value
                                        )
                                    }
                                />

                                <ColorInput
                                    label="Table"
                                    value={
                                        config.table_color
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "table_color",
                                            value
                                        )
                                    }
                                />

                                <div className="border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Palet Cepat
                                    </p>

                                    <div className="grid grid-cols-6 gap-2">
                                        {[
                                            "#17335E",
                                            "#0F766E",
                                            "#9F365A",
                                            "#7C2D12",
                                            "#4338CA",
                                            "#365314",
                                            "#111827",
                                            "#334155",
                                            "#0F3D5E",
                                            "#634832",
                                            "#7C3AED",
                                            "#BE123C",
                                        ].map(
                                            (color) => (
                                                <button
                                                    key={
                                                        color
                                                    }
                                                    type="button"
                                                    onClick={() => {
                                                        updateConfig(
                                                            "header_color",
                                                            color
                                                        );

                                                        updateConfig(
                                                            "text_color",
                                                            color
                                                        );
                                                    }}
                                                    className="h-7 rounded-lg border border-white shadow-sm ring-1 ring-slate-200 transition hover:scale-105"
                                                    style={{
                                                        backgroundColor:
                                                            color,
                                                    }}
                                                    title={
                                                        color
                                                    }
                                                />
                                            )
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* =================================================
                            ELEMENTS
                        ================================================= */}

                        {editTab ===
                            "elements" && (
                            <div className="space-y-2">
                                <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                    Elemen Invoice
                                </p>

                                <Toggle
                                    label="Logo"
                                    checked={
                                        config.show_logo
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_logo",
                                            value
                                        )
                                    }
                                />

                                <Toggle
                                    label="Customer"
                                    checked={
                                        config.show_customer
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_customer",
                                            value
                                        )
                                    }
                                />

                                <Toggle
                                    label="Items"
                                    checked={
                                        config.show_items
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_items",
                                            value
                                        )
                                    }
                                />

                                <Toggle
                                    label="Total"
                                    checked={
                                        config.show_totals
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_totals",
                                            value
                                        )
                                    }
                                />

                                <Toggle
                                    label="Catatan"
                                    checked={
                                        config.show_notes
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_notes",
                                            value
                                        )
                                    }
                                />

                                <Toggle
                                    label="Tanda tangan"
                                    checked={
                                        config.show_signature
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_signature",
                                            value
                                        )
                                    }
                                />

                                <Toggle
                                    label="Footer"
                                    checked={
                                        config.show_footer
                                    }
                                    onChange={(
                                        value
                                    ) =>
                                        updateConfig(
                                            "show_footer",
                                            value
                                        )
                                    }
                                />

                                <div className="mt-5 border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Style Tabel
                                    </p>

                                    <div className="grid grid-cols-3 gap-1.5">
                                        {[
                                            [
                                                "striped",
                                                "Striped",
                                            ],
                                            [
                                                "bordered",
                                                "Border",
                                            ],
                                            [
                                                "clean",
                                                "Clean",
                                            ],
                                        ].map(
                                            ([
                                                value,
                                                label,
                                            ]) => (
                                                <button
                                                    key={
                                                        value
                                                    }
                                                    type="button"
                                                    onClick={() =>
                                                        updateConfig(
                                                            "table_style",
                                                            value
                                                        )
                                                    }
                                                    className={cn(
                                                        "rounded-xl border px-2 py-2.5 text-[10px] font-bold",
                                                        config.table_style ===
                                                            value
                                                            ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                                                            : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)]"
                                                    )}
                                                >
                                                    {
                                                        label
                                                    }
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="mt-5 border-t border-[var(--app-border)] pt-4">
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Footer
                                    </p>

                                    <div className="space-y-3">
                                        <InputField
                                            label="Judul footer"
                                            value={
                                                config.footer_title
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "footer_title",
                                                    value
                                                )
                                            }
                                        />

                                        <InputField
                                            label="Isi footer"
                                            value={
                                                config.footer_text
                                            }
                                            onChange={(
                                                value
                                            ) =>
                                                updateConfig(
                                                    "footer_text",
                                                    value
                                                )
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </aside>
            </div>
        </div>
        </>
    );
}