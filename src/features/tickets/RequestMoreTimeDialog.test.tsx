import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "PMBA", insert: vi.fn(), update: vi.fn(), eq: vi.fn(), error: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  insert: mocks.insert, update: mocks.update,
}) } }));
vi.mock("@/store/currentUser", () => ({ useCurrentUser: () => ({ id: "u1" }) }));
vi.mock("@/features/team/useProjectRole", () => ({
  useProjectRole: () => mocks.role, isPMBA: (role: string) => role === "PMBA",
}));
vi.mock("@/features/timelog/useTicketCapacity", () => ({ bumpCapacityCaches: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: mocks.error, success: vi.fn() } }));

import { RequestMoreTimeDialog } from "./RequestMoreTimeDialog";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = "PMBA";
  mocks.insert.mockResolvedValue({ error: null });
  mocks.eq.mockResolvedValue({ error: null });
  mocks.update.mockReturnValue({ eq: mocks.eq });
});
afterEach(cleanup);

function setup(currentFE = 4) {
  const onSaved = vi.fn();
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><RequestMoreTimeDialog open onOpenChange={vi.fn()} ticketId="t1" projectId="p1" currentFE={currentFE} currentBE={0} actualFE={0} actualBE={0} allowedSlots={["FE"]} onSaved={onSaved} /></QueryClientProvider>);
  fireEvent.change(screen.getByPlaceholderText("Why is more time needed?"), { target: { value: "Revised scope" } });
  return onSaved;
}

function enter(hours: string, minutes: string) {
  fireEvent.change(screen.getByRole("spinbutton", { name: "Hours" }), { target: { value: hours } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "Minutes" }), { target: { value: minutes } });
}

describe("estimate adjustments in hours and minutes", () => {
  it("adds 1 hour 30 minutes as 1.5 hours through the existing save flow", async () => {
    const onSaved = setup();
    enter("1", "30");
    fireEvent.click(screen.getByRole("button", { name: /^Submit$/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ slot: "FE", delta: 1.5, approved: true }));
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ previous_hours: 4, new_hours: 5.5, status: "approved" }));
    expect(mocks.update).toHaveBeenCalledWith({ current_fe_estimate: 5.5 });
  });

  it("reduces by 1 hour 30 minutes without mixing signs", async () => {
    const onSaved = setup();
    enter("1", "30");
    fireEvent.click(screen.getByRole("radio", { name: "Reduce time" }));
    fireEvent.click(screen.getByRole("button", { name: /^Submit$/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ slot: "FE", delta: -1.5, approved: true }));
    expect(mocks.update).toHaveBeenCalledWith({ current_fe_estimate: 2.5 });
  });

  it("accepts minutes alone and preserves pending approval against a zero estimate", async () => {
    mocks.role = "Frontend";
    const onSaved = setup(0);
    enter("", "15");
    fireEvent.click(screen.getByRole("button", { name: "Submit for approval" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ slot: "FE", delta: 0.25, approved: false }));
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ previous_hours: 0, new_hours: 0.25, status: "pending" }));
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([["1.5", "0"], ["0", "60"], ["0", "1.5"], ["-1", "0"]])("rejects invalid whole-hour/minute input %s:%s", (hours, minutes) => {
    setup();
    enter(hours, minutes);
    fireEvent.click(screen.getByRole("button", { name: /^Submit$/ }));
    expect(mocks.error).toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("still prevents reducing the estimate below zero", () => {
    setup(0.25);
    enter("0", "30");
    fireEvent.click(screen.getByRole("radio", { name: "Reduce time" }));
    fireEvent.click(screen.getByRole("button", { name: /^Submit$/ }));
    expect(mocks.error).toHaveBeenCalledWith("New estimate cannot be negative");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});