import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useTableColumnResize } from "./useTableColumnResize";

afterEach(() => { cleanup(); localStorage.clear(); });

describe("shared column sizing", () => {
  const columns = [
    { key: "selection", width: 48, resizable: false },
    { key: "title", width: 100, minWidth: 80 },
    { key: "actions", width: 120, resizable: false },
  ];
  it("includes selection and action columns in the total width", () => {
    const { result } = renderHook(() => useTableColumnResize(columns));
    expect(result.current.totalWidth).toBe(268);
  });
  it("enforces the caller's minimum width", () => {
    const { result } = renderHook(() => useTableColumnResize(columns));
    act(() => result.current.resize("title", 1));
    expect(result.current.widthFor("title")).toBe(80);
  });
  it("does not resize fixed columns", () => {
    const { result } = renderHook(() => useTableColumnResize(columns));
    act(() => result.current.resize("selection", 200));
    expect(result.current.widthFor("selection")).toBe(48);
  });
  it("persists widths without changing another list's namespace", () => {
    localStorage.setItem("tickets", JSON.stringify({ title: 240 }));
    const { result, unmount } = renderHook(() => useTableColumnResize(columns, "discounts"));
    act(() => result.current.resize("title", 300));
    unmount();
    const restored = renderHook(() => useTableColumnResize(columns, "discounts"));
    expect(restored.result.current.widthFor("title")).toBe(300);
    expect(JSON.parse(localStorage.getItem("tickets") ?? "{}").title).toBe(240);
  });
});