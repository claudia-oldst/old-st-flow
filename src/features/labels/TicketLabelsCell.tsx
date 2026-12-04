import { useLayoutEffect, useRef, useState } from "react";
import { Tag } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { useLabels } from "./useLabels";
import { LabelDot, LabelPill } from "./LabelPill";
import { LabelSelectPopover } from "./LabelSelectPopover";
import { setTicketLabel } from "./ticketLabelsApi";
import type { Label } from "./labelUtils";

/**
 * Labels in a ticket list row. Full pills when they fit in two rows, coloured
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
    const check = () => {
      const rows = new Set(Array.from(measure.children, (pill) => (pill as HTMLElement).offsetTop));
      setFits(measure.scrollWidth <= box.clientWidth && rows.size <= 2);
    };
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
    <Button
      variant="ghost"
      type="button"
      aria-label={labels.length ? `Labels: ${labels.map((l) => `#${l.name}`).join(", ")}` : "Add label"}
      className="flex flex-wrap justify-start items-center gap-1 min-w-0 w-full min-h-6 h-auto p-0 whitespace-normal rounded-md text-left"
    >
      {labels.length > 0 && (fits ? (
        labels.map((l) => <LabelPill key={l.id} label={l} className="shrink-0" />)
      ) : (
        <span className="flex items-center gap-1 px-0.5">
          {labels.map((l) => <LabelDot key={l.id} color={l.color} />)}
        </span>
      ))}
      {labels.length === 0 && <span
        className="h-5 w-5 shrink-0 rounded-md flex items-center justify-center text-dimmer transition"
      >
        <Tag className="h-3 w-3" />
      </span>}
    </Button>
  );

  return (
    <div ref={boxRef} className="relative min-w-0 w-full">
      {/* Measure wrapping at the exact available width, without reserving icon space. */}
      <div ref={measureRef} aria-hidden className="absolute left-0 top-0 invisible pointer-events-none flex flex-wrap gap-1 w-full">
        {labels.map((l) => <LabelPill key={l.id} label={l} className="shrink-0" />)}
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
