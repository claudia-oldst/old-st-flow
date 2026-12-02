import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => import("@/test/mocks/supabase"));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
import { BulkAssignDialog } from "./BulkAssignDialog";
import { clearRecordedChains, recordedChains, setSupabaseHandler } from "@/test/mocks/supabase";

const ticketIds = ["t1", "t2", "t3"];
beforeEach(() => { clearRecordedChains(); vi.clearAllMocks(); });
afterEach(cleanup);

it("saves Reg to three tickets, leaves Gino on one, and reads that coverage back", async () => {
  const rows = [{ ticket_id: "t1", user_id: "Gino", slot: "FE" }];
  setSupabaseHandler(({ table, ops }) => {
    if (table === "project_members") return { data: ["Gino", "Reg"].map((name) => ({
      user_id: name, role: "Frontend", member: { id: name, name, active: true },
    })), error: null };
    if (table === "tickets" && ops[0]?.fn === "select") return { data: ticketIds.map((id) => ({ id, ticket_type: "Standard" })), error: null };
    if (table === "ticket_assignees") {
      if (ops[0]?.fn === "insert") rows.push(...ops[0].args[0] as typeof rows);
      return { data: [...rows], error: null };
    }
    return { data: [], error: null };
  });
  const props = { open: true, onOpenChange: vi.fn(), projectId: "p1", ticketIds, onSaved: vi.fn() };
  const view = render(<BulkAssignDialog {...props} />);
  const gino = await screen.findByRole("button", { name: /Gino/ });
  expect(gino).toHaveAttribute("aria-pressed", "mixed");
  expect(screen.getByRole("button", { name: "Save assignments" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /Reg/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save assignments" }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledOnce());
  expect(rows.filter((row) => row.user_id === "Gino")).toEqual([{ ticket_id: "t1", user_id: "Gino", slot: "FE" }]);
  expect(rows.filter((row) => row.user_id === "Reg")).toEqual(ticketIds.map((ticket_id) => ({ ticket_id, user_id: "Reg", slot: "FE" })));
  expect(recordedChains.filter((chain) => chain.table === "ticket_assignees" && chain.ops[0]?.fn === "delete")).toHaveLength(0);
  view.unmount();
  render(<BulkAssignDialog {...props} />);
  expect(await screen.findByRole("button", { name: /Gino/ })).toHaveAttribute("aria-pressed", "mixed");
  expect(screen.getByRole("button", { name: /Reg/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Save assignments" })).toBeDisabled();
});