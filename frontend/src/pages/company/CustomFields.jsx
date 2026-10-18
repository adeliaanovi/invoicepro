import { useState } from "react";


export default function CustomFields(){


    const [fields,setFields] = useState([]);


    const [showForm,setShowForm] = useState(false);


    const [name,setName] = useState("");

    const [value,setValue] = useState("");






    const addField = ()=>{


        if(!name || !value) return;



        const newField={

            id:Date.now(),

            name,

            value

        };



        setFields([
            ...fields,
            newField
        ]);



        setName("");

        setValue("");

        setShowForm(false);


    };






    const deleteField=(id)=>{


        setFields(

            fields.filter(
                field=>field.id!==id
            )

        );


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



            {/* HEADER */}


            <h2

            className="
            text-lg
            font-semibold
            text-[#17335E]
            "

            >

                Custom Fields

            </h2>



            <p

            className="
            mt-2
            text-sm
            text-slate-400
            "

            >

                Add additional information for invoices.

            </p>








            {/* LIST */}


            <div

            className="
            mt-8
            rounded-xl
            bg-slate-50
            p-5
            "

            >


            {

            fields.length===0 ?


            (

                <p

                className="
                text-center
                text-sm
                text-slate-400
                "

                >

                    No custom fields yet.

                </p>


            )


            :


            fields.map(field=>(


                <div

                key={field.id}

                className="
                mb-3
                flex
                items-center
                justify-between
                rounded-lg
                bg-white
                p-4
                border
                border-slate-200
                "

                >



                    <div>


                        <p

                        className="
                        font-semibold
                        text-[#17335E]
                        "

                        >

                            {field.name}

                        </p>


                        <p

                        className="
                        text-sm
                        text-slate-400
                        "

                        >

                            {field.value}

                        </p>


                    </div>




                    <button


                    onClick={()=>deleteField(field.id)}


                    className="
                    text-sm
                    text-red-500
                    "

                    >

                        Delete

                    </button>



                </div>


            ))


            }



            </div>









            {/* ADD BUTTON */}



            <button


            onClick={()=>setShowForm(!showForm)}


            className="
            mt-6
            rounded-lg
            bg-[#17335E]
            px-5
            py-2
            text-sm
            font-semibold
            text-white
            "

            >

                + Add Field


            </button>








            {/* FORM */}



            {


            showForm &&


            <div

            className="
            mt-6
            rounded-xl
            border
            border-slate-200
            p-5
            "

            >



                <label

                className="
                text-sm
                text-slate-600
                "

                >

                    Field Name

                </label>


                <input


                value={name}

                onChange={
                    e=>setName(e.target.value)
                }


                className="
                mt-2
                w-full
                rounded-lg
                border
                border-slate-300
                px-4
                py-3
                outline-none
                "

                placeholder="Example: Bank Account"


                />





                <label

                className="
                mt-5
                block
                text-sm
                text-slate-600
                "

                >

                    Field Value

                </label>



                <input


                value={value}

                onChange={
                    e=>setValue(e.target.value)
                }


                className="
                mt-2
                w-full
                rounded-lg
                border
                border-slate-300
                px-4
                py-3
                outline-none
                "

                placeholder="Example: BCA 123456789"


                />





                <button


                onClick={addField}


                className="
                mt-5
                rounded-lg
                bg-[#17335E]
                px-5
                py-2
                text-sm
                font-semibold
                text-white
                "

                >

                    Save Field

                </button>



            </div>


            }




        </div>


    )


}