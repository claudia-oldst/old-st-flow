import { describe, expect, it } from "vitest";
import { compareByLatestMention, latestMentionAt, mentionFilterMatch, orderMentions } from "./mentionUtils";
import { applyFilters, EMPTY_FILTERS, activeFilterCount } from "@/features/tickets/filters/applyFilters";
import type { TicketRow } from "@/features/tickets/useProjectTickets";

describe("mentions column order", () => {
  it("puts the signed-in user first and lists each person once", () => {
    expect(orderMentions(["reg", "me", "gino", "reg"], "me")).toEqual(["me", "reg", "gino"]);
  });
  it("keeps the order when the signed-in user was not mentioned", () => {
    expect(orderMentions(["reg", "gino"], "me")).toEqual(["reg", "gino"]);
  });
});

describe("mentions filter", () => {
  const ticket = (id: string, mention_ids: string[]) => ({ id, mention_ids, assignees: [] }) as unknown as TicketRow;
  const tickets = [ticket("a", ["me", "reg"]), ticket("b", ["gino"]), ticket("c", [])];

  it("matches tickets mentioning any selected person", () => {
    expect(mentionFilterMatch(["gino"], ["me", "gino"])).toBe(true);
    expect(mentionFilterMatch([], ["me"])).toBe(false);
    expect(mentionFilterMatch(undefined, [])).toBe(true);
  });
  it("narrows the list to tickets where I was mentioned", () => {
    const filters = { ...EMPTY_FILTERS, mentionIds: ["me"] };
    expect(applyFilters(tickets, filters).map((t) => t.id)).toEqual(["a"]);
    expect(activeFilterCount(filters)).toBe(1);
  });
  it("matches any of several selected people", () => {
    expect(applyFilters(tickets, { ...EMPTY_FILTERS, mentionIds: ["me", "gino"] }).map((t) => t.id)).toEqual(["a", "b"]);
  });
});

describe("sorting by latest mention", () => {
  const rows = [
    { id: "old", at: { me: "2026-11-28T10:00:00Z", reg: "2026-12-03T10:00:00Z" } },
    { id: "none", at: {} },
    { id: "new", at: { me: "2026-12-04T14:02:00Z" } },
    { id: "regOnly", at: { reg: "2026-12-01T10:00:00Z" } },
  ];
  const order = (selected: string[] | undefined, dir: "asc" | "desc") =>
    [...rows]
      .sort((a, b) => compareByLatestMention(latestMentionAt(a.at, selected), latestMentionAt(b.at, selected), dir))
      .map((r) => r.id);

  it("uses the latest mention of anyone when nobody is picked in the filter", () => {
    expect(order(undefined, "desc")).toEqual(["new", "old", "regOnly", "none"]);
  });
  it("uses only my mentions when the filter is set to Me", () => {
    expect(order(["me"], "desc").slice(0, 2)).toEqual(["new", "old"]);
    expect(latestMentionAt(rows[3].at, ["me"])).toBeNull();
  });
  it("uses the most recent mention of any of several picked people", () => {
    expect(order(["me", "reg"], "desc")).toEqual(["new", "old", "regOnly", "none"]);
  });
  it("keeps tickets without a matching mention last in both directions", () => {
    expect(order(undefined, "asc")).toEqual(["regOnly", "old", "new", "none"]);
    expect(order(undefined, "desc").at(-1)).toBe("none");
  });
});
