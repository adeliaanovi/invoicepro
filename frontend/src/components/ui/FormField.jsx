export function Field({
    label,
    full = false,
    hint,
    ...inputProps
}) {
    return (
        <div className={full ? "md:col-span-2" : ""}>
            <label className="text-sm text-slate-600">
                {label}
            </label>

            <input
                className="
                    mt-2
                    h-11
                    w-full
                    rounded-lg
                    border
                    border-slate-200
                    px-4
                    text-sm
                    text-slate-700
                    outline-none
                    transition
                    hover:border-slate-300
                    focus:border-[#17335E]
                    focus:ring-4
                    focus:ring-[#17335E]/10
                "
                {...inputProps}
            />

            {hint && (
                <p className="mt-1.5 text-xs text-slate-400">
                    {hint}
                </p>
            )}
        </div>
    );
}

export function TextareaField({
    label,
    full = false,
    hint,
    ...textareaProps
}) {
    return (
        <div className={full ? "md:col-span-2" : ""}>
            <label className="text-sm text-slate-600">
                {label}
            </label>

            <textarea
                className="
                    mt-2
                    w-full
                    min-h-[110px]
                    rounded-lg
                    border
                    border-slate-200
                    px-4
                    py-3
                    text-sm
                    text-slate-700
                    outline-none
                    transition
                    resize-y
                    hover:border-slate-300
                    focus:border-[#17335E]
                    focus:ring-4
                    focus:ring-[#17335E]/10
                "
                {...textareaProps}
            />

            {hint && (
                <p className="mt-1.5 text-xs text-slate-400">
                    {hint}
                </p>
            )}
        </div>
    );
}

export function SelectField({
    label,
    full = false,
    hint,
    children,
    ...selectProps
}) {
    return (
        <div className={full ? "md:col-span-2" : ""}>
            <label className="text-sm text-slate-600">
                {label}
            </label>

            <select
                className="
                    mt-2
                    h-11
                    w-full
                    rounded-lg
                    border
                    border-slate-200
                    px-4
                    text-sm
                    text-slate-700
                    outline-none
                    transition
                    hover:border-slate-300
                    focus:border-[#17335E]
                    focus:ring-4
                    focus:ring-[#17335E]/10
                "
                {...selectProps}
            >
                {children}
            </select>

            {hint && (
                <p className="mt-1.5 text-xs text-slate-400">
                    {hint}
                </p>
            )}
        </div>
    );
}
