import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => import("@/test/mocks/supabase"));
import { buildAssignmentDiff, emptySlotMaps, slotColumnFor, type Slot } from "./bulkAssignOps";

describe("bulk assignment coverage", () => {
  it.each<Slot>(["FE", "BE", "OtherStd", "Proj"])("preserves Gino on 1/3 while adding Reg to all in %s", (slot) => {
    const existing = emptySlotMaps();
    existing[slot].set("Gino", new Set(["t1"]));
    const result = buildAssignmentDiff([{
      slot, applicable: new Set(["t1", "t2", "t3"]),
      selected: new Set(["Gino", "Reg"]), preserved: new Set(["Gino"]),
    }], existing);
    expect(result).toEqual({
      inserts: ["t1", "t2", "t3"].map((ticket_id) => ({ ticket_id, user_id: "Reg", slot: slotColumnFor(slot) })),
      deletes: [],
    });
  });

  it("only inserts missing rows when explicitly assigning a partial member to all", () => {
    const existing = emptySlotMaps();
    existing.FE.set("Gino", new Set(["t1"]));
    expect(buildAssignmentDiff([{
      slot: "FE", applicable: new Set(["t1", "t2", "t3"]),
      selected: new Set(["Gino"]), preserved: new Set(),
    }], existing)).toEqual({ inserts: ["t2", "t3"].map((ticket_id) => ({ ticket_id, user_id: "Gino", slot: "FE" })), deletes: [] });
  });

  it("only removes existing rows when explicitly removing a partial member", () => {
    const existing = emptySlotMaps();
    existing.FE.set("Gino", new Set(["t1"]));
    expect(buildAssignmentDiff([{
      slot: "FE", applicable: new Set(["t1", "t2", "t3"]),
      selected: new Set(), preserved: new Set(),
    }], existing)).toEqual({ inserts: [], deletes: [{ slot: "FE", user_id: "Gino", ticket_ids: ["t1"] }] });
  });
});