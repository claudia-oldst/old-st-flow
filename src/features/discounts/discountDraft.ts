import { format } from "date-fns";
import type { Discipline, EpicDiscount } from "./applyDiscounts";
import type { CreateDiscountInput } from "./useEpicDiscounts";

export type HoursField = "fe" | "be" | "project";

export const HOURS_FIELDS: { field: HoursField; discipline: Discipline; label: string }[] = [
  { field: "fe", discipline: "FE", label: "FE hours" },
  { field: "be", discipline: "BE", label: "BE hours" },
  { field: "project", discipline: "Project", label: "Project hours" },
];

export interface DiscountDraft {
  key: string;
  reason: string;
  epicId: number | null;
  ticketIds: string[];
  fe: string;
  be: string;
  project: string;
  /** Hours the user typed themselves; ticket changes never overwrite these. */
  edited: Record<HoursField, boolean>;
  /** Date the discount applies from — drives which portal period shows it. */
  appliedAt: Date;
}

export interface TicketActuals {
  id: string;
  actual_frontend_hours: number;
  actual_backend_hours: number;
  actual_project_hours: number;
}

export const MAX_DISCOUNT_HOURS = 10000;
export const MAX_REASON_LENGTH = 500;

export const newDiscountDraft = (): DiscountDraft => ({
  key: Math.random().toString(36).slice(2),
  reason: "",
  epicId: null,
  ticketIds: [],
  fe: "",
  be: "",
  project: "",
  edited: { fe: false, be: false, project: false },
  appliedAt: new Date(),
});

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Total actual hours of the picked tickets, per discipline. */
export function actualTotals(tickets: TicketActuals[], ids: string[]): Record<HoursField, number> {
  const picked = new Set(ids);
  const out = { fe: 0, be: 0, project: 0 };
  for (const t of tickets) {
    if (!picked.has(t.id)) continue;
    out.fe += Number(t.actual_frontend_hours) || 0;
    out.be += Number(t.actual_backend_hours) || 0;
    out.project += Number(t.actual_project_hours) || 0;
  }
  return { fe: round2(out.fe), be: round2(out.be), project: round2(out.project) };
}

/** Change the ticket selection, refilling only hours the user has not typed. */
export function withTickets(draft: DiscountDraft, ticketIds: string[], tickets: TicketActuals[]): DiscountDraft {
  const totals = actualTotals(tickets, ticketIds);
  const next = { ...draft, ticketIds };
  for (const { field } of HOURS_FIELDS) {
    if (!draft.edited[field]) next[field] = totals[field] > 0 ? String(totals[field]) : "";
  }
  return next;
}

/** A typed value: kept as-is from now on, whatever tickets are picked. */
export function withHours(draft: DiscountDraft, field: HoursField, value: string): DiscountDraft {
  return { ...draft, [field]: value, edited: { ...draft.edited, [field]: true } };
}

/** Tickets belong to an epic, so a new epic drops the selection. */
export function withEpic(draft: DiscountDraft, epicId: number | null, tickets: TicketActuals[]): DiscountDraft {
  if (epicId === draft.epicId) return draft;
  return { ...withTickets(draft, [], tickets), epicId };
}

/**
 * One discount line per filled hours field. Returns no lines while the draft
 * is incomplete: reason and epic are required, at least one field needs hours,
 * and a filled field must be a positive number within the limit.
 */
export function draftRows(draft: DiscountDraft): CreateDiscountInput[] {
  const reason = draft.reason.trim();
  if (!reason || reason.length > MAX_REASON_LENGTH || draft.epicId === null) return [];
  const rows: CreateDiscountInput[] = [];
  for (const { field, discipline } of HOURS_FIELDS) {
    const raw = draft[field].trim();
    if (raw === "") continue;
    const hours = Number(raw);
    if (!Number.isFinite(hours) || hours < 0 || hours > MAX_DISCOUNT_HOURS) return [];
    if (hours === 0) continue;
    rows.push({
      epic_id: draft.epicId,
      discipline,
      hours,
      reason,
      applied_at: format(draft.appliedAt, "yyyy-MM-dd"),
      ticket_ids: draft.ticketIds,
    });
  }
  return rows;
}

const fieldOf = (discipline: Discipline): HoursField =>
  HOURS_FIELDS.find((f) => f.discipline === discipline)!.field;

/** Open an existing discount line for editing; its hours count as typed. */
export function draftFromDiscount(d: EpicDiscount): DiscountDraft {
  return {
    ...newDiscountDraft(),
    key: d.id,
    reason: d.reason ?? "",
    epicId: d.epic_id,
    ticketIds: d.ticket_ids ?? [],
    [fieldOf(d.discipline)]: String(d.hours),
    edited: { fe: true, be: true, project: true },
    appliedAt: new Date(d.applied_at ?? d.created_at),
  };
}

/**
 * What to save for an edited line, or null while the draft is incomplete.
 * A line keeps its discipline; only its own hours field is read. Linked
 * tickets are sent only when they changed, so an untouched link to a ticket
 * that was deleted since never blocks editing the rest.
 */
export function editPatch(draft: DiscountDraft, original: EpicDiscount): Partial<CreateDiscountInput> | null {
  const row = draftRows(draft).find((r) => r.discipline === original.discipline);
  if (!row) return null;
  const before = original.ticket_ids ?? [];
  const sameTickets = before.length === draft.ticketIds.length && before.every((id) => draft.ticketIds.includes(id));
  const { discipline: _discipline, ticket_ids, ...rest } = row;
  return sameTickets ? rest : { ...rest, ticket_ids };
}
