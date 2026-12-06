import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { calculateInvoiceTaxes } from "../../utils/invoiceTaxCalculation";
import UpgradeModal from "../UpgradeModal";

/* =========================================================
   TEMPLATE DATA
========================================================= */

export const TEMPLATES = [
    { id: 1, name: "Aurora", category: "Modern", type: "aurora", description: "Diagonal navy header", primary: "#17335E", accent: "#DCEBFA" },
    { id: 2, name: "Skyline", category: "Modern", type: "skyline", description: "Clean top banner", primary: "#16324F", accent: "#E8F1FB" },
    { id: 3, name: "Minimalist", category: "Minimal", type: "minimalist", description: "White space editorial", primary: "#1F2937", accent: "#F1F5F9" },
    { id: 4, name: "Corporate", category: "Corporate", type: "corporate", description: "Professional sidebar", primary: "#17335E", accent: "#EAF1FB" },
    { id: 5, name: "Blossom", category: "Creative", type: "blossom", description: "Soft rounded layout", primary: "#9F365A", accent: "#FCEAF0" },
    { id: 6, name: "Elegant", category: "Creative", type: "elegant", description: "Refined serif style", primary: "#49392F", accent: "#F3EADF" },
    { id: 7, name: "Modern Pro", category: "Modern", type: "modern-pro", description: "Structured business card", primary: "#124E5B", accent: "#DDF3F1" },
    { id: 8, name: "Gradient", category: "Creative", type: "gradient", description: "Contemporary gradient", primary: "#4338CA", accent: "#EDE9FE" },
    { id: 9, name: "Classic", category: "Classic", type: "classic", description: "Traditional invoice", primary: "#26364D", accent: "#EEF1F4" },
    { id: 10, name: "Premium", category: "Corporate", type: "premium", description: "Premium dark header", primary: "#111827", accent: "#F0E7D8" },
    { id: 11, name: "Bold", category: "Creative", type: "bold", description: "Strong typography", primary: "#18181B", accent: "#FEE2E2" },
    { id: 12, name: "Simple", category: "Minimal", type: "simple", description: "Compact clean invoice", primary: "#334155", accent: "#F1F5F9" },
    { id: 13, name: "Business", category: "Corporate", type: "business", description: "Business information grid", primary: "#164E63", accent: "#E0F2FE" },
    { id: 14, name: "Artistic", category: "Creative", type: "artistic", description: "Asymmetric creative", primary: "#312E81", accent: "#FEF3C7" },
    { id: 15, name: "Dark Mode", category: "Modern", type: "dark", description: "Dark modern invoice", primary: "#0F172A", accent: "#1E293B" },
    { id: 16, name: "Colorful", category: "Creative", type: "colorful", description: "Color block composition", primary: "#1D4ED8", accent: "#FEF3C7" },
    { id: 17, name: "Editorial", category: "Classic", type: "editorial", description: "Magazine inspired", primary: "#292524", accent: "#F5F5F4" },
    { id: 18, name: "Luxury", category: "Corporate", type: "luxury", description: "Black luxury paper", primary: "#18181B", accent: "#27272A" },
    { id: 19, name: "Modernist", category: "Modern", type: "modernist", description: "Modular grid design", primary: "#172554", accent: "#DBEAFE" },
    { id: 20, name: "Geometric", category: "Creative", type: "geometric", description: "Sharp geometric blocks", primary: "#0F766E", accent: "#CCFBF1" },
    { id: 21, name: "Organic", category: "Creative", type: "organic", description: "Soft natural shapes", primary: "#365314", accent: "#ECFCCB" },
    { id: 22, name: "Abstract", category: "Creative", type: "abstract", description: "Layered visual cards", primary: "#3730A3", accent: "#E0E7FF" },
    { id: 23, name: "Vintage", category: "Classic", type: "vintage", description: "Paper frame classic", primary: "#634832", accent: "#EFE2CF" },
    { id: 24, name: "Tech", category: "Modern", type: "tech", description: "Technology dashboard", primary: "#0F172A", accent: "#083344" },
    { id: 25, name: "Neon", category: "Creative", type: "neon", description: "Futuristic contrast", primary: "#18181B", accent: "#581C87" },
    { id: 26, name: "Clean", category: "Minimal", type: "clean", description: "Balanced professional", primary: "#0F3D5E", accent: "#E2E8F0" },
    { id: 27, name: "Template X", category: "Classic", type: "template-x", description: "Split boxed layout", primary: "#365314", accent: "#ECFCCB" },
    { id: 28, name: "Wave", category: "Modern", type: "wave", description: "Curved modern header", primary: "#172554", accent: "#DBEAFE" },
    { id: 29, name: "Magazine", category: "Creative", type: "magazine", description: "Editorial split layout", primary: "#7C2D12", accent: "#FFEDD5" },
    { id: 30, name: "Elite", category: "Corporate", type: "elite", description: "Executive invoice", primary: "#172033", accent: "#EEE8DA" },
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

export function findTemplate(idOrTypeOrName) {
    if (!idOrTypeOrName && idOrTypeOrName !== 0) return TEMPLATES[0];
    const num = Number(idOrTypeOrName);
    if (!Number.isNaN(num) && num > 0) {
        const found = TEMPLATES.find((t) => t.id === num);
        if (found) return found;
    }
    const str = String(idOrTypeOrName).trim().toLowerCase();
    const byType = TEMPLATES.find((t) => t.type.toLowerCase() === str);
    if (byType) return byType;
    const byName = TEMPLATES.find((t) => t.name.toLowerCase() === str);
    if (byName) return byName;
    return TEMPLATES[0];
}

export function resolveSignatureUrl(url, fallback = "") {
    if (!url || typeof url !== "string") return fallback || "";
    const trimmed = url.trim();
    if (!trimmed) return fallback || "";
    if (trimmed.startsWith("blob:")) {
        return fallback || "";
    }
    if (/^[a-f0-9-]{36}\.(png|jpe?g)$/i.test(trimmed)) {
        return fallback || "";
    }
    return trimmed;
}

export function resolveLogoUrl(url, fallback = "") {
    if (!url || typeof url !== "string") return fallback || "";
    const trimmed = url.trim();
    if (!trimmed) return fallback || "";
    if (trimmed.startsWith("blob:")) {
        return fallback || "";
    }
    if (/^[a-f0-9-]{36}\.(png|jpe?g)$/i.test(trimmed)) {
        return fallback || "";
    }
    return trimmed;
}

export function buildTemplateConfig(template, customConfig = {}, companyProfile = {}) {
    const t = template || TEMPLATES[0];
    const base = {
        ...DEFAULT_CONFIG,
        template_id: t.id,
        template_name: t.name,
        template_category: t.category,
        template_type: t.type,
        header_color: t.primary,
        accent_color: t.accent,
        text_color: t.primary,
        table_color: t.accent,
    };

    const isDefaultOrEmpty = (val, def) => !val || val === def;

    const companyBizName = companyProfile?.business_name || companyProfile?.company_name || "";
    const business_name = (!isDefaultOrEmpty(customConfig?.business_name, DEFAULT_CONFIG.business_name))
        ? customConfig.business_name
        : (companyBizName || DEFAULT_CONFIG.business_name);

    const business_address = (!isDefaultOrEmpty(customConfig?.business_address, DEFAULT_CONFIG.business_address))
        ? customConfig.business_address
        : (companyProfile?.address || DEFAULT_CONFIG.business_address);

    const business_phone = (!isDefaultOrEmpty(customConfig?.business_phone, DEFAULT_CONFIG.business_phone))
        ? customConfig.business_phone
        : (companyProfile?.phone || DEFAULT_CONFIG.business_phone);

    const business_email = (!isDefaultOrEmpty(customConfig?.business_email, DEFAULT_CONFIG.business_email))
        ? customConfig.business_email
        : (companyProfile?.email || DEFAULT_CONFIG.business_email);

    const business_website = (!isDefaultOrEmpty(customConfig?.business_website, DEFAULT_CONFIG.business_website))
        ? customConfig.business_website
        : (companyProfile?.website || DEFAULT_CONFIG.business_website);

    const companyLogo = companyProfile?.logo_url || companyProfile?.logo || "";
    const logo_url = resolveLogoUrl(
        customConfig?.logo_url,
        resolveLogoUrl(companyLogo, DEFAULT_CONFIG.logo_url)
    );

    const companySig = companyProfile?.signature_url || companyProfile?.signature || "";
    const signature_url = resolveSignatureUrl(
        customConfig?.signature_url,
        resolveSignatureUrl(companySig, DEFAULT_CONFIG.signature_url)
    );

    const signature_name = (!isDefaultOrEmpty(customConfig?.signature_name, DEFAULT_CONFIG.signature_name))
        ? customConfig.signature_name
        : (companyProfile?.signature_name || companyProfile?.bank_account_name || DEFAULT_CONFIG.signature_name);

    const signature_position = (!isDefaultOrEmpty(customConfig?.signature_position, DEFAULT_CONFIG.signature_position))
        ? customConfig.signature_position
        : (companyProfile?.signature_position || DEFAULT_CONFIG.signature_position);

    const footer_text = (!isDefaultOrEmpty(customConfig?.footer_text, DEFAULT_CONFIG.footer_text))
        ? customConfig.footer_text
        : (companyProfile?.invoice_footer || DEFAULT_CONFIG.footer_text);

    const bank_name =
    customConfig?.bank_name ||
    companyProfile?.bank_name ||
    "";

    const bank_account_name =
        customConfig?.bank_account_name ||
        companyProfile?.bank_account_name ||
        "";

    const bank_account_number =
        customConfig?.bank_account_number ||
        companyProfile?.bank_account_number ||
        "";

    return {
        ...base,
        ...(customConfig || {}),
        template_id: t.id,
        template_name: t.name,
        template_category: t.category,
        template_type: t.type,
        business_name,
        business_address,
        business_phone,
        business_email,
        business_website,

        bank_name,
        bank_account_name,
        bank_account_number,

        logo_url,
        signature_url,
        signature_name,
        signature_position,
        footer_text,
    };
}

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

function getAssetsKey(userId) {
    return userId ? `${TEMPLATE_ASSETS_STORAGE_KEY}-${userId}` : TEMPLATE_ASSETS_STORAGE_KEY;
}

function readSavedTemplateAssets(userId) {
    if (typeof window === "undefined") return {};
    try {
        const raw = window.localStorage.getItem(getAssetsKey(userId));
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

function saveTemplateAssets(userId, assets) {
    if (typeof window === "undefined") return false;
    try {
        window.localStorage.setItem(
            getAssetsKey(userId),
            JSON.stringify(assets || {})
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

function InputField({ label, value, onChange, placeholder = "" }) {
    return (
        <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                {label}
            </label>

            <input
                type="text"
                value={value ?? ""}
                onChange={(event) => onChange(event.target.value)}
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
                    onChange={(event) => onChange(event.target.value)}
                    className="h-7 w-8 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                />

                <span className="w-[60px] text-right text-[9px] font-semibold uppercase text-slate-400">
                    {value}
                </span>
            </div>
        </div>
    );
}

function UploadImage({ label, value, onChange }) {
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
                                    onClick={() => inputRef.current?.click()}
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
                        onClick={() => inputRef.current?.click()}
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
   PREVIEW ELEMENTS  (GANTI dari sini ...)
   ---------------------------------------------------------
   Ganti SEMUA kode di file asli mulai dari komentar
   "PREVIEW ELEMENTS" sampai akhir fungsi InvoiceTemplatePreview
   (tepat sebelum komentar "MAIN TEMPLATE STEP") dengan isi file ini.
   TEMPLATES, CATEGORIES, DEFAULT_CONFIG, cn, formatCurrency,
   dan TemplateStep tidak berubah.
========================================================= */

/* ---------- Helper warna: otomatis cari warna teks yang terbaca ---------- */

function hexToRgb(hex) {
    let h = String(hex || "").replace("#", "").trim();
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0];
    return [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16),
    ];
}

function mixHex(a, b, t) {
    const A = hexToRgb(a);
    const B = hexToRgb(b);
    return (
        "#" +
        A.map((v, i) =>
            Math.round(v + (B[i] - v) * t)
                .toString(16)
                .padStart(2, "0")
        ).join("")
    );
}

function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
    const l1 = luminance(a);
    const l2 = luminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function readableOn(bg, light = "#FFFFFF", dark = "#0F172A") {
    return contrast(bg, light) >= contrast(bg, dark) ? light : dark;
}

function inkOn(bg) {
    return readableOn(bg, "#FFFFFF", "#1E293B");
}

// Pakai `color` kalau cukup kontras terhadap `bg`, kalau tidak pakai fallback.
function ensureContrast(color, bg, fallback) {
    return contrast(color, bg) >= 3 ? color : fallback || readableOn(bg);
}

// Palet teks sesuai warna permukaan tempat teks berada.
function surfaceTone(bg) {
    if (readableOn(bg) === "#FFFFFF") {
        return {
            dark: true,
            ink: "#FFFFFF",
            sub: "rgba(255,255,255,.88)",
            mute: "rgba(255,255,255,.72)",
            line: "rgba(255,255,255,.16)",
            soft: "rgba(255,255,255,.05)",
        };
    }
    return {
        dark: false,
        ink: "#0F172A",
        sub: "#334155",
        mute: "#64748B",
        line: "#E2E8F0",
        soft: "#F8FAFC",
    };
}

function computeTotals(config, items = []) {
    const has = (v) => v !== undefined && v !== null;

    const subtotal = has(config?.subtotal)
        ? Number(config.subtotal)
        : items.reduce(
              (sum, item) =>
                  sum +
                  Number(item.quantity || 0) *
                      Number(item.unit_price ?? item.price ?? 0),
              0
          );

    const discount = has(config?.discount) ? Number(config.discount) : 0;
    const tax = has(config?.tax) ? Number(config.tax) : 0;
    const total = has(config?.total)
        ? Number(config.total)
        : Math.max(0, subtotal - discount + tax);

    return { subtotal, discount, tax, total };
}

function compactCurrency(value) {
    try {
        return (
            "Rp " +
            new Intl.NumberFormat("id-ID", {
                notation: "compact",
                maximumFractionDigits: 1,
            }).format(value)
        );
    } catch {
        return formatCurrency(value);
    }
}

const SAMPLE_ITEMS = [
    { name: "Jasa desain website", quantity: 1, price: 1500000 },
    { name: "Hosting & domain 1 tahun", quantity: 1, price: 350000 },
    { name: "Perawatan bulanan", quantity: 3, price: 250000 },
];

const DARK_TYPES = ["dark", "premium", "luxury", "tech", "neon"];

const DARK_PAGE = {
    dark: "#0B1220",
    premium: "#0E1117",
    luxury: "#09090B",
    tech: "#020617",
    neon: "#09090B",
};

const SERIF = "Georgia, 'Times New Roman', serif";

// Margin negatif agar blok header memenuhi lebar kanvas (mengikuti padding kanvas).
const BLEED = {
    marginLeft: "calc(var(--pad) * -1)",
    marginRight: "calc(var(--pad) * -1)",
    marginTop: "calc(var(--pad) * -1)",
};

/* ---------- Kanvas invoice (terisolasi dari mode gelap/terang aplikasi) ---------- */

const INVOICE_CANVAS_STYLE = `
.invoice-template-canvas {
    color-scheme: light;
    isolation: isolate;
    forced-color-adjust: none;
    background-color: var(--invoice-canvas-background, #FFFFFF) !important;
    color: var(--invoice-canvas-foreground, #0F172A) !important;
    opacity: 1 !important;
    filter: none !important;
    mix-blend-mode: normal !important;
}
.invoice-template-canvas,
.invoice-template-canvas * { box-sizing: border-box; }
.invoice-template-canvas p,
.invoice-template-canvas h1 { margin: 0; }
.invoice-template-canvas img { filter: none !important; opacity: 1 !important; }
`;

function Canvas({ children, page, dark, density, font, style }) {
    const pad = density === "compact" ? 24 : density === "spacious" ? 44 : 32;

    return (
        <div
            className="invoice-template-canvas"
            style={{
                "--pad": `${pad}px`,
                "--invoice-canvas-background": page,
                "--invoice-canvas-foreground": dark ? "#F8FAFC" : "#0F172A",
                position: "relative",
                overflow: "hidden",
                isolation: "isolate",
                width: "100%",
                minHeight: 720,
                padding: pad,
                backgroundColor: page,
                color: dark ? "#F8FAFC" : "#0F172A",
                colorScheme: "light",
                fontFamily:
                    font ||
                    "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                ...style,
            }}
        >
            <style>{INVOICE_CANVAS_STYLE}</style>
            {children}
        </div>
    );
}

function Band({ bg, radius = 0, bleed = false, style, children }) {
    return (
        <div
            style={{
                position: "relative",
                overflow: "hidden",
                backgroundColor: bg,
                color: surfaceTone(bg).ink,
                borderRadius: radius,
                padding: bleed ? "28px var(--pad)" : 26,
                ...(bleed ? BLEED : null),
                ...style,
            }}
        >
            {children}
        </div>
    );
}

/* ---------- Elemen kecil ---------- */

function Logo({ config, surface, size = 42 }) {
    if (!config.show_logo) return null;

    const tone = surfaceTone(surface);
    const box = {
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: 12,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    };

    if (config.logo_url) {
        return (
            <div style={{ ...box, backgroundColor: "#FFFFFF", padding: 3 }}>
                <img
                    src={config.logo_url}
                    alt="Logo"
                    crossOrigin="anonymous"
                    style={{
                        maxWidth: "100%",
                        maxHeight: "100%",
                        objectFit: "contain",
                    }}
                />
            </div>
        );
    }

    return (
        <div
            style={{
                ...box,
                fontSize: 11,
                fontWeight: 900,
                backgroundColor: tone.dark
                    ? "rgba(255,255,255,.16)"
                    : config.accent_color,
                color: tone.dark
                    ? "#FFFFFF"
                    : ensureContrast(
                          config.header_color,
                          config.accent_color,
                          inkOn(config.accent_color)
                      ),
            }}
        >
            IP
        </div>
    );
}

// show: "all" | "name" | "contact"
function Business({ config, tone, align = "left", show = "all" }) {
    const centered = align === "center";
    const contact = [config.business_phone, config.business_email]
        .filter(Boolean)
        .join(" · ");
    const small = {
        fontSize: 9,
        lineHeight: 1.5,
        color: tone.mute,
        overflowWrap: "anywhere",
    };

    return (
        <div style={{ minWidth: 0, textAlign: align }}>
            {show !== "contact" && (
                <p
                    style={{
                        fontSize: 14,
                        fontWeight: 800,
                        lineHeight: 1.2,
                        color: tone.ink,
                        overflowWrap: "anywhere",
                    }}
                >
                    {config.business_name}
                </p>
            )}

            {show !== "name" && (
                <>
                    <p
                        style={{
                            ...small,
                            marginTop: show === "contact" ? 0 : 4,
                            maxWidth: 250,
                            marginLeft: centered ? "auto" : undefined,
                            marginRight: centered ? "auto" : undefined,
                        }}
                    >
                        {config.business_address}
                    </p>
                    <p style={small}>{contact}</p>
                </>
            )}
        </div>
    );
}

function TitleBlock({
    config,
    tone,
    color,
    size = 30,
    weight = 900,
    align = "right",
    subtitle,
    subColor,
}) {
    const sub = subtitle ?? config.invoice_subtitle;

    return (
        <div
            style={{
                flexShrink: 0,
                maxWidth: "55%",
                minWidth: 0,
                textAlign: align,
            }}
        >
            {sub ? (
                <p
                    style={{
                        fontSize: 8,
                        fontWeight: 700,
                        letterSpacing: ".22em",
                        textTransform: "uppercase",
                        color: subColor || tone.mute,
                    }}
                >
                    {sub}
                </p>
            ) : null}

            <h1
                style={{
                    marginTop: 4,
                    fontSize: size,
                    fontWeight: weight,
                    lineHeight: 1.05,
                    color: color || tone.ink,
                    overflowWrap: "anywhere",
                }}
            >
                {config.invoice_title}
            </h1>

            {config.invoice_number ? (
                <p
                    style={{
                        marginTop: 6,
                        fontSize: 9,
                        fontWeight: 600,
                        color: tone.mute,
                    }}
                >
                    {config.invoice_number}
                </p>
            ) : null}
        </div>
    );
}

// Header standar: logo + bisnis di satu sisi, judul di sisi lain.
// Mengikuti pengaturan "Posisi Header" (kiri / tengah / kanan).
function StandardHeader({ config, surface, titleColor, subtitle, size = 30 }) {
    const tone = surfaceTone(surface);
    const center = config.header_align === "center";
    const reverse = config.header_align === "right";

    return (
        <div
            style={{
                display: "flex",
                flexDirection: center ? "column" : reverse ? "row-reverse" : "row",
                alignItems: center ? "center" : "flex-start",
                justifyContent: "space-between",
                gap: center ? 16 : 24,
                textAlign: center ? "center" : undefined,
            }}
        >
            <div
                style={{
                    display: "flex",
                    gap: 12,
                    minWidth: 0,
                    flexDirection: center ? "column" : "row",
                    alignItems: center ? "center" : "flex-start",
                    flex: center ? undefined : "1 1 0",
                }}
            >
                <Logo config={config} surface={surface} />
                <Business
                    config={config}
                    tone={tone}
                    align={center ? "center" : "left"}
                />
            </div>

            <TitleBlock
                config={config}
                tone={tone}
                color={titleColor}
                size={size}
                subtitle={subtitle}
                align={center ? "center" : reverse ? "left" : "right"}
            />
        </div>
    );
}

function Customer({ config, tone, customer = null }) {
    if (!config.show_customer) return null;

    return (
        <div style={{ minWidth: 0 }}>
            <p
                style={{
                    fontSize: 8,
                    fontWeight: 700,
                    letterSpacing: ".16em",
                    textTransform: "uppercase",
                    color: tone.mute,
                }}
            >
                Bill To
            </p>

            <p
                style={{
                    marginTop: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    color: tone.ink,
                    overflowWrap: "anywhere",
                }}
            >
                {customer?.company_name || customer?.name || config.customer_name}
            </p>

            <p
                style={{
                    marginTop: 4,
                    fontSize: 9,
                    lineHeight: 1.5,
                    color: tone.mute,
                    overflowWrap: "anywhere",
                }}
            >
                {customer?.address || config.customer_address}
                <br />
                {customer?.email || config.customer_email}
            </p>
        </div>
    );
}

function formatInvoiceDate(value) {
    if (!value) return "";

    const [year, month, day] = String(value)
        .slice(0, 10)
        .split("-")
        .map(Number);

    if (!year || !month || !day) return "";

    const date = new Date(year, month - 1, day);

    return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(date);
}

function Meta({ config, tone, align = "right" }) {
    return (
        <div style={{ textAlign: align }}>
            <p
                style={{
                    fontSize: 8,
                    fontWeight: 700,
                    letterSpacing: ".16em",
                    textTransform: "uppercase",
                    color: tone.mute,
                }}
            >
                Invoice Number
            </p>

            <p
                style={{
                    marginTop: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    color: tone.ink,
                }}
            >
                {config.invoice_number}
            </p>

            <p style={{ marginTop: 4, fontSize: 9, color: tone.mute }}>
                {formatInvoiceDate(config.issue_date)}
            </p>
        </div>
    );
}

function Items({ config, items = [], tone }) {
    if (!config.show_items) return null;

    const bordered = config.table_style === "bordered";
    const clean = config.table_style === "clean";
    const striped = config.table_style === "striped";

    const cols = "minmax(0,1fr) 52px 104px";
    const headBg = clean ? "transparent" : config.table_color;
    const headInk = clean ? tone.mute : inkOn(config.table_color);
    const head = {
        fontSize: 8,
        fontWeight: 700,
        letterSpacing: ".08em",
        textTransform: "uppercase",
        color: headInk,
    };

    return (
        <div
            style={{
                marginTop: 24,
                overflow: "hidden",
                border: bordered ? `1px solid ${tone.line}` : undefined,
                borderRadius: bordered ? 8 : undefined,
            }}
        >
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: cols,
                    gap: 12,
                    padding: "9px 12px",
                    backgroundColor: headBg,
                    borderBottom: clean ? `1px solid ${tone.line}` : undefined,
                }}
            >
                <span style={head}>Description</span>
                <span style={{ ...head, textAlign: "right" }}>Qty</span>
                <span style={{ ...head, textAlign: "right" }}>Amount</span>
            </div>

            {items.map((item, index) => {
                const qty = Number(item.quantity || 0);
                const price = Number(item.unit_price ?? item.price ?? 0);
                const itemImg = item.image_full_url || item.local_image || item.image_url || item.image || item.photo || item.product?.image_full_url || item.product?.image_url || null;

                return (
                    <div
                        key={item.id ?? index}
                        style={{
                            display: "grid",
                            gridTemplateColumns: cols,
                            gap: 12,
                            padding: "11px 12px",
                            alignItems: "center",
                            backgroundColor:
                                striped && index % 2 === 0
                                    ? tone.soft
                                    : "transparent",
                            borderBottom:
                                !striped && index < items.length - 1
                                    ? `1px solid ${tone.line}`
                                    : undefined,
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                            {itemImg ? (
                                <img
                                    src={itemImg}
                                    alt=""
                                    style={{
                                        width: 24,
                                        height: 24,
                                        borderRadius: 4,
                                        objectFit: "cover",
                                        flexShrink: 0,
                                        backgroundColor: tone.soft,
                                        border: `1px solid ${tone.line}`,
                                    }}
                                />
                            ) : null}
                            <div style={{ minWidth: 0 }}>
                                <p
                                    style={{
                                        fontSize: 10,
                                        fontWeight: 700,
                                        color: tone.ink,
                                        overflowWrap: "anywhere",
                                    }}
                                >
                                    {item.name || item.product_name}
                                </p>

                                {item.description ? (
                                    <p
                                        style={{
                                            marginTop: 2,
                                            fontSize: 8,
                                            color: tone.mute,
                                        }}
                                    >
                                        {item.description}
                                    </p>
                                ) : null}
                            </div>
                        </div>

                        <p
                            style={{
                                textAlign: "right",
                                fontSize: 10,
                                color: tone.sub,
                            }}
                        >
                            {item.quantity}
                        </p>

                        <p
                            style={{
                                textAlign: "right",
                                fontSize: 10,
                                fontWeight: 700,
                                color: tone.ink,
                            }}
                        >
                            {formatCurrency(qty * price)}
                        </p>
                    </div>
                );
            })}
        </div>
    );
}


function Totals({ config, items = [], tone }) {
    if (!config?.show_totals) return null;

    const { subtotal, discount, tax, total } = computeTotals(config, items);
    const taxBreakdown = Array.isArray(config.taxBreakdown)
        ? config.taxBreakdown
        : [];

    const row = { display: "flex", justifyContent: "space-between", fontSize: 9 };
    const boxBg = config.accent_color;
    const boxInk = ensureContrast(config.header_color, boxBg, inkOn(boxBg));

    return (
        <div style={{ marginTop: 20, display: "flex", justifyContent: "flex-end" }}>
            <div style={{ width: 230, maxWidth: "100%" }}>
                <div style={row}>
                    <span style={{ color: tone.mute }}>Subtotal</span>
                    <span style={{ color: tone.sub }}>{formatCurrency(subtotal)}</span>
                </div>

                {discount > 0 && (
                    <div style={{ ...row, marginTop: 8 }}>
                        <span style={{ color: tone.mute }}>Diskon</span>
                        <span style={{ color: "#EF4444", fontWeight: 600 }}>
                            -{formatCurrency(discount)}
                        </span>
                    </div>
                )}

                {taxBreakdown.length > 0 ? (
                    taxBreakdown.map((entry) => {
                        const isInclusive = entry.priceMode === "inclusive";
                        const adjustment = Number(entry.adjustment || 0);

                        let displayAmount;

                        if (isInclusive) {
                            displayAmount = formatCurrency(
                                Number(entry.taxAmount || 0)
                            ) + " (termasuk harga)";
                        } else if (adjustment < 0) {
                            displayAmount =
                                "-" + formatCurrency(Math.abs(adjustment));
                        } else {
                            displayAmount =
                                "+" + formatCurrency(adjustment);
                        }

                        return (
                            <div
                                key={entry.id}
                                style={{ ...row, marginTop: 8, gap: 12 }}
                            >
                                <span style={{ color: tone.mute, minWidth: 0 }}>
                                    {entry.name} ({entry.rate}%)
                                    {entry.scope && (
                                        <span style={{ display: "block", fontSize: 7 }}>
                                            {entry.scope}
                                        </span>
                                    )}
                                </span>

                                <span
                                    style={{
                                        color: adjustment < 0 ? "#EF4444" : tone.sub,
                                        textAlign: "right",
                                        flexShrink: 0,
                                    }}
                                >
                                    {displayAmount}
                                </span>
                            </div>
                        );
                    })
                ) : (
                    tax > 0 && (
                        <div style={{ ...row, marginTop: 8 }}>
                            <span style={{ color: tone.mute }}>Pajak</span>
                            <span style={{ color: tone.sub }}>
                                {formatCurrency(tax)}
                            </span>
                        </div>
                    )
                )}

                <div
                    style={{
                        marginTop: 12,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        padding: "10px 12px",
                        borderRadius: 10,
                        backgroundColor: boxBg,
                        border: `1px solid ${tone.line}`,
                        color: boxInk,
                    }}
                >
                    <span style={{ fontSize: 10, fontWeight: 800 }}>Total</span>
                    <span style={{ fontSize: 12, fontWeight: 900 }}>
                        {formatCurrency(total)}
                    </span>
                </div>
            </div>
        </div>
    );
}


function Signature({ config, tone }) {
    if (!config.show_signature) return null;

    return (
        <div style={{ width: 150, textAlign: "center" }}>
            <p style={{ fontSize: 8, color: tone.mute }}>Hormat kami,</p>

            <div
                style={{
                    margin: "8px 0",
                    height: 46,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                {config.signature_url ? (
                    <img
                        src={config.signature_url}
                        alt="Tanda tangan"
                        crossOrigin="anonymous"
                        style={{
                            maxHeight: 44,
                            maxWidth: 110,
                            objectFit: "contain",
                        }}
                    />
                ) : (
                    <span
                        style={{
                            fontFamily: SERIF,
                            fontSize: 18,
                            fontStyle: "italic",
                            color: tone.mute,
                        }}
                    >
                        Signature
                    </span>
                )}
            </div>

            <div style={{ borderTop: `1px solid ${tone.line}`, paddingTop: 4 }}>
                <p style={{ fontSize: 9, fontWeight: 700, color: tone.ink }}>
                    {config.signature_name}
                </p>
                <p style={{ fontSize: 8, color: tone.mute }}>
                    {config.signature_position}
                </p>
            </div>
        </div>
    );
}

function Footer({ config, tone }) {
    if (!config.show_footer) return null;

    return (
        <div
            style={{
                marginTop: 28,
                borderTop: `1px solid ${tone.line}`,
                paddingTop: 16,
                textAlign: "center",
            }}
        >
            <p style={{ fontSize: 9, fontWeight: 700, color: tone.ink }}>
                {config.footer_title}
            </p>
            <p style={{ marginTop: 4, fontSize: 8, color: tone.mute }}>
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
    items = [],
    customer = null,
    surface = "#FFFFFF",
    top = 24,
    hideMeta = false,
}) {
    const tone = surfaceTone(surface);
    const showParties = config.show_customer || !hideMeta;

    return (
        <div style={{ marginTop: top }}>
            {showParties && (
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: 32,
                        paddingBottom: 20,
                        borderBottom: `1px solid ${tone.line}`,
                    }}
                >
                    <Customer config={config} tone={tone} customer={customer} />

                    {!hideMeta && (
                        <div style={{ marginLeft: "auto" }}>
                            <Meta config={config} tone={tone} />
                        </div>
                    )}
                </div>
            )}

            <Items config={config} items={items} tone={tone} />
            <Totals config={config} items={items} tone={tone} />

            {config.bank_account_number && (
    <div
        style={{
            marginTop: 24,
            padding: 16,
            borderRadius: 12,
            backgroundColor: tone.soft,
            border: `1px solid ${tone.line}`,
            color: tone.ink,
        }}
    >
        <p
            style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: ".08em",
                textTransform: "uppercase",
                marginBottom: 10,
                color: tone.ink,
            }}
        >
            Informasi Pembayaran
        </p>

        {config.bank_name && (
            <p style={{ fontSize: 9, marginBottom: 5 }}>
                Bank: <strong>{config.bank_name}</strong>
            </p>
        )}

        <p style={{ fontSize: 9, marginBottom: 5 }}>
            Nomor Rekening:{" "}
            <strong>{config.bank_account_number}</strong>
        </p>

        {config.bank_account_name && (
            <p style={{ fontSize: 9 }}>
                Atas Nama:{" "}
                <strong>{config.bank_account_name}</strong>
            </p>
        )}

        <p
            style={{
                fontSize: 8,
                lineHeight: 1.6,
                marginTop: 12,
                color: tone.sub,
            }}
        >
            Silakan melakukan pembayaran melalui rekening
            di atas sesuai dengan total tagihan invoice.
        </p>
    </div>
)}

            {config.show_notes && (
                <div
                    style={{
                        marginTop: 24,
                        borderRadius: 12,
                        padding: 12,
                        backgroundColor: tone.soft,
                        border: `1px solid ${tone.line}`,
                    }}
                >
                    <p
                        style={{
                            fontSize: 8,
                            fontWeight: 700,
                            letterSpacing: ".08em",
                            textTransform: "uppercase",
                            color: tone.mute,
                        }}
                    >
                        Catatan
                    </p>

                    <p
                        style={{
                            marginTop: 4,
                            fontSize: 9,
                            lineHeight: 1.6,
                            color: tone.sub,
                        }}
                    >
                        Pembayaran dapat dilakukan melalui rekening perusahaan
                        sesuai ketentuan invoice.
                    </p>
                </div>
            )}

            <div style={{ marginTop: 24, display: "flex", justifyContent: "flex-end" }}>
                <Signature config={config} tone={tone} />
            </div>

            <Footer config={config} tone={tone} />
        </div>
    );
}

/* =========================================================
   30 TEMPLATE PREVIEW
========================================================= */

export function InvoiceTemplatePreview({
    template,
    config: rawConfig,
    items,
    customer,
    subtotal,
    discount,
    tax,
    total,
    taxBreakdown,
    sample = false,
}) {
    const config = {
    ...DEFAULT_CONFIG,
    ...rawConfig,
    subtotal: subtotal ?? rawConfig?.subtotal,
    discount: discount ?? rawConfig?.discount,
    tax: tax ?? rawConfig?.tax,
    total: total ?? rawConfig?.total,
    taxBreakdown: taxBreakdown ?? rawConfig?.taxBreakdown ?? [],
};

    const list =
        Array.isArray(items) && items.length
            ? items
            : sample
              ? SAMPLE_ITEMS
              : [];

    const type = template.type;
    const dark = DARK_TYPES.includes(type);

    const p = config.header_color || template.primary;
    const a = config.accent_color || template.accent;

    // Warna halaman ditentukan HANYA oleh tipe template,
    // tidak pernah oleh mode gelap/terang aplikasi.
    const page = dark
        ? DARK_PAGE[type]
        : type === "vintage"
          ? "#FFFDF8"
          : "#FFFFFF";

    const tone = surfaceTone(page);
    const sp = surfaceTone(p);
    const sa = surfaceTone(a);
    const heading = ensureContrast(p, page, tone.ink);
    const accentInk = ensureContrast(p, a, inkOn(a));

    const r =
        config.border_radius === "small"
            ? 10
            : config.border_radius === "large"
              ? 26
              : 16;
    const rBig = Math.round(r * 1.8);

    const std = (surface, titleColor, extra) => (
        <StandardHeader
            config={config}
            surface={surface}
            titleColor={titleColor}
            {...extra}
        />
    );

    const body = (surface = page, extra) => (
        <InvoiceBody
            config={config}
            items={list}
            customer={customer}
            surface={surface}
            {...extra}
        />
    );

    const wrap = (children, opts) => (
        <Canvas page={page} dark={dark} density={config.density} {...opts}>
            {children}
        </Canvas>
    );

    const brandRow = (surface, t) => (
        <div style={{ display: "flex", gap: 12, minWidth: 0, alignItems: "flex-start" }}>
            <Logo config={config} surface={surface} />
            <Business config={config} tone={t} />
        </div>
    );

    switch (type) {
        /* 1 */
        case "aurora":
            return wrap(
                <>
                    <div style={{ ...BLEED, position: "relative" }}>
                        <div
                            style={{
                                position: "absolute",
                                inset: 0,
                                backgroundColor: p,
                                clipPath: "polygon(0 0,100% 0,100% 80%,0 100%)",
                            }}
                        />
                        <div
                            style={{
                                position: "absolute",
                                top: 0,
                                right: 0,
                                width: "36%",
                                height: "100%",
                                backgroundColor: a,
                                opacity: 0.14,
                                clipPath: "polygon(34% 0,100% 0,100% 80%,0 100%)",
                            }}
                        />
                        <div
                            style={{
                                position: "relative",
                                padding: "var(--pad) var(--pad) 64px",
                            }}
                        >
                            {std(p, sp.ink)}
                        </div>
                    </div>
                    {body(page, { top: 8 })}
                </>
            );

        /* 2 */
        case "skyline":
            return wrap(
                <>
                    <Band bg={p} bleed style={{ borderBottom: `4px solid ${a}` }}>
                        {std(p, sp.ink)}
                    </Band>
                    {body()}
                </>
            );

        /* 3 */
        case "minimalist":
            return wrap(
                <>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 24,
                            paddingBottom: 24,
                            borderBottom: `1px solid ${tone.line}`,
                        }}
                    >
                        {brandRow(page, tone)}
                        <TitleBlock
                            config={config}
                            tone={tone}
                            color={heading}
                            size={38}
                            weight={300}
                        />
                    </div>
                    {body(page, { top: 20 })}
                </>
            );

        /* 4 */
        case "corporate":
            return wrap(
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "170px minmax(0,1fr)",
                        gap: 28,
                    }}
                >
                    <div
                        style={{
                            backgroundColor: p,
                            borderRadius: r,
                            padding: 20,
                            display: "flex",
                            flexDirection: "column",
                        }}
                    >
                        <Logo config={config} surface={p} />
                        <div style={{ marginTop: 20 }}>
                            <Business config={config} tone={sp} />
                        </div>
                        <div
                            style={{
                                marginTop: "auto",
                                paddingTop: 14,
                                borderTop: `1px solid ${sp.line}`,
                            }}
                        >
                            <p
                                style={{
                                    fontSize: 8,
                                    letterSpacing: ".16em",
                                    textTransform: "uppercase",
                                    color: sp.mute,
                                }}
                            >
                                Invoice
                            </p>
                            <p
                                style={{
                                    marginTop: 4,
                                    fontSize: 10,
                                    fontWeight: 700,
                                    color: sp.ink,
                                }}
                            >
                                {config.invoice_number}
                            </p>
                        </div>
                    </div>

                    <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", justifyContent: "flex-end" }}>
                            <TitleBlock config={config} tone={tone} color={heading} />
                        </div>
                        {body(page, { top: 28 })}
                    </div>
                </div>
            );

        /* 5 */
        case "blossom":
            return wrap(
                <>
                    <Band bg={a} radius={rBig} style={{ padding: 24 }}>
                        {std(a, accentInk)}
                    </Band>
                    <div
                        style={{
                            marginTop: 20,
                            border: `2px solid ${a}`,
                            borderRadius: rBig,
                            padding: "0 20px 20px",
                        }}
                    >
                        {body(page, { top: 20 })}
                    </div>
                </>
            );

        /* 6 */
        case "elegant":
            return wrap(
                <div style={{ border: `1px solid ${p}`, padding: 28 }}>
                    <div style={{ textAlign: "center" }}>
                        <div style={{ display: "flex", justifyContent: "center" }}>
                            <Logo config={config} surface={page} />
                        </div>
                        <p
                            style={{
                                marginTop: 12,
                                fontSize: 10,
                                letterSpacing: ".3em",
                                textTransform: "uppercase",
                                color: tone.mute,
                            }}
                        >
                            {config.business_name}
                        </p>
                        <h1
                            style={{
                                marginTop: 10,
                                fontSize: 38,
                                fontWeight: 600,
                                color: heading,
                            }}
                        >
                            {config.invoice_title}
                        </h1>
                        <p style={{ marginTop: 6, fontSize: 10, color: tone.mute }}>
                            {config.invoice_subtitle}
                        </p>
                        <div style={{ marginTop: 8 }}>
                            <Business
                                config={config}
                                tone={tone}
                                align="center"
                                show="contact"
                            />
                        </div>
                    </div>
                    {body(page, { top: 20 })}
                </div>,
                { font: SERIF }
            );

        /* 7 */
        case "modern-pro":
            return wrap(
                <>
                    {std(page, heading)}
                    <div
                        style={{
                            marginTop: 24,
                            display: "grid",
                            gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                            gap: 12,
                        }}
                    >
                        {[
                            ["Status", "UNPAID"],
                            ["Tanggal", "19 SEP"],
                            [
                                "Total",
                                compactCurrency(computeTotals(config, list).total),
                            ],
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                style={{
                                    backgroundColor: a,
                                    borderRadius: r,
                                    padding: 14,
                                }}
                            >
                                <p
                                    style={{
                                        fontSize: 8,
                                        fontWeight: 700,
                                        letterSpacing: ".14em",
                                        textTransform: "uppercase",
                                        color: sa.mute,
                                    }}
                                >
                                    {label}
                                </p>
                                <p
                                    style={{
                                        marginTop: 6,
                                        fontSize: 13,
                                        fontWeight: 900,
                                        color: accentInk,
                                    }}
                                >
                                    {value}
                                </p>
                            </div>
                        ))}
                    </div>
                    {body(page, { top: 20 })}
                </>
            );

        /* 8 */
        case "gradient": {
            const end = mixHex(p, "#64748B", 0.5);
            const gt = surfaceTone(mixHex(p, end, 0.5));
            return wrap(
                <>
                    <Band
                        bg={p}
                        bleed
                        style={{
                            background: `linear-gradient(135deg, ${p}, ${end})`,
                            color: gt.ink,
                            borderBottomLeftRadius: 36,
                            borderBottomRightRadius: 36,
                            paddingBottom: 34,
                        }}
                    >
                        <div style={{ position: "relative" }}>
                            <StandardHeader
                                config={config}
                                surface={mixHex(p, end, 0.5)}
                                titleColor={gt.ink}
                            />
                        </div>
                    </Band>
                    {body()}
                </>
            );
        }

        /* 9 */
        case "classic":
            return wrap(
                <div style={{ border: `2px solid ${p}`, padding: 24 }}>
                    {std(page, heading)}
                    {body(page, { top: 20 })}
                </div>
            );

        /* 10 */
        case "premium":
            return wrap(
                <>
                    <Band
                        bg={p}
                        radius={r}
                        style={{
                            border: `1px solid ${sp.line}`,
                            borderTop: `3px solid ${a}`,
                        }}
                    >
                        {std(p, sp.ink)}
                    </Band>
                    {body(page, { top: 24 })}
                </>
            );

        /* 11 */
        case "bold":
            return wrap(
                <>
                    <div
                        style={{
                            paddingBottom: 24,
                            borderBottom: `4px solid ${heading}`,
                        }}
                    >
                        {brandRow(page, tone)}
                        <div
                            style={{
                                marginTop: 20,
                                display: "flex",
                                alignItems: "flex-end",
                                justifyContent: "space-between",
                                gap: 16,
                            }}
                        >
                            <h1
                                style={{
                                    fontSize: 48,
                                    fontWeight: 900,
                                    lineHeight: 1,
                                    color: heading,
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {config.invoice_title}
                            </h1>
                            <Meta config={config} tone={tone} />
                        </div>
                    </div>
                    {body(page, { top: 20, hideMeta: true })}
                </>
            );

        /* 12 */
        case "simple":
            return wrap(
                <>
                    {std(page, heading, { size: 26 })}
                    {body(page, { top: 20 })}
                </>
            );

        /* 13 */
        case "business": {
            const info = [
                ["Alamat", config.business_address],
                ["Telepon", config.business_phone],
                ["Email", config.business_email],
                ["Website", config.business_website],
            ].filter(([, v]) => v);

            return wrap(
                <>
                    <Band bg={a} radius={r} style={{ padding: 24 }}>
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 24,
                            }}
                        >
                            <div style={{ display: "flex", gap: 12, minWidth: 0 }}>
                                <Logo config={config} surface={a} />
                                <Business config={config} tone={sa} show="name" />
                            </div>
                            <TitleBlock
                                config={config}
                                tone={sa}
                                color={accentInk}
                            />
                        </div>
                    </Band>

                    {info.length > 0 && (
                        <div
                            style={{
                                marginTop: 12,
                                display: "grid",
                                gridTemplateColumns: `repeat(${info.length},minmax(0,1fr))`,
                                gap: 10,
                            }}
                        >
                            {info.map(([label, value]) => (
                                <div
                                    key={label}
                                    style={{
                                        border: `1px solid ${tone.line}`,
                                        borderRadius: Math.round(r / 1.5),
                                        padding: 10,
                                    }}
                                >
                                    <p
                                        style={{
                                            fontSize: 8,
                                            fontWeight: 700,
                                            letterSpacing: ".12em",
                                            textTransform: "uppercase",
                                            color: tone.mute,
                                        }}
                                    >
                                        {label}
                                    </p>
                                    <p
                                        style={{
                                            marginTop: 4,
                                            fontSize: 9,
                                            lineHeight: 1.4,
                                            color: tone.ink,
                                            overflowWrap: "anywhere",
                                        }}
                                    >
                                        {value}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}

                    {body(page, { top: 20 })}
                </>
            );
        }

        /* 14 */
        case "artistic":
            return wrap(
                <>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "1.2fr .8fr",
                            gap: 14,
                        }}
                    >
                        <div
                            style={{
                                backgroundColor: p,
                                borderRadius: rBig,
                                padding: 26,
                            }}
                        >
                            <Logo config={config} surface={p} />
                            <h1
                                style={{
                                    marginTop: 36,
                                    fontSize: 36,
                                    fontWeight: 900,
                                    color: sp.ink,
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {config.invoice_title}
                            </h1>
                            <p style={{ marginTop: 6, fontSize: 9, color: sp.mute }}>
                                {config.invoice_subtitle}
                            </p>
                        </div>

                        <div
                            style={{
                                backgroundColor: a,
                                borderRadius: rBig,
                                padding: 22,
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                gap: 24,
                            }}
                        >
                            <Business config={config} tone={sa} />
                            <Meta config={config} tone={sa} align="left" />
                        </div>
                    </div>
                    {body(page, { top: 24, hideMeta: true })}
                </>
            );

        /* 15 */
        case "dark":
            return wrap(
                <>
                    <Band
                        bg={p}
                        radius={r}
                        style={{ border: `1px solid ${sp.line}` }}
                    >
                        {std(p, sp.ink)}
                    </Band>
                    {body(page, { top: 24 })}
                </>
            );

        /* 16 */
        case "colorful":
            return wrap(
                <>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "minmax(0,1fr) 170px",
                            gap: 12,
                        }}
                    >
                        <div
                            style={{
                                backgroundColor: p,
                                borderRadius: r,
                                padding: 24,
                            }}
                        >
                            {brandRow(p, sp)}
                            <h1
                                style={{
                                    marginTop: 24,
                                    fontSize: 36,
                                    fontWeight: 900,
                                    color: sp.ink,
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {config.invoice_title}
                            </h1>
                            <p style={{ marginTop: 6, fontSize: 9, color: sp.mute }}>
                                {config.invoice_subtitle}
                            </p>
                        </div>

                        <div
                            style={{
                                backgroundColor: a,
                                borderRadius: r,
                                padding: 20,
                            }}
                        >
                            <p
                                style={{
                                    fontSize: 8,
                                    fontWeight: 700,
                                    letterSpacing: ".16em",
                                    textTransform: "uppercase",
                                    color: sa.mute,
                                }}
                            >
                                Status
                            </p>
                            <p
                                style={{
                                    marginTop: 10,
                                    fontSize: 20,
                                    fontWeight: 900,
                                    color: accentInk,
                                }}
                            >
                                UNPAID
                            </p>
                            <p style={{ marginTop: 8, fontSize: 9, color: sa.mute }}>
                                {config.invoice_number}
                            </p>
                        </div>
                    </div>
                    {body(page, { top: 24 })}
                </>
            );

        /* 17 */
        case "editorial":
            return wrap(
                <>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "minmax(0,1fr) 180px",
                            gap: 32,
                            paddingBottom: 24,
                            borderBottom: `4px solid ${heading}`,
                        }}
                    >
                        <div style={{ minWidth: 0 }}>
                            {brandRow(page, tone)}
                            <h1
                                style={{
                                    marginTop: 28,
                                    fontSize: 50,
                                    fontWeight: 300,
                                    lineHeight: 1,
                                    color: heading,
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {config.invoice_title}
                            </h1>
                            <p
                                style={{
                                    marginTop: 8,
                                    fontSize: 9,
                                    letterSpacing: ".2em",
                                    textTransform: "uppercase",
                                    color: tone.mute,
                                }}
                            >
                                {config.invoice_subtitle}
                            </p>
                        </div>
                        <Meta config={config} tone={tone} />
                    </div>
                    {body(page, { top: 20, hideMeta: true })}
                </>
            );

        /* 18 */
        case "luxury":
            return wrap(
                <div
                    style={{
                        backgroundColor: p,
                        border: `1px solid ${sp.line}`,
                        borderRadius: r,
                        padding: 28,
                    }}
                >
                    {std(p, sp.ink)}
                    {body(p, { top: 24 })}
                </div>
            );

        /* 19 */
        case "modernist":
            return wrap(
                <>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "minmax(0,1fr) 120px",
                            gap: 16,
                            alignItems: "stretch",
                        }}
                    >
                        <div style={{ minWidth: 0 }}>{std(page, heading)}</div>
                        <div
                            style={{
                                backgroundColor: p,
                                color: sp.ink,
                                borderRadius: r,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 38,
                                fontWeight: 900,
                            }}
                        >
                            01
                        </div>
                    </div>
                    {body(page, { top: 24 })}
                </>
            );

        /* 20 */
        case "geometric":
            return wrap(
                <>
                    <Band bg={p} radius={r}>
                        <div
                            style={{
                                position: "absolute",
                                right: -70,
                                top: -40,
                                width: 260,
                                height: 200,
                                backgroundColor: a,
                                opacity: 0.14,
                                transform: "rotate(14deg)",
                            }}
                        />
                        <div
                            style={{
                                position: "absolute",
                                right: 170,
                                bottom: -70,
                                width: 120,
                                height: 120,
                                backgroundColor: a,
                                opacity: 0.1,
                                transform: "rotate(45deg)",
                            }}
                        />
                        <div style={{ position: "relative" }}>{std(p, sp.ink)}</div>
                    </Band>
                    {body(page, { top: 24 })}
                </>
            );

        /* 21 */
        case "organic": {
            const rOrg = Math.round(r * 2.5);
            return wrap(
                <div
                    style={{
                        backgroundColor: a,
                        borderRadius: rOrg,
                        padding: 28,
                    }}
                >
                    {std(a, accentInk)}
                    <div
                        style={{
                            marginTop: 20,
                            backgroundColor: "#FFFFFF",
                            borderRadius: Math.round(rOrg * 0.8),
                            padding: "4px 20px 20px",
                        }}
                    >
                        {body("#FFFFFF", { top: 20 })}
                    </div>
                </div>
            );
        }

        /* 22 */
        case "abstract":
            return wrap(
                <>
                    <Band bg={a} radius={rBig} style={{ padding: 24 }}>
                        <div
                            style={{
                                position: "absolute",
                                right: -30,
                                top: -40,
                                width: 150,
                                height: 150,
                                borderRadius: "50%",
                                backgroundColor: p,
                                opacity: 0.09,
                            }}
                        />
                        <div
                            style={{
                                position: "absolute",
                                right: 90,
                                bottom: -50,
                                width: 90,
                                height: 90,
                                borderRadius: "50%",
                                backgroundColor: p,
                                opacity: 0.07,
                            }}
                        />
                        <div style={{ position: "relative" }}>
                            {std(a, accentInk)}
                        </div>
                    </Band>
                    <div style={{ padding: "0 16px" }}>{body(page, { top: 24 })}</div>
                </>
            );

        /* 23 */
        case "vintage":
            return wrap(
                <div style={{ border: `4px solid ${a}`, padding: 20 }}>
                    <div style={{ border: `1px solid ${p}`, padding: 24 }}>
                        <div style={{ textAlign: "center" }}>
                            <div style={{ display: "flex", justifyContent: "center" }}>
                                <Logo config={config} surface={page} />
                            </div>
                            <div style={{ marginTop: 10 }}>
                                <Business config={config} tone={tone} align="center" />
                            </div>
                            <h1
                                style={{
                                    marginTop: 16,
                                    fontFamily: SERIF,
                                    fontSize: 38,
                                    fontWeight: 700,
                                    color: heading,
                                }}
                            >
                                {config.invoice_title}
                            </h1>
                            <p
                                style={{
                                    marginTop: 4,
                                    fontSize: 9,
                                    letterSpacing: ".2em",
                                    textTransform: "uppercase",
                                    color: tone.mute,
                                }}
                            >
                                {config.invoice_subtitle}
                            </p>
                        </div>
                        {body(page, { top: 20 })}
                    </div>
                </div>,
                { font: SERIF }
            );

        /* 24 */
        case "tech":
            return wrap(
                <div
                    style={{
                        backgroundColor: p,
                        border: "1px solid rgba(34,211,238,.35)",
                        padding: 24,
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: 24,
                        }}
                    >
                        <div style={{ flex: "1 1 0", minWidth: 0 }}>
                            {brandRow(p, sp)}
                        </div>
                        <TitleBlock
                            config={config}
                            tone={sp}
                            subtitle="SYSTEM / INVOICE"
                            subColor="#22D3EE"
                        />
                    </div>

                    <div
                        style={{
                            marginTop: 20,
                            display: "grid",
                            gridTemplateColumns: "repeat(4,minmax(0,1fr))",
                            gap: 8,
                        }}
                    >
                        {["01", "02", "03", "04"].map((item) => (
                            <div
                                key={item}
                                style={{
                                    backgroundColor: a,
                                    border: "1px solid rgba(34,211,238,.3)",
                                    padding: 12,
                                }}
                            >
                                <p
                                    style={{
                                        fontSize: 8,
                                        letterSpacing: ".14em",
                                        color: "#22D3EE",
                                    }}
                                >
                                    MODULE
                                </p>
                                <p
                                    style={{
                                        marginTop: 6,
                                        fontSize: 13,
                                        fontWeight: 900,
                                        color: sa.ink,
                                    }}
                                >
                                    {item}
                                </p>
                            </div>
                        ))}
                    </div>

                    {body(p, { top: 24 })}
                </div>
            );

        /* 25 */
        case "neon":
            return wrap(
                <div
                    style={{
                        border: "1px solid #A855F7",
                        borderRadius: r,
                        padding: 28,
                        boxShadow: "0 0 30px rgba(168,85,247,.18)",
                    }}
                >
                    {std(page, "#FFFFFF")}
                    {body(page, { top: 24 })}
                </div>
            );

        /* 26 */
        case "clean":
            return wrap(
                <>
                    <div
                        style={{
                            paddingBottom: 24,
                            borderBottom: `1px solid ${tone.line}`,
                        }}
                    >
                        {std(page, heading)}
                    </div>
                    {body(page, { top: 24 })}
                </>
            );

        /* 27 */
        case "template-x":
            return wrap(
                <>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2,minmax(0,1fr))",
                        }}
                    >
                        <div style={{ backgroundColor: p, padding: 26 }}>
                            <Logo config={config} surface={p} />
                            <h1
                                style={{
                                    marginTop: 36,
                                    fontSize: 36,
                                    fontWeight: 900,
                                    color: sp.ink,
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {config.invoice_title}
                            </h1>
                            <p style={{ marginTop: 6, fontSize: 9, color: sp.mute }}>
                                {config.invoice_subtitle}
                            </p>
                        </div>

                        <div
                            style={{
                                backgroundColor: a,
                                padding: 26,
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                gap: 24,
                            }}
                        >
                            <Business config={config} tone={sa} />
                            <Meta config={config} tone={sa} align="left" />
                        </div>
                    </div>
                    {body(page, { top: 24, hideMeta: true })}
                </>
            );

        /* 28 */
        case "wave":
            return wrap(
                <>
                    <div
                        style={{
                            ...BLEED,
                            position: "relative",
                            backgroundColor: p,
                            padding: "var(--pad) var(--pad) 72px",
                        }}
                    >
                        {std(p, sp.ink)}
                        <svg
                            viewBox="0 0 800 60"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            style={{
                                position: "absolute",
                                left: 0,
                                bottom: -1,
                                width: "100%",
                                height: 46,
                                display: "block",
                            }}
                        >
                            <path
                                d="M0 28 C160 70 320 -10 520 24 S760 50 800 16 L800 60 L0 60 Z"
                                fill={page}
                            />
                        </svg>
                    </div>
                    {body(page, { top: 4 })}
                </>
            );

        /* 29 */
        case "magazine":
            return wrap(
                <>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "1.35fr .65fr",
                            gap: 24,
                            paddingBottom: 24,
                            borderBottom: `4px solid ${heading}`,
                        }}
                    >
                        <div style={{ minWidth: 0 }}>
                            {brandRow(page, tone)}
                            <h1
                                style={{
                                    marginTop: 24,
                                    fontSize: 48,
                                    fontWeight: 900,
                                    lineHeight: 1,
                                    color: heading,
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {config.invoice_title}
                            </h1>
                            <p
                                style={{
                                    marginTop: 8,
                                    fontSize: 9,
                                    letterSpacing: ".2em",
                                    textTransform: "uppercase",
                                    color: tone.mute,
                                }}
                            >
                                {config.invoice_subtitle}
                            </p>
                        </div>

                        <div
                            style={{
                                backgroundColor: a,
                                borderRadius: r,
                                padding: 18,
                                alignSelf: "start",
                            }}
                        >
                            <Meta config={config} tone={sa} />
                        </div>
                    </div>
                    {body(page, { top: 20, hideMeta: true })}
                </>
            );

        /* 30 */
        case "elite":
            return wrap(
                <>
                    <Band
                        bg={p}
                        radius={r}
                        style={{ borderBottom: `3px solid ${a}` }}
                    >
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 24,
                            }}
                        >
                            <div style={{ flex: "1 1 0", minWidth: 0 }}>
                                {brandRow(p, sp)}
                            </div>
                            <TitleBlock
                                config={config}
                                tone={sp}
                                subtitle="EXECUTIVE DOCUMENT"
                            />
                        </div>
                    </Band>
                    {body(page, { top: 24 })}
                </>
            );

        default:
            return wrap(
                <>
                    {std(page, heading)}
                    {body(page, { top: 24 })}
                </>
            );
    }
}

