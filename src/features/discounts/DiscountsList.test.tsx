import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DiscountsList } from "./DiscountsList";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/features/tickets/TicketHoverPreview", () => ({ TicketHoverPreview: ({ children }: any) => children }));

const mocks = vi.hoisted(() => ({ update: vi.fn(), remove: vi.fn() }));
vi.mock("./useEpicDiscounts", () => ({ useEpicDiscounts: () => ({
  discounts: [
    { id: "discount-1", epic_id: 1, discipline: "FE", hours: 2, reason: "Adjustment", ticket_ids: ["t1", "deleted-ticket"], applied_at: "2026-12-04", created_at: "2026-12-04T10:00:00Z" },
    { id: "discount-2", epic_id: 2, discipline: "BE", hours: 4, reason: "Later adjustment", applied_at: "2026-12-03", created_at: "2026-12-03T10:00:00Z" },
  ],
  ...mocks, busy: false,
}) }));
beforeEach(() => { mocks.update.mockResolvedValue(undefined); mocks.update.mockClear(); mocks.remove.mockClear(); });
afterEach(cleanup);

describe("Discounts shared-table actions", () => {
  it("saves only the edited discount's hours and trimmed reason", async () => {
    render(<DiscountsList projectId="p1" epics={[]} canManage />);
    fireEvent.click(screen.getAllByRole("button", { name: "Edit discount" })[0]);
    fireEvent.change(screen.getByLabelText("Discount hours"), { target: { value: "3.5" } });
    fireEvent.change(screen.getByLabelText("Discount reason"), { target: { value: " Revised scope " } });
    fireEvent.click(screen.getByRole("button", { name: "Save discount" }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ id: "discount-1", patch: { hours: 3.5, reason: "Revised scope" } }));
  });
  it("cancels without writing the draft", () => {
    render(<DiscountsList projectId="p1" epics={[]} canManage />);
    fireEvent.click(screen.getAllByRole("button", { name: "Edit discount" })[0]);
    fireEvent.change(screen.getByLabelText("Discount hours"), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel editing" }));
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("keeps mutation controls unavailable without management rights", () => {
    render(<DiscountsList projectId="p1" epics={[]} canManage={false} />);
    expect(screen.queryByRole("button", { name: "Edit discount" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete discount" })).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("sorts hours in both directions without saving anything", () => {
    render(<DiscountsList projectId="p1" epics={[]} canManage={false} />);
    const values = () => Array.from(document.querySelectorAll("tbody tr")).map((row) => row.querySelectorAll("td")[2].textContent);
    fireEvent.click(screen.getByRole("button", { name: "Sort by Hours" }));
    expect(values()).toEqual(["−2h", "−4h"]);
    fireEvent.click(screen.getByRole("button", { name: "Sort by Hours (asc)" }));
    expect(values()).toEqual(["−4h", "−2h"]);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("links a discount's tickets to the ticket and skips ones that no longer exist", () => {
    const tickets = [{ id: "t1", formatted_id: "ABC-12", title: "Login", ticket_type: "Standard", epic_name: null, status_id: null }] as any;
    render(<MemoryRouter><DiscountsList projectId="p1" epics={[]} canManage={false} tickets={tickets} /></MemoryRouter>);
    const cells = Array.from(document.querySelectorAll("tbody tr")).map((row) => row.querySelectorAll("td")[4].textContent);
    expect(cells).toEqual(["ABC-12", "—"]);
    expect(screen.getByRole("link", { name: "ABC-12" }).getAttribute("href")).toBe("/projects/p1?ticket=t1");
  });
});
