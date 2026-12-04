import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const STATUS_CLASS: Record<string, string> = {
  approved: "bg-health-good/15 text-health-good ring-health-good/30",
  pending: "bg-health-warn/15 text-health-warn ring-health-warn/30",
  rejected: "bg-health-bad/15 text-health-bad ring-health-bad/30",
};

export const STATUS_DOT_CLASS: Record<string, string> = {
  approved: "bg-health-good",
  pending: "bg-health-warn",
  rejected: "bg-health-bad",
};

export function StatusBadge({ status, compact = false }: { status: string | null | undefined; compact?: boolean }) {
  if (!status) return null;
  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} aria-label={`Change request: ${status}`} className="inline-flex h-5 w-4 shrink-0 items-center justify-center">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT_CLASS[status] ?? "bg-muted-foreground")} />
          </span>
        </TooltipTrigger>
        <TooltipContent side="top"><span className="capitalize">{status}</span></TooltipContent>
      </Tooltip>
    );
  }
  const cls = STATUS_CLASS[status] ?? "bg-white/5 text-dim ring-white/10";
  return (
    <span
      className={cn(
        "inline-flex items-center px-1.5 py-0.5 rounded-full ring-1 text-[10px] capitalize",
        cls,
      )}
    >
      {status}
    </span>
  );
}
