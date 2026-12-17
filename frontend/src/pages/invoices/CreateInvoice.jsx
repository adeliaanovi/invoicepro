import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { getCustomers } from "../../api/customers";
import { getProducts } from "../../api/products";
import { getCompanyProfile, getCompanySignatureImage } from "../../api/company";
import {
    getInvoices,
    getInvoice,
    createInvoice,
    updateInvoice,
} from "../../api/invoices";

import InvoiceStepper from "../../components/invoice/InvoiceStepper";
import CustomerStep from "../../components/invoice/CustomerStep";
import ItemsStep from "../../components/invoice/ItemsStep";
import TemplateStep, {
    TEMPLATES,
    findTemplate,
    buildTemplateConfig,
} from "../../components/invoice/TemplateStep";
import ReviewStep from "../../components/invoice/ReviewStep";
import ConfirmModal from "../../components/ConfirmModal";
import { getTaxTypes } from "../../api/taxes";

/*
|--------------------------------------------------------------------------
| Generate invoice number
|--------------------------------------------------------------------------
|
| Format:
| INV-2026-001
| INV-2026-002
| INV-2026-003
|
*/

function generateInvoiceNumber(invoices = []) {
    const year = new Date().getFullYear();

    const prefix = `INV-${year}-`;

    let highestNumber = 0;

    invoices.forEach((invoice) => {
        const number = invoice?.invoice_number;

        if (
            typeof number !== "string" ||
            !number.startsWith(prefix)
        ) {
            return;
        }

        const suffix = number.substring(prefix.length);

        const parsed = parseInt(suffix, 10);

        if (
            !Number.isNaN(parsed) &&
            parsed > highestNumber
        ) {
            highestNumber = parsed;
        }
    });

    const nextNumber = highestNumber + 1;

    return `${prefix}${String(nextNumber).padStart(3, "0")}`;
}

/*
|--------------------------------------------------------------------------
| Initial Form
|--------------------------------------------------------------------------
*/

const defaultTemplate = TEMPLATES[0];

const initialForm = {
    customer_id: "",
    invoice_number: "",
    issue_date: "",
    due_date: "",
    auto_reminder: true,
    discount: 0,
    tax: 0,
    taxes: [],
    currency: "IDR",
    status: "draft",
    notes: "",
    template_id: defaultTemplate.id,
    template_config: buildTemplateConfig(defaultTemplate),
    items: [],
    company_profile: {
        business_name: "",
        address: "",
        phone: "",
        email: "",
        website: "",
        logo: null,
        signature: null,
    },

    /*
    - Payment
    */
    payment_type: "one_time",
    payment_gateway: null,

    /*
    - Recurring
    */
    recurring_interval: "monthly",
    recurring_start_date: "",
    recurring_end_date: "",

    /*
    - Frontend-only customer contact information.
    */
    customer_email: "",
    customer_phone: "",
};

function readLocalProductImages(userId) {
    const images = {};
    const keys = [
        "invoicepro-product-images-v1",
        "invoicepro-product-images-v1-guest",
        userId ? ("invoicepro-product-images-v1-" + userId) : null,
    ].filter(Boolean);
    if (typeof window !== "undefined") {
        try {
            for (let i = 0; i < window.localStorage.length; i++) {
                const k = window.localStorage.key(i);
                if (k && k.startsWith("invoicepro-product-images-v1")) {
                    keys.push(k);
                }
            }
        } catch {}
    }
    for (const key of keys) {
        try {
            const raw = window.localStorage.getItem(key);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object") {
                    Object.assign(images, parsed);
                }
            }
        } catch {}
    }
    return images;
}

