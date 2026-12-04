import { format } from "date-fns";
import { formatLoggedAt } from "@/lib/reportingTz";
import { GroupHeader } from "@/features/_shared/table/GroupHeader";
import { MemberAvatar } from "@/components/MemberAvatar";
import { displayTitle, formatHours } from "@/lib/utils";
import type { MyLogRow } from "./useMyTimeLogs";

interface LogGroup {
  key: string;
  label: string;
  hours: number;
  rows: MyLogRow[];
}

/** Collapsible grouped list of a user's own time logs. */
export function TimelogGroupList({
  groups,
  isCollapsed: groupCollapsed,
  onToggle,
  onOpen,
  user,
}: {
  groups: LogGroup[];
  isCollapsed: (key: string) => boolean;
  onToggle: (key: string) => void;
  onOpen: (row: MyLogRow) => void;
  user: { name: string; avatar_color: string } | null;
}) {
  return (
    <>
      {groups.map((g) => {
        const isCollapsed = groupCollapsed(g.key);
        return (
          <div key={g.key} className="glass rounded-2xl overflow-hidden">
            <GroupHeader label={g.label} count={g.rows.length} isCollapsed={isCollapsed} onToggle={() => onToggle(g.key)}>
              <span className="font-mono text-sm shrink-0">{formatHours(g.hours)}</span>
            </GroupHeader>
            {!isCollapsed && (
              <div className="divide-y divide-white/5">
                {g.rows.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onOpen(l)}
                    className="w-full text-left flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.02] transition"
                  >
                    <span className="text-[11px] text-dimmer w-16 shrink-0">
                      {formatLoggedAt(new Date(l.logged_at), l.logged_tz_offset, "d MMM")}
                    </span>
                    <span className="font-mono text-xs text-dimmer w-24 shrink-0 truncate">
                      {l.ticket?.formatted_id ?? "—"}
                    </span>
                    <span className="flex-1 min-w-0 truncate text-sm">
                      {l.ticket
                        ? displayTitle(l.ticket.title, l.ticket.ticket_type as any)
                        : "Deleted ticket"}
                      {l.note && <span className="text-dimmer"> — {l.note}</span>}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-dimmer w-16 shrink-0 hidden sm:block">
                      {l.project?.acronym ?? ""}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-dim w-14 shrink-0">
                      {l.discipline}
                    </span>
                    <span className="font-mono text-sm w-14 text-right shrink-0">
                      {formatHours(l.hours)}
                    </span>
                    {user && <MemberAvatar name={user.name} color={user.avatar_color} size="xs" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
