import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { parseDiscipline } from "./parsers";
import { assignedStatusPatch } from "./importTickets";

describe("CSV dev status", () => {
  it("reads For integration", () => {
    expect(parseDiscipline("For integration")).toBe("for_integration");
    expect(parseDiscipline("for_integration")).toBe("for_integration");
  });
  it("leaves unassigned sides blank", () => {
    expect(assignedStatusPatch({ type: "Standard", fe_status: "done", be_status: "in_progress" }, new Set())).toEqual({});
  });
  it("applies the CSV status only on assigned sides", () => {
    expect(assignedStatusPatch({ type: "Standard", fe_status: "done", be_status: "in_progress" }, new Set(["FE"]))).toEqual({ fe_status: "done" });
  });
});
