import { useMemo } from "react";



const DEFAULT_CONFIG = {

    header_color: "#17335E",

    accent_color: "#DCEBFA",

    text_color: "#26364D",

    table_color: "#EEF3F8",



    business_name: "InvoicePro",

    business_address: "",

    business_phone: "",

    business_email: "",



    invoice_title: "INVOICE",

    invoice_subtitle: "Tagihan Pembayaran",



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



    template_id: 1,

    template_name: "Aurora",

    template_type: "aurora",

};



const TEMPLATE_NAMES = {

    aurora: "Aurora",

    skyline: "Skyline",

    minimalist: "Minimalist",

    corporate: "Corporate",

    blossom: "Blossom",

    elegant: "Elegant",

    "modern-pro": "Modern Pro",

    gradient: "Gradient",

    classic: "Classic",

    premium: "Premium",

    bold: "Bold",

    simple: "Simple",

    business: "Business",

    artistic: "Artistic",

    dark: "Dark Mode",

    colorful: "Colorful",

    editorial: "Editorial",

    luxury: "Luxury",

    modernist: "Modernist",

    geometric: "Geometric",

    organic: "Organic",

    abstract: "Abstract",

    vintage: "Vintage",

    tech: "Tech",

    neon: "Neon",

    clean: "Clean",

    "template-x": "Template X",

    wave: "Wave",

    magazine: "Magazine",

    elite: "Elite",

};



const TEMPLATE_STYLES = {

    aurora: {

        variant: "aurora",

        header: "solid",

        radius: "rounded",

        table: "soft",

    },

    skyline: {

        variant: "skyline",

        header: "topline",

        radius: "rounded",

        table: "lines",

    },

    minimalist: {

        variant: "minimal",

        header: "plain",

        radius: "square",

        table: "lines",

    },

    corporate: {

        variant: "corporate",

        header: "solid",

        radius: "square",

        table: "boxed",

    },

    blossom: {

        variant: "blossom",

        header: "soft",

        radius: "rounded",

        table: "soft",

    },

    elegant: {

        variant: "elegant",

        header: "plain",

        radius: "rounded",

        table: "lines",

    },

    "modern-pro": {

        variant: "modern-pro",

        header: "solid",

        radius: "square",

        table: "striped",

    },

    gradient: {

        variant: "gradient",

        header: "gradient",

        radius: "rounded",

        table: "soft",

    },

    classic: {

        variant: "classic",

        header: "plain",

        radius: "square",

        table: "boxed",

    },

    premium: {

        variant: "premium",

        header: "dark",

        radius: "rounded",

        table: "lines",

    },

    bold: {

        variant: "bold",

        header: "solid",

        radius: "square",

        table: "boxed",

    },

    simple: {

        variant: "simple",

        header: "plain",

        radius: "square",

        table: "lines",

    },

    business: {

        variant: "business",

        header: "topline",

        radius: "square",

        table: "boxed",

    },

    artistic: {

        variant: "artistic",

        header: "soft",

        radius: "rounded",

        table: "soft",

    },

    dark: {

        variant: "dark",

        header: "dark",

        radius: "square",

        table: "dark",

    },

    colorful: {

        variant: "colorful",

        header: "gradient",

        radius: "rounded",

        table: "soft",

    },

    editorial: {

        variant: "editorial",

        header: "plain",

        radius: "square",

        table: "lines",

    },

    luxury: {

        variant: "luxury",

        header: "dark",

        radius: "rounded",

        table: "boxed",

    },

    modernist: {

        variant: "modernist",

        header: "solid",

        radius: "square",

        table: "lines",

    },

    geometric: {

        variant: "geometric",

        header: "solid",

        radius: "square",

        table: "boxed",

    },

    organic: {

        variant: "organic",

        header: "soft",

        radius: "rounded",

        table: "soft",

    },

    abstract: {

        variant: "abstract",

        header: "gradient",

        radius: "rounded",

        table: "boxed",

    },

    vintage: {

        variant: "vintage",

        header: "plain",

        radius: "square",

        table: "boxed",

    },

    tech: {

        variant: "tech",

        header: "dark",

        radius: "square",

        table: "dark",

    },

    neon: {

        variant: "neon",

        header: "dark",

        radius: "rounded",

        table: "dark",

    },

    clean: {

        variant: "clean",

        header: "plain",

        radius: "rounded",

        table: "lines",

    },

    "template-x": {

        variant: "template-x",

        header: "solid",

        radius: "square",

        table: "striped",

    },

    wave: {

        variant: "wave",

        header: "soft",

        radius: "rounded",

        table: "soft",

    },

    magazine: {

        variant: "magazine",

        header: "plain",

        radius: "square",

        table: "lines",

    },

    elite: {

        variant: "elite",

        header: "dark",

        radius: "square",

        table: "boxed",

    },

};



