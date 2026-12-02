import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { MemberAvatar } from "@/components/MemberAvatar";
import type { ProjectMember, TeamMember } from "@/lib/types";
import { cn } from "@/lib/utils";
import { filterMembers } from "./memberSearch";

/** Chip list for picking members for one assignee slot. */
export function SlotPicker({
  label,
  description,
  members,
  selected,
  onToggle,
  showRole,
  query = "",
  loadFor,
  beforeMembers,
}: {
  label: string;
  description?: string;
  members: (ProjectMember & { member: TeamMember })[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  showRole?: boolean;
  query?: string;
  /** Optional sprint load shown on each chip, e.g. "33 → 45 / 60h". */
  loadFor?: (userId: string, selected: boolean) => { label: string; over: boolean } | null;
  /** Optional controls inside this section, above the member pills. */
  beforeMembers?: ReactNode;
}) {
  const shown = filterMembers(members, query, selected);
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-dimmer mb-1">{label}</div>
      {description && <div className="text-[11px] text-dimmer mb-2">{description}</div>}
      {beforeMembers}
      {members.length === 0 ? (
        <div className="text-sm text-dim p-3 rounded-lg bg-white/5 hairline">
          No project members available. Add one in the Team tab.
        </div>
      ) : shown.length === 0 ? (
        <div className="text-sm text-dim">No matches</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {shown.map((m) => {
            const active = selected.has(m.user_id);
            return (
              <button
                key={m.user_id}
                onClick={() => onToggle(m.user_id)}
                className={cn(
                  "inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full text-sm transition",
                  active
                    ? "bg-foreground text-background"
                    : "bg-white/5 hairline text-foreground hover:bg-white/10",
                )}
              >
                <MemberAvatar name={m.member.name} color={m.member.avatar_color} size="xs" />
                {m.member.name}
                {showRole && <span className="text-[10px] opacity-60">{m.role}</span>}
                {(() => {
                  const l = loadFor?.(m.user_id, active);
                  return l ? <span className={cn("text-[10px] font-mono opacity-70", l.over && "text-primary opacity-100")}>{l.label}</span> : null;
                })()}
                {active && <Check className="h-3 w-3" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
