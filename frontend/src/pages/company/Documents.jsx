import { useState } from "react";


export default function Documents(){


    const [files,setFiles] = useState([]);




    const handleUpload = (e)=>{


        const uploadedFiles = Array.from(e.target.files);


        const newFiles = uploadedFiles.map(file=>({


            id: Date.now()+file.name,

            name:file.name,

            size:(file.size / 1024).toFixed(2)+" KB",

            date:new Date().toLocaleDateString()


        }));


        setFiles([
            ...files,
            ...newFiles
        ]);


    };





    const removeFile=(id)=>{


        setFiles(
            files.filter(
                file=>file.id!==id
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

                Documents

            </h2>



            <p

            className="
            mt-2
            text-sm
            text-slate-400
            "

            >

                Upload company documents.

            </p>







            {/* UPLOAD BOX */}



            <label

            className="
            mt-8
            flex
            h-40
            cursor-pointer
            flex-col
            items-center
            justify-center
            rounded-xl
            border-2
            border-dashed
            border-slate-300
            hover:bg-slate-50
            "

            >


                <div

                className="
                text-3xl
                text-slate-400
                "

                >

                    ☁

                </div>



                <p

                className="
                mt-3
                text-sm
                text-slate-500
                "

                >

                    Drop files or click to upload

                </p>



                <input

                type="file"

                multiple

                onChange={handleUpload}

                className="
                hidden
                "

                />



            </label>








            {/* DOCUMENT TABLE */}


            <div

            className="
            mt-8
            overflow-hidden
            rounded-xl
            border
            border-slate-200
            "

            >


                <table

                className="
                w-full
                text-sm
                "

                >


                    <thead

                    className="
                    bg-slate-50
                    text-slate-500
                    "

                    >


                        <tr>


                            <th

                            className="
                            px-5
                            py-3
                            text-left
                            font-medium
                            "

                            >

                                Name

                            </th>



                            <th

                            className="
                            px-5
                            py-3
                            text-left
                            font-medium
                            "

                            >

                                Date

                            </th>



                            <th

                            className="
                            px-5
                            py-3
                            text-left
                            font-medium
                            "

                            >

                                Size

                            </th>



                            <th

                            className="
                            px-5
                            py-3
                            text-right
                            font-medium
                            "

                            >

                                Action

                            </th>


                        </tr>


                    </thead>






                    <tbody>


                    {

                    files.length===0 ?


                    (

                    <tr>


                        <td

                        colSpan="4"

                        className="
                        py-10
                        text-center
                        text-slate-400
                        "

                        >

                            No documents uploaded yet.

                        </td>


                    </tr>


                    )

                    :


                    files.map(file=>(


                        <tr

                        key={file.id}

                        className="
                        border-t
                        "

                        >


                            <td

                            className="
                            px-5
                            py-4
                            "

                            >

                                {file.name}

                            </td>



                            <td

                            className="
                            px-5
                            py-4
                            "

                            >

                                {file.date}

                            </td>



                            <td

                            className="
                            px-5
                            py-4
                            "

                            >

                                {file.size}

                            </td>



                            <td

                            className="
                            px-5
                            py-4
                            text-right
                            "

                            >


                                <button


                                onClick={()=>removeFile(file.id)}


                                className="
                                text-red-500
                                hover:text-red-700
                                "

                                >

                                    Delete

                                </button>


                            </td>



                        </tr>


                    ))



                    }



                    </tbody>



                </table>



            </div>






        </div>


    )


}