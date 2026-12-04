import { useState, type ComponentProps, type ReactNode } from "react";
import { BarChart3, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GroupHeader } from "@/features/_shared/table/GroupHeader";
import { Stat } from "./Stat";
import { EpicMiniTrendChart } from "./EpicMiniTrendChart";

export interface EpicReviewTotals {
  original: number;
  current: number;
  projected: number;
  actual: number;
}

export interface ReviewGroupControl {
  collapsed: boolean;
  onToggle: () => void;
  /** No grouping: just the table, without a header. */
  flat?: boolean;
  colorClassName?: string;
}

interface Props {
  projectAcronym?: string;
  /** "inline" (default) always shows stats; "toggle" hides them behind a button; "none" omits them. */
  analytics?: "inline" | "toggle" | "none";
  epicName: string;
  subtitle: ReactNode;
  totals: EpicReviewTotals;
  discountHours?: number;
  chartData: ComponentProps<typeof EpicMiniTrendChart>["data"];
  defaultOpen?: boolean;
  /** Present on operational lists: the card becomes a Tickets-style group, collapse owned by the caller. */
  group?: ReviewGroupControl;
  /** Rows shown in the group, displayed beside its name. */
  count?: number;
  /** The shared table; this wrapper owns only the review summary and graph. */
  children: ReactNode;
}

/** Shared collapsible epic card used by Change Requests and Estimate Revisions. */
export function EpicReviewCard({
  projectAcronym, epicName, subtitle, totals, discountHours = 0, chartData,
  defaultOpen, children, analytics = "inline", group, count,
}: Props) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [showStats, setShowStats] = useState(false);
  const stats = (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <Stat label="Original" value={totals.original} />
        <Stat label="Current (approved)" value={totals.current} accent="good" />
        <Stat label="If all approved" value={totals.projected} accent="warn" />
        <Stat label="Actual" value={totals.actual} accent="gold" />
      </div>
      {discountHours > 0 && (
        <div className="text-[11px] text-health-bad font-mono">
          −{discountHours.toFixed(discountHours % 1 === 0 ? 0 : 1)}h discounted
        </div>
      )}
      {chartData.length > 1 && <EpicMiniTrendChart data={chartData} />}
    </>
  );

  if (group) {
    const withStats = analytics !== "none" && !group.flat;
    return (
      <div className="glass rounded-2xl overflow-hidden">
        {!group.flat && (
          <GroupHeader label={epicName} count={count ?? ""} colorClassName={group.colorClassName}
            isCollapsed={group.collapsed} onToggle={group.onToggle}>
            {withStats && (
              <Button variant="ghost" size="sm" type="button" aria-expanded={showStats}
                onClick={() => setShowStats((v) => !v)}
                className="h-7 px-2 gap-1.5 text-xs text-dimmer hover:text-foreground hover:bg-surface-2 shrink-0">
                <BarChart3 className="h-3.5 w-3.5" />
                {showStats ? "Hide analytics" : "Show analytics"}
              </Button>
            )}
          </GroupHeader>
        )}
        {withStats && showStats && (
          <div className="px-4 py-3 space-y-3 hairline-b">
            <div className="text-xs text-dimmer">{subtitle}</div>
            {stats}
          </div>
        )}
        {(group.flat || !group.collapsed) && children}
      </div>
    );
  }

  return (
    <div className="glass rounded-2xl overflow-hidden">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="w-full text-left">
          <div className="p-4 flex flex-col gap-3 hover:bg-surface-2/60 transition">
            <div className="flex items-start gap-3 flex-wrap">
              {projectAcronym && (
                <div className="font-mono text-xs px-1.5 py-0.5 rounded bg-muted hairline text-dim">
                  {projectAcronym}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{epicName}</div>
                <div className="text-xs text-dimmer">{subtitle}</div>
              </div>
              <ChevronDown
                className={cn("h-4 w-4 text-dim transition-transform shrink-0", open && "rotate-180")}
              />
            </div>

            {analytics === "inline" && stats}
          </div>
        </CollapsibleTrigger>
        {analytics === "toggle" && (
          <div className="px-4 pb-3 -mt-1 space-y-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setShowStats((v) => !v)}
              className="h-auto p-0 inline-flex items-center gap-1.5 text-xs text-dim hover:text-foreground hover:bg-transparent transition">
              <BarChart3 className="h-3.5 w-3.5" />
              {showStats ? "Hide analytics" : "Show analytics"}
              <ChevronDown className={cn("h-3 w-3 transition-transform", showStats && "rotate-180")} />
            </Button>
            {showStats && stats}
          </div>
        )}

        <CollapsibleContent className="data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up overflow-hidden">
          <div className="border-t border-border/40">{children}</div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
