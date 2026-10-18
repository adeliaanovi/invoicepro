export default function InvoiceStepper({ step }) {
    const steps = [
        { number: 1, title: "Customer", subtitle: "Pilih customer" },
        { number: 2, title: "Items", subtitle: "Tambah item" },
        { number: 3, title: "Template", subtitle: "Pilih template" },
        { number: 4, title: "Review & Kirim", subtitle: "Periksa invoice" },
    ];

    return (
        <div className="w-full rounded-2xl border border-[var(--app-border,var(--app-accent-soft,#e2e8f0))] bg-[var(--app-card-bg,var(--app-surface,#ffffff))] px-4 py-5 shadow-sm transition-colors sm:px-6">
            <div className="flex items-start">
                {steps.map((item, index) => {
                    const isActive = step === item.number;
                    const isCompleted = step > item.number;
                    const isLast = index === steps.length - 1;

                    return (
                        <div
                            key={item.number}
                            className="flex min-w-0 flex-1 items-start"
                        >
                            <div className="flex min-w-0 items-start gap-3">
                                <div
                                    className={`
                                        flex h-10 w-10 shrink-0 items-center justify-center
                                        rounded-full text-sm font-bold transition-all duration-200
                                        ${
                                            isActive
                                                ? "bg-[var(--app-accent,#17335E)] text-[var(--app-accent-contrast,#ffffff)] shadow-sm"
                                                : isCompleted
                                                ? "border border-[var(--app-accent,#17335E)]/20 bg-[var(--app-accent-soft,#dce8f7)] text-[var(--app-accent-text,var(--app-accent,#17335E))]"
                                                : "border border-[var(--app-border,#e2e8f0)] bg-[var(--app-input-bg,var(--app-surface,#ffffff))] text-[var(--app-muted,#94a3b8)]"
                                        }
                                    `}
                                >
                                    {isCompleted ? <CheckIcon /> : item.number}
                                </div>

                                <div className="min-w-0 pt-0.5">
                                    <p
                                        className={`
                                            truncate text-xs font-bold sm:text-sm
                                            ${
                                                isActive
                                                    ? "text-[var(--app-text,#0f172a)]"
                                                    : isCompleted
                                                    ? "text-[var(--app-text,#334155)]"
                                                    : "text-[var(--app-muted,#94a3b8)]"
                                            }
                                        `}
                                    >
                                        {item.title}
                                    </p>

                                    <p
                                        className={`
                                            mt-0.5 hidden text-[10px] sm:block
                                            ${
                                                isActive
                                                    ? "text-[var(--app-muted,#64748b)]"
                                                    : "text-[var(--app-muted,#94a3b8)]"
                                            }
                                        `}
                                    >
                                        {item.subtitle}
                                    </p>
                                </div>
                            </div>

                            {!isLast && (
                                <div className="mx-3 mt-5 hidden h-px flex-1 bg-[var(--app-border,#e2e8f0)] sm:block">
                                    <div
                                        className={`
                                            h-full transition-all duration-300
                                            ${
                                                isCompleted
                                                    ? "w-full bg-[var(--app-accent,#17335E)]"
                                                    : "w-0"
                                            }
                                        `}
                                    />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="mt-4 sm:hidden">
                <div className="h-1 overflow-hidden rounded-full bg-[var(--app-border,#e2e8f0)]">
                    <div
                        className="h-full rounded-full bg-[var(--app-accent,#17335E)] transition-all duration-300"
                        style={{
                            width: `${(step / steps.length) * 100}%`,
                        }}
                    />
                </div>

                <div className="mt-2 flex items-center justify-between">
                    <p className="text-[10px] font-semibold text-[var(--app-muted,#64748b)]">
                        Step {step} of {steps.length}
                    </p>

                    <p className="text-[10px] font-bold text-[var(--app-text,#0f172a)]">
                        {steps[step - 1]?.title}
                    </p>
                </div>
            </div>
        </div>
    );
}

function CheckIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="m5 12 4 4L19 6" />
        </svg>
    );
}