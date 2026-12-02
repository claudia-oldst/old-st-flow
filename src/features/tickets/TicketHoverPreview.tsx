import { useState, type ReactElement } from "react";
import { HoverCardPortal } from "@radix-ui/react-hover-card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import type { ParentRowInfo } from "./ParentOptionRow";
import type { TicketRow } from "./useProjectTickets";
import { useAcceptanceCriteria } from "./detail/useAcceptanceCriteria";
import { ticketPreviewEstimates } from "./ticketPreviewEstimates";

const hours = (n: number) => `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}h`;

export function TicketPreviewCard({ id, info, ticket }: { id: string; info: ParentRowInfo; ticket?: TicketRow }) {
  const detail = useQuery({
    queryKey: ["ticket-hover-detail", id],
    enabled: !ticket,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("tickets")
        .select("ticket_type, version, current_fe_estimate, current_be_estimate, current_project_estimate, actual_frontend_hours, actual_backend_hours, actual_project_hours, epic:project_epics(epic_name)")
        .eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });
  const ac = useAcceptanceCriteria(id, true, 60_000);
  const children = useQuery({
    queryKey: ["ticket-hover-children", id],
    staleTime: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase.from("tickets").select("id", { count: "exact", head: true }).eq("parent_ticket_id", id);
      if (error) throw error;
      return count ?? 0;
    },
  });
  const data = ticket ?? detail.data;
  const rows = data ? ticketPreviewEstimates(data) : [];
  const epicName = ticket?.epic_name ?? info.epicName ?? detail.data?.epic?.epic_name;

  return (
    <div className="p-3 space-y-3 text-xs">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="font-mono text-dimmer">{info.formatted_id}</span>
          {(data?.ticket_type || info.ticket_type) && <Badge variant="outline" className="h-5 px-1.5 text-[10px]">{data?.ticket_type || info.ticket_type}</Badge>}
        </div>
        <div className="text-sm font-medium leading-snug break-words">{info.title}</div>
        <div className="text-muted-foreground break-words">Epic: {epicName ?? "No Epic"}</div>
        <div className="flex items-start gap-2 text-muted-foreground">
          {info.statusName && <span className="flex items-center gap-1 min-w-0"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: info.statusColor ?? undefined }} />{info.statusName}</span>}
          {data?.version && <span className="ml-auto font-mono text-right break-words min-w-0">{data.version}</span>}
        </div>
      </div>
      {detail.isError && !ticket && <div className="text-destructive">Could not load ticket details.</div>}
      {rows.length > 0 && <div className="border-t border-border pt-2">
        <div className="grid grid-cols-3 text-muted-foreground mb-1"><span>Estimates</span><span className="text-right">Current</span><span className="text-right">Logged</span></div>
        {rows.map((row) => <div key={row.discipline} className="grid grid-cols-3 font-mono"><span className="font-sans">{row.discipline}</span><span className="text-right">{hours(row.estimate)}</span><span className="text-right">{hours(row.logged)}</span></div>)}
      </div>}
      <div className="border-t border-border pt-2">
        <div className="text-muted-foreground mb-1">Acceptance criteria</div>
        {ac.isPending ? <div className="text-dimmer">Loading…</div> : ac.isError ? <div className="text-destructive">Could not load acceptance criteria.</div> : ac.data?.trim() ? <p className="whitespace-pre-wrap break-words leading-snug">{ac.data}</p> : <div className="text-dimmer">None yet</div>}
      </div>
      {(children.data ?? 0) > 0 && <div className="border-t border-border pt-2 text-muted-foreground">{children.data} child ticket{children.data === 1 ? "" : "s"}</div>}
    </div>
  );
}

export function TicketHoverPreview({ id, info, ticket, children, side = "right" }: {
  id: string; info: ParentRowInfo; ticket?: TicketRow; children: ReactElement; side?: "top" | "right" | "bottom" | "left";
}) {
  const [open, setOpen] = useState(false);
  return <HoverCard open={open} onOpenChange={setOpen} openDelay={250} closeDelay={100}>
    <HoverCardTrigger asChild>{children}</HoverCardTrigger>
    <HoverCardPortal><HoverCardContent side={side} align="start" sideOffset={8} collisionPadding={12}
      className="w-80 max-w-[calc(100vw-24px)] p-0 max-h-[min(400px,calc(100vh-24px))] overflow-y-auto"
      onClick={(event) => event.stopPropagation()}>
      {open && <TicketPreviewCard id={id} info={info} ticket={ticket} />}
    </HoverCardContent></HoverCardPortal>
  </HoverCard>;
}