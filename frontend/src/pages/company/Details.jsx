import { useEffect, useState } from "react";

import {
    getCompanyProfile,
    createCompanyProfile,
    updateCompanyProfile,
} from "../../api/company";


export default function Details() {

    const emptyForm = {
        company_name: "",
        tax_number: "",
        website: "",
        email: "",
        phone: "",
    };


    const [form, setForm] = useState(emptyForm);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [hasProfile, setHasProfile] = useState(false);



    // =========================================================
    // LOAD COMPANY PROFILE
    // =========================================================

    useEffect(() => {

        loadCompanyProfile();

    }, []);



    async function loadCompanyProfile() {

        setLoading(true);
        setError("");
        setSuccess("");

        try {

            const data = await getCompanyProfile();

            const company = data?.company_profile;


            if (company) {

                setForm({
                    company_name: company.company_name || "",
                    tax_number: company.tax_number || "",
                    website: company.website || "",
                    email: company.email || "",
                    phone: company.phone || "",
                });

                setHasProfile(true);

            } else {

                setForm(emptyForm);
                setHasProfile(false);

            }


        } catch (err) {

            /*
             * 404 = user belum memiliki
             * company profile.
             *
             * Ini BUKAN error yang perlu
             * ditampilkan ke user.
             */

            if (err.response?.status === 404) {

                setForm(emptyForm);

                setHasProfile(false);

                setError("");

            } else {

                console.error(
                    "Get company profile error:",
                    err
                );

                setError(
                    err.response?.data?.message ||
                    "Gagal mengambil data company profile."
                );

            }

        } finally {

            setLoading(false);

        }

    }



    // =========================================================
    // HANDLE INPUT
    // =========================================================

    function handleChange(e) {

        const {
            name,
            value,
        } = e.target;


        setForm(prev => ({
            ...prev,
            [name]: value,
        }));


        setError("");
        setSuccess("");

    }



    // =========================================================
    // SAVE COMPANY PROFILE
    // =========================================================

    async function handleSubmit(e) {

        e.preventDefault();

        setSaving(true);
        setError("");
        setSuccess("");


        try {

            let response;


            /*
             * BELUM ADA PROFILE
             * ==================
             * POST
             */

            if (!hasProfile) {

                response = await createCompanyProfile(form);

                setHasProfile(true);

            }


            /*
             * SUDAH ADA PROFILE
             * =================
             * PATCH
             */

            else {

                response = await updateCompanyProfile(form);

            }



            // =================================================
            // UPDATE FORM DARI RESPONSE BACKEND
            // =================================================

            if (response?.company_profile) {

                const company =
                    response.company_profile;


                setForm({

                    company_name:
                        company.company_name || "",

                    tax_number:
                        company.tax_number || "",

                    website:
                        company.website || "",

                    email:
                        company.email || "",

                    phone:
                        company.phone || "",

                });

            }



            setSuccess(
                "Company profile berhasil disimpan."
            );


        } catch (err) {

            console.error(
                "Save company profile error:",
                err
            );


            setError(
                err.response?.data?.message ||
                "Gagal menyimpan company profile."
            );

        } finally {

            setSaving(false);

        }

    }



    // =========================================================
    // LOADING
    // =========================================================

    if (loading) {

        return (

            <div
                className="
                rounded-xl
                border
                border-slate-200
                bg-white
                p-6
                "
            >

                <div
                    className="
                    flex
                    items-center
                    justify-center
                    py-16
                    text-sm
                    text-slate-400
                    "
                >

                    Loading company profile...

                </div>

            </div>

        );

    }



    // =========================================================
    // UI
    // =========================================================

    return (

        <div
            className="
            rounded-xl
            border
            border-slate-200
            bg-white
            p-6
            "
        >


            {/* HEADER */}

            <h2
                className="
                text-lg
                font-bold
                text-[#17335E]
                "
            >

                Company Details

            </h2>


            <p
                className="
                mt-1
                text-sm
                text-slate-400
                "
            >

                Basic information about your business.

            </p>



            {/* FORM */}

            <form
                onSubmit={handleSubmit}
                className="
                mt-6
                space-y-5
                "
            >


                {/* COMPANY NAME */}

                <Input
                    label="Company Name"
                    name="company_name"
                    value={form.company_name}
                    onChange={handleChange}
                    placeholder="Enter company name"
                />



                {/* TAX NUMBER */}

                <Input
                    label="Tax / ID Number"
                    name="tax_number"
                    value={form.tax_number}
                    onChange={handleChange}
                    placeholder="Enter tax / ID number"
                />



                {/* WEBSITE */}

                <Input
                    label="Website"
                    name="website"
                    value={form.website}
                    onChange={handleChange}
                    placeholder="https://example.com"
                />



                {/* EMAIL */}

                <Input
                    label="Email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="company@example.com"
                />



                {/* PHONE */}

                <Input
                    label="Company Phone"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+62 812 3456 7890"
                />



                {/* ERROR */}

                {error && (

                    <div
                        className="
                        rounded-lg
                        border
                        border-red-200
                        bg-red-50
                        px-4
                        py-3
                        text-sm
                        text-red-600
                        "
                    >

                        {error}

                    </div>

                )}



                {/* SUCCESS */}

                {success && (

                    <div
                        className="
                        rounded-lg
                        border
                        border-green-200
                        bg-green-50
                        px-4
                        py-3
                        text-sm
                        text-green-600
                        "
                    >

                        {success}

                    </div>

                )}



                {/* SAVE BUTTON */}

                <div
                    className="
                    flex
                    justify-end
                    border-t
                    border-slate-100
                    pt-6
                    "
                >

                    <button
                        type="submit"
                        disabled={saving}
                        className="
                        rounded-lg
                        bg-[#17335E]
                        px-6
                        py-3
                        text-sm
                        font-semibold
                        text-white
                        transition
                        hover:bg-[#12294B]
                        disabled:cursor-not-allowed
                        disabled:opacity-60
                        "
                    >

                        {saving
                            ? "Saving..."
                            : "Save Changes"
                        }

                    </button>

                </div>


            </form>


        </div>

    );

}



// =========================================================
// INPUT COMPONENT
// =========================================================

function Input({
    label,
    name,
    value,
    onChange,
    placeholder,
    type = "text",
}) {

    return (

        <div>

            <label
                htmlFor={name}
                className="
                text-sm
                font-medium
                text-slate-700
                "
            >

                {label}

            </label>


            <input
                id={name}
                name={name}
                type={type}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className="
                mt-2
                w-full
                rounded-lg
                border
                border-slate-200
                px-4
                py-3
                text-sm
                text-slate-700
                outline-none
                transition
                placeholder:text-slate-400
                focus:border-[#17335E]
                focus:ring-1
                focus:ring-[#17335E]
                "
            />

        </div>

    );

}