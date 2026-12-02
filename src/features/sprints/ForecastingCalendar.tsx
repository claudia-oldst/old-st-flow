import { useMemo } from "react";
import { addDays, format, parseISO } from "date-fns";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import type { Sprint } from "./types";
import { memberDisciplines } from "./types";
import { useProjectMembers } from "./useSprintBoard";
import { useRoadmapData } from "./roadmap/useRoadmapData";
import { SprintBlockRow } from "./SprintBlockRow";

interface Props {
  projectId: string;
  sprints: Sprint[];
  isPMBA: boolean;
  onOpenSprint: (sprintId: string) => void;
}

export function ForecastingCalendar({ projectId, sprints, isPMBA, onOpenSprint }: Props) {
  const qc = useQueryClient();
  const { totalsBySprint } = useRoadmapData(projectId, sprints);
  const { data: members = [] } = useProjectMembers(projectId);
  const devMembers = useMemo(
    () => members.filter((m) => memberDisciplines(m.role).length > 0),
    [members],
  );
  // Newest sprint first so the latest block is at the top.
  const newestFirst = useMemo(
    () => [...sprints].sort((a, b) => b.sprint_number - a.sprint_number),
    [sprints],
  );

  const appendNext = async () => {
    const last = [...sprints].sort((a, b) => b.sprint_number - a.sprint_number)[0];
    const nextNumber = (last?.sprint_number ?? 0) + 1;
    const start = last ? addDays(parseISO(last.end_date), 1) : new Date();
    const end = addDays(start, 13);
    const { data: created, error } = await supabase
      .from("sprints")
      .insert({
        project_id: projectId,
        sprint_number: nextNumber,
        start_date: format(start, "yyyy-MM-dd"),
        end_date: format(end, "yyyy-MM-dd"),
      })
      .select("id")
      .single();
    if (error || !created) {
      if (error) toast.error(error.message);
      return;
    }
    // Carry over devs (and their hours) from the previous sprint so the new
    // block is pre-populated instead of empty.
    if (last) {
      const { data: prevCaps } = await supabase
        .from("sprint_capacities")
        .select("user_id, discipline, hours")
        .eq("sprint_id", last.id);
      if (prevCaps && prevCaps.length > 0) {
        const { error: capErr } = await supabase
          .from("sprint_capacities")
          .insert(
            prevCaps.map((c) => ({
              sprint_id: created.id,
              user_id: c.user_id,
              discipline: c.discipline,
              hours: c.hours,
            })),
          );
        if (capErr) toast.error(capErr.message);
      }
    }
    qc.invalidateQueries({ queryKey: ["sprints", projectId] });
  };

  if (sprints.length === 0) {
    return (
      <div className="hairline rounded-md p-6 text-center space-y-3">
        <div className="text-sm text-dim">No sprints yet.</div>
        {isPMBA && (
          <Button onClick={appendNext} size="sm">
            <Plus className="h-3.5 w-3.5 mr-1" /> Create first sprint
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {isPMBA && (
          <div className="flex justify-end pb-1">
            <Button onClick={appendNext} size="sm" variant="outline">
              <Plus className="h-3.5 w-3.5 mr-1" /> Append next sprint block
            </Button>
          </div>
        )}
        {newestFirst.map((s) => (
          <SprintBlockRow
            key={s.id}
            sprint={s}
            others={sprints.filter((o) => o.id !== s.id)}
            totals={totalsBySprint.get(s.id)}
            onOpen={onOpenSprint}
            devMembers={devMembers}
            projectId={projectId}
            isPMBA={isPMBA}
          />
        ))}
      </div>

    </div>
  );
}
