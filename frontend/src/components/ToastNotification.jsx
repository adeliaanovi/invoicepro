import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function ToastNotification({
    open,
    type = "success",
    title,
    message,
    onClose,
}) {
    useEffect(() => {
        if (!open) return;

        const timer = setTimeout(() => {
            onClose?.();
        }, 3000);

        return () => clearTimeout(timer);
    }, [open, title, message, type, onClose]);

    if (!open) return null;

    const isSuccess = type === "success";

    return createPortal(
        <div
            role="status"
            aria-live="polite"
            className="
                fixed right-5 top-5 z-[9999]
                w-[calc(100%-40px)] max-w-[380px]
                animate-[toastIn_0.3s_ease-out]
                rounded-xl border border-slate-200
                bg-white p-4
                shadow-[0_12px_40px_rgba(15,23,42,0.18)]
                dark:!border-[#30435E]
                dark:!bg-[#17263B]
            "
        >
            <div className="flex items-start gap-3">
                <div
                    className={`
                        flex h-9 w-9 shrink-0
                        items-center justify-center rounded-full
                        ${
                            isSuccess
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-red-50 text-red-600"
                        }
                    `}
                >
                    {isSuccess ? "✓" : "×"}
                </div>

                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#33445F] dark:!text-[#F1F5F9]">
                        {title}
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-[#667A98] dark:!text-[#CBD5E1]">
                        {message}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup notifikasi"
                    className="text-slate-400 transition hover:text-slate-700 dark:hover:!text-white"
                >
                    ×
                </button>
            </div>
        </div>,
        document.body
    );
}