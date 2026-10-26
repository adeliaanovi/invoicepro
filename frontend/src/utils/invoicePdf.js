let html2pdfInstance = null;
let colorCanvasCtx = null;

async function getHtml2Pdf() {
    if (!html2pdfInstance) {
        const mod = await import("html2pdf.js");
        html2pdfInstance = mod.default || mod;
    }
    return html2pdfInstance;
}

function getColorCanvasCtx() {
    if (!colorCanvasCtx && typeof document !== "undefined") {
        try {
            const c = document.createElement("canvas");
            c.width = 1;
            c.height = 1;
            colorCanvasCtx = c.getContext("2d", { willReadFrequently: true });
        } catch (_) {
            // Ignore canvas creation errors
        }
    }
    return colorCanvasCtx;
}

export function convertCssColorToRgba(colorStr, fallback = "rgba(23, 51, 94, 0.2)") {
    if (!colorStr || typeof colorStr !== "string") return fallback;
    const trimmed = colorStr.trim();
    if (!trimmed || trimmed === "none" || trimmed === "transparent") return "rgba(0, 0, 0, 0)";
    if (trimmed.startsWith("#") || /^rgba?\s*\([\d\s,.]+\)$/i.test(trimmed)) {
        return trimmed;
    }

    // Try canvas 2D parsing in browser
    try {
        const ctx = getColorCanvasCtx();
        if (ctx) {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = "rgba(0, 0, 0, 0)";
            // Ensure space around slash for alpha
            const formatted = trimmed.replace(/([0-9.]+)%\s*\/\s*([0-9.]+)/, "$1% / $2");
            ctx.fillStyle = formatted;

            const styleVal = ctx.fillStyle;
            if (
                styleVal &&
                styleVal !== "rgba(0, 0, 0, 0)" &&
                !styleVal.includes("oklab") &&
                !styleVal.includes("oklch") &&
                !styleVal.includes("color(")
            ) {
                return styleVal;
            }

            ctx.fillRect(0, 0, 1, 1);
            const data = ctx.getImageData(0, 0, 1, 1).data;
            if (data[3] > 0 || trimmed.includes("/0") || trimmed.includes("/.0")) {
                return `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${(data[3] / 255).toFixed(3)})`;
            }
        }
    } catch (_) {
        // Fallback below
    }

    // Fallback dictionary for known Tailwind v4 classes in InvoicePro
    const alphaMatch = trimmed.match(/\/([0-9.]+)/);
    const alpha = alphaMatch ? parseFloat(alphaMatch[1]) : 1;

    if (trimmed.includes("32.4357%") || trimmed.includes("25.95%")) {
        return `rgba(23, 51, 94, ${alpha})`;
    }
    if (trimmed.includes("92.4468%")) {
        return `rgba(220, 231, 247, ${alpha})`;
    }
    if (trimmed.includes("98.4761%")) {
        return `rgba(251, 250, 246, ${alpha})`;
    }
    if (trimmed.includes("71.4617%")) {
        return `rgba(255, 112, 85, ${alpha})`;
    }
    if (trimmed.startsWith("oklch")) {
        return "rgba(100, 116, 139, 1)";
    }

    return fallback;
}

// ---------------------------------------------------------------------------
// sanitizeCssText — ONLY replaces color-space functions that html2canvas
// cannot parse (oklab / oklch / color-mix / lab).  Layout properties such
// as flex, grid, display, transform are intentionally left untouched.
// ---------------------------------------------------------------------------
export function sanitizeCssText(cssText) {
    if (!cssText || typeof cssText !== "string") return cssText;
    if (
        !cssText.includes("oklab") &&
        !cssText.includes("oklch") &&
        !cssText.includes("color-mix") &&
        !cssText.includes("lab(")
    ) {
        return cssText;
    }

    // 1. color-mix(in oklab, ...)  — must come before the generic oklab rule
    let out = cssText.replace(/color-mix\([^;}{]+?\)/gi, (match) => {
        return convertCssColorToRgba(match, "rgba(23, 51, 94, 0.25)");
    });

    // 2. oklab(...)
    out = out.replace(/oklab\([^)]+\)/gi, (match) => {
        return convertCssColorToRgba(match, "rgba(23, 51, 94, 0.2)");
    });

    // 3. oklch(...)
    out = out.replace(/oklch\([^)]+\)/gi, (match) => {
        return convertCssColorToRgba(match, "rgba(100, 116, 139, 1)");
    });

    // 4. lab(...)
    out = out.replace(/\blab\([^)]+\)/gi, (match) => {
        return convertCssColorToRgba(match, "rgba(100, 116, 139, 1)");
    });

    // NOTE: We deliberately do NOT replace generic `color(...)` here because
    // `color-scheme` and `color()` used in standard CSS properties would also
    // be captured, stripping layout-critical rules.  Only the specific
    // modern-color-space variants above need to be substituted.

    return out;
}

