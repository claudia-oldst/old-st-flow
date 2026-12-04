import type { TicketRow } from "@/features/tickets/useProjectTickets";
import type { DisciplineStatus } from "@/lib/types";
import { healthRatio } from "@/lib/utils";
import { labelFilterMatch } from "@/features/labels/labelUtils";
import { mentionFilterMatch } from "@/features/mentions/mentionUtils";

export type HealthColor = "good" | "warn" | "bad";
export type ZeroEstimateFilter = "FE" | "BE" | "Project";

export interface TicketFilters {
  epicIds: string[];
  versions: string[];
  statusIds: string[];
  feStatuses: DisciplineStatus[];
  beStatuses: DisciplineStatus[];
  assigneeIds: string[];
  types: string[];
  health: HealthColor[];
  /** Every selected discipline must have a current estimate of exactly zero. */
  zeroEstimates?: ZeroEstimateFilter[];
  /** External origin, e.g. "thalamus" for converted Thalamus feedback. */
  sources?: string[];
  /** "populated" | "none" */
  acceptance?: AcceptanceFilter[];
  /** Global label ids; a ticket matches when it has any of them. "_none" = no labels. */
  labelIds?: string[];
  /** Team member ids; a ticket matches when any of them was @mentioned in its discussion. */
  mentionIds?: string[];
}

export type AcceptanceFilter = "populated" | "none";

/** True when the ticket has acceptance criteria; falls back to loaded text. */
export function hasAcceptance(t: { has_acceptance_criteria?: boolean; acceptance_criteria?: string | null }): boolean {
  if (typeof t.acceptance_criteria === "string") return t.acceptance_criteria.trim() !== "";
  return t.has_acceptance_criteria === true;
}

export function acceptanceMatch(t: Parameters<typeof hasAcceptance>[0], sel: string[] | undefined): boolean {
  if (!sel?.length || sel.length >= 2) return true;
  return sel[0] === "populated" ? hasAcceptance(t) : !hasAcceptance(t);
}

export const EMPTY_FILTERS: TicketFilters = {
  epicIds: [],
  versions: [],
  statusIds: [],
  feStatuses: [],
  beStatuses: [],
  assigneeIds: [],
  types: [],
  health: [],
  zeroEstimates: [],
};

export function activeFilterCount(f: TicketFilters): number {
  return (
    f.epicIds.length +
    f.versions.length +
    f.statusIds.length +
    f.feStatuses.length +
    f.beStatuses.length +
    f.assigneeIds.length +
    f.types.length +
    f.health.length +
    (f.zeroEstimates?.length ?? 0) +
    (f.sources?.length ?? 0) +
    (f.acceptance?.length ?? 0) +
    (f.labelIds?.length ?? 0) +
    (f.mentionIds?.length ?? 0)
  );
}

export function applyFilters(tickets: TicketRow[], f: TicketFilters): TicketRow[] {
  if (activeFilterCount(f) === 0) return tickets;
  return tickets.filter((t) => {
    if (f.epicIds.length) {
      const key = t.epic_id == null ? "_none" : String(t.epic_id);
      if (!f.epicIds.includes(key)) return false;
    }
    if (f.versions.length) {
      const v = t.version?.trim();
      const key = v ? v : "_none";
      if (!f.versions.includes(key)) return false;
    }
    if (f.statusIds.length) {
      const key = t.status_id ?? "_none";
      if (!f.statusIds.includes(key)) return false;
    }
    if (f.feStatuses.length) {
      const hasFE = t.assignees.some((a) => a.slot === "FE");
      if (!hasFE || !f.feStatuses.includes(t.fe_status)) return false;
    }
    if (f.beStatuses.length) {
      const hasBE = t.assignees.some((a) => a.slot === "BE");
      if (!hasBE || !f.beStatuses.includes(t.be_status)) return false;
    }
    if (f.assigneeIds.length) {
      if (t.assignees.length === 0) {
        if (!f.assigneeIds.includes("_unassigned")) return false;
      } else {
        const ids = t.assignees.map((a) => a.user_id);
        if (!ids.some((id) => f.assigneeIds.includes(id))) return false;
      }
    }
    if (f.sources?.length && !f.sources.includes(t.external_source ?? "")) return false;
    if (!acceptanceMatch(t, f.acceptance)) return false;
    if (!labelFilterMatch(t.label_ids, f.labelIds)) return false;
    if (!mentionFilterMatch(t.mention_ids, f.mentionIds)) return false;
    if (f.types.length && !f.types.includes(t.ticket_type)) return false;
    if (f.zeroEstimates?.length) {
      const estimates: Record<ZeroEstimateFilter, number> = {
        FE: t.current_fe_estimate,
        BE: t.current_be_estimate,
        Project: t.current_project_estimate,
      };
      if (!f.zeroEstimates.every((discipline) => estimates[discipline] === 0)) return false;
    }
    if (f.health.length) {
      const candidates: HealthColor[] = [];
      const hasFE = t.assignees.some((a) => a.slot === "FE");
      const hasBE = t.assignees.some((a) => a.slot === "BE");
      if (hasFE) {
        const h = healthRatio(t.actual_frontend_hours, t.current_fe_estimate);
        if (h !== "none") candidates.push(h);
      }
      if (hasBE) {
        const h = healthRatio(t.actual_backend_hours, t.current_be_estimate);
        if (h !== "none") candidates.push(h);
      }
      if (t.ticket_type === "Proj") {
        const h = healthRatio(t.actual_project_hours, t.current_project_estimate);
        if (h !== "none") candidates.push(h);
      }
      if (!candidates.some((c) => f.health.includes(c))) return false;
    }
    return true;
  });
}