export default function ReviewStep({

    form,

    customers = [],

    onEditTemplate,

}) {

    const selectedCustomer = useMemo(() => {

        return (

            customers.find(

                (customer) =>

                    String(customer.id) ===

                    String(form?.customer_id)

            ) || null

        );

    }, [customers, form?.customer_id]);



    const config = useMemo(() => {
    let templateConfig = form?.template_config;

    if (typeof templateConfig === "string") {
        try {
            templateConfig = JSON.parse(templateConfig);
        } catch {
            templateConfig = {};
        }
    }

    // Ambil aset template yang tersimpan di browser
    let savedAssets = {};

    try {
        savedAssets = JSON.parse(
            localStorage.getItem("invoicepro-template-assets-v1") || "{}"
        );
    } catch {
        savedAssets = {};
    }

    return {
        ...DEFAULT_CONFIG,
        ...(templateConfig || {}),

        // Logo perusahaan
        logo_url:
            form?.company_profile?.logo ||
            templateConfig?.logo_url ||
            savedAssets.logo_url ||
            DEFAULT_CONFIG.logo_url,

        // Tanda tangan perusahaan
        signature_url:
            form?.company_profile?.signature ||
            templateConfig?.signature_url ||
            savedAssets.signature_url ||
            DEFAULT_CONFIG.signature_url,

        // Informasi perusahaan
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
    };
}, [form?.template_config, form?.company_profile]);



    const items = form?.items ?? [];



    const subtotal = useMemo(() => {

        return items.reduce((total, item) => {

            const quantity = Number(item.quantity || 0);

            const unitPrice = Number(item.unit_price || 0);



            return total + quantity * unitPrice;

        }, 0);

    }, [items]);



    const discount = Number(form?.discount || 0);

    const tax = Number(form?.tax || 0);



    const total = Math.max(

        0,

        subtotal - discount + tax

    );



    const currency = form?.currency || "IDR";



    const invoiceNumber =

        form?.invoice_number || "DRAFT";



    const customerName =

        selectedCustomer?.name ||

        "Belum memilih customer";



    const templateType =

        config.template_type ||

        getTemplateType(config.template_name);



    const templateName =

        config.template_name ||

        TEMPLATE_NAMES[templateType] ||

        "Aurora";



    const paymentType =

        form?.payment_type || "one_time";



    const recurringInterval =

        form?.recurring_interval || "monthly";



    return (

        <div className="space-y-5">

            {/* HEADER */}



            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">





                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5">

                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />



                    <span className="text-[10px] font-semibold text-amber-700">

                        Draft

                    </span>

                </div>

            </div>



            {/* MAIN */}



            <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_285px]">

                {/* PREVIEW */}



                <section className="min-w-0">

                    <div className="mb-3 flex items-center justify-between gap-3">

                        <div>

                            <h3 className="text-sm font-bold text-slate-900">

                                Invoice Preview

                            </h3>



                            <p className="mt-0.5 text-[10px] text-slate-400">

                                Tampilan akhir invoice.

                            </p>

                        </div>



                        <button

                            type="button"

                            onClick={onEditTemplate}

                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"

                        >

                            Edit Template

                        </button>

                    </div>



                    <div className="overflow-auto rounded-2xl border border-slate-200 bg-[#F4F5F7] p-4">

                        <div className="mx-auto w-full max-w-[794px]">

                            <InvoicePreview

                                form={form}

                                config={config}

                                customer={selectedCustomer}

                                items={items}

                                subtotal={subtotal}

                                discount={discount}

                                tax={tax}

                                total={total}

                                currency={currency}

                                templateType={templateType}

                            />

                        </div>

                    </div>

                </section>



                {/* SUMMARY */}



                <aside className="min-w-0 space-y-4">

                    <ReviewCard title="Invoice">

                        <SummaryRow

                            label="Nomor"

                            value={invoiceNumber}

                        />



                        <SummaryRow

                            label="Customer"

                            value={customerName}

                        />



                        <SummaryRow

                            label="Tanggal"

                            value={formatDate(

                                form?.issue_date

                            )}

                        />



                        <SummaryRow

                            label="Jatuh tempo"

                            value={formatDate(

                                form?.due_date

                            )}

                        />



                        <SummaryRow

                            label="Item"

                            value={`${items.length} ${

                                items.length === 1

                                    ? "item"

                                    : "items"

                            }`}

                        />

                    </ReviewCard>



                    <ReviewCard title="Template">

                        <div className="flex items-center gap-3">

                            {config.show_logo &&

                            config.logo_url ? (

                                <img

                                    src={

                                        config.logo_url

                                    }

                                    alt="Logo"

                                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"

                                />

                            ) : (

                                <div

                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"

                                    style={{

                                        backgroundColor:

                                            config.header_color,

                                    }}

                                >

                                    <InvoiceIcon />

                                </div>

                            )}



                            <div className="min-w-0">

                                <p className="truncate text-xs font-bold text-slate-800">

                                    {templateName}

                                </p>



                                <p className="mt-0.5 truncate text-[10px] text-slate-400">

                                    {config.business_name ||

                                        "InvoicePro"}

                                </p>

                            </div>

                        </div>

                    </ReviewCard>



                    <ReviewCard title="Payment">

                        <div className="flex items-center justify-between gap-3">

                            <span className="text-[10px] text-slate-400">

                                Tipe pembayaran

                            </span>



                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-bold text-slate-600">

                                {paymentType ===

                                "recurring"

                                    ? "Recurring"

                                    : "One Time"}

                            </span>

                        </div>



                        {paymentType ===

                            "recurring" && (

                            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">

                                <SummaryRow

                                    label="Interval"

                                    value={capitalize(

                                        recurringInterval

                                    )}

                                />



                                <SummaryRow

                                    label="Mulai"

                                    value={formatDate(

                                        form?.recurring_start_date

                                    )}

                                />



                                {form?.recurring_end_date && (

                                    <SummaryRow

                                        label="Berakhir"

                                        value={formatDate(

                                            form?.recurring_end_date

                                        )}

                                    />

                                )}

                            </div>

                        )}

                    </ReviewCard>



                    <ReviewCard>

                        <div className="space-y-2">

                            <AmountRow

                                label="Subtotal"

                                value={formatCurrency(

                                    subtotal,

                                    currency

                                )}

                            />



                            {discount > 0 && (

                                <AmountRow

                                    label="Diskon"

                                    value={`- ${formatCurrency(

                                        discount,

                                        currency

                                    )}`}

                                />

                            )}



                            {tax > 0 && (

                                <AmountRow

                                    label="Pajak"

                                    value={formatCurrency(

                                        tax,

                                        currency

                                    )}

                                />

                            )}

                        </div>



                        <div

                            className="mt-4 flex items-center justify-between gap-3 rounded-xl px-4 py-3"

                            style={{

                                backgroundColor:

                                    config.header_color ||

                                    "#17335E",

                            }}

                        >

                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">

                                Total

                            </span>



                            <span className="text-sm font-black text-white">

                                {formatCurrency(

                                    total,

                                    currency

                                )}

                            </span>

                        </div>

                    </ReviewCard>



                    {form?.notes && (

                        <ReviewCard title="Catatan">

                            <p className="whitespace-pre-line text-[10px] leading-5 text-slate-600">

                                {form.notes}

                            </p>

                        </ReviewCard>

                    )}



                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">

                        <p className="text-[10px] leading-4 text-slate-500">

                            Setelah invoice dibuat, invoice

                            menjadi final dan tidak dapat

                            diedit.

                        </p>

                    </div>

                </aside>

            </div>

        </div>

    );

}



