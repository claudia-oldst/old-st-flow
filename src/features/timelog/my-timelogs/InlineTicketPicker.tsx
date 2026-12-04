import { useMemo } from "react";
import { TicketMultiSelect, type TicketSelectOption } from "@/features/_shared/tickets/TicketMultiSelect";
import type { useInlineLogDraft } from "./useInlineLogDraft";

type Draft = ReturnType<typeof useInlineLogDraft>;
type TicketOption = TicketSelectOption;

/** Searchable multi-select of the user's assigned tickets in the chosen project. */
export function InlineTicketPicker({
  draft: d,
  tickets,
}: {
  draft: Draft;
  tickets: TicketOption[];
}) {
  const hasProjectGroup = useMemo(
    () =>
      d.ticketIds.some(
        (id) => d.rows.find((r) => r.ticket.id === id)?.ticket.ticket_type === "Proj",
      ),
    [d.ticketIds, d.rows],
  );

  const dropdownTickets = useMemo(() => {
    // Don't let Project tickets mix with FE/BE tickets.
    if (d.ticketIds.length === 0) return tickets;
    return tickets.filter((t) =>
      hasProjectGroup ? t.ticket_type === "Proj" : t.ticket_type !== "Proj",
    );
  }, [tickets, hasProjectGroup, d.ticketIds.length]);

  return (
    <TicketMultiSelect
      tickets={dropdownTickets}
      selected={d.ticketIds}
      onToggle={(t) => d.toggleTicket(t.id, t.ticket_type)}
      disabled={!d.projectId}
      placeholder={!d.projectId ? "Pick a project" : tickets.length === 0 ? "No assigned tickets" : "Ticket"}
      className="w-[220px] shrink-0"
    />
  );
}
