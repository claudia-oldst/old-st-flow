import { useLayoutEffect, useRef, useState } from "react";
import { Tag } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useLabels } from "./useLabels";
import { LabelDot, LabelPill } from "./LabelPill";
import { LabelSelectPopover } from "./LabelSelectPopover";
import { setTicketLabel } from "./ticketLabelsApi";
import type { Label } from "./labelUtils";

const TRIGGER_W = 22;

/**
 * Labels in a ticket list row. Full pills when they fit the column, coloured
 * dots (with a tooltip listing every label) when they don't. Clicking opens
 * the label picker without opening the ticket.
 */
export function TicketLabelsCell({ ticket }: { ticket: { id: string; project_id: string; label_ids?: string[] } }) {
  const qc = useQueryClient();
  const { byId } = useLabels();
  const ids = ticket.label_ids ?? [];
  const labels = ids.map((id) => byId.get(id)).filter((l): l is Label => !!l);

  const boxRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);
  const sig = labels.map((l) => l.id + l.name).join("|");

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const check = () => setFits(measure.scrollWidth <= box.clientWidth - TRIGGER_W);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(box);
    return () => ro.disconnect();
  }, [sig]);

  const toggle = async (labelId: string, on: boolean) => {
    try {
      await setTicketLabel(qc, ticket, ids, labelId, on);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update labels");
    }
  };

  const trigger = (
    <button
      type="button"
      aria-label={labels.length ? `Labels: ${labels.map((l) => `#${l.name}`).join(", ")}` : "Add label"}
      className="flex items-center gap-1 min-w-0 max-w-full h-6 rounded-md text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      {labels.length > 0 && (fits ? (
        labels.map((l) => <LabelPill key={l.id} label={l} />)
      ) : (
        <span className="flex items-center gap-1 px-0.5">
          {labels.map((l) => <LabelDot key={l.id} color={l.color} />)}
        </span>
      ))}
      <span
        className={cn(
          "h-5 w-5 shrink-0 rounded-md flex items-center justify-center text-dimmer hover:text-foreground hover:bg-white/[0.06] transition",
          "opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100",
        )}
      >
        <Tag className="h-3 w-3" />
      </span>
    </button>
  );

  return (
    <div ref={boxRef} className="relative min-w-0 w-full">
      {/* Invisible copy of the pills, measured to decide pills vs dots. */}
      <div ref={measureRef} aria-hidden className="absolute left-0 top-0 invisible pointer-events-none flex gap-1 w-max">
        {labels.map((l) => <LabelPill key={l.id} label={l} />)}
      </div>
      <LabelSelectPopover selectedIds={ids} onToggle={toggle}>
        {!fits && labels.length > 0 ? (
          <Tooltip>
            <TooltipTrigger asChild>{trigger}</TooltipTrigger>
            <TooltipContent side="top" align="start" className="p-2">
              <div className="flex flex-col gap-1">
                {labels.map((l) => (
                  <span key={l.id} className="inline-flex items-center gap-1.5 text-xs">
                    <LabelDot color={l.color} /> #{l.name}
                  </span>
                ))}
              </div>
            </TooltipContent>
          </Tooltip>
        ) : trigger}
      </LabelSelectPopover>
    </div>
  );
}
