import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BulkLabelPopover } from "./BulkLabelPopover";
import { LABEL_PALETTE } from "./labelUtils";

const state = vi.hoisted(() => ({
  links: [{ ticket_id: "t1", label_id: "blocked" }],
  select: vi.fn(), in: vi.fn(), upsert: vi.fn(), refresh: vi.fn(), create: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: state.select, upsert: state.upsert,
}) } }));
vi.mock("@/features/tickets/ticketCachePatch", () => ({ refreshTicketRows: state.refresh }));
vi.mock("./useLabels", () => ({ useLabels: () => ({
  labels: [{ id: "blocked", name: "blocked", color: LABEL_PALETTE[0] }, { id: "urgent", name: "urgent", color: LABEL_PALETTE[1] }],
  createLabel: state.create,
}) }));
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><BulkLabelPopover projectId="p1" ticketIds={["t1", "t2", "t3"]} /></QueryClientProvider>);
  return qc;
}

describe("bulk Label save flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.links = [{ ticket_id: "t1", label_id: "blocked" }];
    state.select.mockReturnValue({ in: state.in });
    state.in.mockImplementation(async () => ({ data: state.links, error: null }));
    state.upsert.mockResolvedValue({ error: null });
    state.refresh.mockResolvedValue(undefined);
  });
  afterEach(cleanup);
  it("loads on opening and preserves a partial label when adding another", async () => {
    const qc = setup();
    expect(state.select).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Label" }));
    await waitFor(() => expect(screen.getByRole("option", { name: /#urgent/ })).not.toHaveAttribute("aria-disabled", "true"));
    fireEvent.click(screen.getByRole("option", { name: /#urgent/ }));
    await waitFor(() => expect(state.refresh).toHaveBeenCalledWith(qc, "p1", ["t1", "t2", "t3"]));
    expect(qc.getQueryData(["bulkTicketLabels", "p1", ["t1", "t2", "t3"]])).toEqual([
      { ticket_id: "t1", label_id: "blocked" },
      { ticket_id: "t1", label_id: "urgent" },
      { ticket_id: "t2", label_id: "urgent" },
      { ticket_id: "t3", label_id: "urgent" },
    ]);
    expect(state.upsert).toHaveBeenCalledTimes(1);
  });
  it("explicitly applies a partially used label to all tickets", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Label" }));
    await waitFor(() => expect(screen.getByRole("option", { name: /#blocked/ })).not.toHaveAttribute("aria-disabled", "true"));
    fireEvent.click(screen.getByRole("option", { name: /#blocked/ }));
    await waitFor(() => expect(state.upsert).toHaveBeenCalledWith([
      { ticket_id: "t1", label_id: "blocked" },
      { ticket_id: "t2", label_id: "blocked" },
      { ticket_id: "t3", label_id: "blocked" },
    ], expect.any(Object)));
  });
  it("creates a new label inline and adds only that label to all selected tickets", async () => {
    const qc = setup();
    state.create.mockResolvedValue({ id: "new", name: "review", color: LABEL_PALETTE[2] });
    fireEvent.click(screen.getByRole("button", { name: "Label" }));
    await waitFor(() => expect(screen.getByRole("option", { name: /#urgent/ })).not.toHaveAttribute("aria-disabled", "true"));
    fireEvent.change(screen.getByPlaceholderText("Search or create label…"), { target: { value: "review" } });
    fireEvent.click(screen.getByRole("option", { name: 'Create "#review"' }));
    fireEvent.click(screen.getByRole("button", { name: "Create label" }));
    await waitFor(() => expect(state.refresh).toHaveBeenCalled());
    expect(qc.getQueryData(["bulkTicketLabels", "p1", ["t1", "t2", "t3"]])).toEqual([
      { ticket_id: "t1", label_id: "blocked" },
      { ticket_id: "t1", label_id: "new" },
      { ticket_id: "t2", label_id: "new" },
      { ticket_id: "t3", label_id: "new" },
    ]);
  });
  it("keeps original coverage when saving fails", async () => {
    const qc = setup();
    state.upsert.mockResolvedValue({ error: { message: "Save denied" } });
    fireEvent.click(screen.getByRole("button", { name: "Label" }));
    await waitFor(() => expect(screen.getByRole("option", { name: /#urgent/ })).not.toHaveAttribute("aria-disabled", "true"));
    fireEvent.click(screen.getByRole("option", { name: /#urgent/ }));
    await waitFor(() => expect(state.in).toHaveBeenCalledTimes(2));
    expect(qc.getQueryData(["bulkTicketLabels", "p1", ["t1", "t2", "t3"]])).toEqual([{ ticket_id: "t1", label_id: "blocked" }]);
    expect(state.refresh).not.toHaveBeenCalled();
  });
});