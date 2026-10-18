import { ChevronDown } from "lucide-react";

export default function Defaults() {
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
        Invoice Defaults
      </h2>

      <p
        className="
          mt-1
          text-sm
          text-slate-400
        "
      >
        Default settings when creating invoice.
      </p>


      {/* FORM */}

      <div
        className="
          mt-6
          space-y-5
        "
      >

        {/* CURRENCY */}

        <div>
          <label
            className="
              block
              text-sm
              font-medium
              text-slate-700
            "
          >
            Currency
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
              <option>
                IDR (Rp)
              </option>

              <option>
                USD ($)
              </option>

              <option>
                EUR (€)
              </option>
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


        {/* TAX */}

        <div>
          <label
            className="
              block
              text-sm
              font-medium
              text-slate-700
            "
          >
            Default Tax (%)
          </label>

          <input
            type="number"
            placeholder="11"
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
              placeholder:text-slate-400
              hover:border-slate-300
              focus:border-[#17335E]
              focus:ring-2
              focus:ring-[#17335E]/10
            "
          />
        </div>


        {/* PAYMENT TERMS */}

        <div>
          <label
            className="
              block
              text-sm
              font-medium
              text-slate-700
            "
          >
            Payment Terms
          </label>

          <input
            type="text"
            placeholder="Payment due within 30 days"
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
              placeholder:text-slate-400
              hover:border-slate-300
              focus:border-[#17335E]
              focus:ring-2
              focus:ring-[#17335E]/10
            "
          />
        </div>


        {/* INVOICE FOOTER */}

        <div>
          <label
            className="
              block
              text-sm
              font-medium
              text-slate-700
            "
          >
            Invoice Footer
          </label>

          <textarea
            rows="4"
            placeholder="Thank you for your business."
            className="
              mt-2
              w-full
              resize-none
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
              placeholder:text-slate-400
              hover:border-slate-300
              focus:border-[#17335E]
              focus:ring-2
              focus:ring-[#17335E]/10
            "
          />
        </div>

      </div>
    </div>
  );
}