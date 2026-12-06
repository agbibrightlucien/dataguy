import { cn } from "../../utils/helpers";

const badgeVariants = {
  default: "bg-[#F0F1FA] text-[#181A20]",
  primary: "bg-[#F0F1FA] text-black",
  secondary: "bg-[#E4E6EF] text-[#181A20]",
  success: "bg-[#ECFDF5] text-[#15803D]",
  warning: "bg-[#FEF3C7] text-[#B45309]",
  danger: "bg-[#FEF2F2] text-[#DC2626]",
  purple: "bg-[#F0F1FA] text-[#2B2E3A]",
};

const dotColors = {
  default: "bg-[#181A20]",
  primary: "bg-black",
  secondary: "bg-[#686E7E]",
  success: "bg-[#15803D]",
  warning: "bg-[#B45309]",
  danger: "bg-[#DC2626]",
  purple: "bg-[#2B2E3A]",
};

const badgeSizes = {
  sm: "px-2.5 py-0.5 text-[10px]",
  md: "px-3 py-1 text-[11px]",
  lg: "px-3.5 py-1 text-xs",
};

export default function Badge({
  children,
  variant = "default",
  size = "md",
  showDot = true,
  className,
  ...props
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono font-medium uppercase tracking-[0.04em] rounded-full whitespace-nowrap",
        badgeVariants[variant] || badgeVariants.default,
        badgeSizes[size] || badgeSizes.md,
        className
      )}
      {...props}
    >
      {showDot && (
        <span
          className={cn(
            "w-1.5 h-1.5 rounded-full shrink-0",
            dotColors[variant] || dotColors.default
          )}
        />
      )}
      {children}
    </span>
  );
}