/* =========================================================
   MAIN TEMPLATE STEP
========================================================= */

const Preview = InvoiceTemplatePreview;

const SEGMENT_BTN =
    "rounded-xl border px-2 py-2.5 text-[10px] font-bold";
const SEGMENT_ON =
    "border-[var(--app-accent)] bg-[var(--app-accent)] text-white";
const SEGMENT_OFF =
    "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)]";

export default function TemplateStep({
    form,
    setForm,
    customer,
    taxTypes = [],
}) {
    const [editTab, setEditTab] = useState("branding");
    const [zoom, setZoom] = useState(100);

    const { user } = useAuth();
    const userId = user?.id;
    const isProUser = Boolean(
        user?.role === "admin" ||
        user?.subscription?.plan?.slug === "pro" ||
        user?.subscription?.plan?.features?.all_templates
    );
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const templateTaxCalculation = useMemo(
    () =>
        calculateInvoiceTaxes({
            items: form?.items || [],
            taxTypes,
            invoiceTaxes: form?.taxes || [],
            discount: form?.discount || 0,
            issueDate: form?.issue_date || "",
        }),
    [
        form?.items,
        taxTypes,
        form?.taxes,
        form?.discount,
        form?.issue_date,
    ]
);

    const savedAssets = useMemo(
        () => readSavedTemplateAssets(userId),
        [userId]
    );

    const selectedTemplate = useMemo(() => {
    let templateConfig = form?.template_config;

    if (typeof templateConfig === "string") {
        try {
            templateConfig = JSON.parse(templateConfig);
        } catch {
            templateConfig = {};
        }
    }

    return findTemplate(
        templateConfig?.template_id ??
        form?.template_id ??
        templateConfig?.template_type ??
        templateConfig?.template_name ??
        1
    );
}, [form?.template_config, form?.template_id]);

    const config = useMemo(() => {
        const merged = buildTemplateConfig(
            selectedTemplate,
            form?.template_config,
            form?.company_profile
        );
        if (!merged.logo_url && savedAssets?.logo_url) {
            merged.logo_url = savedAssets.logo_url;
        }
        if (!merged.signature_url && savedAssets?.signature_url) {
            merged.signature_url = savedAssets.signature_url;
        }
        return merged;
    }, [selectedTemplate, form?.template_config, form?.company_profile, savedAssets]);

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



    function updateConfig(field, value) {
        setForm((current) => ({
            ...current,
            template_config: {
                ...DEFAULT_CONFIG,
                ...(current.template_config || {}),
                [field]: value,
            },
        }));
    }

    // Shortcut: onChange={set("field")}
    const set = (field) => (value) => updateConfig(field, value);

    function selectTemplate(template) {
        if (template.id > 2 && !isProUser) {
            setShowUpgradeModal(true);
            return;
        }

        setForm((current) => {
            const nextConfig = buildTemplateConfig(
                template,
                {
                    ...(current.template_config || {}),
                    header_color: template.primary,
                    accent_color: template.accent,
                    text_color: template.primary,
                    table_color: template.accent,
                },
                current.company_profile
            );
            return {
                ...current,
                template_id: template.id,
                template_config: nextConfig,
            };
        });
    }

    function resetConfig() {
        setForm((current) => ({
            ...current,
            template_config: buildTemplateConfig(
                selectedTemplate,
                {},
                current.company_profile
            ),
        }));
    }

    // Tombol pilihan (kiri/tengah/kanan, compact/normal/spacious, dst.)
    function Segmented({ field, options }) {
        return (
            <div className="grid grid-cols-3 gap-1.5">
                {options.map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        onClick={() => updateConfig(field, value)}
                        className={cn(
                            SEGMENT_BTN,
                            config[field] === value ? SEGMENT_ON : SEGMENT_OFF
                        )}
                    >
                        {label}
                    </button>
                ))}
            </div>
        );
    }

    return (
        <>
            <style>{`
            /* Invoice previews are intentionally isolated from the app theme. */
            .invoice-template-preview,
            .invoice-template-preview * {
                color-scheme: light;
            }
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
                            Pilih desain, lihat preview, lalu sesuaikan invoice
                            sesuai kebutuhan.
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
                            <p className="text-[9px] font-bold uppercase tracking-wider text-white/75">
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
                        <h3 className="text-base font-bold text-[var(--app-text)]">
                            Template Invoice
                        </h3>
                        <span className="text-xs text-[var(--app-text-secondary)]">
                            30 template
                        </span>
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
                                    <div
                                        className="invoice-template-preview relative h-[104px] overflow-hidden bg-white"
                                        style={{ backgroundColor: "#fff", colorScheme: "light" }}
                                    >
                                        {/* Dirender di lebar kertas (794px) lalu diperkecil,
                                            supaya layout thumbnail sama dengan aslinya. */}
                                        <div
                                            className="absolute left-0 top-0 origin-top-left"
                                            style={{ width: 794, transform: "scale(0.224)" }}
                                        >
                                            <Preview
                                                template={template}
                                                config={previewConfig}
                                                sample
                                            />
                                        </div>

                                        <div className="absolute left-2 top-2 z-10 flex gap-1">
                                            {template.id > 2 ? (
                                                <span className="rounded-full bg-amber-500/95 px-2 py-0.5 text-[9px] font-bold text-white shadow-xs">
                                                    PRO
                                                </span>
                                            ) : (
                                                <span className="rounded-full bg-emerald-600/90 px-2 py-0.5 text-[9px] font-bold text-white shadow-xs">
                                                    FREE
                                                </span>
                                            )}
                                        </div>

                                        {selected && (
                                            <span className="absolute right-2 top-2 z-10 rounded-full bg-[var(--app-accent)] px-2 py-0.5 text-[9px] font-bold text-white">
                                                Dipilih
                                            </span>
                                        )}
                                    </div>

                                    <div className="border-t border-[var(--app-border)] px-2.5 py-2">
                                        <p className="truncate text-xs font-bold text-[var(--app-text)]">
                                            {template.name}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                        Geser ke kiri atau kanan untuk melihat template lainnya.
                    </p>
                </section>

                {/* =================================================
                    WORKSPACE
                ================================================= */}

                <div className="grid h-auto min-h-0 grid-cols-1 overflow-visible rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_12px_40px_rgba(15,23,42,0.06)] lg:min-h-[420px] lg:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]">
                    {/* =================================================
                        LIVE PREVIEW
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
                                    {selectedTemplate.description}
                                </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setZoom((value) => Math.max(50, value - 10))}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                                >
                                    −
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setZoom(100)}
                                    className="h-8 min-w-[52px] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-2 text-[10px] font-black text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                                >
                                    {zoom}%
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setZoom((value) => Math.min(150, value + 10))}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                                >
                                    +
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setZoom(100)}
                                    className="ml-1 h-8 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-3 text-[10px] font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                                >
                                    Fit
                                </button>
                            </div>
                        </div>

                        <div className="min-h-0 flex-1 overflow-auto bg-transparent">
                            <div className="flex min-h-full items-start justify-center p-0">
                                <div
                                    className="w-full min-w-0 origin-top"
                                    style={{ zoom: zoom / 100 }}
                                >
                                    <div className="invoice-template-preview overflow-hidden bg-white">
                                        <Preview
    template={selectedTemplate}
    config={config}
    items={form.items}
    subtotal={templateTaxCalculation.subtotal}
    discount={templateTaxCalculation.discount}
    tax={templateTaxCalculation.netTaxAdjustment}
    total={templateTaxCalculation.total}
    taxBreakdown={templateTaxCalculation.taxBreakdown}
/>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </main>

                    {/* =================================================
                        CUSTOMIZER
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
                                    ["branding", "Brand"],
                                    ["content", "Isi"],
                                    ["layout", "Layout"],
                                    ["colors", "Warna"],
                                    ["elements", "Elemen"],
                                ].map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setEditTab(value)}
                                        className={cn(
                                            "rounded-lg px-1 py-2 text-[9px] font-bold transition",
                                            editTab === value
                                                ? "bg-[var(--app-accent)] text-white"
                                                : "bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto p-4">
                            {/* ================= BRANDING ================= */}
                            {editTab === "branding" && (
                                <div className="space-y-4">
                                    <UploadImage
                                        label="Logo"
                                        value={config.logo_url}
                                        onChange={set("logo_url")}
                                    />

                                    <Toggle
                                        label="Tampilkan logo"
                                        checked={config.show_logo}
                                        onChange={set("show_logo")}
                                    />

                                    <div className="border-t border-[var(--app-border)] pt-4">
                                        <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                            Informasi Bisnis
                                        </p>

                                        <div className="space-y-3">
                                            <InputField label="Nama bisnis" value={config.business_name} onChange={set("business_name")} />
                                            <InputField label="Alamat" value={config.business_address} onChange={set("business_address")} />
                                            <InputField label="Telepon" value={config.business_phone} onChange={set("business_phone")} />
                                            <InputField label="Email" value={config.business_email} onChange={set("business_email")} />
                                            <InputField label="Website" value={config.business_website} onChange={set("business_website")} />
                                        </div>
                                    </div>

                                    <div className="border-t border-[var(--app-border)] pt-4">
                                        <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                            Tanda Tangan
                                        </p>

                                        <UploadImage
                                            label="Signature / TTD"
                                            value={config.signature_url}
                                            onChange={set("signature_url")}
                                        />

                                        <div className="mt-3 space-y-3">
                                            <Toggle label="Tampilkan TTD" checked={config.show_signature} onChange={set("show_signature")} />
                                            <InputField label="Nama" value={config.signature_name} onChange={set("signature_name")} />
                                            <InputField label="Jabatan" value={config.signature_position} onChange={set("signature_position")} />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ================= CONTENT ================= */}
                            {editTab === "content" && (
                                <div className="space-y-4">
                                    <div>
                                        <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                            Konten Invoice
                                        </p>

                                        <div className="space-y-3">
                                            <InputField label="Judul invoice" value={config.invoice_title} onChange={set("invoice_title")} />
                                            <InputField label="Subtitle" value={config.invoice_subtitle} onChange={set("invoice_subtitle")} />
                                            <InputField label="Customer" value={config.customer_name} onChange={set("customer_name")} />
                                            <InputField label="Alamat customer" value={config.customer_address} onChange={set("customer_address")} />
                                            <InputField label="Email customer" value={config.customer_email} onChange={set("customer_email")} />
                                        </div>
                                    </div>

                                    <div className="border-t border-[var(--app-border)] pt-4">
                                        <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                            Bagian Invoice
                                        </p>

                                        <div className="space-y-2">
                                            <Toggle label="Customer" checked={config.show_customer} onChange={set("show_customer")} />
                                            <Toggle label="Items" checked={config.show_items} onChange={set("show_items")} />
                                            <Toggle label="Total" checked={config.show_totals} onChange={set("show_totals")} />
                                            <Toggle label="Catatan" checked={config.show_notes} onChange={set("show_notes")} />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ================= LAYOUT ================= */}
                            {editTab === "layout" && (
                                <div className="space-y-5">
                                    <div>
                                        <p className="mb-2 text-xs font-black text-[var(--app-text)]">
                                            Posisi Header
                                        </p>

                                        <Segmented
                                            field="header_align"
                                            options={[
                                                ["left", "Kiri"],
                                                ["center", "Tengah"],
                                                ["right", "Kanan"],
                                            ]}
                                        />
                                    </div>

                                    <div className="border-t border-[var(--app-border)] pt-4">
                                        <p className="mb-2 text-xs font-black text-[var(--app-text)]">
                                            Kepadatan
                                        </p>

                                        <Segmented
                                            field="density"
                                            options={[
                                                ["compact", "Compact"],
                                                ["comfortable", "Normal"],
                                                ["spacious", "Spacious"],
                                            ]}
                                        />
                                    </div>

                                    <div className="border-t border-[var(--app-border)] pt-4">
                                        <p className="mb-2 text-xs font-black text-[var(--app-text)]">
                                            Bentuk Sudut
                                        </p>

                                        <Segmented
                                            field="border_radius"
                                            options={[
                                                ["small", "Small"],
                                                ["medium", "Medium"],
                                                ["large", "Large"],
                                            ]}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* ================= COLORS ================= */}
                            {editTab === "colors" && (
                                <div className="space-y-3">
                                    <p className="mb-1 text-xs font-black text-[var(--app-text)]">
                                        Warna Invoice
                                    </p>

                                    <ColorInput label="Header" value={config.header_color} onChange={set("header_color")} />
                                    <ColorInput label="Accent" value={config.accent_color} onChange={set("accent_color")} />
                                    <ColorInput label="Text" value={config.text_color} onChange={set("text_color")} />
                                    <ColorInput label="Table" value={config.table_color} onChange={set("table_color")} />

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
                                            ].map((color) => (
                                                <button
                                                    key={color}
                                                    type="button"
                                                    onClick={() => {
                                                        updateConfig("header_color", color);
                                                        updateConfig("text_color", color);
                                                    }}
                                                    className="h-7 rounded-lg border border-white shadow-sm ring-1 ring-slate-200 transition hover:scale-105"
                                                    style={{ backgroundColor: color }}
                                                    title={color}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ================= ELEMENTS ================= */}
                            {editTab === "elements" && (
                                <div className="space-y-2">
                                    <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                        Elemen Invoice
                                    </p>

                                    <Toggle label="Logo" checked={config.show_logo} onChange={set("show_logo")} />
                                    <Toggle label="Customer" checked={config.show_customer} onChange={set("show_customer")} />
                                    <Toggle label="Items" checked={config.show_items} onChange={set("show_items")} />
                                    <Toggle label="Total" checked={config.show_totals} onChange={set("show_totals")} />
                                    <Toggle label="Catatan" checked={config.show_notes} onChange={set("show_notes")} />
                                    <Toggle label="Tanda tangan" checked={config.show_signature} onChange={set("show_signature")} />
                                    <Toggle label="Footer" checked={config.show_footer} onChange={set("show_footer")} />

                                    <div className="mt-5 border-t border-[var(--app-border)] pt-4">
                                        <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                            Style Tabel
                                        </p>

                                        <Segmented
                                            field="table_style"
                                            options={[
                                                ["striped", "Striped"],
                                                ["bordered", "Border"],
                                                ["clean", "Clean"],
                                            ]}
                                        />
                                    </div>

                                    <div className="mt-5 border-t border-[var(--app-border)] pt-4">
                                        <p className="mb-3 text-xs font-black text-[var(--app-text)]">
                                            Footer
                                        </p>

                                        <div className="space-y-3">
                                            <InputField label="Judul footer" value={config.footer_title} onChange={set("footer_title")} />
                                            <InputField label="Isi footer" value={config.footer_text} onChange={set("footer_text")} />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </aside>
                </div>
            </div>
            <UpgradeModal
                open={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                feature="templates"
                limit={2}
            />
        </>
    );
}