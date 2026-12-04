import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useGroupCollapse } from "./useGroupCollapse";
import { EpicReviewCard } from "@/features/_shared/estimate-ui/EpicReviewCard";

afterEach(cleanup);
const totals = { original: 1, current: 2, projected: 3, actual: 4 };

describe("shared grouping", () => {
  it("starts every group collapsed and expands or collapses them all at once", () => {
    const { result } = renderHook(() => useGroupCollapse(["a", "b"]));
    expect(result.current.isCollapsed("a")).toBe(true);
    expect(result.current.allCollapsed).toBe(true);
    act(() => result.current.toggle("a"));
    expect(result.current.isCollapsed("a")).toBe(false);
    expect(result.current.allCollapsed).toBe(false);
    act(() => result.current.toggleAll());
    expect(result.current.allCollapsed).toBe(true);
    act(() => result.current.toggleAll());
    expect(["a", "b"].map(result.current.isCollapsed)).toEqual([false, false]);
  });

  function Card({ flat = false }: { flat?: boolean }) {
    const c = useGroupCollapse(["e:1"]);
    return (
      <EpicReviewCard epicName="Epic A" subtitle="2 tickets" totals={totals} chartData={[]} analytics="toggle" count={7}
        group={{ collapsed: c.isCollapsed("e:1"), onToggle: () => c.toggle("e:1"), flat }}>
        <div>rows</div>
      </EpicReviewCard>
    );
  }

  it("review groups hide rows until expanded and keep the graph toggle", () => {
    render(<Card />);
    expect(screen.queryByText("rows")).toBeNull();
    expect(screen.getByText("7")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show analytics" }));
    expect(screen.getByText("Original")).toBeTruthy();
    expect(screen.queryByText("rows")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand group Epic A" }));
    expect(screen.getByText("rows")).toBeTruthy();
  });

  it("an ungrouped review list shows rows with no group header", () => {
    render(<Card flat />);
    expect(screen.getByText("rows")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /group Epic A/ })).toBeNull();
  });
});
