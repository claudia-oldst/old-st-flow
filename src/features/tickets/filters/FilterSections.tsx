import { useMemo } from "react";
import { useStatuses } from "@/features/statuses/useStatuses";
import { useProjectEpics } from "@/features/epics/useProjectEpics";
import { DISCIPLINE_STATUS_LABEL } from "@/lib/types";
import type { TicketFilters } from "./applyFilters";
import { DISC_OPTS, HEALTH_OPTS, TYPE_OPTS, ZERO_ESTIMATE_OPTS } from "./constants";
import { FilterRow, FilterSection as FilterSectionPrimitive } from "./FilterPrimitives";
import type { FilterSection } from "../TicketsFilter";
import { useLabels } from "@/features/labels/useLabels";
import { useProjectTickets } from "../useProjectTickets";
import { useCurrentUser } from "@/store/currentUser";
import { useTeamDirectory } from "@/features/mentions/useTeamDirectory";

/** The scrollable body of the tickets filter popover. */
export function FilterSections({
  projectId,
  sections,
  filters,
  toggle,
  assigneeOptions,
  versionOptions,
}: {
  projectId: string;
  sections: FilterSection[];
  filters: TicketFilters;
  toggle: (key: keyof TicketFilters, value: string) => void;
  assigneeOptions: { id: string; name: string; color: string }[];
  versionOptions: string[];
}) {
  const { statuses } = useStatuses();
  const { epics } = useProjectEpics(projectId);
  const { labels } = useLabels();
  const showMentions = sections.includes("mentions");
  const { tickets } = useProjectTickets(sections.includes("labels") || showMentions ? projectId : undefined);
  const me = useCurrentUser((s) => s.user);
  const directory = useTeamDirectory(showMentions);
  // People mentioned anywhere on this project (plus current selections), without "Me".
  const mentionedPeople = useMemo(() => {
    const ids = new Set([...tickets.flatMap((ticket) => ticket.mention_ids ?? []), ...(filters.mentionIds ?? [])]);
    if (me) ids.delete(me.id);
    return [...ids]
      .map((id) => directory.get(id))
      .filter((m): m is NonNullable<typeof m> => !!m)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tickets, filters.mentionIds, me, directory]);
  const projectLabels = useMemo(() => {
    const usedIds = new Set(tickets.flatMap((ticket) => ticket.label_ids ?? []));
    return labels.filter((label) => usedIds.has(label.id));
  }, [labels, tickets]);
  return (
    <div className="max-h-[70vh] overflow-y-auto divide-y divide-white/5">
            {sections.includes("type") && (
              <FilterSectionPrimitive title="Type" count={filters.types.length}>
                {TYPE_OPTS.map((tp) => (
                  <FilterRow
                    key={tp}
                    label={tp === "Proj" ? "Project" : tp}
                    selected={filters.types.includes(tp)}
                    onClick={() => toggle("types", tp)}
                  />
                ))}
              </FilterSectionPrimitive>
            )}

            {sections.includes("status") && (
              <FilterSectionPrimitive title="Status" count={filters.statusIds.length}>
                {statuses.map((s) => (
                  <FilterRow
                    key={s.id}
                    label={s.name}
                    dot={s.color}
                    selected={filters.statusIds.includes(s.id)}
                    onClick={() => toggle("statusIds", s.id)}
                  />
                ))}
              </FilterSectionPrimitive>
            )}

            {sections.includes("fe_status") && (
              <FilterSectionPrimitive
                title="Dev status — Frontend"
                count={filters.feStatuses.length}
              >
                {DISC_OPTS.map((s) => (
                  <FilterRow
                    key={s}
                    label={DISCIPLINE_STATUS_LABEL[s]}
                    selected={filters.feStatuses.includes(s)}
                    onClick={() => toggle("feStatuses", s)}
                  />
                ))}
              </FilterSectionPrimitive>
            )}

            {sections.includes("be_status") && (
              <FilterSectionPrimitive
                title="Dev status — Backend"
                count={filters.beStatuses.length}
              >
                {DISC_OPTS.map((s) => (
                  <FilterRow
                    key={s}
                    label={DISCIPLINE_STATUS_LABEL[s]}
                    selected={filters.beStatuses.includes(s)}
                    onClick={() => toggle("beStatuses", s)}
                  />
                ))}
              </FilterSectionPrimitive>
            )}

            {sections.includes("health") && (
              <FilterSectionPrimitive title="Estimates" count={filters.health.length + (filters.zeroEstimates?.length ?? 0)}>
                {ZERO_ESTIMATE_OPTS.map((option) => (
                  <FilterRow
                    key={option.value}
                    label={option.label}
                    selected={filters.zeroEstimates?.includes(option.value) ?? false}
                    onClick={() => toggle("zeroEstimates", option.value)}
                  />
                ))}
                {HEALTH_OPTS.map((h) => (
                  <FilterRow
                    key={h.value}
                    label={h.label}
                    dot={h.dot}
                    selected={filters.health.includes(h.value)}
                    onClick={() => toggle("health", h.value)}
                  />
                ))}
              </FilterSectionPrimitive>
            )}

            {sections.includes("epic") && (
              <FilterSectionPrimitive title="Epic" count={filters.epicIds.length}>
                {epics.map((e) => (
                  <FilterRow
                    key={e.id}
                    label={e.epic_name ?? "Epic"}
                    selected={filters.epicIds.includes(String(e.id))}
                    onClick={() => toggle("epicIds", String(e.id))}
                  />
                ))}
                <FilterRow
                  label="No epic"
                  muted
                  selected={filters.epicIds.includes("_none")}
                  onClick={() => toggle("epicIds", "_none")}
                />
              </FilterSectionPrimitive>
            )}

            {sections.includes("version") && (
              <FilterSectionPrimitive title="Version" count={filters.versions.length}>
                {versionOptions.length === 0 && (
                  <div className="px-2 py-1.5 text-[11px] text-dimmer">No versions yet</div>
                )}
                {versionOptions.map((v) => (
                  <FilterRow
                    key={v}
                    label={v}
                    selected={filters.versions.includes(v)}
                    onClick={() => toggle("versions", v)}
                  />
                ))}
                <FilterRow
                  label="No version"
                  muted
                  selected={filters.versions.includes("_none")}
                  onClick={() => toggle("versions", "_none")}
                />
              </FilterSectionPrimitive>
            )}

            {sections.includes("source") && (
              <FilterSectionPrimitive title="Source" count={filters.sources?.length ?? 0}>
                <FilterRow
                  label="Thalamus"
                  selected={filters.sources?.includes("thalamus") ?? false}
                  onClick={() => toggle("sources", "thalamus")}
                />
              </FilterSectionPrimitive>
            )}

            {sections.includes("acceptance") && (
              <FilterSectionPrimitive
                title="Acceptance criteria"
                count={filters.acceptance?.length ?? 0}
              >
                <FilterRow label="Populated" selected={filters.acceptance?.includes("populated") ?? false} onClick={() => toggle("acceptance", "populated")} />
                <FilterRow label="None" selected={filters.acceptance?.includes("none") ?? false} onClick={() => toggle("acceptance", "none")} />
              </FilterSectionPrimitive>
            )}

            {sections.includes("labels") && (
              <FilterSectionPrimitive title="Labels" count={filters.labelIds?.length ?? 0}>
                {projectLabels.length === 0 && (
                  <div className="px-2 py-1.5 text-[11px] text-dimmer">No labels yet</div>
                )}
                {projectLabels.map((l) => (
                  <FilterRow
                    key={l.id}
                    label={`#${l.name}`}
                    dot={l.color}
                    selected={filters.labelIds?.includes(l.id) ?? false}
                    onClick={() => toggle("labelIds", l.id)}
                  />
                ))}
                <FilterRow
                  label="No labels"
                  muted
                  selected={filters.labelIds?.includes("_none") ?? false}
                  onClick={() => toggle("labelIds", "_none")}
                />
              </FilterSectionPrimitive>
            )}

            {showMentions && (
              <FilterSectionPrimitive title="Mentions" count={filters.mentionIds?.length ?? 0}>
                {me && (
                  <FilterRow
                    label="Me"
                    dot="hsl(var(--primary))"
                    selected={filters.mentionIds?.includes(me.id) ?? false}
                    onClick={() => toggle("mentionIds", me.id)}
                  />
                )}
                {mentionedPeople.map((m) => (
                  <FilterRow
                    key={m.id}
                    label={m.name}
                    dot={m.avatar_color}
                    selected={filters.mentionIds?.includes(m.id) ?? false}
                    onClick={() => toggle("mentionIds", m.id)}
                  />
                ))}
                {mentionedPeople.length === 0 && (
                  <div className="px-2 py-1.5 text-[11px] text-dimmer">Nobody else has been mentioned yet</div>
                )}
              </FilterSectionPrimitive>
            )}

            {sections.includes("assignee") && (
              <FilterSectionPrimitive title="Assignee" count={filters.assigneeIds.length}>
                {assigneeOptions.map((a) => (
                  <FilterRow
                    key={a.id}
                    label={a.name}
                    dot={a.color}
                    selected={filters.assigneeIds.includes(a.id)}
                    onClick={() => toggle("assigneeIds", a.id)}
                  />
                ))}
                <FilterRow
                  label="Unassigned"
                  muted
                  selected={filters.assigneeIds.includes("_unassigned")}
                  onClick={() => toggle("assigneeIds", "_unassigned")}
                />
              </FilterSectionPrimitive>
            )}
    </div>
  );
}
