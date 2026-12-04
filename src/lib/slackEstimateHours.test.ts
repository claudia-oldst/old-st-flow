import { describe, expect, it } from "vitest";
import { formatEstimateHours } from "../../supabase/functions/slack-notify/estimateHours";

describe("Slack estimate hours", () => {
  it.each([
    [0.45999999999999996, "0.46"],
    [1.6667, "1.67"],
    [4.529999999999999, "4.53"],
    [0.21, "0.21"],
    [2.53, "2.53"],
  ])("rounds %s to at most two decimal places", (hours, expected) => {
    expect(formatEstimateHours(hours)).toBe(expected);
  });

  it.each([
    [0, "0"],
    [1, "1"],
    [0.5, "0.5"],
    [3.5, "3.5"],
  ])("does not pad %s with trailing zeros", (hours, expected) => {
    expect(formatEstimateHours(hours)).toBe(expected);
  });

  it("accepts numeric values returned as strings", () => {
    expect(formatEstimateHours("1.6667")).toBe("1.67");
  });
});