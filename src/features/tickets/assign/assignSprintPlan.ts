import type { SprintDiscipline } from "@/features/sprints/types";
import {
  defaultWorkingSprint,
  isClosed,
  planCell,
  type CellPlan,
  type CellState,
  type Commitment,
  type SprintLite,
} from "@/features/sprints/roadmap/cellRules";

export type AssignSprintState = Exclude<CellState, "none">;
export interface AssignSprintSelection {
  sprintId: string | null;
  state: AssignSprintState;
}

interface SelectionInput {
  plannedId: string | null;
  commitments: Commitment[];
  sprints: SprintLite[];
  discipline: SprintDiscipline;
  today: string;
}

function activeCommitments(i: SelectionInput) {
  const byId = new Map(i.sprints.map((s) => [s.id, s]));
  return i.commitments
    .filter((c) => c.discipline === i.discipline)
    .filter((c) => {
      const sprint = byId.get(c.sprint_id);
      return sprint && !isClosed(sprint, i.today);
    })
    .sort((a, b) => (byId.get(b.sprint_id)?.sprint_number ?? 0) - (byId.get(a.sprint_id)?.sprint_number ?? 0));
}

/** Existing open commitments win, then the stored plan, then the working sprint. */
export function initialAssignSprintSelection(i: SelectionInput): AssignSprintSelection {
  const active = activeCommitments(i)[0];
  if (active) return { sprintId: active.sprint_id, state: "committed" };
  if (i.plannedId) {
    const committedHere = i.commitments.some(
      (c) => c.discipline === i.discipline && c.sprint_id === i.plannedId,
    );
    return { sprintId: i.plannedId, state: committedHere ? "committed" : "planned" };
  }
  const fallback = defaultWorkingSprint(i.sprints, i.today);
  return {
    sprintId: fallback && !isClosed(fallback, i.today) ? fallback.id : null,
    state: "planned",
  };
}

/** Only an already planned/committed discipline loses the No sprint option. */
export function hasAssignSprintPlan(i: SelectionInput): boolean {
  return !!i.plannedId || activeCommitments(i).length > 0;
}

/** Build exactly the same writes as a Roadmap cell, including closed-sprint safeguards. */
export function assignSprintCellPlan(
  i: SelectionInput & { ticketId: string },
  selection: AssignSprintSelection,
): CellPlan {
  const sprint = i.sprints.find((s) => s.id === selection.sprintId);
  // No sprint is offered only when there is no active plan, so it is a no-op.
  if (!sprint) return { remove: [], add: null };

  const plan = planCell(
    {
      ticketId: i.ticketId,
      discipline: i.discipline,
      sprint,
      plannedId: i.plannedId,
      commitments: i.commitments.filter((c) => c.discipline === i.discipline),
      sprints: i.sprints,
      today: i.today,
    },
    selection.state,
  );
  return plan;
}
