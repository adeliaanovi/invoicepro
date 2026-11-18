export default function PaymentModal({
    open,
    plan,
    loading,
    onConfirm,
    onCancel,
    onClose,
}) {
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
                            Upgrade to {plan.name}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                            Selesaikan pembayaran untuk mengaktifkan paket {plan.name}.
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
                        aria-label="Tutup modal"
                    >
                        <span className="text-xl leading-none">&times;</span>
                    </button>
                </div>

                {/* PRICE */}
                <div className="mt-5 rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-400">Total pembayaran</p>
                    <p className="mt-1 text-2xl font-bold text-[#17335E]">
                        Rp {Number(plan.price).toLocaleString("id-ID")}
                    </p>
                    {plan.billing_cycle && (
                        <p className="mt-1 text-xs text-slate-400">
                            / {plan.billing_cycle === "monthly" ? "bulan" : plan.billing_cycle}
                        </p>
                    )}
                </div>

                {/* PAYMENT INFO */}
                <div className="mt-5 rounded-xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold text-slate-700">
                        Metode Pembayaran
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Pembayaran akan diproses melalui Midtrans. Setelah menekan{" "}
                        <span className="font-semibold text-slate-700">
                            Bayar Sekarang
                        </span>
                        , Anda akan diarahkan ke halaman pembayaran aman Midtrans untuk memilih metode yang diinginkan.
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
                        Cancel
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
                        {loading ? "Processing..." : "Bayar Sekarang"}
                    </button>
                </div>
            </div>
        </div>
    );
}