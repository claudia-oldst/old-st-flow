import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TicketHoverPreview } from "./TicketHoverPreview";
import { ticketPreviewEstimates } from "./ticketPreviewEstimates";

const mocks = vi.hoisted(() => ({ select: vi.fn(), readAC: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: (fields: string) => {
    mocks.select(fields);
    const query = {
      eq: () => query,
      abortSignal: () => query,
      single: () => fields === "acceptance_criteria" ? mocks.readAC() : Promise.resolve({ data: { ticket_type: "Standard", epic: null }, error: null }),
      then: (resolve: (data: unknown) => unknown) => Promise.resolve({ count: 0, error: null }).then(resolve),
    };
    return query;
  } }),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const info = { formatted_id: "T-001", title: "Ticket", ticket_type: "Standard", epicName: null, statusName: null, statusColor: null };

describe("shared ticket preview loading", () => {
  it("does not query on initial render; loads AC only on hover and reuses it on reopening", async () => {
    mocks.readAC.mockResolvedValue({ data: { acceptance_criteria: "Saved criteria" }, error: null });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={client}><TicketHoverPreview id="t1" info={info}><button>Ticket</button></TicketHoverPreview></QueryClientProvider>);
    expect(mocks.select).not.toHaveBeenCalled();
    fireEvent.pointerEnter(view.getByRole("button"), { pointerType: "mouse" });
    await waitFor(() => expect(client.getQueryData(["ticketAC", "t1"])).toBe("Saved criteria"));
    expect(mocks.readAC).toHaveBeenCalledTimes(1);
    fireEvent.pointerLeave(view.getByRole("button"), { pointerType: "mouse" });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 150)); });
    fireEvent.pointerEnter(view.getByRole("button"), { pointerType: "mouse" });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 300)); });
    expect(mocks.readAC).toHaveBeenCalledTimes(1);
    view.unmount();
    client.clear();
  });
});

describe("preview estimate rows", () => {
  it("omits the entire estimates section when all values are zero or absent", () => {
    expect(ticketPreviewEstimates({ current_fe_estimate: 0, current_be_estimate: null })).toEqual([]);
  });
  it("omits Project when only FE and BE have estimates", () => {
    expect(ticketPreviewEstimates({ current_fe_estimate: 10.28, current_be_estimate: 0.93, current_project_estimate: 0 })).toEqual([
      { discipline: "FE", estimate: 10.28, logged: 0 }, { discipline: "BE", estimate: 0.93, logged: 0 },
    ]);
  });
  it("retains logged time against a zero estimate", () => {
    expect(ticketPreviewEstimates({ current_be_estimate: 0, actual_backend_hours: 2 })).toEqual([{ discipline: "BE", estimate: 0, logged: 2 }]);
  });
});