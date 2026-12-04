import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeInvalidate } from "@/hooks/useRealtimeInvalidate";
import type { ActivityRow } from "./types";

/** Activity entries for one ticket, oldest first. Written by database triggers only. */
export function useTicketActivity(ticketId: string | undefined) {
  const queryKey = ["ticketActivity", ticketId] as const;

  const query = useQuery({
    queryKey,
    enabled: !!ticketId,
    queryFn: async (): Promise<ActivityRow[]> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("ticket_activities")
        .select("*, actor:team_members!ticket_activities_actor_id_fkey(id, name, avatar_color)")
        .eq("ticket_id", ticketId!)
        .order("created_at", { ascending: true });
      // Activity is secondary: a failure here must never hide the messages.
      if (error) {
        console.warn("Could not load ticket activity", error.message);
        return [];
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return ((data as any[]) ?? []).map((r) => ({
        id: r.id,
        ticket_id: r.ticket_id,
        actor_id: r.actor_id ?? null,
        kind: r.kind,
        details: r.details ?? {},
        created_at: r.created_at,
        actor: r.actor ?? null,
      }));
    },
  });

  useRealtimeInvalidate(
    ticketId ? [{ table: "ticket_activities", event: "INSERT", filter: `ticket_id=eq.${ticketId}` }] : null,
    queryKey,
    !!ticketId,
  );

  return { activities: query.data ?? [], loading: query.isPending && !!ticketId };
}
