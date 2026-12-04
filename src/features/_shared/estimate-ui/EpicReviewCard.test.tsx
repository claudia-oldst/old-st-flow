import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { EpicReviewCard } from "./EpicReviewCard";
import { DataTable } from "@/features/_shared/table/DataTable";
import { Button } from "@/components/ui/button";

afterEach(cleanup);

describe("EpicReviewCard", () => {
  it("allows opening the tenth review without inner pagination", () => {
    const onOpen = vi.fn();
    render(
      <EpicReviewCard projectAcronym="COU" epicName="Epic A" subtitle="x"
        totals={{ original: 1, current: 2, projected: 3, actual: 4 }}
        chartData={[]} defaultOpen>
        <DataTable columns={[{ key: "ticket", header: "Ticket", width: 200 }]}
          items={Array.from({ length: 10 }, (_, i) => ({ id: `revision-${i + 1}` }))} rowKey={(row) => row.id}
          renderCell={(row) => <Button onClick={() => onOpen(row.id)}>Open {row.id}</Button>} />
      </EpicReviewCard>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open revision-10" }));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith("revision-10");
  });
  it("retains the table's actions after collapsing and reopening", () => {
    const onOpen = vi.fn();
    render(
      <EpicReviewCard projectAcronym="COU" epicName="Epic A" subtitle="x"
        totals={{ original: 0, current: 0, projected: 0, actual: 0 }}
        chartData={[]} defaultOpen analytics="none">
        <Button onClick={onOpen}>Open review</Button>
      </EpicReviewCard>,
    );
    const toggle = screen.getByRole("button", { name: /Epic A/ });
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "Open review" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
