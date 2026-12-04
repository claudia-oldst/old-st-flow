import { ArrowRightLeft, Bug, CircleDot, Link2, MessageSquareDot, Tag } from "lucide-react";
import { DISCIPLINE_STATUS_COLOR, type DisciplineStatus } from "@/lib/types";
import { emitOpenTicket } from "@/features/tickets/openTicketEvent";
import { relTime } from "@/features/comments/commentMarkdown";
import { SYSTEM_ACTOR, activitySummary, childNoun, disciplineLabel } from "./activityText";
import type { ActivityRow, StatusSnapshot } from "./types";

function Dot({ color }: { color?: string }) {
  return (
    <span
      aria-hidden
      className="inline-block h-1.5 w-1.5 rounded-full bg-muted-foreground align-middle mr-1"
      style={color ? { backgroundColor: color } : undefined}
    />
  );
}

function Chip({ name, color }: { name: string; color?: string }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap text-foreground/80">
      <Dot color={color} />
      {name}
    </span>
  );
}

const overallChip = (s: StatusSnapshot | null | undefined) => <Chip name={s?.name ?? "—"} color={s?.color} />;
const disciplineChip = (v: string) => (
  <Chip name={disciplineLabel(v)} color={DISCIPLINE_STATUS_COLOR[v as DisciplineStatus]} />
);

function Change({ label, from, to }: { label: string; from: React.ReactNode; to: React.ReactNode }) {
  return (
    <span>
      {label} {from} <span aria-hidden>→</span> {to}
    </span>
  );
}

function Body({ a }: { a: ActivityRow }) {
  const d = a.details ?? {};
  switch (a.kind) {
    case "status_changed": {
      const lines: React.ReactNode[] = [];
      if (d.fe) lines.push(<Change key="fe" label="changed FE status" from={disciplineChip(d.fe.from)} to={disciplineChip(d.fe.to)} />);
      if (d.be) lines.push(<Change key="be" label="changed BE status" from={disciplineChip(d.be.from)} to={disciplineChip(d.be.to)} />);
      if (d.overall) {
        const first = lines.length === 0;
        lines.push(
          <span key="overall">
            <Change
              label={first ? "changed overall status" : "Overall status"}
              from={overallChip(d.overall.from)}
              to={overallChip(d.overall.to)}
            />
            {first && d.overall.automatic && <span className="text-dimmer"> (automatic)</span>}
          </span>,
        );
      }
      if (!lines.length) return <>changed the status</>;
      const [head, ...rest] = lines;
      return (
        <>
          {head}
          {rest.map((l, i) => (
            <span key={i} className="block">{l}</span>
          ))}
        </>
      );
    }
    case "label_added":
    case "label_removed":
      return (
        <>
          {a.kind === "label_added" ? "added label" : "removed label"}{" "}
          <Chip name={d.name ?? "label"} color={d.color} />
        </>
      );
    case "feedback_converted":
      return (
        <>
          converted <span className="font-mono text-foreground/80">{d.from_id ?? "feedback"}</span> to{" "}
          {d.to_type} <span className="font-mono text-foreground/80">{d.to_id}</span>
        </>
      );
    case "child_logged":
      return (
        <>
          logged {childNoun(d.type)}{" "}
          <button
            type="button"
            className="text-primary hover:underline text-left"
            onClick={() => d.ticket_id && emitOpenTicket(d.ticket_id)}
          >
            <span className="font-mono">{d.formatted_id}</span>
            {d.title ? ` — ${d.title}` : ""}
          </button>
        </>
      );
    default:
      return <>updated the ticket</>;
  }
}

const ICONS = {
  status_changed: CircleDot,
  label_added: Tag,
  label_removed: Tag,
  feedback_converted: ArrowRightLeft,
  child_logged: Link2,
} as const;

/** One read-only activity line in the Discussion feed. */
export function ActivityItem({ activity }: { activity: ActivityRow }) {
  const Icon =
    activity.kind === "child_logged" && activity.details?.type === "Bug"
      ? Bug
      : ICONS[activity.kind] ?? MessageSquareDot;
  return (
    <div
      data-testid="activity-item"
      aria-label={activitySummary(activity)}
      className="flex items-start gap-2 px-3 text-xs leading-5 text-dimmer"
    >
      <Icon className="h-3.5 w-3.5 mt-[3px] shrink-0" aria-hidden />
      <div className="flex-1 min-w-0 break-words">
        <span className="font-medium text-foreground/80">{activity.actor?.name ?? SYSTEM_ACTOR}</span>{" "}
        <Body a={activity} />
      </div>
      <time
        dateTime={activity.created_at}
        title={new Date(activity.created_at).toLocaleString()}
        className="shrink-0 whitespace-nowrap"
      >
        {relTime(activity.created_at)}
      </time>
    </div>
  );
}
