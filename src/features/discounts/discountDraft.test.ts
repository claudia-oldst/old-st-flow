import { describe, expect, it } from "vitest";
import type { EpicDiscount } from "./applyDiscounts";
import { draftFromDiscount, draftRows, editPatch, newDiscountDraft, withEpic, withHours, withTickets, type DiscountDraft } from "./discountDraft";

const tickets = [
  { id: "t1", actual_frontend_hours: 2, actual_backend_hours: 1.5, actual_project_hours: 0 },
  { id: "t2", actual_frontend_hours: 3.25, actual_backend_hours: 0, actual_project_hours: 1 },
];
const draft = (patch: Partial<DiscountDraft> = {}): DiscountDraft => ({
  ...newDiscountDraft(), reason: "Goodwill credit", epicId: 7, appliedAt: new Date(2026, 11, 4), ...patch,
});

describe("discount lines from one draft", () => {
  it("creates one line each for FE, BE and Project when all are filled", () => {
    const rows = draftRows(draft({ fe: "2", be: "3", project: "1.5", ticketIds: ["t1"] }));
    expect(rows.map((r) => [r.discipline, r.hours])).toEqual([["FE", 2], ["BE", 3], ["Project", 1.5]]);
    for (const r of rows) {
      expect(r).toMatchObject({ epic_id: 7, reason: "Goodwill credit", applied_at: "2026-12-04", ticket_ids: ["t1"] });
    }
  });
  it("creates no line for a blank or zero field", () => {
    expect(draftRows(draft({ fe: "", be: "4", project: "0" })).map((r) => r.discipline)).toEqual(["BE"]);
  });
  it("needs a reason, an epic and at least one field with hours", () => {
    expect(draftRows(draft({ fe: "2", reason: "  " }))).toEqual([]);
    expect(draftRows(draft({ fe: "2", epicId: null }))).toEqual([]);
    expect(draftRows(draft())).toEqual([]);
    expect(draftRows(draft({ fe: "2", be: "-1" }))).toEqual([]);
  });
  it("saves without tickets when none are picked", () => {
    expect(draftRows(draft({ fe: "2" }))[0].ticket_ids).toEqual([]);
  });
});

describe("hours filled from picked tickets", () => {
  it("fills FE, BE and Project with the tickets' total actual hours", () => {
    const d = withTickets(draft(), ["t1", "t2"], tickets);
    expect([d.fe, d.be, d.project]).toEqual(["5.25", "1.5", "1"]);
  });
  it("does not overwrite hours the user typed", () => {
    const typed = withHours(withTickets(draft(), ["t1"], tickets), "fe", "0.5");
    const d = withTickets(typed, ["t1", "t2"], tickets);
    expect([d.fe, d.be, d.project]).toEqual(["0.5", "1.5", "1"]);
  });
  it("clears untouched hours and the selection when the epic changes", () => {
    const d = withEpic(withHours(withTickets(draft(), ["t1"], tickets), "be", "9"), 8, tickets);
    expect(d).toMatchObject({ epicId: 8, ticketIds: [], fe: "", be: "9", project: "" });
  });
});

describe("editing an existing discount line", () => {
  const line = {
    id: "d1", project_id: "p1", epic_id: 7, discipline: "BE", hours: 4, reason: "Goodwill credit",
    created_by: null, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z",
    applied_at: "2026-12-04T00:00:00", ticket_ids: ["t1", "deleted"],
  } as EpicDiscount;
  it("opens with the line's reason, epic, tickets and hours", () => {
    expect(draftFromDiscount(line)).toMatchObject({ reason: "Goodwill credit", epicId: 7, ticketIds: ["t1", "deleted"], fe: "", be: "4", project: "" });
  });
  it("saves the changed fields and leaves untouched ticket links alone", () => {
    const d = withHours({ ...draftFromDiscount(line), reason: " Revised scope " }, "be", "3.5");
    expect(editPatch(d, line)).toEqual({ epic_id: 7, hours: 3.5, reason: "Revised scope", applied_at: "2026-12-04" });
  });
  it("saves the new ticket selection when it changed", () => {
    const d = withTickets(draftFromDiscount(line), ["t1", "t2"], tickets);
    expect(editPatch(d, line)).toMatchObject({ hours: 4, ticket_ids: ["t1", "t2"] });
  });
  it("cannot be saved without hours or a reason", () => {
    expect(editPatch(withHours(draftFromDiscount(line), "be", ""), line)).toBeNull();
    expect(editPatch({ ...draftFromDiscount(line), reason: "" }, line)).toBeNull();
  });
});
