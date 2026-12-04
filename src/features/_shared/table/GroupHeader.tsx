import type { ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  count: ReactNode;
  /** Inline colour for the dot (ticket statuses). */
  color?: string;
  /** Token class for the dot (approval states). */
  colorClassName?: string;
  isCollapsed: boolean;
  onToggle: () => void;
  /** Rendered before the toggle, e.g. a drag handle. */
  leading?: ReactNode;
  /** Hide the label and count while the caller shows its own editor. */
  hideLabel?: boolean;
  /** Trailing controls or figures. */
  children?: ReactNode;
}

/** Group header row used by every grouped operational list. */
export function GroupHeader({
  label, count, color, colorClassName, isCollapsed, onToggle, leading, hideLabel, children,
}: Props) {
  const Chevron = isCollapsed ? ChevronRight : ChevronDown;
  return (
    <div className="group w-full flex items-center gap-2 px-4 py-3 hairline-b text-left hover:bg-white/[0.02] transition">
      {leading}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!isCollapsed}
        aria-label={`${isCollapsed ? "Expand" : "Collapse"} group ${label}`}
        className="flex items-center gap-2 min-w-0 flex-1 text-left"
      >
        <Chevron className="h-3.5 w-3.5 text-dimmer shrink-0" />
        {(color || colorClassName) && (
          <span className={cn("h-2 w-2 rounded-full shrink-0", colorClassName)}
            style={color ? { background: color } : undefined} />
        )}
        {!hideLabel && (
          <>
            <span className="text-sm font-medium truncate">{label}</span>
            <span className="text-xs text-dimmer font-mono ml-1">{count}</span>
          </>
        )}
      </button>
      {children}
    </div>
  );
}

/** Expand/collapse-all control shown above grouped lists. */
export function GroupCollapseAllButton({ allCollapsed, onToggle }: { allCollapsed: boolean; onToggle: () => void }) {
  const text = allCollapsed ? "Expand all groups" : "Collapse all groups";
  return (
    <TooltipProvider>
      <div className="flex justify-end -mb-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={onToggle} aria-label={text}
              className="h-7 w-7 text-dimmer hover:bg-surface-2 transition">
              {allCollapsed ? <ChevronsUpDown className="h-3.5 w-3.5" /> : <ChevronsDownUp className="h-3.5 w-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{text}</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
