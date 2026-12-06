import { forwardRef } from "react";
import { cn } from "../../utils/helpers";
import { ChevronDown } from "lucide-react";

const Select = forwardRef(
  ({ className, label, error, options = [], placeholder, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="mb-1.5 block text-[13px] font-medium text-[#181A20]">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            className={cn(
              "flex h-12 w-full appearance-none rounded-[14px] border border-transparent bg-[#F0F1FA] px-4 py-2.5 pr-10 text-sm text-black transition-all duration-200",
              "focus:bg-white focus:border-black focus:outline-none",
              "disabled:cursor-not-allowed disabled:opacity-55",
              error && "border-[#DC2626] bg-[#FEF2F2] focus:border-[#DC2626]",
              className
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686E7E]" />
        </div>
        {error && <p className="mt-1.5 text-xs text-[#DC2626]">{error}</p>}
      </div>
    );
  }
);

Select.displayName = "Select";

export default Select;
