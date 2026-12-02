import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { patchTicketInCaches } from "@/features/tickets/ticketCachePatch";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ticketLabelsTable = () => (supabase as any).from("ticket_labels");

/**
 * Add or remove one label on a ticket. Cached lists update straight away and
 * roll back if the save fails; no other ticket data is touched.
 */
export async function setTicketLabel(
  qc: QueryClient,
  ticket: { id: string; project_id: string },
  current: string[],
  labelId: string,
  on: boolean,
): Promise<string[]> {
  const next = on ? [...new Set([...current, labelId])] : current.filter((id) => id !== labelId);
  patchTicketInCaches(qc, ticket.project_id, ticket.id, { label_ids: next });
  const { error } = on
    ? await ticketLabelsTable().upsert({ ticket_id: ticket.id, label_id: labelId }, { onConflict: "ticket_id,label_id", ignoreDuplicates: true })
    : await ticketLabelsTable().delete().eq("ticket_id", ticket.id).eq("label_id", labelId);
  if (error) {
    patchTicketInCaches(qc, ticket.project_id, ticket.id, { label_ids: current });
    throw new Error(error.message);
  }
  return next;
}