/* =========================================================

   REVIEW CARD

\========================================================= */



function ReviewCard({

    title,

    children,

}) {

    return (

        <div className="rounded-2xl border border-slate-200 bg-white p-4">

            {title && (

                <h3 className="mb-3 text-xs font-bold text-slate-900">

                    {title}

                </h3>

            )}



            {children}

        </div>

    );

}



function SummaryRow({

    label,

    value,

}) {

    return (

        <div className="flex items-center justify-between gap-4 py-1">

            <span className="shrink-0 text-[10px] text-slate-400">

                {label}

            </span>



            <span className="max-w-[165px] truncate text-right text-[10px] font-semibold text-slate-700">

                {value || "—"}

            </span>

        </div>

    );

}



function AmountRow({

    label,

    value,

}) {

    return (

        <div className="flex items-center justify-between gap-4">

            <span className="text-[10px] text-slate-400">

                {label}

            </span>



            <span className="text-[10px] font-semibold text-slate-700">

                {value}

            </span>

        </div>

    );

}



/* =========================================================

   INVOICE PREVIEW

\========================================================= */



function InvoicePreview({

    form,

    config,

    customer,

    items,

    subtotal,

    discount,

    tax,

    total,

    currency,

    templateType,

}) {

    const style =

        TEMPLATE_STYLES[templateType] ||

        TEMPLATE_STYLES.aurora;



    const customerAddress =

        customer?.address ||

        customer?.full_address ||

        "";



    const headerColor =

        config.header_color || "#17335E";



    const accentColor =

        config.accent_color || "#DCEBFA";



    const textColor =

        config.text_color || "#26364D";



    const tableColor =

        config.table_color || "#EEF3F8";



    const businessName =

        config.business_name || "InvoicePro";



    const title =

        config.invoice_title || "INVOICE";



    const subtitle =

        config.invoice_subtitle ||

        "Tagihan Pembayaran";



    const radius =

        style.radius === "rounded"

            ? "rounded-2xl"

            : "rounded-none";



    const isDark =

        style.variant === "dark" ||

        style.variant === "tech" ||

        style.variant === "neon" ||

        style.variant === "elite";



    const headerBackground =

        style.header === "dark"

            ? "#14181F"

            : headerColor;



    return (

        <div

            className={`invoice-print-area invoice-document-canvas overflow-hidden border border-slate-200 shadow-lg ${radius}`}
            style={{ backgroundColor: "#FFFFFF", color: textColor || "#26364D", colorScheme: "light", isolation: "isolate" }}

        >

            {/* TEMPLATE HEADER */}



            <TemplateHeader

                variant={style.variant}

                config={config}

                businessName={businessName}

                title={title}

                subtitle={subtitle}

                headerColor={headerBackground}

                accentColor={accentColor}

                textColor={textColor}

                isDark={isDark}

            />



            <div

                className={

                    style.variant === "compact"

                        ? "px-5 py-5"

                        : "px-7 py-7 sm:px-9"

                }

            >

                {/* META */}



                <InvoiceMeta

                    form={form}

                    title={title}

                    subtitle={subtitle}

                    headerColor={headerColor}

                    accentColor={accentColor}

                    textColor={textColor}

                    variant={style.variant}

                />



                {/* CUSTOMER */}



                {config.show_customer && (

                    <CustomerBlock

                        customer={customer}

                        address={customerAddress}

                        dueDate={form?.due_date}

                        currency={currency}

                        accentColor={accentColor}

                        textColor={textColor}

                        tableColor={tableColor}

                        variant={style.variant}

                    />

                )}



                {/* ITEMS */}



                {config.show_items && (

                    <ItemsTable

                        items={items}

                        currency={currency}

                        textColor={textColor}

                        tableColor={tableColor}

                        variant={style.variant}

                    />

                )}



                {/* TOTALS */}



                {config.show_totals && (

                    <TotalsBlock

                        subtotal={subtotal}

                        discount={discount}

                        tax={tax}

                        total={total}

                        currency={currency}

                        headerColor={headerColor}

                        accentColor={accentColor}

                        textColor={textColor}

                        variant={style.variant}

                    />

                )}



                {/* NOTES */}



                {config.show_notes &&

                    form?.notes && (

                        <div

                            className="mt-7 border-t pt-5"

                            style={{

                                borderColor:

                                    tableColor,

                            }}

                        >

                            <p

                                className="text-[8px] font-bold uppercase tracking-[0.16em]"

                                style={{

                                    color:

                                        accentColor,

                                }}

                            >

                                Catatan

                            </p>



                            <p

                                className="mt-2 whitespace-pre-line text-[9px] leading-5"

                                style={{

                                    color: textColor,

                                }}

                            >

                                {form.notes}

                            </p>

                        </div>

                    )}



                {/* SIGNATURE */}



                {config.show_signature && (

                    <SignatureBlock

                        config={config}

                        textColor={textColor}

                        accentColor={accentColor}

                    />

                )}



                {/* FOOTER */}



                {config.show_footer && (

                    <FooterBlock

                        config={config}

                        textColor={textColor}

                        accentColor={accentColor}

                        tableColor={tableColor}

                    />

                )}

            </div>

        </div>

    );

}



