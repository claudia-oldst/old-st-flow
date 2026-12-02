import { describe, expect, it } from "vitest";
import {
  assignSprintCellPlan,
  hasAssignSprintPlan,
  initialAssignSprintSelection,
} from "./assignSprintPlan";
import type { Commitment, SprintLite } from "@/features/sprints/roadmap/cellRules";

const sprints: SprintLite[] = [
  { id: "closed", sprint_number: 1, start_date: "2026-11-01", end_date: "2026-11-10" },
  { id: "current", sprint_number: 2, start_date: "2026-12-01", end_date: "2026-12-14" },
  { id: "next", sprint_number: 3, start_date: "2026-12-15", end_date: "2026-12-28" },
];
const today = "2026-12-02";
const base = { plannedId: null, commitments: [] as Commitment[], sprints, discipline: "FE" as const, today };
const commitment = (sprintId: string, discipline = "FE"): Commitment => ({
  id: `c-${sprintId}-${discipline}`, sprint_id: sprintId, ticket_id: "t1", discipline, unplanned: false,
});

describe("Assign dialog sprint defaults", () => {
  it("defaults an unplanned discipline to the current sprint as Planned", () => {
    expect(initialAssignSprintSelection(base)).toEqual({ sprintId: "current", state: "planned" });
  });

  it("uses the next upcoming sprint when there is no current sprint", () => {
    expect(initialAssignSprintSelection({ ...base, today: "2026-11-20" })).toEqual({ sprintId: "current", state: "planned" });
  });

  it("uses No sprint when only closed sprints remain", () => {
    expect(initialAssignSprintSelection({ ...base, today: "2027-01-01" })).toEqual({ sprintId: null, state: "planned" });
  });

  it("preserves an existing planned sprint and Planned state", () => {
    expect(initialAssignSprintSelection({ ...base, plannedId: "next" })).toEqual({ sprintId: "next", state: "planned" });
  });

  it("preserves an active commitment and Committed state", () => {
    expect(initialAssignSprintSelection({ ...base, commitments: [commitment("current")] })).toEqual({ sprintId: "current", state: "committed" });
  });

  it("offers No sprint only when there is no existing active plan", () => {
    expect(hasAssignSprintPlan(base)).toBe(false);
    expect(hasAssignSprintPlan({ ...base, plannedId: "next" })).toBe(true);
    expect(hasAssignSprintPlan({ ...base, commitments: [commitment("current")] })).toBe(true);
  });
});

describe("Assign dialog sprint writes", () => {
  it("plans the selected discipline without changing any assignee data", () => {
    const plan = assignSprintCellPlan({ ...base, ticketId: "t1" }, { sprintId: "next", state: "planned" });
    expect(plan.planned).toBe("next");
    expect(plan.add).toBeNull();
    expect(plan.remove).toEqual([]);
  });

  it("commits through the shared sprint-cell rules", () => {
    const plan = assignSprintCellPlan({ ...base, ticketId: "t1" }, { sprintId: "current", state: "committed" });
    expect(plan.planned).toBe("current");
    expect(plan.add).toMatchObject({ ticket_id: "t1", sprint_id: "current", discipline: "FE", unplanned: false });
  });

  it("treats No sprint as a no-op for an unplanned ticket", () => {
    expect(assignSprintCellPlan({ ...base, ticketId: "t1" }, { sprintId: null, state: "planned" })).toEqual({ remove: [], add: null });
  });

  it("keeps closed-sprint planned fields protected", () => {
    const plan = assignSprintCellPlan({ ...base, ticketId: "t1", plannedId: "current" }, { sprintId: "closed", state: "planned" });
    expect(plan.planned).toBeUndefined();
  });
});
