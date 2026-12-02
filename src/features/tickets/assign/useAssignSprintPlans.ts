import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useSprints } from "@/features/sprints/useSprintBoard";
import type { SprintDiscipline } from "@/features/sprints/types";
import { isClosed, isEmptyPlan, type Commitment } from "@/features/sprints/roadmap/cellRules";
import type { TicketPlan } from "@/features/sprints/roadmap/useRoadmapMutations";
import {
  assignSprintCellPlan,
  hasAssignSprintPlan,
  initialAssignSprintSelection,
  type AssignSprintSelection,
} from "./assignSprintPlan";

const EMPTY: Record<SprintDiscipline, AssignSprintSelection> = {
  FE: { sprintId: null, state: "planned" },
  BE: { sprintId: null, state: "planned" },
};

export function useAssignSprintPlans({
  open,
  ticketId,
  projectId,
  enabled,
}: {
  open: boolean;
  ticketId: string;
  projectId: string;
  enabled: boolean;
}) {
  const qc = useQueryClient();
  const active = open && enabled;
  const sprintsQuery = useSprints(active ? projectId : undefined);
  const ticketQuery = useQuery({
    queryKey: ["assignSprintPlan", ticketId],
    enabled: active,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("planned_sprint_fe_id, planned_sprint_be_id")
        .eq("id", ticketId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const commitmentsQuery = useQuery({
    queryKey: ["assignSprintCommitments", ticketId],
    enabled: active,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sprint_tickets")
        .select("id, sprint_id, ticket_id, discipline, unplanned")
        .eq("ticket_id", ticketId);
      if (error) throw error;
      return (data ?? []).map((c) => ({ ...c, unplanned: !!c.unplanned })) as Commitment[];
    },
  });

  const [selections, setSelections] = useState(EMPTY);
  const sprints = useMemo(() => sprintsQuery.data ?? [], [sprintsQuery.data]);
  const commitments = useMemo(() => commitmentsQuery.data ?? [], [commitmentsQuery.data]);
  const today = format(new Date(), "yyyy-MM-dd");
  const loaded = !!(sprintsQuery.isSuccess && ticketQuery.isSuccess && commitmentsQuery.isSuccess);
  const failed = !!(sprintsQuery.isError || ticketQuery.isError || commitmentsQuery.isError);

  useEffect(() => {
    if (!active || !loaded) return;
    setSelections({
      FE: initialAssignSprintSelection({
        plannedId: ticketQuery.data?.planned_sprint_fe_id ?? null,
        commitments, sprints, discipline: "FE", today,
      }),
      BE: initialAssignSprintSelection({
        plannedId: ticketQuery.data?.planned_sprint_be_id ?? null,
        commitments, sprints, discipline: "BE", today,
      }),
    });
  }, [active, loaded, ticketQuery.data, commitments, sprints, today]);

  const input = (discipline: SprintDiscipline) => ({
    ticketId,
    plannedId: (discipline === "FE"
      ? ticketQuery.data?.planned_sprint_fe_id
      : ticketQuery.data?.planned_sprint_be_id) ?? null,
    commitments,
    sprints,
    discipline,
    today,
  });

  const allowNone = useMemo(() => ({
    FE: !hasAssignSprintPlan(input("FE")),
    BE: !hasAssignSprintPlan(input("BE")),
    // The input is derived from the same query values as the selections.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [ticketQuery.data, commitments, sprints, today]);

  const plans = useMemo<TicketPlan[]>(() => {
    if (!active || !loaded) return [];
    return (["FE", "BE"] as SprintDiscipline[]).map((discipline) => ({
      ticketId,
      discipline,
      plan: assignSprintCellPlan(input(discipline), selections[discipline]),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, loaded, ticketId, ticketQuery.data, commitments, sprints, selections, today]);

  const closedSprints = plans
    .filter((p) => !isEmptyPlan(p.plan))
    .map((p) => sprints.find((s) => s.id === selections[p.discipline].sprintId))
    .filter((s): s is NonNullable<typeof s> => !!s && isClosed(s, today))
    .filter((s, index, all) => all.findIndex((other) => other.id === s.id) === index);

  const setSelection = (discipline: SprintDiscipline, value: AssignSprintSelection) =>
    setSelections((prev) => ({ ...prev, [discipline]: value }));

  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ["assignSprintPlan", ticketId] }),
    qc.invalidateQueries({ queryKey: ["assignSprintCommitments", ticketId] }),
  ]);

  return {
    sprints,
    selections,
    setSelection,
    allowNone,
    plans,
    closedSprints,
    loading: active && !loaded && !failed,
    error: failed ? "Sprint plans could not be loaded. You can still update assignees." : null,
    canApply: active && loaded,
    invalidate,
  };
}