/* =========================================================

   TEMPLATE HEADER

\========================================================= */



function TemplateHeader({

    variant,

    config,

    businessName,

    title,

    subtitle,

    headerColor,

    accentColor,

    textColor,

    isDark,

}) {

    const logo = config.show_logo &&

        config.logo_url ? (

        <img

            src={config.logo_url}

            alt="Business logo"

            className="h-16 w-16 rounded-xl bg-white object-contain p-2"

        />

    ) : (

        <DefaultLogo

            color={

                isDark

                    ? accentColor

                    : headerColor

            }

        />

    );



    if (

        variant === "minimal" ||

        variant === "simple" ||

        variant === "clean" ||

        variant === "classic" ||

        variant === "editorial" ||

        variant === "magazine"

    ) {

        return (

            <div

                className="border-b px-7 py-6 sm:px-9"

                style={{

                    borderColor:

                        accentColor,

                }}

            >

                <div className="flex items-start justify-between gap-6">

                    <div className="min-w-0">

                        <p

                            className="text-xl font-black tracking-tight"

                            style={{

                                color:

                                    textColor,

                            }}

                        >

                            {businessName}

                        </p>



                        <BusinessDetails

                            config={config}

                            textColor={textColor}

                        />

                    </div>



                    <div className="shrink-0">

                        {logo}

                    </div>

                </div>

            </div>

        );

    }



    if (

        variant === "skyline" ||

        variant === "business" ||

        variant === "editorial"

    ) {

        return (

            <div

                className="border-t-8 px-7 py-6 sm:px-9"

                style={{

                    borderTopColor:

                        headerColor,

                }}

            >

                <div className="flex items-start justify-between gap-6">

                    <div className="min-w-0">

                        <p

                            className="text-xl font-black tracking-tight"

                            style={{

                                color:

                                    textColor,

                            }}

                        >

                            {businessName}

                        </p>



                        <BusinessDetails

                            config={config}

                            textColor={textColor}

                        />

                    </div>



                    <div className="shrink-0 text-right">

                        {logo}

                    </div>

                </div>

            </div>

        );

    }



    if (

        variant === "dark" ||

        variant === "tech" ||

        variant === "neon" ||

        variant === "elite" ||

        variant === "premium" ||

        variant === "luxury"

    ) {

        return (

            <div

                className="px-7 py-7 sm:px-9"

                style={{

                    backgroundColor:

                        headerColor,

                }}

            >

                <div className="flex items-start justify-between gap-6">

                    <div className="min-w-0">

                        <p className="text-2xl font-black tracking-tight text-white">

                            {businessName}

                        </p>



                        <BusinessDetails

                            config={config}

                            textColor="rgba(255,255,255,.72)"

                        />

                    </div>



                    <div className="shrink-0">

                        {logo}

                    </div>

                </div>

            </div>

        );

    }



    if (

        variant === "gradient" ||

        variant === "colorful" ||

        variant === "abstract"

    ) {

        return (

            <div

                className="px-7 py-8 sm:px-9"

                style={{

                    background: `linear-gradient(135deg, ${headerColor}, ${accentColor})`,

                }}

            >

                <div className="flex items-start justify-between gap-6">

                    <div className="min-w-0">

                        <p className="text-2xl font-black tracking-tight text-white">

                            {businessName}

                        </p>



                        <BusinessDetails

                            config={config}

                            textColor="rgba(255,255,255,.78)"

                        />

                    </div>



                    <div className="shrink-0">

                        {logo}

                    </div>

                </div>

            </div>

        );

    }



    if (

        variant === "blossom" ||

        variant === "artistic" ||

        variant === "organic" ||

        variant === "wave"

    ) {

        return (

            <div

                className="px-7 py-7 sm:px-9"

                style={{

                    backgroundColor:

                        accentColor,

                }}

            >

                <div className="flex items-start justify-between gap-6">

                    <div className="min-w-0">

                        <p

                            className="text-2xl font-black tracking-tight"

                            style={{

                                color:

                                    headerColor,

                            }}

                        >

                            {businessName}

                        </p>



                        <BusinessDetails

                            config={config}

                            textColor={textColor}

                        />

                    </div>



                    <div className="shrink-0">

                        {logo}

                    </div>

                </div>

            </div>

        );

    }



    if (

        variant === "bold" ||

        variant === "geometric" ||

        variant === "modern-pro" ||

        variant === "template-x"

    ) {

        return (

            <div

                className="px-7 py-6 sm:px-9"

                style={{

                    backgroundColor:

                        headerColor,

                }}

            >

                <div className="flex items-center justify-between gap-6">

                    <div className="min-w-0">

                        <p className="text-2xl font-black uppercase tracking-tight text-white">

                            {businessName}

                        </p>



                        <BusinessDetails

                            config={config}

                            textColor="rgba(255,255,255,.75)"

                        />

                    </div>



                    <div className="shrink-0">

                        {logo}

                    </div>

                </div>

            </div>

        );

    }



    return (

        <div

            className="px-7 py-7 sm:px-9"

            style={{

                backgroundColor:

                    headerColor,

            }}

        >

            <div className="flex items-start justify-between gap-6">

                <div className="min-w-0">

                    <p className="text-2xl font-black tracking-tight text-white">

                        {businessName}

                    </p>



                    <BusinessDetails

                        config={config}

                        textColor="rgba(255,255,255,.76)"

                    />

                </div>



                <div className="shrink-0">

                    {logo}

                </div>

            </div>

        </div>

    );

}



