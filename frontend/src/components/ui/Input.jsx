import { forwardRef } from "react";
import { cn } from "../../utils/helpers";

const Input = forwardRef(
  ({ className, type = "text", label, error, helperText, icon: Icon, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="mb-1.5 block text-[13px] font-medium text-[#181A20]">
            {label}
          </label>
        )}
        <div className="relative">
          {Icon && (
            <Icon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686E7E]" />
          )}
          <input
            type={type}
            ref={ref}
            className={cn(
              "flex h-12 w-full rounded-[14px] border border-transparent bg-[#F0F1FA] py-2.5 text-sm text-black transition-all duration-200",
              Icon ? "pl-11 pr-4" : "px-4",
              "placeholder:text-[#9BA0AE]",
              "focus:bg-white focus:border-black focus:outline-none",
              "disabled:cursor-not-allowed disabled:opacity-55",
              error && "border-[#DC2626] bg-[#FEF2F2] focus:border-[#DC2626]",
              className
            )}
            {...props}
          />
        </div>
        {error && <p className="mt-1.5 text-xs text-[#DC2626]">{error}</p>}
        {helperText && !error && (
          <p className="mt-1.5 text-xs text-[#686E7E]">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";

export default Input;
