import { useTranslation } from "react-i18next";

export default function PaymentModal({
    open,
    plan,
    loading,
    onConfirm,
    onCancel,
    onClose,
}) {
    const { i18n } = useTranslation();

    const isEnglish = (
        i18n.resolvedLanguage ||
        i18n.language ||
        "id"
    ).startsWith("en");

    const tr = (id, en) => (isEnglish ? en : id);

    if (!open || !plan) {
        return null;
    }

    const handleClose = onCancel || onClose;

    return (
        <div
            onClick={() => {
                if (!loading && handleClose) {
                    handleClose();
                }
            }}
            className="
                fixed
                inset-0
                z-[100]
                flex
                items-center
                justify-center
                bg-slate-950/40
                p-4
                backdrop-blur-sm
            "
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="
                    relative
                    w-full
                    max-w-md
                    rounded-2xl
                    bg-white
                    p-6
                    shadow-xl
                "
            >
                {/* HEADER */}
                <div className="flex items-start justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-[#17335E]">
                            {tr("Upgrade ke", "Upgrade to")} {plan.name}
                        </h2>

                        <p className="mt-2 text-sm leading-6 text-slate-500">
                            {tr(
                                `Selesaikan pembayaran untuk mengaktifkan paket ${plan.name}.`,
                                `Complete your payment to activate the ${plan.name} plan.`
                            )}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();

                            if (!loading && handleClose) {
                                handleClose();
                            }
                        }}
                        disabled={loading}
                        className="
                            -mr-2
                            -mt-2
                            rounded-lg
                            p-2
                            text-slate-400
                            transition
                            hover:bg-slate-100
                            hover:text-slate-600
                            disabled:cursor-not-allowed
                        "
                        aria-label={tr("Tutup modal", "Close modal")}
                    >
                        <span className="text-xl leading-none">
                            &times;
                        </span>
                    </button>
                </div>

                {/* PRICE */}
                <div className="mt-5 rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-400">
                        {tr("Total Pembayaran", "Total Payment")}
                    </p>

                    <p className="mt-1 text-2xl font-bold text-[#17335E]">
                        Rp {Number(plan.price).toLocaleString("id-ID")}
                    </p>

                    {plan.billing_cycle && (
                        <p className="mt-1 text-xs text-slate-400">
                            /{" "}
                            {plan.billing_cycle === "monthly"
                                ? tr("bulan", "month")
                                : plan.billing_cycle}
                        </p>
                    )}
                </div>

                {/* PAYMENT INFO */}
                <div className="mt-5 rounded-xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold text-slate-700">
                        {tr("Metode Pembayaran", "Payment Method")}
                    </p>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        {tr(
                            "Pembayaran akan diproses melalui Midtrans. Setelah menekan",
                            "Your payment will be processed through Midtrans. After clicking"
                        )}{" "}
                        <span className="font-semibold text-slate-700">
                            {tr("Bayar Sekarang", "Pay Now")}
                        </span>
                        {tr(
                            ", Anda akan diarahkan ke halaman pembayaran aman Midtrans untuk memilih metode yang diinginkan.",
                            ", you will be redirected to Midtrans' secure payment page to choose your preferred payment method."
                        )}
                    </p>
                </div>

                {/* ACTION */}
                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();

                            if (!loading && handleClose) {
                                handleClose();
                            }
                        }}
                        disabled={loading}
                        className="
                            rounded-full
                            border
                            border-slate-200
                            px-5
                            py-2
                            text-sm
                            font-medium
                            text-slate-600
                            transition
                            hover:bg-slate-50
                            disabled:cursor-not-allowed
                            disabled:opacity-50
                        "
                    >
                        {tr("Batal", "Cancel")}
                    </button>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();

                            if (!loading && onConfirm) {
                                onConfirm();
                            }
                        }}
                        disabled={loading}
                        className="
                            rounded-full
                            bg-[#17335E]
                            px-5
                            py-2
                            text-sm
                            font-semibold
                            text-white
                            transition
                            hover:bg-[#102746]
                            disabled:cursor-not-allowed
                            disabled:opacity-60
                        "
                    >
                        {loading
                            ? tr("Memproses...", "Processing...")
                            : tr("Bayar Sekarang", "Pay Now")}
                    </button>
                </div>
            </div>
        </div>
    );
}