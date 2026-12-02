import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TicketRow } from "../useProjectTickets";

vi.mock("@/features/team/useProjectRole", () => ({ useProjectRole: () => null }));
vi.mock("@/features/github/GithubIssueBadge", () => ({ GithubIssueBadge: () => null }));
vi.mock("@/features/timelog/LogTimeWithCapacityCheck", () => ({ LogTimeWithCapacityCheck: () => null }));
vi.mock("@/features/labels/TicketLabelsCell", () => ({ TicketLabelsCell: () => null }));
vi.mock("../TicketHoverPreview", () => ({ TicketHoverPreview: () => null }));

import { TicketsListRow } from "./TicketsListRow";
import { TicketsListHeader } from "./TicketsListHeader";

afterEach(cleanup);

describe("ticket selection click area", () => {
  const ticket = { id: "t1", formatted_id: "ABC-001", project_id: "p1", ticket_type: "Standard" } as TicketRow;

  function renderRow() {
    const onOpen = vi.fn();
    const onToggleSelect = vi.fn();
    render(<table><tbody><TicketsListRow t={ticket} visibleCols={["id"]} selectionEnabled selected={false} onOpen={onOpen} onToggleSelect={onToggleSelect} showQuickStart={false} statuses={[]} groupKey="all" /></tbody></table>);
    return { onOpen, onToggleSelect };
  }

  it("selects from the surrounding cell without opening details", () => {
    const { onOpen, onToggleSelect } = renderRow();
    const cell = screen.getByRole("checkbox").closest("td");
    if (!cell) throw new Error("Missing selection cell");
    fireEvent.click(cell);
    expect(onToggleSelect).toHaveBeenCalledExactlyOnceWith("t1", false);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("preserves shift selection in the surrounding cell", () => {
    const { onOpen, onToggleSelect } = renderRow();
    const cell = screen.getByRole("checkbox").closest("td");
    if (!cell) throw new Error("Missing selection cell");
    fireEvent.click(cell, { shiftKey: true });
    expect(onToggleSelect).toHaveBeenCalledExactlyOnceWith("t1", true);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("toggles only once when clicking the checkbox itself", () => {
    const { onOpen, onToggleSelect } = renderRow();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onToggleSelect).toHaveBeenCalledExactlyOnceWith("t1", false);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("still opens details outside the selection cell", () => {
    const { onOpen, onToggleSelect } = renderRow();
    fireEvent.click(screen.getByText("ABC-001"));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(ticket);
    expect(onToggleSelect).not.toHaveBeenCalled();
  });

  it.each([false, true])("toggles select-all from its cell when fully selected = %s", (selected) => {
    const onToggleSelectAll = vi.fn();
    render(<table><TicketsListHeader visibleCols={[]} selectionEnabled ids={["t1", "t2"]} selectedIds={new Set(selected ? ["t1", "t2"] : [])} onToggleSelectAll={onToggleSelectAll} sort={null} toggleSort={vi.fn()} onResizeStart={() => vi.fn()} /></table>);
    const cell = screen.getByRole("checkbox").closest("th");
    if (!cell) throw new Error("Missing select-all cell");
    fireEvent.click(cell);
    expect(onToggleSelectAll).toHaveBeenCalledExactlyOnceWith(["t1", "t2"], !selected);
  });
});