export function calculateInvoiceTaxes({
    items = [],
    taxTypes = [],
    invoiceTaxes = [],
    discount = 0,
    issueDate = "",
}) {
    const roundMoney = (value) =>
        Math.round(
            (Number(value || 0) + Number.EPSILON) * 100
        ) / 100;

    const subtotal = roundMoney(
        items.reduce(
            (sum, item) =>
                sum +
                Number(item.quantity || 0) *
                    Number(item.unit_price ?? item.price ?? 0),
            0
        )
    );

    const appliedDiscount = Math.min(
        subtotal,
        Math.max(0, roundMoney(discount))
    );

    let remainingDiscount = appliedDiscount;
    let netTaxAdjustment = 0;

    const taxBreakdown = [];

    const applySelections = (selections, taxableAmount, scope) => {
        if (!Array.isArray(selections)) return;

        selections.forEach((selection) => {
            const taxType = taxTypes.find(
                (type) =>
                    Number(type.id) === Number(selection.tax_type_id)
            );

            if (!taxType || !taxType.is_active) return;

            const applicableRate = (taxType.rates || [])
                .filter(
                    (rate) =>
                        rate.is_active &&
                        (!rate.effective_from ||
                            rate.effective_from <= issueDate) &&
                        (!rate.effective_until ||
                            rate.effective_until >= issueDate)
                )
                .sort((a, b) => {
                    const dateA = a.effective_from || "";
                    const dateB = b.effective_from || "";

                    if (dateA !== dateB) {
                        return dateB.localeCompare(dateA);
                    }

                    return Number(b.id) - Number(a.id);
                })[0];

            if (!applicableRate) return;

            const rate = Number(applicableRate.rate || 0);
            const calculationType = taxType.calculation_type;
            const priceMode = selection.price_mode || "exclusive";

            if (
                calculationType === "withholding" &&
                priceMode === "inclusive"
            ) {
                return;
            }

            const taxAmount =
                priceMode === "inclusive"
                    ? taxableAmount > 0
                        ? roundMoney(
                              (taxableAmount * rate) / (100 + rate)
                          )
                        : 0
                    : roundMoney((taxableAmount * rate) / 100);

            let adjustment = 0;

            if (calculationType === "withholding") {
                adjustment = -taxAmount;
            } else if (priceMode === "exclusive") {
                adjustment = taxAmount;
            }

            netTaxAdjustment += adjustment;

            taxBreakdown.push({
                id: `${scope}-${taxType.id}-${taxBreakdown.length}`,
                name: taxType.name,
                rate,
                calculationType,
                priceMode,
                taxAmount,
                adjustment,
                scope,
            });
        });
    };

    items.forEach((item, index) => {
        const itemBase = roundMoney(
            Number(item.quantity || 0) *
                Number(item.unit_price ?? item.price ?? 0)
        );

        let allocatedDiscount = 0;

        if (index === items.length - 1) {
            allocatedDiscount = remainingDiscount;
        } else if (subtotal > 0) {
            allocatedDiscount = Math.min(
                remainingDiscount,
                roundMoney(appliedDiscount * (itemBase / subtotal))
            );
        }

        remainingDiscount = Math.max(
            0,
            roundMoney(remainingDiscount - allocatedDiscount)
        );

        const taxableAmount = Math.max(
            0,
            roundMoney(itemBase - allocatedDiscount)
        );

        applySelections(
            item.taxes || [],
            taxableAmount,
            item.product_name || item.name || `Item ${index + 1}`
        );
    });

    const totalBeforeTax = Math.max(
        0,
        roundMoney(subtotal - appliedDiscount)
    );

    applySelections(
        invoiceTaxes,
        totalBeforeTax,
        "Invoice"
    );

    const tax = roundMoney(
        taxBreakdown.reduce(
            (sum, entry) => sum + entry.taxAmount,
            0
        )
    );

    netTaxAdjustment = roundMoney(netTaxAdjustment);

    const total = Math.max(
        0,
        roundMoney(totalBeforeTax + netTaxAdjustment)
    );

    return {
        subtotal,
        discount: appliedDiscount,
        tax,
        netTaxAdjustment,
        total,
        taxBreakdown,
    };
}
