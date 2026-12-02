import { describe, expect, it } from "vitest";
import { makeTicket, withFeAssignee } from "@/test/fixtures/tickets";
import type { TicketRow } from "@/features/tickets/useProjectTickets";
import { activeFilterCount, applyFilters, EMPTY_FILTERS, type ZeroEstimateFilter } from "./applyFilters";

describe("zero-hour estimate filters", () => {
  it.each([
    ["FE", "current_fe_estimate"],
    ["BE", "current_be_estimate"],
    ["Project", "current_project_estimate"],
  ] as const)("matches exactly 0h for %s without requiring assignment", (discipline, field) => {
    const zero = makeTicket({ [field]: 0 });
    const positive = makeTicket({ [field]: 0.01 });
    expect(applyFilters([zero, positive], { ...EMPTY_FILTERS, zeroEstimates: [discipline] })).toEqual([zero]);
  });

  it("uses current rather than original estimates", () => {
    const revised = makeTicket({ original_fe_estimate: 0, current_fe_estimate: 2 });
    const zero = makeTicket({ original_fe_estimate: 2, current_fe_estimate: 0 });
    expect(applyFilters([revised, zero], { ...EMPTY_FILTERS, zeroEstimates: ["FE"] })).toEqual([zero]);
  });

  it("requires both FE and BE to be 0h when both are selected", () => {
    const both = makeTicket({ current_fe_estimate: 0, current_be_estimate: 0 });
    const rows = [both,
      makeTicket({ current_fe_estimate: 0, current_be_estimate: 1 }),
      makeTicket({ current_fe_estimate: 1, current_be_estimate: 0 }),
    ];
    expect(applyFilters(rows, { ...EMPTY_FILTERS, zeroEstimates: ["FE", "BE"] })).toEqual([both]);
  });

  it("requires all three estimates to be 0h when all are selected", () => {
    const all = makeTicket({ current_fe_estimate: 0, current_be_estimate: 0, current_project_estimate: 0 });
    const selections: ZeroEstimateFilter[] = ["FE", "BE", "Project"];
    const rows = [all, makeTicket({ current_fe_estimate: 0, current_be_estimate: 0, current_project_estimate: 1 })];
    expect(applyFilters(rows, { ...EMPTY_FILTERS, zeroEstimates: selections })).toEqual([all]);
  });

  it("combines zero estimates with health, type, epic and version filters", () => {
    const match = withFeAssignee(makeTicket({
      current_fe_estimate: 10, actual_frontend_hours: 2, current_be_estimate: 0,
      ticket_type: "Bug", epic_id: 1, version: "v1",
    }));
    const rows: TicketRow[] = [match,
      { ...match, current_be_estimate: 1 },
      { ...match, actual_frontend_hours: 12 },
      { ...match, ticket_type: "Standard" },
      { ...match, epic_id: 2 },
      { ...match, version: "v2" },
    ];
    expect(applyFilters(rows, {
      ...EMPTY_FILTERS, zeroEstimates: ["BE"], health: ["good"], types: ["Bug"], epicIds: ["1"], versions: ["v1"],
    })).toEqual([match]);
  });

  it("counts zero selections and clears them using the shared reset", () => {
    expect(activeFilterCount({ ...EMPTY_FILTERS, zeroEstimates: ["FE", "BE"], health: ["good"] })).toBe(3);
    const rows = [makeTicket({ current_fe_estimate: 2 })];
    expect(applyFilters(rows, { ...EMPTY_FILTERS, zeroEstimates: ["FE"] })).toEqual([]);
    expect(applyFilters(rows, EMPTY_FILTERS)).toEqual(rows);
  });

  it("accepts saved filters without the new selection field", () => {
    const { zeroEstimates: _omitted, ...saved } = EMPTY_FILTERS;
    const rows = [makeTicket({ current_fe_estimate: 2 })];
    expect(activeFilterCount(saved)).toBe(0);
    expect(applyFilters(rows, saved)).toEqual(rows);
  });
});