export async function waitForAssets(container) {
    if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch (_) {
            // Ignore font loading errors
        }
    }
    if (!container) return;

    const images = Array.from(container.querySelectorAll("img"));
    if (images.length === 0) return;

    await Promise.all(
        images.map(
            (img) =>
                new Promise((resolve) => {
                    if (img.complete && img.naturalWidth !== 0) {
                        return resolve();
                    }
                    const done = () => {
                        img.removeEventListener("load", done);
                        img.removeEventListener("error", done);
                        resolve();
                    };
                    img.addEventListener("load", done);
                    img.addEventListener("error", done);
                    setTimeout(done, 3000);
                })
        )
    );

    await new Promise((r) => setTimeout(r, 150));
}

// ---------------------------------------------------------------------------
// A4 at 96 dpi = 794 px wide.  We render the invoice canvas at exactly this
// width so that Tailwind breakpoints, fixed widths, and percentage-based
// children all resolve identically to how they appear in the on-screen
// preview.  No margin is added here; html2pdf's own margin setting handles
// the page gutters.
// ---------------------------------------------------------------------------
const A4_WIDTH_PX = 794;

export function getPdfOptions(filename) {
    return {
        // 0-margin: we control whitespace via the canvas element itself so
        // html2pdf does not rescale the captured bitmap.
        margin: 0,
        filename: filename || "Invoice.pdf",
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
            // scale:1 — the canvas is already sized at A4 width (794 px).
            // Doubling the scale would make the bitmap 1588 px wide, which
            // html2pdf then needs to shrink back, and rounding errors in that
            // step are what causes blurry / shifted columns.
            scale: 2,
            useCORS: true,
            letterRendering: true,
            logging: false,
            backgroundColor: "#ffffff",
            // windowWidth must match A4_WIDTH_PX so that responsive Tailwind
            // classes (md:, lg:, xl:) resolve at the same breakpoint as the
            // preview.  Using 1024 previously activated lg: breakpoints that
            // are invisible in the 794-px preview pane.
            windowWidth: A4_WIDTH_PX,
            onclone: (clonedDoc) => {
                // ── Step 1: Fix the invoice canvas width in the clone ───────
                // We need the element to be exactly A4_WIDTH_PX wide so that
                // percentage-based children, object-fit images, and absolute
                // positioned decorations resolve correctly.
                // Fix both the outer wrapper and the inner template canvas
                const outerEl = clonedDoc.querySelector(".invoice-detail-template-isolated");
                const innerEl = clonedDoc.querySelector(".invoice-template-canvas");
                const canvasEl = outerEl || innerEl;

                if (outerEl) {
                    outerEl.style.width = A4_WIDTH_PX + "px";
                    outerEl.style.minWidth = A4_WIDTH_PX + "px";
                    outerEl.style.maxWidth = A4_WIDTH_PX + "px";
                    outerEl.style.boxSizing = "border-box";
                    outerEl.style.colorScheme = "light";
                    outerEl.style.overflow = "visible";
                }

                if (innerEl) {
                    innerEl.style.width = A4_WIDTH_PX + "px";
                    innerEl.style.minWidth = A4_WIDTH_PX + "px";
                    innerEl.style.maxWidth = A4_WIDTH_PX + "px";
                    innerEl.style.boxSizing = "border-box";
                    // Remove overflow:hidden from the template shell so
                    // absolutely-positioned decorations (e.g. Aurora diagonal)
                    // are captured fully rather than clipped.
                    innerEl.style.overflow = "visible";
                    innerEl.style.colorScheme = "light";
                }

                // ── Step 2: Fix image constraints ────────────────────────────
                // `max-h-full` and `max-w-full` on <img> inside a detached
                // clone can resolve to the viewport dimensions instead of the
                // parent element dimensions, making logos and signatures huge.
                // We preserve the original Tailwind class but also set explicit
                // inline max dimensions so the browser layout engine in the
                // offscreen iframe uses the correct values.
                const logoImgs = clonedDoc.querySelectorAll(
                    ".invoice-template-canvas img, .invoice-detail-template-isolated img"
                );
                logoImgs.forEach((img) => {
                    // Detect logo vs signature by parent size hints
                    const parent = img.parentElement;
                    const parentH = parent ? parseInt(getComputedStyle(parent).height || "0") : 0;
                    const parentW = parent ? parseInt(getComputedStyle(parent).width || "0") : 0;

                    if (img.classList.contains("max-h-11") || img.style.maxHeight === "2.75rem") {
                        // Signature: max-h-11 (44px) max-w-[100px]
                        img.style.maxHeight = "44px";
                        img.style.maxWidth = "100px";
                        img.style.width = "auto";
                        img.style.height = "auto";
                        img.style.objectFit = "contain";
                    } else if (
                        img.classList.contains("max-h-full") ||
                        img.classList.contains("max-w-full")
                    ) {
                        // Logo inside h-10 w-10 (40px) container
                        const cap = (parentH > 4 && parentH < 120) ? parentH : 40;
                        const capW = (parentW > 4 && parentW < 200) ? parentW : 40;
                        img.style.maxHeight = cap + "px";
                        img.style.maxWidth = capW + "px";
                        img.style.width = "auto";
                        img.style.height = "auto";
                        img.style.objectFit = "contain";
                    }
                });

                // ── Step 3: Sanitize oklab/oklch colours in <style> tags ────
                // We ONLY replace unsupported color-space functions.  We do
                // NOT strip or rewrite any layout-related CSS (flex, grid,
                // display, transform, etc.).
                const styles = Array.from(clonedDoc.querySelectorAll("style"));
                for (const s of styles) {
                    if (s.textContent) {
                        s.textContent = sanitizeCssText(s.textContent);
                    }
                }

                // ── Step 4: Sanitize inlined external stylesheets ────────────
                // When html2canvas copies <link rel="stylesheet"> into the
                // cloned document it may not be able to re-fetch the file, so
                // we inline the rules from the live document's CSSStyleSheet
                // objects after colour sanitization.
                try {
                    const links = Array.from(
                        clonedDoc.querySelectorAll("link[rel='stylesheet']")
                    );
                    for (const link of links) {
                        const href = link.getAttribute("href");
                        if (!href) continue;
                        const parentSheet = Array.from(document.styleSheets).find(
                            (s) => s.href && s.href.includes(href)
                        );
                        if (parentSheet) {
                            try {
                                let combinedCss = "";
                                for (let i = 0; i < parentSheet.cssRules.length; i++) {
                                    combinedCss += parentSheet.cssRules[i].cssText + "\n";
                                }
                                const sanitized = sanitizeCssText(combinedCss);
                                const style = clonedDoc.createElement("style");
                                style.textContent = sanitized;
                                link.parentNode?.replaceChild(style, link);
                            } catch (_) {
                                // CORS-restricted sheet — keep the link tag as-is
                            }
                        }
                    }
                } catch (_) {
                    // Ignore link inlining errors
                }

                // ── Step 5: Sanitize inline style attributes ─────────────────
                // Only colour properties that contain unsupported color-space
                // functions need to be touched.  Layout properties are skipped.
                const allElements = clonedDoc.querySelectorAll("*");
                for (const el of allElements) {
                    if (!el.style || el.style.length === 0) continue;
                    for (let i = 0; i < el.style.length; i++) {
                        const propName = el.style[i];
                        const propVal = el.style.getPropertyValue(propName);
                        if (
                            propVal &&
                            (propVal.includes("oklab") ||
                                propVal.includes("oklch") ||
                                propVal.includes("color-mix") ||
                                propVal.includes("lab("))
                        ) {
                            el.style.setProperty(propName, sanitizeCssText(propVal));
                        }
                    }
                }
            },
        },
        jsPDF: {
            unit: "mm",
            format: "a4",
            orientation: "portrait",
        },
        // pagebreak: use "css" + "legacy" only.
        // "avoid-all" was preventing the page from starting a new page even
        // when the content genuinely overflows one A4 page, so short invoices
        // that fit one page were being forced into 2 pages by the heuristic.
        pagebreak: {
            mode: ["css", "legacy"],
            avoid: [".invoice-no-break", "tr", ".invoice-item-row"],
        },
    };
}

