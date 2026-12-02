import { beforeEach, describe, expect, it, vi } from "vitest";
import { bulkLabelCoverage, setBulkTicketLabel } from "./bulkLabelsApi";

const db = vi.hoisted(() => ({ upsert: vi.fn(), delete: vi.fn(), in: vi.fn(), eq: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => db } }));

describe("bulk labels preserve other labels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.upsert.mockResolvedValue({ error: null });
    db.delete.mockReturnValue(db);
    db.in.mockReturnValue(db);
    db.eq.mockResolvedValue({ error: null });
  });
  it("distinguishes partial from complete coverage and ignores unrelated tickets", () => {
    expect(bulkLabelCoverage(["t1", "t2", "t3"], [
      { ticket_id: "t1", label_id: "blocked" },
      ...["t1", "t2", "t3"].map((ticket_id) => ({ ticket_id, label_id: "urgent" })),
      { ticket_id: "t4", label_id: "outside" },
    ])).toEqual({ all: ["urgent"], partial: ["blocked"] });
  });
  it("adds only the chosen label to all three tickets without spreading blocked", async () => {
    await setBulkTicketLabel(["t1", "t2", "t3"], "urgent", true);
    expect(db.upsert).toHaveBeenCalledWith([
      { ticket_id: "t1", label_id: "urgent" },
      { ticket_id: "t2", label_id: "urgent" },
      { ticket_id: "t3", label_id: "urgent" },
    ], { onConflict: "ticket_id,label_id", ignoreDuplicates: true });
    expect(db.delete).not.toHaveBeenCalled();
  });
  it("removes only the explicitly chosen label from the selected tickets", async () => {
    await setBulkTicketLabel(["t1", "t2", "t3"], "blocked", false);
    expect(db.in).toHaveBeenCalledWith("ticket_id", ["t1", "t2", "t3"]);
    expect(db.eq).toHaveBeenCalledWith("label_id", "blocked");
    expect(db.upsert).not.toHaveBeenCalled();
  });
  it("does nothing for an empty selection", async () => {
    await setBulkTicketLabel([], "blocked", true);
    expect(db.upsert).not.toHaveBeenCalled();
  });
  it("propagates a failed save", async () => {
    db.upsert.mockResolvedValue({ error: { message: "Save denied" } });
    await expect(setBulkTicketLabel(["t1"], "blocked", true)).rejects.toThrow("Save denied");
  });
});