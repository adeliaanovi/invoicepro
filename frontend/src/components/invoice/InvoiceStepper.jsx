export default function InvoiceStepper({ step = 1, onStepChange }) {
    const steps = [
        { number: 1, title: "Customer", subtitle: "Pilih customer" },
        { number: 2, title: "Items", subtitle: "Tambah item" },
        { number: 3, title: "Template", subtitle: "Pilih template" },
        { number: 4, title: "Review & Kirim", subtitle: "Periksa invoice" },
    ];

    const progressPercent = Math.min(
        100,
        Math.max(0, ((step - 1) / (steps.length - 1)) * 100)
    );

    return (
        <div className="relative overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-5 shadow-xs transition-colors sm:px-6">
            <style>{`
                @keyframes stepperPop {
                    0% {
                        transform: scale(0.6);
                        opacity: 0;
                    }
                    70% {
                        transform: scale(1.12);
                        opacity: 1;
                    }
                    100% {
                        transform: scale(1);
                        opacity: 1;
                    }
                }

                @keyframes stepperHalo {
                    0%, 100% {
                        transform: scale(1);
                        opacity: 0.45;
                    }
                    50% {
                        transform: scale(1.28);
                        opacity: 0.12;
                    }
                }

                .animate-stepper-pop {
                    animation: stepperPop 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }

                .animate-stepper-halo {
                    animation: stepperHalo 2.2s ease-in-out infinite;
                }
            `}</style>

            {/* Garis ambient tipis di bagian paling atas */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-[var(--app-border)]/50">
                <div
                    className="h-full bg-[var(--app-effective-accent)] transition-all duration-500 ease-out"
                    style={{ width: `${(step / steps.length) * 100}%` }}
                />
            </div>

            <div className="flex items-start">
                {steps.map((item, index) => {
                    const isActive = step === item.number;
                    const isCompleted = step > item.number;
                    const isLast = index === steps.length - 1;
                    const canClick = typeof onStepChange === "function" && item.number <= step;

                    return (
                        <div
                            key={item.number}
                            className="flex min-w-0 flex-1 items-start"
                        >
                            <button
                                type="button"
                                disabled={!canClick}
                                onClick={() => canClick && onStepChange(item.number)}
                                className={`group flex min-w-0 items-start gap-3 text-left ${
                                    canClick ? "cursor-pointer" : "cursor-default"
                                }`}
                            >
                                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                                    {/* Halo animasi di sekitar step yang sedang aktif */}
                                    {isActive && (
                                        <span
                                            aria-hidden="true"
                                            className="animate-stepper-halo pointer-events-none absolute inset-0 rounded-full bg-[var(--app-effective-accent)]"
                                        />
                                    )}

                                    <div
                                        className={`
                                            relative z-10 flex h-10 w-10 items-center justify-center
                                            rounded-full text-sm font-bold tabular-nums
                                            transition-all duration-300 ease-out
                                            ${
                                                isActive
                                                    ? "scale-105 bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)] shadow-sm"
                                                    : isCompleted
                                                    ? "border border-[var(--app-effective-accent)]/35 bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)] group-hover:scale-105"
                                                    : "border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
                                            }
                                        `}
                                    >
                                        {isCompleted ? (
                                            <span key={`check-${item.number}`} className="animate-stepper-pop">
                                                <CheckIcon />
                                            </span>
                                        ) : (
                                            <span key={`num-${item.number}`} className="animate-stepper-pop">
                                                {item.number}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="min-w-0 pt-0.5">
                                    <div className="flex items-center gap-1.5">
                                        <p
                                            className={`
                                                truncate text-xs font-bold transition-colors duration-200 sm:text-sm
                                                ${
                                                    isActive
                                                        ? "text-[var(--app-text)]"
                                                        : isCompleted
                                                        ? "text-[var(--app-text)] group-hover:text-[var(--app-effective-accent)]"
                                                        : "text-[var(--app-text-secondary)]"
                                                }
                                            `}
                                        >
                                            {item.title}
                                        </p>

                                        {isActive && (
                                            <span className="hidden rounded-full bg-[var(--app-accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-effective-accent)] md:inline-block">
                                                Aktif
                                            </span>
                                        )}
                                    </div>

                                    <p className="mt-0.5 hidden truncate text-[11px] text-[var(--app-text-secondary)] sm:block">
                                        {item.subtitle}
                                    </p>
                                </div>
                            </button>

                            {!isLast && (
                                <div className="relative mx-3 mt-5 hidden h-1 flex-1 overflow-hidden rounded-full bg-[var(--app-border)]/70 sm:block">
                                    <div
                                        className={`
                                            h-full rounded-full bg-[var(--app-effective-accent)]
                                            transition-all duration-500 ease-out
                                            ${isCompleted ? "w-full" : isActive ? "w-1/2 opacity-50" : "w-0"}
                                        `}
                                    />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Progress bar animasi untuk layar mobile */}
            <div className="mt-4 sm:hidden">
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--app-border)]">
                    <div
                        className="h-full rounded-full bg-[var(--app-effective-accent)] transition-all duration-500 ease-out"
                        style={{
                            width: `${((step - 0.5) / steps.length) * 100}%`,
                        }}
                    />
                </div>

                <div className="mt-2 flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
                        Step {step} of {steps.length} · {Math.round(progressPercent)}%
                    </p>

                    <p className="text-[11px] font-bold text-[var(--app-effective-accent)]">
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
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="m5 12 4 4L19 6" />
        </svg>
    );
}