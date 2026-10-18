import { useEffect, useMemo, useRef, useState } from "react";

import {

    getPlans,

    getSubscription,

    createSubscriptionPayment,

} from "../../api/subscription";

import AlertModal from "../../components/ui/AlertModal";

import PaymentModal from "../../components/ui/PaymentModal";



export default function Subscription() {

    const [plans, setPlans] = useState([]);

    const [subscription, setSubscription] = useState(null);

    const [usage, setUsage] = useState(null);



    const [loading, setLoading] = useState(true);

    const [subscribing, setSubscribing] = useState(false);



    const subscribeLock = useRef(false);



    const [selectedPlan, setSelectedPlan] = useState(null);

    const [paymentOpen, setPaymentOpen] = useState(false);



    const [alert, setAlert] = useState({

        open: false,

    });



    useEffect(() => {

        loadSubscriptionData();

    }, []);



    async function loadSubscriptionData() {

        setLoading(true);



        try {

            const [plansResponse, subscriptionResponse] =

                await Promise.all([

                    getPlans(),

                    getSubscription(),

                ]);



            setPlans(

    plansResponse || []

);



            setSubscription(

                subscriptionResponse?.subscription || null

            );



            setUsage(

                subscriptionResponse?.usage || null

            );

        } catch (error) {

            console.error(

                "Load subscription error:",

                error

            );



            /*

             * 404 berarti user belum memiliki

             * subscription.

             *

             * Plans tetap harus ditampilkan.

             */

            if (

                error.response?.status === 404

            ) {

                try {

                    const plansResponse =

                        await getPlans();



                    setPlans(

    plansResponse || []

);

                    setSubscription(null);

                    setUsage(null);

                } catch (plansError) {

                    console.error(

                        "Load plans error:",

                        plansError

                    );



                    showAlert(

                        "error",

                        "Gagal memuat subscription",

                        "Daftar paket subscription tidak dapat dimuat."

                    );

                }

            } else {

                showAlert(

                    "error",

                    "Gagal memuat subscription",

                    error.response?.data?.message ||

                        "Terjadi kesalahan saat mengambil data subscription."

                );

            }

        } finally {

            setLoading(false);

        }

    }



    function showAlert(

        type,

        title,

        message

    ) {

        setAlert({

            open: true,

            type,

            title,

            message,

        });

    }



    function handleSelectPlan(plan) {

        setSelectedPlan(plan);

    }



   async function handleSubscribe() {



    if (!selectedPlan) {

        return;

    }



    // Prevent duplicate checkout request

    if (subscribeLock.current) {

        return;

    }



    subscribeLock.current = true;

    setSubscribing(true);



    try {



        const response =

            await createSubscriptionPayment(

                selectedPlan.id

            );



        const redirectUrl =

            response?.data?.redirect_url;



        if (!redirectUrl) {



            throw new Error(

                "Payment URL tidak ditemukan."

            );



        }



        // Tutup modal

        setPaymentOpen(false);

        setSelectedPlan(null);



        // Redirect ke Midtrans

        window.location.href =

            redirectUrl;



    } catch (error) {



        console.error(

            "Subscribe error:",

            error

        );



        showAlert(

            "error",

            "Gagal membuat pembayaran",

            error.response?.data?.message ||

            error.message ||

            "Terjadi kesalahan saat membuat pembayaran."

        );



        // Hanya buka lock kalau checkout gagal

        subscribeLock.current = false;



    } finally {



        setSubscribing(false);



    }

}



    const currentPlanId =

        subscription?.plan_id ||

        subscription?.plan?.id ||

        null;



    const currentPlan = useMemo(() => {

        if (!currentPlanId) {

            return null;

        }



        return (

            plans.find(

                (plan) =>

                    Number(plan.id) ===

                    Number(currentPlanId)

            ) || subscription?.plan

        );

    }, [

        plans,

        currentPlanId,

        subscription,

    ]);



    if (loading) {

        return (

            <div className="subscription-page space-y-6">
            <style>{`
                .subscription-page {
                    color: var(--app-text, #0f172a);
                }
                .subscription-page .bg-white {
                    background-color: var(--app-surface, #ffffff) !important;
                }
                .subscription-page [class*="text-slate-900"],
                .subscription-page [class*="text-slate-800"],
                .subscription-page [class*="text-slate-700"],
                .subscription-page [class*="text-[#1E293B]"] {
                    color: var(--app-text, #0f172a) !important;
                }
                .subscription-page [class*="text-slate-600"],
                .subscription-page [class*="text-slate-500"] {
                    color: var(--app-text-secondary, #64748b) !important;
                }
                .subscription-page [class*="text-slate-400"] {
                    color: var(--app-text-secondary, #64748b) !important;
                    opacity: .9;
                }
                .subscription-page [class*="border-slate-200"],
                .subscription-page [class*="border-slate-100"] {
                    border-color: var(--app-border, #e2e8f0) !important;
                }
                .subscription-page [class*="bg-slate-50"],
                .subscription-page [class*="bg-slate-100"] {
                    background-color: var(--app-surface-secondary, #f1f5f9) !important;
                }
                .subscription-page [class*="text-[var(--app-accent)"] {
                    color: var(--app-accent-text, var(--app-accent, #17335e)) !important;
                }
                .subscription-page [class*="bg-[var(--app-accent)"] {
                    background-color: var(--app-accent, #17335e) !important;
                    color: var(--app-accent-contrast, #ffffff) !important;
                }
                .subscription-page [class*="border-[var(--app-accent)"] {
                    border-color: var(--app-accent, #17335e) !important;
                }
                .subscription-page .subscription-status-current {
                    background: var(--app-accent-soft, #e8eef7) !important;
                    color: var(--app-accent-text, var(--app-accent, #17335e)) !important;
                }
                .subscription-page button:focus-visible {
                    outline: 2px solid var(--app-accent, #17335e);
                    outline-offset: 2px;
                }
            `}</style>

                <div className="h-8 w-48 animate-pulse rounded bg-slate-100" />



                <div className="mt-3 h-4 w-80 animate-pulse rounded bg-slate-100" />



                <div className="mt-8 grid gap-5 md:grid-cols-3">

                    {Array.from({

                        length: 3,

                    }).map((_, index) => (

                        <div

                            key={index}

                            className="h-72 animate-pulse rounded-2xl bg-slate-100"

                        />

                    ))}

                </div>

            </div>

        );

    }



    return (

        <div className="subscription-page space-y-6">
            <style>{`
                .subscription-page { color: var(--app-text, #0f172a); }
                .subscription-page .bg-white { background-color: var(--app-surface, #ffffff) !important; }
                .subscription-page [class*="text-slate-900"],
                .subscription-page [class*="text-slate-800"],
                .subscription-page [class*="text-slate-700"],
                .subscription-page [class*="text-[#1E293B]"] { color: var(--app-text, #0f172a) !important; }
                .subscription-page [class*="text-slate-600"],
                .subscription-page [class*="text-slate-500"],
                .subscription-page [class*="text-slate-400"] { color: var(--app-text-secondary, #64748b) !important; }
                .subscription-page [class*="border-slate-200"],
                .subscription-page [class*="border-slate-100"] { border-color: var(--app-border, #e2e8f0) !important; }
                .subscription-page [class*="bg-slate-50"],
                .subscription-page [class*="bg-slate-100"] { background-color: var(--app-surface-secondary, #f1f5f9) !important; }
                .subscription-page [class*="text-[var(--app-accent)"] { color: var(--app-accent-text, var(--app-accent, #17335e)) !important; }
                .subscription-page [class*="bg-[var(--app-accent)"] { background-color: var(--app-accent, #17335e) !important; color: var(--app-accent-contrast, #ffffff) !important; }
                .subscription-page [class*="border-[var(--app-accent)"] { border-color: var(--app-accent, #17335e) !important; }
                .subscription-page .subscription-status-current { background: var(--app-accent-soft, #e8eef7) !important; color: var(--app-accent-text, var(--app-accent, #17335e)) !important; }
                .subscription-page button:focus-visible { outline: 2px solid var(--app-accent, #17335e); outline-offset: 2px; }
            `}</style>

            {/* HEADER */}

            <div>

                <p className="text-sm font-medium text-slate-500">

                    Settings

                </p>



                <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">

                    Subscription

                </h1>



                <p className="mt-2 text-sm text-slate-500">

                    Kelola paket subscription dan penggunaan fitur akunmu.

                </p>

            </div>



            {/* CURRENT SUBSCRIPTION */}

            {currentPlan && (

                <section

                className="

                    rounded-2xl

                    border

                    border-slate-200

                    bg-white

                    p-5

                "

            >

                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">

                        <div>

                            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">

                                Current Plan

                            </p>



                            <h2 className="mt-2 text-xl font-bold text-slate-900">

                                {currentPlan.name}

                            </h2>



                            {currentPlan.description && (

                                <p className="mt-1 text-sm text-slate-500">

                                    {

                                        currentPlan.description

                                    }

                                </p>

                            )}

                        </div>



                        <div className="subscription-status-current rounded-full px-4 py-2 text-xs font-semibold">

                            {subscription?.status ||

                                "active"}

                        </div>

                    </div>

                </section>

            )}



            {/* USAGE */}

            {usage && currentPlan && (

                <section className="mt-6 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-16px_rgba(15,23,42,0.12)]">

                    <div>

                        <h2 className="text-[15px] font-semibold text-[#1E293B]">

                            Current Usage

                        </h2>



                        <p className="mt-1 text-sm text-slate-400">

                            Penggunaan resource pada akunmu.

                        </p>

                    </div>



                    <div className="mt-6 grid gap-4 md:grid-cols-4">

                        <UsageCard

                            label="Invoices"

                            value={

                                usage.invoices ?? 0

                            }

                            limit={

                                currentPlan.max_invoices

                            }

                        />



                        <UsageCard

                            label="Customers"

                            value={

                                usage.customers ?? 0

                            }

                            limit={

                                currentPlan.max_customers

                            }

                        />



                        <UsageCard

                            label="Products"

                            value={

                                usage.products ?? 0

                            }

                            limit={

                                currentPlan.max_products

                            }

                        />



                        <UsageCard

                            label="Templates"

                            value={

                                usage.templates ?? 0

                            }

                            limit={

                                currentPlan.template_limit

                            }

                        />

                    </div>

                </section>

            )}



            {/* PLANS */}

            <section className="mt-6">

                <div className="mb-5">

                    <h2 className="text-[15px] font-semibold text-[#1E293B]">

                        Available Plans

                    </h2>



                    <p className="mt-1 text-sm text-slate-400">

                        Pilih paket yang sesuai dengan kebutuhan bisnismu.

                    </p>

                </div>



                {plans.length === 0 ? (

                    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">

                        Belum ada paket subscription yang tersedia.

                    </div>

                ) : (

                    <div className="grid gap-5 md:grid-cols-3">

                        {plans.map((plan) => {

                            const isCurrent =

                                Number(plan.id) ===

                                Number(currentPlanId);



                            const isSelected =

                                Number(

                                    selectedPlan?.id

                                ) ===

                                Number(plan.id);



                            return (

                                <PlanCard

                                    key={plan.id}

                                    plan={plan}

                                    current={

                                        isCurrent

                                    }

                                    selected={

                                        isSelected

                                    }

                                    onSelect={() =>

                                        handleSelectPlan(

                                            plan

                                        )

                                    }

                                />

                            );

                        })}

                    </div>

                )}

            </section>



            {/* SELECTED PLAN ACTION */}

            {selectedPlan && (

                <div className="sticky bottom-4 z-20 mt-6 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur">

                    <div>

                        <p className="text-xs text-slate-400">

                            Selected plan

                        </p>



                        <p className="mt-0.5 text-sm font-semibold text-[var(--app-accent)]">

                            {selectedPlan.name}

                        </p>

                    </div>



                    <div className="flex gap-2">

                        <button

                            type="button"

                            onClick={() =>

                                setSelectedPlan(

                                    null

                                )

                            }

                            disabled={subscribing}

                            className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"

                        >

                            Cancel

                        </button>



                        <button

                            type="button"

                            onClick={() => {

                                setPaymentOpen(true);

                            }}

                            disabled={

                                subscribing

                            }

                            className="rounded-full bg-[var(--app-accent)] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--app-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"

                        >

                            {subscribing

                                ? "Processing..."

                                : "Confirm Plan"}

                        </button>

                    </div>

                </div>

            )}



            {/* PAYMENT MODAL */}

            <PaymentModal

                open={paymentOpen}

                plan={selectedPlan}

                loading={subscribing}

                onCancel={() => setPaymentOpen(false)}

                onConfirm={handleSubscribe}

            />



            {/* ALERT */}

            <AlertModal

                open={alert.open}

                type={alert.type}

                title={alert.title}

                message={alert.message}

                confirmText="OK"

                onConfirm={() =>

                    setAlert({

                        open: false,

                    })

                }

                onCancel={() =>

                    setAlert({

                        open: false,

                    })

                }

            />

        </div>

    );

}





