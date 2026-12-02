import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Label } from "./labelUtils";

/** Small tinted pill for one label, e.g. "#blocked". */
export function LabelPill({ label, onRemove, className }: {
  label: Label;
  onRemove?: () => void;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 h-5 px-1.5 rounded-full text-[10px] font-medium leading-none whitespace-nowrap border",
        className,
      )}
      style={{ color: label.color, background: `${label.color}1F`, borderColor: `${label.color}55` }}
    >
      #{label.name}
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove label ${label.name}`}
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          className="opacity-60 hover:opacity-100 transition"
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </span>
  );
}

export function LabelDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("h-2 w-2 rounded-full shrink-0 ring-1 ring-black/20", className)} style={{ background: color }} />;
}