/* =========================================================

   BUSINESS DETAILS

\========================================================= */



function BusinessDetails({

    config,

    textColor,

}) {

    const values = [

        config.business_address,

        config.business_phone,

        config.business_email,

        config.business_website,

    ].filter(Boolean);



    if (!values.length) {

        return null;

    }



    return (

        <div className="mt-3 space-y-0.5">

            {values.map((value, index) => (

                <p

                    key={`${value}-${index}`}

                    className="text-[9px] leading-4"

                    style={{

                        color: textColor,

                    }}

                >

                    {value}

                </p>

            ))}

        </div>

    );

}



/* =========================================================

   INVOICE META

\========================================================= */



function InvoiceMeta({

    form,

    title,

    subtitle,

    headerColor,

    accentColor,

    textColor,

    variant,

}) {

    const centered =

        variant === "elegant" ||

        variant === "vintage";



    return (

        <div

            className={`flex gap-5 ${

                centered

                    ? "flex-col items-center text-center"

                    : "items-start justify-between"

            }`}

        >

            <div>

                <p

                    className="text-3xl font-black tracking-tight"

                    style={{

                        color: headerColor,

                    }}

                >

                    {title}

                </p>



                <p

                    className="mt-1 text-[10px] font-semibold"

                    style={{

                        color: accentColor,

                    }}

                >

                    {subtitle}

                </p>



                <p

                    className="mt-2 text-[9px] font-medium"

                    style={{

                        color: textColor,

                    }}

                >

                    #{form?.invoice_number || "DRAFT"}

                </p>

            </div>



            <div

                className={

                    centered

                        ? "text-center"

                        : "text-right"

                }

            >

                <MetaItem

                    label="Tanggal"

                    value={formatDate(

                        form?.issue_date

                    )}

                    color={textColor}

                />



                <div className="mt-3">

                    <MetaItem

                        label="Jatuh Tempo"

                        value={formatDate(

                            form?.due_date

                        )}

                        color={textColor}

                    />

                </div>

            </div>

        </div>

    );

}