/* =========================================================

   PLAN CARD

\========================================================= */



function PlanCard({

    plan,

    current,

    selected,

    onSelect,

}) {

    return (

        <div

            className={`

                relative

                rounded-2xl

                border

                bg-white

                p-6

                transition-all

                duration-200

                ${

                    selected

                        ? "border-[var(--app-accent)] ring-4 ring-[var(--app-accent-soft)]"

                        : "border-slate-200/70 hover:border-slate-300 hover:shadow-md"

                }

            `}

        >

            {current && (

                <div className="subscription-status-current absolute right-5 top-5 rounded-full px-3 py-1 text-[11px] font-semibold">

                    Current

                </div>

            )}



            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">

                Plan

            </p>



            <h3 className="mt-2 text-xl font-bold text-[var(--app-accent)]">

                {plan.name}

            </h3>



            {plan.description && (

                <p className="mt-2 min-h-10 text-sm leading-5 text-slate-500">

                    {plan.description}

                </p>

            )}



            <div className="mt-5">

                <span className="text-3xl font-bold text-slate-900">

                    {formatPrice(plan.price)}

                </span>



                {plan.billing_cycle && (

                    <span className="ml-1 text-sm text-slate-400">

                        /{" "}

                        {

                            plan.billing_cycle

                        }

                    </span>

                )}

            </div>



            <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5">

                <LimitRow

                    label="Invoices"

                    value={

                        plan.max_invoices

                    }

                />



                <LimitRow

                    label="Customers"

                    value={

                        plan.max_customers

                    }

                />



                <LimitRow

                    label="Products"

                    value={

                        plan.max_products

                    }

                />



                <LimitRow

                    label="Templates"

                    value={

                        plan.template_limit

                    }

                />

            </div>



            <button

                type="button"

                disabled={current}

                onClick={onSelect}

                className={`

                    mt-6

                    w-full

                    rounded-full

                    px-5

                    py-2.5

                    text-sm

                    font-semibold

                    transition

                    ${

                        current

                            ? "cursor-not-allowed bg-slate-100 text-slate-400"

                            : selected

                            ? "bg-[var(--app-accent)] text-white"

                            : "border border-slate-200 bg-white text-[var(--app-accent)] hover:bg-slate-50"

                    }

                `}

            >

                {current

                    ? "Current Plan"

                    : selected

                    ? "Selected"

                    : "Choose Plan"}

            </button>

        </div>

    );

}





