import { cn } from "../../utils/helpers";
import { Inbox, SearchX, FileX, AlertCircle } from "lucide-react";
import Button from "./Button";

const icons = {
  empty: Inbox,
  search: SearchX,
  file: FileX,
  error: AlertCircle,
};

export default function EmptyState({
  icon = "empty",
  title = "No records found",
  description,
  action,
  actionLabel = "Take action",
  className,
}) {
  const Icon = icons[icon] || icons.empty;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-14 px-6 text-center",
        className
      )}
    >
      <div className="mb-4 rounded-full bg-[#F0F1FA] p-4">
        <Icon className="h-6 w-6 text-[#686E7E]" />
      </div>
      <h3 className="font-display text-lg font-normal text-black">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-[#686E7E] leading-relaxed">
          {description}
        </p>
      )}
      {action && (
        <Button onClick={action} className="mt-5">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
