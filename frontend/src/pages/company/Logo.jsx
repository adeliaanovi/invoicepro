import { useEffect, useRef, useState } from "react";
import {
    getCompanyProfile,
    uploadCompanyLogo,
    deleteCompanyLogo,
} from "../../api/company";


export default function Logo() {

    const [logoUrl, setLogoUrl] = useState(null);   // URL publik dari backend
    const [preview, setPreview] = useState(null);   // preview lokal sebelum upload
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const fileInputRef = useRef(null);


    // =========================================================
    // LOAD LOGO DARI BACKEND SAAT PERTAMA KALI BUKA HALAMAN
    // =========================================================

    useEffect(() => {
        let isMounted = true;

        async function fetchLogo() {
            try {
                const data = await getCompanyProfile();
                if (isMounted) {
                    setLogoUrl(data?.company_profile?.logo_url ?? null);
                }
            } catch (err) {
                if (isMounted && err?.response?.status !== 404) {
                    setError("Gagal memuat logo. Silakan refresh halaman.");
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        }

        fetchLogo();

        return () => {
            isMounted = false;
        };
    }, []);


    // =========================================================
    // PILIH FILE → TAMPILKAN PREVIEW LOKAL
    // =========================================================

    function handleFileChange(e) {
        const file = e.target.files[0];

        if (!file) {
            return;
        }

        setError("");
        setSuccess("");

        // Preview lokal sebelum upload
        const objectUrl = URL.createObjectURL(file);
        setPreview(objectUrl);

        // Langsung upload ke backend
        handleUpload(file);
    }


    // =========================================================
    // UPLOAD KE BACKEND
    // =========================================================

    async function handleUpload(file) {
        setUploading(true);
        setError("");
        setSuccess("");

        try {
            const response = await uploadCompanyLogo(file);

            const newUrl =
                response?.company_profile?.logo_url ?? null;

            setLogoUrl(newUrl);
            setPreview(null); // preview lokal tidak dibutuhkan lagi

            setSuccess("Logo berhasil diunggah!");
        } catch (err) {
            setPreview(null);

            const msg =
                err?.response?.data?.message ||
                "Gagal mengunggah logo. Coba lagi.";

            setError(msg);
        } finally {
            setUploading(false);

            // Reset input agar file yang sama bisa dipilih lagi
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    }


    // =========================================================
    // HAPUS LOGO (hanya reset tampilan, endpoint delete opsional)
    // =========================================================

    async function handleRemove() {
        setUploading(true);
        setError("");
        setSuccess("");

        try {
            await deleteCompanyLogo();
            setLogoUrl(null);
            setPreview(null);
            setSuccess("Logo berhasil dihapus!");
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                "Gagal menghapus logo. Coba lagi.";
            setError(msg);
        } finally {
            setUploading(false);
        }
    }


    // =========================================================
    // GAMBAR YANG DITAMPILKAN
    // =========================================================

    const displaySrc = preview || logoUrl;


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

            {/* TITLE */}

            <h2
                className="
                text-lg
                font-bold
                text-[#17335E]
                "
            >
                Company Logo
            </h2>


            <p
                className="
                mt-2
                text-sm
                text-slate-400
                "
            >
                Your logo will appear on generated invoices.
            </p>




            {/* MAIN CONTENT */}

            <div
                className="
                mt-10
                grid
                grid-cols-[280px_1fr]
                gap-12
                items-start
                "
            >


                {/* CURRENT LOGO */}

                <div>

                    <h3
                        className="
                        text-sm
                        font-medium
                        text-[#17335E]
                        "
                    >
                        Current Logo
                    </h3>


                    <div
                        className="
                        mt-5
                        flex
                        h-44
                        w-56
                        flex-col
                        items-center
                        justify-center
                        rounded-xl
                        border
                        border-slate-200
                        bg-slate-50
                        "
                    >

                        {loading ? (

                            <p className="text-sm text-slate-400">
                                Memuat...
                            </p>

                        ) : displaySrc ? (

                            <img
                                src={displaySrc}
                                alt="company logo"
                                className="
                                h-28
                                w-28
                                object-contain
                                "
                            />

                        ) : (

                            <>

                                <div
                                    className="
                                    flex
                                    h-16
                                    w-16
                                    items-center
                                    justify-center
                                    rounded-xl
                                    bg-white
                                    text-3xl
                                    shadow-sm
                                    "
                                >
                                    🏢
                                </div>

                                <p
                                    className="
                                    mt-3
                                    text-sm
                                    text-slate-400
                                    "
                                >
                                    No logo
                                </p>

                            </>

                        )}

                    </div>


                    {/* Tombol hapus — muncul kalau ada logo */}

                    {displaySrc && !loading && (

                        <button
                            onClick={handleRemove}
                            className="
                            mt-4
                            rounded-lg
                            border
                            border-red-200
                            px-4
                            py-2
                            text-sm
                            font-medium
                            text-red-500
                            hover:bg-red-50
                            "
                        >
                            Remove Logo
                        </button>

                    )}

                </div>




                {/* UPLOAD LOGO */}

                <div>

                    <h3
                        className="
                        text-sm
                        font-medium
                        text-[#17335E]
                        "
                    >
                        Upload New Logo
                    </h3>


                    <label
                        className="
                        mt-5
                        flex
                        h-44
                        w-full
                        cursor-pointer
                        flex-col
                        items-center
                        justify-center
                        rounded-xl
                        border-2
                        border-dashed
                        border-slate-300
                        transition
                        hover:border-[#17335E]
                        hover:bg-slate-50
                        "
                    >

                        {uploading ? (

                            <p className="text-sm text-slate-500">
                                Mengunggah...
                            </p>

                        ) : (

                            <>

                                <div
                                    className="
                                    text-3xl
                                    text-slate-400
                                    "
                                >
                                    ↑
                                </div>

                                <p
                                    className="
                                    mt-3
                                    text-xs
                                    text-slate-500
                                    "
                                >
                                    Drop files or click to upload
                                </p>

                                <p
                                    className="
                                    mt-1
                                    text-xs
                                    text-slate-400
                                    "
                                >
                                    PNG, JPG up to 2MB
                                </p>

                            </>

                        )}

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png, image/jpeg"
                            onChange={handleFileChange}
                            disabled={uploading}
                            className="hidden"
                        />

                    </label>


                    {/* ERROR */}

                    {error && (
                        <div
                            className="
                            mt-4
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
                            mt-4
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

                </div>


            </div>


        </div>

    );

}