/* =========================================================

   USAGE CARD

\========================================================= */



function UsageCard({

    label,

    value,

    limit,

}) {

    const hasLimit =

        limit !== null &&

        limit !== undefined;



    const percentage =

        hasLimit && Number(limit) > 0

            ? Math.min(

                  100,

                  (Number(value) /

                      Number(limit)) *

                      100

              )

            : 0;



    return (

        <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">

            <p className="text-xs text-slate-400">

                {label}

            </p>



            <div className="mt-2 flex items-end justify-between gap-2">

                <p className="text-lg font-bold text-slate-800">

                    {value}

                </p>



                {hasLimit && (

                    <p className="text-xs text-slate-400">

                        / {limit}

                    </p>

                )}

            </div>



            {hasLimit && (

                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200">

                    <div

                        className="h-full rounded-full bg-[var(--app-accent)] transition-all"

                        style={{

                            width: `${percentage}%`,

                        }}

                    />

                </div>

            )}

        </div>

    );

}





/* =========================================================

   LIMIT ROW

\========================================================= */



function LimitRow({

    label,

    value,

}) {

    return (

        <div className="flex items-center justify-between text-sm">

            <span className="text-slate-500">

                {label}

            </span>



            <span className="font-medium text-slate-700">

                {formatLimit(value)}

            </span>

        </div>

    );

}





/* =========================================================

   HELPERS

\========================================================= */



function formatPrice(price) {

    if (

        price === null ||

        price === undefined

    ) {

        return "Free";

    }



    const number = Number(price);



    if (Number.isNaN(number)) {

        return price;

    }



    if (number === 0) {

        return "Free";

    }



    return new Intl.NumberFormat(

        "id-ID"

    ).format(number);

}



function formatLimit(value) {

    if (

        value === null ||

        value === undefined

    ) {

        return "Unlimited";

    }



    return Number(value).toLocaleString(

        "id-ID"

    );

}