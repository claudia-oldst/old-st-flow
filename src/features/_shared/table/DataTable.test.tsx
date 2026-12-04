import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableCell, DataTableRow } from "./DataTable";

afterEach(cleanup);

describe("shared table adapters", () => {
  it("opens each revision separately even when they share a ticket", () => {
    const open = vi.fn();
    render(<DataTable columns={[{ key: "revision", header: "Revision", width: 200 }]}
      items={[{ id: "first", ticketId: "t1" }, { id: "second", ticketId: "t1" }]}
      rowKey={(row) => row.id} renderCell={(row) => <Button onClick={() => open(row.id, row.ticketId)}>Open {row.id}</Button>} />);
    fireEvent.click(screen.getByRole("button", { name: "Open second" }));
    expect(open).toHaveBeenCalledExactlyOnceWith("second", "t1");
  });
  it("keeps hidden-column actions unavailable and visible-column actions attached to their key", () => {
    const hidden = vi.fn();
    const visible = vi.fn();
    render(<DataTable columns={[{ key: "visible", header: "Visible", width: 200 }]} items={[{ id: "r1" }]} rowKey={(row) => row.id}
      renderRow={() => <DataTableRow>
        <DataTableCell columnKey="hidden"><Button onClick={hidden}>Hidden action</Button></DataTableCell>
        <DataTableCell columnKey="visible"><Button onClick={visible}>Visible action</Button></DataTableCell>
      </DataTableRow>} />);
    expect(screen.queryByRole("button", { name: "Hidden action" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Visible action" }));
    expect(visible).toHaveBeenCalledOnce();
    expect(hidden).not.toHaveBeenCalled();
  });
  it("delegates header sorting to the feature's callback", () => {
    const sort = vi.fn();
    render(<DataTable columns={[{ key: "hours", header: "Hours", label: "Hours", width: 120, onSort: sort }]}
      items={[{ id: "r1" }]} rowKey={(row) => row.id} renderCell={() => 2} />);
    fireEvent.click(screen.getByRole("button", { name: "Sort by Hours" }));
    expect(sort).toHaveBeenCalledOnce();
  });
});