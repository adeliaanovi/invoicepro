import { useEffect } from "react";

const VARIANTS = {
    error: {
        icon: "!",
        iconClass:
            "bg-red-50 text-red-600 ring-1 ring-red-100",
        buttonClass:
            "bg-red-600 hover:bg-red-700",
    },

    warning: {
        icon: "!",
        iconClass:
            "bg-amber-50 text-amber-600 ring-1 ring-amber-100",
        buttonClass:
            "bg-amber-600 hover:bg-amber-700",
    },

    success: {
        icon: "✓",
        iconClass:
            "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100",
        buttonClass:
            "bg-emerald-600 hover:bg-emerald-700",
    },

    info: {
        icon: "i",
        iconClass:
            "bg-blue-50 text-blue-600 ring-1 ring-blue-100",
        buttonClass:
            "bg-[#17335E] hover:bg-[#102746]",
    },
};

export default function AlertModal({
    open,
    type = "error",
    title,
    message,
    confirmText = "OK",
    cancelText = "Batal",
    showCancel = false,
    onConfirm,
    onCancel,
    loading = false,
}) {
    useEffect(() => {
        if (!open) return;

        function handleKeyDown(event) {
            if (event.key === "Escape" && !loading) {
                onCancel?.();
            }

            if (
                event.key === "Enter" &&
                !loading
            ) {
                onConfirm?.();
            }
        }

        document.addEventListener(
            "keydown",
            handleKeyDown
        );

        return () => {
            document.removeEventListener(
                "keydown",
                handleKeyDown
            );
        };
    }, [
        open,
        loading,
        onConfirm,
        onCancel,
    ]);

    if (!open) {
        return null;
    }

    const variant =
        VARIANTS[type] || VARIANTS.error;

    return (
        <div
            className="
                fixed
                inset-0
                z-[100]
                flex
                items-center
                justify-center
                bg-slate-950/35
                p-4
                backdrop-blur-[2px]
            "
            onMouseDown={(event) => {
                if (
                    event.target ===
                        event.currentTarget &&
                    !loading
                ) {
                    onCancel?.();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="alert-title"
                className="
                    w-full
                    max-w-sm
                    overflow-hidden
                    rounded-2xl
                    border
                    border-slate-200
                    bg-white
                    shadow-[0_24px_70px_rgba(15,23,42,0.18)]
                "
            >
                <div className="p-5">
                    <div className="flex items-start gap-3.5">
                        <div
                            className={`
                                flex
                                h-10
                                w-10
                                shrink-0
                                items-center
                                justify-center
                                rounded-xl
                                text-sm
                                font-black
                                ${variant.iconClass}
                            `}
                        >
                            {variant.icon}
                        </div>

                        <div className="min-w-0 pt-0.5">
                            <h2
                                id="alert-title"
                                className="
                                    text-sm
                                    font-bold
                                    text-slate-900
                                "
                            >
                                {title ||
                                    getDefaultTitle(
                                        type
                                    )}
                            </h2>

                            <p className="
                                mt-1.5
                                text-xs
                                leading-5
                                text-slate-500
                            ">
                                {message}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="
                    flex
                    items-center
                    justify-end
                    gap-2
                    border-t
                    border-slate-100
                    bg-slate-50/70
                    px-5
                    py-3
                ">
                    {showCancel && (
                        <button
                            type="button"
                            disabled={loading}
                            onClick={onCancel}
                            className="
                                rounded-lg
                                border
                                border-slate-200
                                bg-white
                                px-3.5
                                py-2
                                text-xs
                                font-semibold
                                text-slate-600
                                transition
                                hover:bg-slate-50
                                disabled:cursor-not-allowed
                                disabled:opacity-50
                            "
                        >
                            {cancelText}
                        </button>
                    )}

                    <button
                        type="button"
                        disabled={loading}
                        onClick={onConfirm}
                        className={`
                            rounded-lg
                            px-4
                            py-2
                            text-xs
                            font-semibold
                            text-white
                            transition
                            disabled:cursor-not-allowed
                            disabled:opacity-60
                            ${variant.buttonClass}
                        `}
                    >
                        {loading
                            ? "Memproses..."
                            : confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}

function getDefaultTitle(type) {
    switch (type) {
        case "success":
            return "Berhasil";

        case "warning":
            return "Perhatian";

        case "info":
            return "Informasi";

        default:
            return "Terjadi Kesalahan";
    }
}