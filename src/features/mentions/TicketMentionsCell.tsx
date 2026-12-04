import { MemberAvatar } from "@/components/MemberAvatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MAX_MENTION_AVATARS, orderMentions } from "./mentionUtils";
import { useTeamDirectory, type DirectoryMember } from "./useTeamDirectory";

/** People @mentioned in a ticket's discussion: you first with a coral ring, then everyone else. */
export function TicketMentionsCell({ ids, lastAt, currentUserId }: { ids?: string[]; lastAt?: Record<string, string>; currentUserId?: string }) {
  const directory = useTeamDirectory(!!ids?.length);
  const people = orderMentions(ids, currentUserId)
    .map((id) => directory.get(id))
    .filter((m): m is DirectoryMember => !!m);
  if (people.length === 0) return <span className="text-dimmer text-xs">—</span>;
  const shown = people.slice(0, MAX_MENTION_AVATARS);
  const rest = people.slice(MAX_MENTION_AVATARS);
  return (
    <span className="inline-flex items-center gap-1.5 py-0.5 pl-0.5" aria-label={`Mentioned: ${people.map((m) => m.name).join(", ")}`}>
      {shown.map((m) => {
        const avatar = (
          <MemberAvatar
            key={m.id}
            memberId={m.id}
            name={m.name}
            color={m.avatar_color}
            size="xs"
            className={m.id === currentUserId ? "ring-2 ring-primary" : undefined}
          />
        );
        const when = lastAt?.[m.id];
        if (!when) return avatar;
        return (
          <Tooltip key={m.id}>
            <TooltipTrigger asChild><span className="inline-flex">{avatar}</span></TooltipTrigger>
            <TooltipContent side="top">
              <p className="text-xs">{m.name} · last mentioned {formatMentionDate(when)}</p>
            </TooltipContent>
          </Tooltip>
        );
      })}
      {rest.length > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/10 px-1 text-[9px] font-mono text-dim">
              +{rest.length}
            </span>
          </TooltipTrigger>
          <TooltipContent side="top">
            <p className="text-xs">{rest.map((m) => m.name).join(", ")}</p>
          </TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

function formatMentionDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