function MetaItem({

    label,

    value,

    color,

}) {

    return (

        <>

            <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">

                {label}

            </p>



            <p

                className="mt-1 text-[10px] font-semibold"

                style={{

                    color,

                }}

            >

                {value}

            </p>

        </>

    );

}



/* =========================================================

   CUSTOMER

\========================================================= */



function CustomerBlock({

    customer,

    address,

    dueDate,

    currency,

    accentColor,

    textColor,

    tableColor,

    variant,

}) {

    return (

        <div

            className="mt-7 border-t pt-5"

            style={{

                borderColor:

                    tableColor,

            }}

        >

            <p

                className="text-[8px] font-bold uppercase tracking-[0.16em]"

                style={{

                    color: accentColor,

                }}

            >

                Bill To

            </p>



            <div

                className={`mt-3 grid gap-5 ${

                    variant === "magazine" ||

                    variant === "editorial"

                        ? "sm:grid-cols-[1fr_180px]"

                        : "sm:grid-cols-2"

                }`}

            >

                <div>

                    <p

                        className="text-sm font-bold"

                        style={{

                            color: textColor,

                        }}

                    >

                        {customer?.name ||

                            "Belum memilih customer"}

                    </p>



                    {customer?.email && (

                        <p className="mt-1 text-[9px] text-slate-400">

                            {customer.email}

                        </p>

                    )}



                    {address && (

                        <p className="mt-1 max-w-md text-[9px] leading-4 text-slate-400">

                            {address}

                        </p>

                    )}

                </div>



                <div className="sm:text-right">

                    <MetaItem

                        label="Jatuh Tempo"

                        value={formatDate(

                            dueDate

                        )}

                        color={textColor}

                    />



                    <div className="mt-3">

                        <MetaItem

                            label="Mata Uang"

                            value={currency}

                            color={textColor}

                        />

                    </div>

                </div>

            </div>

        </div>

    );

}



