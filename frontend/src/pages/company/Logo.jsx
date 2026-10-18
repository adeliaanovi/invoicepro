import { useState } from "react";


// NOTE: kolom backend `logo_url` cuma string (bukan file upload),
// dan belum ada endpoint multipart untuk upload logo. Preview di
// bawah masih lokal (state React) sampai endpoint upload dibuatkan.

export default function Logo(){

    const [logo,setLogo] = useState(null);


    const handleUpload = (e)=>{

        const file = e.target.files[0];

        if(file){

            setLogo(URL.createObjectURL(file));

        }

    };


    const removeLogo = ()=>{

        setLogo(null);

    };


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


                    {

                    logo ?


                    <img

                    src={logo}

                    alt="company logo"

                    className="
                    h-28
                    w-28
                    object-contain
                    "

                    />


                    :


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


                    }



                    </div>




                    {
                    logo &&


                    <button

                    onClick={removeLogo}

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


                    }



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




                    <input

                    type="file"

                    accept="image/*"

                    onChange={handleUpload}

                    className="
                    hidden
                    "

                    />


                    </label>




                </div>




            </div>




        </div>


    );

}