import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook as rtlRenderHook, act, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

function renderHook<T>(cb: () => T) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: qc }, children);
  return rtlRenderHook(cb, { wrapper });
}

vi.mock("@/integrations/supabase/client", () => import("@/test/mocks/supabase"));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import {
  setSupabaseHandler,
  resetSupabaseHandler,
  recordedChains,
  clearRecordedChains,
  type ChainContext,
} from "@/test/mocks/supabase";
import { useBulkAssign } from "./useBulkAssign";
import { toast } from "sonner";

const TICKET_IDS = ["t-1", "t-2"];

describe("useBulkAssign", () => {
  beforeEach(() => {
    resetSupabaseHandler();
    clearRecordedChains();
    vi.clearAllMocks();
  });

  function setupHappyPath(existingAssignees: Array<{ ticket_id: string; user_id: string; slot: string }> = []) {
    setSupabaseHandler((ctx: ChainContext) => {
      if (ctx.table === "project_members" && ctx.ops[0]?.fn === "select") {
        return {
          data: [
            { user_id: "u-fe", role: "Frontend", member: { id: "u-fe", name: "Fia" } },
            { user_id: "u-be", role: "Backend", member: { id: "u-be", name: "Ben" } },
          ],
          error: null,
        };
      }
      if (
        ctx.table === "tickets" &&
        ctx.ops.some((o) => o.fn === "select" && String(o.args[0]).includes("ticket_type"))
      ) {
        return {
          data: [
            { id: "t-1", ticket_type: "Standard" },
            { id: "t-2", ticket_type: "Standard" },
          ],
          error: null,
        };
      }
      if (ctx.table === "ticket_assignees" && ctx.ops[0]?.fn === "select") {
        return { data: existingAssignees, error: null };
      }
      return { data: [], error: null };
    });
  }

  it("info-toasts save when no changes pending", async () => {
    setupHappyPath();
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useBulkAssign({ open: true, projectId: "p-1", ticketIds: TICKET_IDS, onSaved, onClose }),
    );
    await waitFor(() => expect(result.current.feEligible.length).toBeGreaterThan(0));

    await act(async () => {
      await result.current.handleSave();
    });

    expect(toast.info).toHaveBeenCalledWith("No changes to save");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("inserts FE assignee rows for each standard ticket when picked", async () => {
    setupHappyPath();
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useBulkAssign({ open: true, projectId: "p-1", ticketIds: TICKET_IDS, onSaved, onClose }),
    );
    await waitFor(() => expect(result.current.feEligible.length).toBe(1));

    act(() => {
      result.current.toggle("FE", "u-fe");
    });

    await act(async () => {
      await result.current.handleSave();
    });

    const insertChain = recordedChains.find(
      (c) => c.table === "ticket_assignees" && c.ops[0]?.fn === "insert",
    );
    expect(insertChain).toBeTruthy();
    const inserted = insertChain?.ops[0].args[0] as Array<{
      ticket_id: string;
      user_id: string;
      slot: string;
    }>;
    expect(inserted).toHaveLength(2);
    expect(inserted.every((r) => r.slot === "FE" && r.user_id === "u-fe")).toBe(true);
    expect(new Set(inserted.map((r) => r.ticket_id))).toEqual(new Set(TICKET_IDS));

    expect(toast.success).toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("pre-selects existing assignees and marks partial coverage", async () => {
    setupHappyPath([{ ticket_id: "t-1", user_id: "u-fe", slot: "FE" }]);
    const { result } = renderHook(() =>
      useBulkAssign({
        open: true,
        projectId: "p-1",
        ticketIds: TICKET_IDS,
        onSaved: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    await waitFor(() => expect(result.current.feUserIds.has("u-fe")).toBe(true));
    expect(result.current.partial.FE.has("u-fe")).toBe(true);
    // Keeping selection as-is preserves the original partial coverage.
    expect(result.current.diff.added).toBe(0);
    expect(result.current.diff.removed).toBe(0);
  });

  it("computes ticket type buckets and removal diff when toggling off", async () => {
    setupHappyPath([
      { ticket_id: "t-1", user_id: "u-be", slot: "BE" },
      { ticket_id: "t-2", user_id: "u-be", slot: "BE" },
    ]);
    const { result } = renderHook(() =>
      useBulkAssign({
        open: true,
        projectId: "p-1",
        ticketIds: TICKET_IDS,
        onSaved: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    await waitFor(() => expect(result.current.beUserIds.has("u-be")).toBe(true));
    expect(result.current.hasStandard).toBe(true);
    expect(result.current.hasProj).toBe(false);
    act(() => {
      result.current.toggle("BE", "u-be");
    });
    expect(result.current.diff.added).toBe(0);
    expect(result.current.diff.removed).toBe(2);
  });

  it("cycles partial assignments through all, none, and original coverage", async () => {
    setupHappyPath([{ ticket_id: "t-1", user_id: "u-fe", slot: "FE" }]);
    const { result } = renderHook(() => useBulkAssign({
      open: true, projectId: "p-1", ticketIds: TICKET_IDS, onSaved: vi.fn(), onClose: vi.fn(),
    }));
    await waitFor(() => expect(result.current.partial.FE.has("u-fe")).toBe(true));
    act(() => result.current.toggle("FE", "u-fe"));
    expect(result.current.diff).toEqual({ added: 1, removed: 0 });
    expect(result.current.partial.FE.has("u-fe")).toBe(false);
    act(() => result.current.toggle("FE", "u-fe"));
    expect(result.current.diff).toEqual({ added: 0, removed: 1 });
    act(() => result.current.toggle("FE", "u-fe"));
    expect(result.current.partial.FE.has("u-fe")).toBe(true);
    expect(result.current.diff).toEqual({ added: 0, removed: 0 });
  });

  it("reverting a new assignment returns to no changes", async () => {
    setupHappyPath();
    const { result } = renderHook(() => useBulkAssign({
      open: true, projectId: "p-1", ticketIds: TICKET_IDS, onSaved: vi.fn(), onClose: vi.fn(),
    }));
    await waitFor(() => expect(result.current.hasStandard).toBe(true));
    act(() => result.current.toggle("FE", "u-fe"));
    expect(result.current.diff).toEqual({ added: 2, removed: 0 });
    act(() => result.current.toggle("FE", "u-fe"));
    expect(result.current.diff).toEqual({ added: 0, removed: 0 });
  });
});
