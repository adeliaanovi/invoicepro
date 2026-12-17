
import { createPortal } from "react-dom";

export default function ConfirmModal({
    open,
    type = "save",
    variant = "default",
    title,
    message,
    confirmText = "Ya",
    cancelText = "Batal",
    loading = false,
    loadingText = "Saving...",
    hideCancel = false,
    onConfirm,
    onCancel,
}) {
    if (!open) return null;

    const isError = type === "error";
    const isSuccess = type === "success";
    const isPayment = variant === "payment";

    return createPortal(
        <div
            className="
                fixed inset-0 z-[100]
                flex items-center justify-center
                bg-slate-900/35 px-4
                backdrop-blur-[4px]
            "
            onMouseDown={(event) => {
                if (
                    event.target === event.currentTarget &&
                    !loading
                ) {
                    onCancel?.();
                }
            }}
        >
            <div
                className="
                    w-full
                    max-w-[520px]
                    rounded-2xl
                    border
                    border-transparent
                    bg-white
                    px-8
                    pb-8
                    pt-9
                    text-center
                    shadow-[0_20px_60px_rgba(15,23,42,0.18)]
                    dark:!bg-[#17263B]
                    dark:!border-[#30435E]
                "
                onMouseDown={(event) => {
                    event.stopPropagation();
                }}
            >
                {/* STATUS ICON */}

                <div
                    className={`
                        mx-auto
                        flex
                        h-[82px]
                        w-[82px]
                        items-center
                        justify-center
                        rounded-full
                        border-[4px]
                        ${
                            isSuccess
                                ? "border-emerald-200 text-emerald-500"
                                : isError
                                ? "border-red-200 text-red-400"
                                : "border-orange-200 text-orange-300"
                        }
                    `}
                >
                    {isSuccess ? (
                        <svg
                            width="38"
                            height="38"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M5 12.5l4 4L19 7" />
                        </svg>
                    ) : isError ? (
                        <svg
                            width="34"
                            height="34"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M18 6L6 18" />
                            <path d="M6 6l12 12" />
                        </svg>
                    ) : (
                        <svg
                            width="38"
                            height="38"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M12 6v7" />
                            <path d="M12 17.5h.01" />
                        </svg>
                    )}
                </div>

                {/* TITLE */}

                <h2
                    className="
                        mt-5
                        text-[28px]
                        font-bold
                        leading-tight
                        tracking-tight
                        text-[#33445F]
                        dark:!text-[#F1F5F9]
                    "
                >
                    {title}
                </h2>

                {/* MESSAGE */}

                <p
                    className="
                        mx-auto
                        mt-3
                        max-w-[440px]
                        text-[16px]
                        leading-6
                        text-[#667A98]
                        dark:!text-[#CBD5E1]
                    "
                >
                    {message}
                </p>

                {/* BUTTONS */}

                <div
                    className="
                        mt-7
                        flex
                        flex-wrap
                        items-center
                        justify-center
                        gap-3
                    "
                >
                    {/* CANCEL BUTTON */}

                    {!hideCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={loading}
                            style={
                                isPayment
                                    ? { backgroundColor: "#DC2626" }
                                    : undefined
                            }
                            className={`
                                inline-flex
                                h-[48px]
                                min-w-[160px]
                                items-center
                                justify-center
                                rounded-lg
                                px-6
                                text-[15px]
                                font-semibold
                                text-white
                                transition-all
                                duration-200
                                ease-in-out
                                hover:shadow-md
                                active:scale-95
                                disabled:cursor-not-allowed
                                disabled:opacity-50
                                ${
                                    isPayment
                                        ? "hover:!bg-red-700"
                                        : "bg-[#94A3B8] hover:bg-[#7F8EA3] dark:!bg-[#334155] dark:!text-white dark:hover:!bg-[#475569]"
                                }
                            `}
                        >
                            {cancelText}
                        </button>
                    )}

                    {/* CONFIRM BUTTON */}

                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        style={
                            isPayment
                                ? { backgroundColor: "#059669" }
                                : undefined
                        }
                        className={`
                            inline-flex
                            h-[48px]
                            min-w-[160px]
                            items-center
                            justify-center
                            gap-2
                            rounded-lg
                            px-6
                            text-[15px]
                            font-semibold
                            text-white
                            transition-all
                            duration-200
                            hover:shadow-md
                            active:scale-[0.98]
                            disabled:cursor-not-allowed
                            disabled:opacity-60
                            ${
                                isPayment
                                    ? "hover:!bg-emerald-700"
                                    : isSuccess
                                    ? "bg-emerald-600 hover:bg-emerald-700"
                                    : isError
                                    ? "bg-[#17335E] hover:bg-[#102746]"
                                    : "bg-red-600 hover:bg-red-700"
                            }
                        `}
                    >
                        {loading ? (
                            <>
                                <span
                                    className="
                                        h-3.5
                                        w-3.5
                                        animate-spin
                                        rounded-full
                                        border-2
                                        border-white/40
                                        border-t-white
                                    "
                                />

                                <span>{loadingText}</span>
                            </>
                        ) : (
                            confirmText
                        )}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
