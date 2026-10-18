import { ChevronDown } from "lucide-react";

export default function Address() {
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
      <h2
        className="
          text-lg
          font-bold
          text-[#17335E]
        "
      >
        Address
      </h2>

      <p
        className="
          mt-1
          text-sm
          text-slate-400
        "
      >
        Company location information.
      </p>

      <div className="mt-6 space-y-5">
        <Input label="Street" />

        <Input label="Apt / Suite" />

        <Input label="City" />

        <Input label="State / Province" />

        <Input label="Postal Code" />

        {/* COUNTRY */}
        <div>
          <label
            className="
              block
              text-sm
              font-medium
              text-slate-600
            "
          >
            Country
          </label>

          <div className="relative mt-2">
            <select
              className="
                w-full
                appearance-none
                rounded-lg
                border
                border-slate-200
                bg-white
                px-4
                py-3
                pr-12
                text-sm
                text-slate-700
                outline-none
                transition
                hover:border-slate-300
                focus:border-[#17335E]
                focus:ring-2
                focus:ring-[#17335E]/10
              "
            >
              <option>Indonesia (IDN)</option>

              <option>Singapore</option>
            </select>

            <ChevronDown
              size={18}
              strokeWidth={2}
              className="
                pointer-events-none
                absolute
                right-4
                top-1/2
                -translate-y-1/2
                text-slate-500
              "
            />
          </div>
        </div>
      </div>
    </div>
  );
}


/* =========================
   INPUT COMPONENT
========================= */

function Input({ label }) {
  return (
    <div>
      <label
        className="
          block
          text-sm
          font-medium
          text-slate-600
        "
      >
        {label}
      </label>

      <input
        type="text"
        className="
          mt-2
          w-full
          rounded-lg
          border
          border-slate-200
          bg-white
          px-4
          py-3
          text-sm
          text-slate-700
          outline-none
          transition
          hover:border-slate-300
          focus:border-[#17335E]
          focus:ring-2
          focus:ring-[#17335E]/10
        "
      />
    </div>
  );
}