// ---------------------------------------------------------------------------
// getComputedStyle proxy — strips oklab/oklch from computed values returned
// to html2canvas during its traversal phase.  We keep this as a safety net
// but it is now less critical because the onclone handler already sanitizes
// the stylesheet text before html2canvas reads computed styles.
// ---------------------------------------------------------------------------
function buildComputedStyleProxy(origFn) {
    return function (el, pseudo) {
        const decl = origFn(el, pseudo);
        return new Proxy(decl, {
            get(target, prop) {
                const val =
                    typeof target[prop] === "function"
                        ? target[prop].bind(target)
                        : target[prop];
                if (
                    typeof val === "string" &&
                    (val.includes("oklab") ||
                        val.includes("oklch") ||
                        val.includes("color-mix") ||
                        val.includes("lab("))
                ) {
                    return sanitizeCssText(val);
                }
                if (prop === "getPropertyValue") {
                    return function (param) {
                        const raw = target.getPropertyValue(param);
                        if (
                            typeof raw === "string" &&
                            (raw.includes("oklab") ||
                                raw.includes("oklch") ||
                                raw.includes("color-mix") ||
                                raw.includes("lab("))
                        ) {
                            return sanitizeCssText(raw);
                        }
                        return raw;
                    };
                }
                return val;
            },
        });
    };
}