/* =========================================================

   ITEMS TABLE

\========================================================= */



function ItemsTable({

    items,

    currency,

    textColor,

    tableColor,

    variant,

}) {

    const headerStyle =

        variant === "dark" ||

        variant === "tech" ||

        variant === "neon"

            ? {

                  backgroundColor:

                      textColor,

                  color: "white",

              }

            : {

                  backgroundColor:

                      tableColor,

                  color: textColor,

              };



    return (

        <div

            className="mt-7 overflow-hidden border"

            style={{

                borderColor: tableColor,

            }}

        >

            <table className="w-full border-collapse">

                <thead>

                    <tr style={headerStyle}>

                        <th className="px-3 py-3 text-left text-[8px] font-bold uppercase tracking-wider sm:px-4">

                            Item

                        </th>



                        <th className="px-2 py-3 text-right text-[8px] font-bold uppercase tracking-wider">

                            Harga

                        </th>



                        <th className="px-2 py-3 text-center text-[8px] font-bold uppercase tracking-wider">

                            Qty

                        </th>



                        <th className="px-3 py-3 text-right text-[8px] font-bold uppercase tracking-wider sm:px-4">

                            Total

                        </th>

                    </tr>

                </thead>



                <tbody>

                    {items.length === 0 ? (

                        <tr>

                            <td

                                colSpan="4"

                                className="px-4 py-8 text-center text-[10px] text-slate-400"

                            >

                                Belum ada item.

                            </td>

                        </tr>

                    ) : (

                        items.map(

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

                                    quantity *

                                    price;



                                return (

                                    <tr

                                        key={

                                            item.id ??

                                            item.product_id ??

                                            index

                                        }

                                        className={

                                            variant ===

                                                "striped" ||

                                            index % 2 ===

                                                1

                                                ? "border-t bg-slate-50/50"

                                                : "border-t"

                                        }

                                        style={{

                                            borderColor:

                                                tableColor,

                                        }}

                                    >

                                        <td className="px-3 py-3.5 sm:px-4">

                                            <p

                                                className="text-[10px] font-semibold"

                                                style={{

                                                    color:

                                                        textColor,

                                                }}

                                            >

                                                {item.product_name ||

                                                    item.description ||

                                                    "Item"}

                                            </p>



                                            {item.description &&

                                                item.product_name && (

                                                    <p className="mt-0.5 text-[8px] text-slate-400">

                                                        {

                                                            item.description

                                                        }

                                                    </p>

                                                )}

                                        </td>



                                        <td

                                            className="px-2 py-3.5 text-right text-[9px]"

                                            style={{

                                                color:

                                                    textColor,

                                            }}

                                        >

                                            {formatCurrency(

                                                price,

                                                currency

                                            )}

                                        </td>



                                        <td

                                            className="px-2 py-3.5 text-center text-[9px]"

                                            style={{

                                                color:

                                                    textColor,

                                            }}

                                        >

                                            {quantity}

                                        </td>



                                        <td

                                            className="px-3 py-3.5 text-right text-[9px] font-bold sm:px-4"

                                            style={{

                                                color:

                                                    textColor,

                                            }}

                                        >

                                            {formatCurrency(

                                                amount,

                                                currency

                                            )}

                                        </td>

                                    </tr>

                                );

                            }

                        )

                    )}

                </tbody>

            </table>

        </div>

    );

}



/* =========================================================

   TOTALS

\========================================================= */



function TotalsBlock({

    subtotal,

    discount,

    tax,

    total,

    currency,

    headerColor,

    accentColor,

    textColor,

    variant,

}) {

    const totalColor =

        variant === "dark" ||

        variant === "tech" ||

        variant === "neon"

            ? textColor

            : headerColor;



    return (

        <div className="mt-6 flex justify-end">

            <div className="w-full max-w-sm">

                <div className="space-y-2">

                    <AmountRow

                        label="Subtotal"

                        value={formatCurrency(

                            subtotal,

                            currency

                        )}

                    />



                    {discount > 0 && (

                        <AmountRow

                            label="Diskon"

                            value={`- ${formatCurrency(

                                discount,

                                currency

                            )}`}

                        />

                    )}



                    {tax > 0 && (

                        <AmountRow

                            label="Pajak"

                            value={formatCurrency(

                                tax,

                                currency

                            )}

                        />

                    )}

                </div>



                <div

                    className="mt-4 flex items-center justify-between gap-4 px-4 py-3"

                    style={{

                        backgroundColor:

                            totalColor,

                    }}

                >

                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">

                        Total

                    </span>



                    <span className="text-sm font-black text-white">

                        {formatCurrency(

                            total,

                            currency

                        )}

                    </span>

                </div>

            </div>

        </div>

    );

}



