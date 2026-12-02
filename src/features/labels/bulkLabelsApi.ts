import { supabase } from "@/integrations/supabase/client";

export type TicketLabelLink = { ticket_id: string; label_id: string };

export function bulkLabelCoverage(ticketIds: string[], links: TicketLabelLink[]) {
  const tickets = new Set(ticketIds);
  const coverage = new Map<string, Set<string>>();
  for (const link of links) {
    if (!tickets.has(link.ticket_id)) continue;
    const assigned = coverage.get(link.label_id) ?? new Set<string>();
    assigned.add(link.ticket_id);
    coverage.set(link.label_id, assigned);
  }
  return {
    all: [...coverage].filter(([, assigned]) => assigned.size === tickets.size).map(([id]) => id),
    partial: [...coverage].filter(([, assigned]) => assigned.size < tickets.size).map(([id]) => id),
  };
}

/** Only mutate the explicitly chosen label; other labels retain their coverage. */
export async function setBulkTicketLabel(ticketIds: string[], labelId: string, on: boolean) {
  const ids = [...new Set(ticketIds)];
  if (!ids.length) return;
  const { error } = on
    ? await supabase.from("ticket_labels").upsert(
      ids.map((ticket_id) => ({ ticket_id, label_id: labelId })),
      { onConflict: "ticket_id,label_id", ignoreDuplicates: true },
    )
    : await supabase.from("ticket_labels").delete().in("ticket_id", ids).eq("label_id", labelId);
  if (error) throw new Error(error.message);
}