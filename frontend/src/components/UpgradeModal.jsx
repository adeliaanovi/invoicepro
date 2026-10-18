import { useNavigate } from "react-router-dom";
export default function UpgradeModal({
    open,
    onClose,
    feature,
    limit
}) {

    if (!open) return null;

    const navigate = useNavigate();

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">

            <div className="w-full max-w-xl rounded-3xl bg-white p-8 shadow-2xl">


                {/* HEADER */}
                <div className="flex items-start justify-between">

                    <div>
                        <h2 className="text-3xl font-bold text-slate-900">
                            Upgrade to Pro 🚀
                        </h2>

                        <p className="mt-2 text-slate-500">
                            Your Free plan {feature} limit has been reached.
                        </p>
                    </div>


                    <button
                        onClick={onClose}
                        className="text-2xl text-slate-400 hover:text-slate-700"
                    >
                        ×
                    </button>

                </div>



                {/* PLAN CARD */}
                <div className="mt-8 rounded-2xl bg-slate-50 p-6">


                    <div>
                        <h3 className="text-lg font-semibold text-slate-900">
                            Free Plan
                        </h3>

                        <p className="mt-1 text-slate-500">
                            Maximum {limit} {feature}
                        </p>
                    </div>


                    <div className="my-5 border-t border-slate-200"/>


                    <div>

                        <h3 className="text-lg font-semibold text-slate-900">
                            Pro Plan
                        </h3>


                        <ul className="mt-3 space-y-3 text-slate-600">

                            <li>
                                ✓ Unlimited {feature}
                            </li>

                            <li>
                                ✓ More invoice templates
                            </li>

                            <li>
                                ✓ Advanced features
                            </li>

                        </ul>

                    </div>


                </div>



                {/* BUTTON */}
                <div className="mt-8 flex gap-4">


                    <button
                        onClick={onClose}
                        className="flex-1 rounded-xl border border-slate-200 px-5 py-3 font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        Maybe Later
                    </button>



                    <button
                        onClick={() => navigate("/subscription")}
                        className="flex-1 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-slate-800"
                    >
                        Upgrade Now
                    </button>

                </div>


            </div>

        </div>
    );
}