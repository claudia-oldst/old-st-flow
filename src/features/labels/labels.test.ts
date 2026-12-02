import { describe, expect, it } from "vitest";
import { makeTicket } from "@/test/fixtures/tickets";
import { activeFilterCount, applyFilters, EMPTY_FILTERS } from "@/features/tickets/filters/applyFilters";
import { LABEL_PALETTE, labelFilterMatch, nextLabelColor, normalizeLabelName, sameLabelName } from "./labelUtils";

describe("label filter", () => {
  const blocked = makeTicket({ label_ids: ["blocked"] });
  const urgent = makeTicket({ label_ids: ["urgent"] });
  const both = makeTicket({ label_ids: ["blocked", "urgent"] });
  const none = makeTicket({ label_ids: [] });
  const rows = [blocked, urgent, both, none];

  it("shows tickets with any of the selected labels", () => {
    expect(applyFilters(rows, { ...EMPTY_FILTERS, labelIds: ["blocked", "urgent"] })).toEqual([blocked, urgent, both]);
  });

  it("matches a single label", () => {
    expect(applyFilters(rows, { ...EMPTY_FILTERS, labelIds: ["urgent"] })).toEqual([urgent, both]);
  });

  it("'No labels' finds unlabelled tickets, including older rows without label data", () => {
    const legacy = makeTicket({});
    delete (legacy as { label_ids?: string[] }).label_ids;
    expect(applyFilters([...rows, legacy], { ...EMPTY_FILTERS, labelIds: ["_none"] })).toEqual([none, legacy]);
    expect(labelFilterMatch(undefined, ["_none", "blocked"])).toBe(true);
  });

  it("does nothing when no label is selected and counts selections", () => {
    expect(applyFilters(rows, { ...EMPTY_FILTERS, labelIds: [] })).toEqual(rows);
    expect(activeFilterCount({ ...EMPTY_FILTERS, labelIds: ["blocked", "_none"] })).toBe(2);
  });
});

describe("label names", () => {
  it("drops a leading # and extra spaces", () => {
    expect(normalizeLabelName("  #blocked ")).toBe("blocked");
    expect(normalizeLabelName("##needs   design")).toBe("needs design");
  });

  it("treats #Blocked and blocked as the same label", () => {
    expect(sameLabelName("#Blocked", "blocked")).toBe(true);
    expect(sameLabelName("blocked", "blocker")).toBe(false);
  });
});

describe("new label colours", () => {
  it("picks a colour no other label uses", () => {
    expect(nextLabelColor([])).toBe(LABEL_PALETTE[0]);
    expect(nextLabelColor([LABEL_PALETTE[0].toLowerCase()])).toBe(LABEL_PALETTE[1]);
  });

  it("keeps giving fresh colours after the palette runs out", () => {
    const used = [...LABEL_PALETTE];
    for (let i = 0; i < 20; i++) {
      const c = nextLabelColor(used);
      expect(used.map((u) => u.toUpperCase())).not.toContain(c.toUpperCase());
      expect(c).toMatch(/^#[0-9A-F]{6}$/);
      used.push(c);
    }
  });
});
