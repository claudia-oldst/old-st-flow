import { describe, expect, it } from "vitest";
import { mentionFilterMatch, orderMentions } from "./mentionUtils";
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
