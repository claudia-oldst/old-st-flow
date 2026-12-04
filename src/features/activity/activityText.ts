import { DISCIPLINE_STATUS_LABEL, type DisciplineStatus } from "@/lib/types";
import type { ActivityRow } from "./types";

export const SYSTEM_ACTOR = "System";

export const disciplineLabel = (v: string | undefined) =>
  DISCIPLINE_STATUS_LABEL[v as DisciplineStatus] ?? v ?? "—";

export const childNoun = (type: string | undefined) =>
  type === "Bug" ? "bug" : type === "Feedback" ? "feedback" : "ticket";

/** Plain-text lines for one activity entry, without the person's name. */
export function activityLines(a: Pick<ActivityRow, "kind" | "details">): string[] {
  const d = a.details ?? {};
  switch (a.kind) {
    case "status_changed": {
      const lines: string[] = [];
      if (d.fe) lines.push(`changed FE status ${disciplineLabel(d.fe.from)} → ${disciplineLabel(d.fe.to)}`);
      if (d.be) lines.push(`changed BE status ${disciplineLabel(d.be.from)} → ${disciplineLabel(d.be.to)}`);
      if (d.overall) {
        const change = `${d.overall.from?.name ?? "—"} → ${d.overall.to?.name ?? "—"}`;
        if (lines.length) lines.push(`Overall status ${change}`);
        else lines.push(`changed overall status ${change}${d.overall.automatic ? " (automatic)" : ""}`);
      }
      return lines.length ? lines : ["changed the status"];
    }
    case "label_added":
      return [`added label ${d.name ?? ""}`.trim()];
    case "label_removed":
      return [`removed label ${d.name ?? ""}`.trim()];
    case "feedback_converted":
      return [`converted ${d.from_id ?? "feedback"} to ${[d.to_type, d.to_id].filter(Boolean).join(" ")}`.trim()];
    case "child_logged":
      return [`logged ${childNoun(d.type)} ${[d.formatted_id, d.title].filter(Boolean).join(" — ")}`.trim()];
    default:
      return ["updated the ticket"];
  }
}

/** Full sentence, used for screen readers and tooltips. */
export function activitySummary(a: Pick<ActivityRow, "kind" | "details" | "actor">): string {
  const [first, ...rest] = activityLines(a);
  return [`${a.actor?.name ?? SYSTEM_ACTOR} ${first}`, ...rest].join(". ");
}