export default function CreateInvoice() {
    const navigate = useNavigate();
    const location = useLocation();
    const { id } = useParams();
    const isEditMode = Boolean(id);
    const { user } = useAuth();

    /*
    |--------------------------------------------------------------------------
    | State
    |--------------------------------------------------------------------------
    */

    const [step, setStep] = useState(1);

    const [customers, setCustomers] = useState([]);
    const [taxTypes, setTaxTypes] = useState([]);
    const [products, setProducts] = useState([]);

    const [loadingData, setLoadingData] = useState(true);

    const [saving, setSaving] = useState(false);

    const [validationModal, setValidationModal] = useState({
        open: false,
        title: "",
        message: "",
    });

    // Mencegah halaman scroll saat popup validasi terbuka
    // Tanpa mengubah position, width, atau overflow halaman
    useEffect(() => {
        if (!validationModal.open) return;

        const preventScroll = (event) => {
            event.preventDefault();
        };

        const preventScrollKeys = (event) => {
            const blockedKeys = [
                "ArrowUp",
                "ArrowDown",
                "PageUp",
                "PageDown",
                "Home",
                "End",
                " ",
            ];

            if (
                blockedKeys.includes(event.key) &&
                !["INPUT", "TEXTAREA", "SELECT"].includes(
                    document.activeElement?.tagName
                )
            ) {
                event.preventDefault();
            }
        };

        window.addEventListener("wheel", preventScroll, {
            passive: false,
        });

        window.addEventListener("touchmove", preventScroll, {
            passive: false,
        });

        window.addEventListener("keydown", preventScrollKeys);

        return () => {
            window.removeEventListener("wheel", preventScroll);
            window.removeEventListener("touchmove", preventScroll);
            window.removeEventListener("keydown", preventScrollKeys);
        };
    }, [validationModal.open]);

    const showValidation = (message, title = "Validasi Invoice") => {
        setValidationModal({
            open: true,
            title,
            message,
        });
    };

    const closeValidation = () => {
        setValidationModal({
            open: false,
            title: "",
            message: "",
        });
    };

    const [form, setForm] = useState(initialForm);

    const selectedCustomer = customers.find(
        (customer) =>
            customer.id === form.customer_id
    );

    console.log("SELECTED CUSTOMER:", selectedCustomer);

    /*
    |--------------------------------------------------------------------------
    | Template selected from Templates page
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        if (isEditMode) return;
        const selectedTemplateId =
            location.state?.templateId;

        if (!selectedTemplateId) {
            return;
        }

        const selectedTemplate = findTemplate(selectedTemplateId);

        if (!selectedTemplate) {
            return;
        }

        setForm((current) => ({
            ...current,
            template_id: selectedTemplate.id,
            template_config: buildTemplateConfig(
                selectedTemplate,
                current.template_config,
                current.company_profile
            ),
        }));

        navigate(location.pathname, {
            replace: true,
            state: null,
        });
    }, [
        location.state?.templateId,
        location.pathname,
        navigate,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Load Customers, Products, Invoices
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        if (!products.length) return;
        const localImages = readLocalProductImages(user?.id);
        setProducts((prev) =>
            prev.map((p) => ({
                ...p,
                local_image: p.local_image || localImages[p.id] || null,
            }))
        );
    }, [user?.id]);

    async function loadData() {
        try {
            setLoadingData(true);

            const [
                customerData,
                productData,
                invoiceData,
                taxTypeData,
            ] = await Promise.all([
                getCustomers(),
                getProducts(),
                getInvoices(),
                getTaxTypes().catch((error) => {
                    console.warn(
                        "Failed to load tax types. Continuing without tax options.",
                        error
                    );
                    return [];
                }),
            ]);

            let companyData = {
                company_profile: {},
            };

            try {
                companyData = await getCompanyProfile();
            } catch (error) {
                console.warn(
                    "Company profile not found, using empty data."
                );
            }

            // Ambil blob URL signature dari backend (private Supabase Storage)
            let signatureBlobUrl = null;

            if (companyData?.company_profile?.signature_url) {
                try {
                    signatureBlobUrl = await getCompanySignatureImage();
                } catch (error) {
                    console.warn(
                        "Signature image not found or failed to load.",
                        error
                    );
                }
            }

            const customerList =
                customerData?.customers ??
                customerData ??
                [];

            const productList =
                productData?.products ??
                productData ??
                [];

            const invoiceList =
                invoiceData?.invoices ??
                invoiceData ??
                [];

            setCustomers(customerList);
            setTaxTypes(
                Array.isArray(taxTypeData) ? taxTypeData : []
            );

            // Inject gambar dari localStorage (diunggah di halaman Products)
            const localImages = readLocalProductImages(user?.id);
            const enrichedProducts = productList.map((p) => ({
                ...p,
                // image_full_url datang dari backend (Laravel accessor)
                // local_image adalah fallback dari localStorage
                local_image: localImages[p.id] || p.local_image || null,
            }));
            setProducts(enrichedProducts);

            const company = companyData?.company_profile || {};
            const logoUrl = company.logo_url || "";
            const signatureUrl = signatureBlobUrl || "";

            const companyProfile = {
                business_name: company.company_name || "",
                company_name: company.company_name || "",
                address: company.address || "",
                phone: company.phone || "",
                email: company.email || "",
                website: company.website || "",
                logo: logoUrl,
                logo_url: logoUrl,
                signature: signatureUrl,
                signature_url: signatureUrl,
                bank_name: company.bank_name || "",
                bank_account_name: company.bank_account_name || "",
                bank_account_number: company.bank_account_number || "",
                invoice_footer: company.invoice_footer || "",
            };

            setForm((current) => {
                const currentTmpl = findTemplate(
                    current.template_config?.template_id ?? current.template_id ?? 1
                );

                const nextTemplateConfig = buildTemplateConfig(
                    currentTmpl,
                    current.template_config,
                    companyProfile
                );

                return {
                    ...current,
                    template_id: currentTmpl.id,
                    template_config: nextTemplateConfig,
                    company_profile: companyProfile,
                };
            });

            /*
            - Automatically generate
            - the next invoice number.
            */
            const nextInvoiceNumber =
                generateInvoiceNumber(invoiceList);

            /*
            - Set today's date
            - if not already available.
            */
            const today =
                new Date()
                    .toISOString()
                    .split("T")[0];

            setForm((current) => ({
                ...current,

                invoice_number:
                    current.invoice_number ||
                    nextInvoiceNumber,

                issue_date:
                    current.issue_date ||
                    today,

                recurring_start_date:
                    current.recurring_start_date ||
                    today,
            }));

            // Load detail invoice ketika halaman dibuka dalam mode edit.
            if (isEditMode && id) {
                const detailResponse = await getInvoice(id);
                const invoice = detailResponse?.invoice;

                if (!invoice) {
                    throw new Error("Detail invoice tidak ditemukan.");
                }

                const templateId =
                    invoice.template_id ??
                    invoice.template_config?.template_id ??
                    defaultTemplate.id;

                const selectedTemplate =
                    findTemplate(templateId) || defaultTemplate;

                const invoiceItems = (invoice.items || []).map((item) => ({
                    ...item,

                    product_id: item.product_id ?? null,

                    product_name:
                        item.product_name ||
                        item.product?.name ||
                        item.description ||
                        "Item",

                    description:
                        item.description ||
                        item.product_name ||
                        item.product?.name ||
                        "Item",

                    quantity: Number(item.quantity ?? 1),

                    unit_price: Number(item.unit_price ?? 0),
                    taxes: (item.taxes || []).map((tax) => ({
                        tax_type_id: Number(tax.tax_type_id),
                        price_mode: tax.price_mode || "exclusive",
                    })),
                }));

                const recurring =
                    invoice.recurring_payment ||
                    invoice.recurringPayment ||
                    {};

                setForm((current) => ({
                    ...current,

                    customer_id: invoice.customer_id ?? "",

                    invoice_number: invoice.invoice_number ?? "",

                    issue_date: invoice.issue_date?.slice(0, 10) ?? "",

                    due_date: invoice.due_date?.slice(0, 10) ?? "",

                    auto_reminder: invoice.auto_reminder ?? true,

                    discount: Number(invoice.discount ?? 0),
                    tax: Number(invoice.tax ?? 0),

                    taxes: (invoice.taxes || []).map((tax) => ({
                        tax_type_id: Number(tax.tax_type_id),
                        price_mode: tax.price_mode || "exclusive",
                    })),

                    currency: invoice.currency || "IDR",

                    status: invoice.status || "draft",

                    notes: invoice.notes || "",

                    template_id: selectedTemplate.id,

                    template_config: buildTemplateConfig(
                        selectedTemplate,
                        invoice.template_config || {},
                        current.company_profile
                    ),

                    items: invoiceItems,

                    payment_type: invoice.payment_type || "one_time",

                    payment_gateway: invoice.payment_gateway ?? null,

                    recurring_interval:
                        invoice.recurring_interval ||
                        recurring.interval ||
                        "monthly",

                    recurring_start_date:
                        invoice.recurring_start_date ||
                        recurring.start_date ||
                        "",

                    recurring_end_date:
                        invoice.recurring_end_date ||
                        recurring.end_date ||
                        "",

                    customer_email: invoice.customer?.email || "",

                    customer_phone: invoice.customer?.phone || "",
                }));
            }
        } catch (error) {
            console.error(
                "Failed to load invoice data:",
                error
            );

            window.alert(
                "Failed to load customers, products, or invoice data."
            );
        } finally {
            setLoadingData(false);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Validate Payment
    |--------------------------------------------------------------------------
    */

    function validatePayment() {
        /*
        - One-time payment
        */
        if (form.payment_type === "one_time") {
            return true;
        }

        /*
        - Recurring payment
        */
        if (form.payment_type === "recurring") {
            if (!form.recurring_interval) {
                window.alert(
                    "Please select a recurring interval."
                );

                return false;
            }

            if (!form.recurring_start_date) {
                window.alert(
                    "Please select a recurring start date."
                );

                return false;
            }

            if (
                form.recurring_end_date &&
                form.recurring_end_date <
                    form.recurring_start_date
            ) {
                window.alert(
                    "Recurring end date cannot be earlier than the start date."
                );

                return false;
            }

            return true;
        }

        window.alert(
            "Please select a valid payment type."
        );

        return false;
    }

    /*
    |--------------------------------------------------------------------------
    | Save Invoice
    |--------------------------------------------------------------------------
    */

    async function saveInvoice(status = "draft") {
        /*
        - Customer validation
        */
        if (!form.customer_id) {
            showValidation(
                "Silakan pilih customer terlebih dahulu sebelum melanjutkan pembuatan invoice.",
                "Customer Belum Dipilih"
            );

            setStep(1);

            return;
        }

        /*
        - Items
        */
        if (
            step === 2 &&
            form.items.length === 0
        ) {
            showValidation(
                "Silakan tambahkan minimal satu produk atau layanan sebelum melanjutkan pembuatan invoice."
            );

            return;
        }

        /*
        - Invoice number validation
        */
        if (
            !form.invoice_number ||
            !form.invoice_number.trim()
        ) {
            window.alert(
                "Please enter an invoice number."
            );

            setStep(1);

            return;
        }

        /*
        - Payment validation
        */
        if (!validatePayment()) {
            return;
        }

        try {
            setSaving(true);

            /*
            - Normalize invoice items
            - before sending to Laravel.
            */
            const normalizedItems = form.items.map((item) => ({
                ...item,

                product_id: item.product_id ? Number(item.product_id) : null,

                product_name:
                    item.product_name ||
                    item.description ||
                    "Item",

                description:
                    item.description ||
                    item.product_name ||
                    "Item",

                quantity: Number(item.quantity || 0),

                unit_price: Number(item.unit_price || 0),
            }));

            /*
            - Payment gateway is currently
            - not being used.
            *
            - Keep it null until a real
            - payment gateway is integrated.
            */
            const paymentGateway =
                form.payment_type === "one_time" ||
                form.payment_type === "recurring"
                    ? null
                    : null;

            const selectedTmpl = findTemplate(
                form.template_config?.template_id ??
                form.template_id ??
                1
            );

            // Periksa paket user
            const isPro = user?.subscription?.plan?.slug === "pro";

            // User Free hanya boleh menggunakan template 01–03
            if (!isPro && Number(selectedTmpl.id) > 3) {
                showValidation(
                    "Template ini hanya tersedia untuk pengguna Pro. Silakan pilih Template 01, 02, atau 03.",
                    "Template Premium"
                );
                return;
            }

            const finalTemplateConfig = buildTemplateConfig(
                selectedTmpl,
                form.template_config,
                form.company_profile
            );

            const payload = {
                ...form,

                invoice_number: form.invoice_number.trim(),
                status,

                // Gunakan ID template yang benar-benar dipilih
                template_id: selectedTmpl.id,

                template_config: finalTemplateConfig,

                tax: Number(form.tax || 0),
                discount: Number(form.discount || 0),

                payment_type: form.payment_type,
                payment_gateway: paymentGateway,

                recurring_interval:
                    form.payment_type === "recurring"
                        ? form.recurring_interval
                        : null,

                recurring_start_date:
                    form.payment_type === "recurring"
                        ? form.recurring_start_date
                        : null,

                recurring_end_date:
                    form.payment_type === "recurring"
                        ? form.recurring_end_date || null
                        : null,

                items: normalizedItems,
            };

            console.log("DEBUG TEMPLATE:", {
                userPlan: user?.subscription?.plan?.slug,
                selectedTemplateId: selectedTmpl.id,
                payloadTemplateId: payload.template_id,
                configTemplateId: payload.template_config?.template_id,
            });

            /*
            - Create or update invoice
            */
            const response = isEditMode
                ? await updateInvoice(id, payload)
                : await createInvoice(payload);

            console.log(
                isEditMode ? "Invoice updated:" : "Invoice created:",
                response
            );

            /*
            - Go to invoice list + kirim state untuk toast
            */
            navigate("/invoices", {
                replace: true,
                state: {
                    invoiceCreated: !isEditMode,
                    invoiceUpdated: isEditMode,
                    invoiceType: form.payment_type,
                },
            });
        } catch (error) {
            console.error(
                "Failed to create invoice:",
                error
            );

            const backendMessage =
                error?.response?.data
                    ?.message || "";

            /*
            - Laravel validation errors
            */
            const validationErrors =
                error?.response?.data
                    ?.errors;

            if (
                validationErrors &&
                typeof validationErrors === "object"
            ) {
                const firstError =
                    Object.values(validationErrors)?.[0]?.[0];

                if (firstError) {
                    const isCompanyError =
                        firstError.toLowerCase().includes("profil perusahaan") ||
                        firstError.toLowerCase().includes("company profile");

                    showValidation(
                        firstError,
                        isCompanyError
                            ? "Profil Perusahaan Belum Lengkap"
                            : "Data Invoice Belum Lengkap"
                    );

                    return;
                }
            }

            /*
            - Duplicate invoice number
            *
            - Automatically generate
            - a new number.
            */
            if (
                backendMessage
                    .toLowerCase()
                    .includes(
                        "invoice number already exists"
                    )
            ) {
                try {
                    const invoiceData =
                        await getInvoices();

                    const invoiceList =
                        invoiceData?.invoices ??
                        invoiceData ??
                        [];

                    const newInvoiceNumber =
                        generateInvoiceNumber(
                            invoiceList
                        );

                    setForm(
                        (current) => ({
                            ...current,

                            invoice_number:
                                newInvoiceNumber,
                        })
                    );

                    window.alert(
                        `Invoice number already exists.\n\nA new invoice number has been generated:\n${newInvoiceNumber}\n\nPlease click Create Invoice again.`
                    );

                    setStep(1);
                } catch {
                    window.alert(
                        "Invoice number already exists. Please enter another invoice number."
                    );

                    setStep(1);
                }

                return;
            }

            const message =
                backendMessage ||
                "Gagal membuat invoice. Silakan periksa kembali data yang dimasukkan.";

            const isCompanyError =
                message.toLowerCase().includes("profil perusahaan") ||
                message.toLowerCase().includes("company profile");

            showValidation(
                message,
                isCompanyError
                    ? "Profil Perusahaan Belum Lengkap"
                    : "Gagal Membuat Invoice"
            );
        } finally {
            setSaving(false);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Next Step
    |--------------------------------------------------------------------------
    */

    function goNext() {
        /*
        - Customer
        */
        if (
            step === 1 &&
            !form.customer_id
        ) {
            showValidation(
                "Silakan pilih customer terlebih dahulu sebelum melanjutkan pembuatan invoice.",
                "Customer Belum Dipilih"
            );

            return;
        }

        /*
        - Items
        */
        if (
            step === 2 &&
            (
                !form.items ||
                form.items.length === 0
            )
        ) {
            showValidation(
                "Silakan tambahkan minimal satu produk atau layanan sebelum melanjutkan.",
                "Produk Belum Ditambahkan"
            );

            return;
        }

        /*
        - Template
        */
        if (
            step === 3 &&
            !form.template_id
        ) {
            showValidation(
                "Silakan pilih template invoice terlebih dahulu sebelum melanjutkan.",
                "Template Belum Dipilih"
            );

            return;
        }

        /*
        - Payment validation
        */
        if (step === 4) {
            if (!validatePayment()) {
                return;
            }
        }

        if (step < 4) {
            setStep(
                (currentStep) =>
                    currentStep + 1
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Back
    |--------------------------------------------------------------------------
    */

    function goBack() {
        if (step > 1) {
            setStep(
                (currentStep) =>
                    currentStep - 1
            );
        } else {
            navigate("/invoices");
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Step Titles & Labels
    |--------------------------------------------------------------------------
    */

    function getStepTitle() {
        if (step === 1) return "Customer";
        if (step === 2) return "Items";
        if (step === 3) return "Template";
        return "Review";
    }

    function getStepDescription() {
        if (step === 1) {
            return "Select the customer who will receive this invoice.";
        }
        if (step === 2) {
            return "Add the products or services included in this invoice.";
        }
        if (step === 3) {
            return "Choose and customize the invoice template you want to use.";
        }
        return "Review all invoice details and payment schedule before saving.";
    }

    function getBackText() {
        if (step === 2) return "Back to Customer";
        if (step === 3) return "Back to Items";
        if (step === 4) return "Back to Template";
        return "Cancel";
    }

    function getNextText() {
        if (step === 1) return "Continue to Items";
        if (step === 2) return "Continue to Template";
        if (step === 3) return "Continue to Review";
        return saving
            ? isEditMode
                ? "Saving..."
                : "Creating..."
            : isEditMode
            ? "Save Changes"
            : "Create Invoice";
    }

    /*
    |--------------------------------------------------------------------------
    | Loading
    |--------------------------------------------------------------------------
    */

    if (loadingData) {
        return (
            <div className="create-invoice-page mx-auto w-full max-w-7xl space-y-6">
                <div className="h-36 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
                <div className="h-20 animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
                <div className="h-[460px] animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)]" />
            </div>
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Page
    |--------------------------------------------------------------------------
    */

    const pageTitle = isEditMode ? "Edit Invoice" : "Create Invoice";
    const pageSubtitle = isEditMode
        ? `Update invoice ${form.invoice_number || ""} step by step.`
        : "Create a professional invoice in a few simple steps.";

    return (
        <div className="create-invoice-page mx-auto w-full max-w-7xl space-y-6 pb-20">
            {/* HERO HEADER + STEP INFO MENYATU (TANPA BUBBLE BERLEBIH) */}
            {/* HERO HEADER RINGKAS */}
            <section className="invoices-hero-banner rounded-3xl border border-[var(--app-border)] px-6 py-6 sm:px-7 sm:py-7">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--app-effective-accent)]">
                            INVOICE MANAGEMENT
                        </p>

                        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-[28px]">
                            {pageTitle}
                        </h1>

                        <p className="mt-1 text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-[13px]">
                            {pageSubtitle}
                        </p>
                    </div>

                    <div className="self-start rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--app-text)] sm:self-center">
                        Step {step}/4
                    </div>
                </div>
            </section>

            {/* STEPPER */}
            <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-xs sm:p-5">
                <InvoiceStepper step={step} />
            </div>

            {/* STEP CONTENT */}
            <div>
                {step === 1 && (
                    <CustomerStep
                        customers={customers}
                        form={form}
                        setForm={setForm}
                    />
                )}

                {step === 2 && (
                    <ItemsStep
                        products={products}
                        taxTypes={taxTypes}
                        form={form}
                        setForm={setForm}
                    />
                )}

                {step === 3 && (
                    <TemplateStep
                        customers={customers}
                        form={form}
                        setForm={setForm}
                        customer={selectedCustomer}
                        taxTypes={taxTypes}
                    />
                )}

                {step === 4 && (
                    <div className="space-y-6">
                        <ReviewStep
                            form={form}
                            setForm={setForm}
                            customers={customers}
                            taxTypes={taxTypes}
                            onEditTemplate={() => setStep(3)}
                        />

                        {/* PAYMENT TYPE */}
                        <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-xs sm:p-6">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--app-effective-accent)]">
                                    PAYMENT SCHEDULE
                                </p>

                                <h3 className="mt-1 text-lg font-bold text-[var(--app-text)]">
                                    Payment Type
                                </h3>

                                <p className="mt-1 text-xs text-[var(--app-text-secondary)] sm:text-sm">
                                    Choose whether this invoice is paid once or repeated on a schedule.
                                </p>
                            </div>

                            <div className="mt-5 grid gap-4 md:grid-cols-2">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setForm((current) => ({
                                            ...current,
                                            payment_type: "one_time",
                                        }))
                                    }
                                    className={`rounded-2xl border p-5 text-left transition ${
                                        form.payment_type === "one_time"
                                            ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]/50 ring-1 ring-[var(--app-effective-accent)]"
                                            : "border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-hover)]"
                                    }`}
                                >
                                    <div className="flex items-start gap-3">
                                        <div
                                            className={`mt-1 h-4 w-4 shrink-0 rounded-full border transition ${
                                                form.payment_type === "one_time"
                                                    ? "border-[var(--app-effective-accent)] bg-[var(--app-effective-accent)]"
                                                    : "border-[var(--app-border)] bg-[var(--app-surface)]"
                                            }`}
                                        />

                                        <div>
                                            <p className="font-bold text-[var(--app-text)]">
                                                One Time
                                            </p>

                                            <p className="mt-1 text-xs text-[var(--app-text-secondary)] sm:text-sm">
                                                Customer pays this invoice once.
                                            </p>
                                        </div>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setForm((current) => ({
                                            ...current,
                                            payment_type: "recurring",
                                        }))
                                    }
                                    className={`rounded-2xl border p-5 text-left transition ${
                                        form.payment_type === "recurring"
                                            ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]/50 ring-1 ring-[var(--app-effective-accent)]"
                                            : "border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-hover)]"
                                    }`}
                                >
                                    <div className="flex items-start gap-3">
                                        <div
                                            className={`mt-1 h-4 w-4 shrink-0 rounded-full border transition ${
                                                form.payment_type === "recurring"
                                                    ? "border-[var(--app-effective-accent)] bg-[var(--app-effective-accent)]"
                                                    : "border-[var(--app-border)] bg-[var(--app-surface)]"
                                            }`}
                                        />

                                        <div>
                                            <p className="font-bold text-[var(--app-text)]">
                                                Recurring
                                            </p>

                                            <p className="mt-1 text-xs text-[var(--app-text-secondary)] sm:text-sm">
                                                Repeat this invoice weekly, monthly, or yearly.
                                            </p>
                                        </div>
                                    </div>
                                </button>
                            </div>

                            {/* RECURRING OPTIONS */}
                            {form.payment_type === "recurring" && (
                                <div className="mt-6 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-5">
                                    <div className="grid gap-5 md:grid-cols-3">
                                        {/* INTERVAL */}
                                        <div>
                                            <label className="mb-2 block text-xs font-semibold text-[var(--app-text)] sm:text-sm">
                                                Interval
                                            </label>

                                            <select
                                                value={form.recurring_interval}
                                                onChange={(event) =>
                                                    setForm((current) => ({
                                                        ...current,
                                                        recurring_interval:
                                                            event.target.value,
                                                    }))
                                                }
                                                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2.5 text-sm text-[var(--app-text)] outline-none transition focus:border-[var(--app-effective-accent)]"
                                            >
                                                <option value="weekly">
                                                    Weekly
                                                </option>

                                                <option value="monthly">
                                                    Monthly
                                                </option>

                                                <option value="yearly">
                                                    Yearly
                                                </option>
                                            </select>
                                        </div>

                                        {/* START DATE */}
                                        <div>
                                            <label className="mb-2 block text-xs font-semibold text-[var(--app-text)] sm:text-sm">
                                                Start Date
                                            </label>

                                            <input
                                                type="date"
                                                value={form.recurring_start_date}
                                                min={
                                                    form.issue_date ||
                                                    undefined
                                                }
                                                onChange={(event) =>
                                                    setForm((current) => ({
                                                        ...current,
                                                        recurring_start_date:
                                                            event.target.value,
                                                    }))
                                                }
                                                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2.5 text-sm text-[var(--app-text)] outline-none transition focus:border-[var(--app-effective-accent)]"
                                            />
                                        </div>

                                        {/* END DATE */}
                                        <div>
                                            <label className="mb-2 block text-xs font-semibold text-[var(--app-text)] sm:text-sm">
                                                End Date
                                            </label>

                                            <input
                                                type="date"
                                                value={form.recurring_end_date}
                                                min={
                                                    form.recurring_start_date ||
                                                    form.issue_date ||
                                                    undefined
                                                }
                                                onChange={(event) =>
                                                    setForm((current) => ({
                                                        ...current,
                                                        recurring_end_date:
                                                            event.target.value,
                                                    }))
                                                }
                                                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2.5 text-sm text-[var(--app-text)] outline-none transition focus:border-[var(--app-effective-accent)]"
                                            />

                                            <p className="mt-2 text-xs text-[var(--app-text-secondary)]">
                                                Optional. Leave empty for an ongoing recurring invoice.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* BOTTOM NAVIGATION */}
            <div className="sticky bottom-4 z-20">
                <div className="flex flex-col gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)]/95 p-4 shadow-lg backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
                    {/* BACK */}
                    <button
                        type="button"
                        onClick={goBack}
                        disabled={saving}
                        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-5 py-2.5 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                    >
                        {getBackText()}
                    </button>

                    {/* NEXT / CREATE */}
                    <div className="flex flex-col gap-2 sm:flex-row">
                        {step === 4 ? (
                            <button
                                type="button"
                                onClick={() => saveInvoice("draft")}
                                disabled={saving}
                                className="rounded-xl bg-[var(--app-effective-accent)] px-6 py-2.5 text-xs font-bold text-[var(--app-accent-contrast)] shadow-xs transition hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                            >
                                {getNextText()}
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={goNext}
                                disabled={saving}
                                className="rounded-xl bg-[var(--app-effective-accent)] px-6 py-2.5 text-xs font-bold text-[var(--app-accent-contrast)] shadow-xs transition hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                            >
                                {getNextText()}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* POPUP VALIDASI */}
            <ConfirmModal
                open={validationModal.open}
                type="error"
                title={validationModal.title}
                message={validationModal.message}
                confirmText="Mengerti"
                hideCancel={true}
                onConfirm={closeValidation}
                onCancel={closeValidation}
            />
        </div>
    );
}