import { describe, expect, it } from "vitest";
import { paginateReviewRows } from "./reviewPagination";

describe("review row pagination", () => {
  const rows = Array.from({ length: 607 }, (_, i) => ({ id: `revision-${i}`, ticketId: "same-ticket" }));
  it("uses 600 rows for an ungrouped page", () => {
    const first = paginateReviewRows(rows, "none", 1);
    expect(first.pageSize).toBe(600);
    expect(first.items).toHaveLength(600);
    expect(first.items[599].id).toBe("revision-599");
    expect(paginateReviewRows(rows, "none", 2).items.map((row) => row.id)).toEqual(rows.slice(600).map((row) => row.id));
  });
  it.each(["epic", "approval", "requester"] as const)("does not slice rows for %s grouping", (groupBy) => {
    expect(paginateReviewRows(rows, groupBy, 1).items).toEqual(rows);
  });
  it("retains separate revisions for the same ticket", () => {
    const result = paginateReviewRows(rows.slice(0, 2), "none", 1);
    expect(result.items.map((row) => row.id)).toEqual(["revision-0", "revision-1"]);
    expect(result.items.map((row) => row.ticketId)).toEqual(["same-ticket", "same-ticket"]);
  });
  it("clamps an old page after results shrink", () => {
    const result = paginateReviewRows(rows.slice(0, 4), "none", 3);
    expect(result.page).toBe(1);
    expect(result.items).toHaveLength(4);
  });
});