/* =========================================================

   SIGNATURE

\========================================================= */



function SignatureBlock({

    config,

    textColor,

    accentColor,

}) {

    if (

        !config.signature_url &&

        !config.signature_name

    ) {

        return null;

    }



    return (

        <div className="mt-8 flex justify-end">

            <div className="w-40 text-center">

                {config.signature_url ? (

                    <img

                        src={config.signature_url}

                        alt="Signature"

                        className="mx-auto h-14 w-28 object-contain"

                    />

                ) : (

                    <div className="h-14" />

                )}



                <div className="border-t border-slate-300 pt-2">

                    <p

                        className="text-[9px] font-bold"

                        style={{

                            color: textColor,

                        }}

                    >

                        {config.signature_name}

                    </p>



                    {config.signature_position && (

                        <p

                            className="mt-0.5 text-[8px]"

                            style={{

                                color:

                                    accentColor,

                            }}

                        >

                            {

                                config.signature_position

                            }

                        </p>

                    )}

                </div>

            </div>

        </div>

    );

}



/* =========================================================

   FOOTER

\========================================================= */



function FooterBlock({

    config,

    textColor,

    accentColor,

    tableColor,

}) {

    return (

        <div

            className="mt-8 border-t pt-5"

            style={{

                borderColor: tableColor,

            }}

        >

            <div className="flex items-end justify-between gap-5">

                <div>

                    <p

                        className="text-lg font-black"

                        style={{

                            color: accentColor,

                        }}

                    >

                        {config.footer_title ||

                            "Terima kasih"}

                    </p>



                    <p

                        className="mt-1 text-[8px]"

                        style={{

                            color: textColor,

                        }}

                    >

                        {config.footer_text ||

                            "Terima kasih atas kepercayaannya."}

                    </p>

                </div>



                <div className="text-right">

                    <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">

                        InvoicePro

                    </p>



                    <p

                        className="mt-1 text-[8px]"

                        style={{

                            color: textColor,

                        }}

                    >

                        Invoice resmi

                    </p>

                </div>

            </div>

        </div>

    );

}



/* =========================================================

   DEFAULT LOGO

\========================================================= */



function DefaultLogo({

    color = "#17335E",

}) {

    return (

        <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white">

            <svg

                width="38"

                height="38"

                viewBox="0 0 64 64"

                fill="none"

            >

                <rect

                    x="11"

                    y="8"

                    width="42"

                    height="48"

                    rx="4"

                    fill={color}

                />



                <path

                    d="M21 20H43"

                    stroke="white"

                    strokeWidth="4"

                    strokeLinecap="round"

                />



                <path

                    d="M21 30H43"

                    stroke="white"

                    strokeWidth="4"

                    strokeLinecap="round"

                />



                <path

                    d="M21 40H35"

                    stroke="white"

                    strokeWidth="4"

                    strokeLinecap="round"

                />



                <path

                    d="M21 49H30"

                    stroke="white"

                    strokeWidth="4"

                    strokeLinecap="round"

                />

            </svg>

        </div>

    );

}



/* =========================================================

   ICON

\========================================================= */



function InvoiceIcon() {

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

            <path d="M6 3h12v18H6z" />

            <path d="M9 7h6" />

            <path d="M9 11h6" />

            <path d="M9 15h4" />

        </svg>

    );

}



/* =========================================================

   HELPERS

\========================================================= */



function getTemplateType(name) {

    if (!name) {

        return "aurora";

    }



    const normalized = String(name)

        .toLowerCase()

        .trim();



    const found = Object.entries(

        TEMPLATE_NAMES

    ).find(

        ([, templateName]) =>

            templateName.toLowerCase() ===

            normalized

    );



    return found?.[0] || "aurora";

}



function capitalize(value) {

    if (!value) {

        return "—";

    }



    return (

        value.charAt(0).toUpperCase() +

        value.slice(1)

    );

}



function formatCurrency(

    value,

    currency = "IDR"

) {

    try {

        return new Intl.NumberFormat(

            "id-ID",

            {

                style: "currency",

                currency,

                maximumFractionDigits: 0,

            }

        ).format(Number(value || 0));

    } catch {

        return `${currency} ${Number(

            value || 0

        ).toLocaleString("id-ID")}`;

    }

}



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