export async function exportInvoiceToPdf(element, invoiceNumber) {
    if (!element) {
        throw new Error("Elemen invoice tidak ditemukan untuk proses export.");
    }

    const html2pdf = await getHtml2Pdf();
    await waitForAssets(element);

    const cleanNumber = (invoiceNumber || "document").replace(/[^a-zA-Z0-9_-]/g, "-");
    const filename = `Invoice-${cleanNumber}.pdf`;
    const opt = getPdfOptions(filename);

    const origWindowGetComputedStyle =
        typeof window !== "undefined" ? window.getComputedStyle : null;
    if (origWindowGetComputedStyle) {
        window.getComputedStyle = buildComputedStyleProxy(
            origWindowGetComputedStyle.bind(window)
        );
    }

    try {
        return await html2pdf().set(opt).from(element).save();
    } finally {
        if (origWindowGetComputedStyle) {
            window.getComputedStyle = origWindowGetComputedStyle;
        }
    }
}

export async function generateInvoicePdfBlob(element, invoiceNumber) {
    if (!element) {
        throw new Error("Elemen invoice tidak ditemukan untuk proses pembuatan PDF.");
    }

    const html2pdf = await getHtml2Pdf();
    await waitForAssets(element);

    const cleanNumber = (invoiceNumber || "document").replace(/[^a-zA-Z0-9_-]/g, "-");
    const filename = `Invoice-${cleanNumber}.pdf`;
    const opt = getPdfOptions(filename);

    const origWindowGetComputedStyle =
        typeof window !== "undefined" ? window.getComputedStyle : null;
    if (origWindowGetComputedStyle) {
        window.getComputedStyle = buildComputedStyleProxy(
            origWindowGetComputedStyle.bind(window)
        );
    }

    try {
        return await html2pdf().set(opt).from(element).outputPdf("blob");
    } finally {
        if (origWindowGetComputedStyle) {
            window.getComputedStyle = origWindowGetComputedStyle;
        }
    }
}
