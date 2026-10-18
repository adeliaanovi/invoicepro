import { useNavigate } from "react-router-dom";

export default function InvoiceSuccessModal({
    open,
    onClose,
    invoiceId
}) {

    const navigate = useNavigate();

    if (!open) return null;


    return (
        <div className="
            fixed
            inset-0
            z-50
            flex
            items-center
            justify-center
            bg-slate-900/40
            p-4
        ">

            <div
                className="
                    w-full
                    max-w-md
                    rounded-3xl
                    bg-white
                    p-6
                    shadow-2xl
                "
            >

                {/* HEADER */}
                <div className="text-center">

                    <div
                        className="
                            mx-auto
                            flex
                            h-16
                            w-16
                            items-center
                            justify-center
                            rounded-full
                            bg-emerald-100
                            text-3xl
                        "
                    >
                        ✓
                    </div>


                    <h2
                        className="
                            mt-5
                            text-xl
                            font-bold
                            text-slate-900
                        "
                    >
                        Invoice Created Successfully 🎉
                    </h2>


                    <p
                        className="
                            mt-2
                            text-sm
                            text-slate-500
                        "
                    >
                        Your invoice has been created and saved successfully.
                    </p>

                </div>



                {/* INFO CARD */}
                <div
                    className="
                        mt-5
                        rounded-2xl
                        bg-slate-50
                        p-4
                    "
                >

                    <p
                        className="
                            text-sm
                            font-semibold
                            text-slate-900
                        "
                    >
                        Invoice Status
                    </p>


                    <p
                        className="
                            mt-1
                            text-sm
                            text-slate-500
                        "
                    >
                        Draft invoice is ready to review.
                    </p>

                </div>



                {/* BUTTON */}
                <div className="mt-6 flex gap-3">

                    <button
                        onClick={()=>{
                            onClose();
                        }}
                        className="
                            flex-1
                            rounded-xl
                            border
                            border-slate-200
                            py-3
                            font-semibold
                            text-slate-600
                            hover:bg-slate-50
                        "
                    >
                        Create Another
                    </button>


                    <button
                        onClick={()=>{
                            navigate(
                                `/invoices/${invoiceId}`
                            );
                        }}
                        className="
                            flex-1
                            rounded-xl
                            bg-[#111827]
                            py-3
                            font-semibold
                            text-white
                            hover:bg-[#1e293b]
                        "
                    >
                        View Invoice
                    </button>

                </div>


            </div>

        </div>
    );
}