import { forwardRef } from "react";
import { cn } from "../../utils/helpers";
import { Loader2 } from "lucide-react";

const variants = {
  primary:
    "bg-black text-white hover:bg-[#1A2FFB] focus:ring-black/20",
  secondary:
    "bg-[#F0F1FA] text-black hover:bg-[#E4E6EF] focus:ring-black/15",
  success:
    "bg-[#15803D] text-white hover:bg-[#166534] focus:ring-emerald-500/25",
  danger:
    "bg-[#DC2626] text-white hover:bg-[#B91C1C] focus:ring-red-500/25",
  warning:
    "bg-[#B45309] text-white hover:bg-[#92400E] focus:ring-amber-500/25",
  outline:
    "bg-white text-black lusion-shadow hover:bg-[#1A2FFB] hover:text-white focus:ring-black/15",
  ghost:
    "text-[#686E7E] hover:bg-[#F0F1FA] hover:text-black focus:ring-black/10",
  link: "text-black hover:text-[#1A2FFB] underline-offset-4 hover:underline",
};

const sizes = {
  sm: "h-9 min-h-9 px-4 text-xs",
  md: "h-11 min-h-11 px-5 text-sm",
  lg: "h-12 min-h-12 px-7 text-sm",
  icon: "h-10 min-h-10 w-10",
};

const Button = forwardRef(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled = false,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-300 ease-[cubic-bezier(0.4,0,0.1,1)] active:scale-[0.98] cursor-pointer",
          "focus:outline-none focus:ring-2 focus:ring-offset-1",
          "disabled:pointer-events-none disabled:opacity-45 disabled:active:scale-100",
          variants[variant] || variants.primary,
          sizes[size] || sizes.md,
          className
        )}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export default Button;
