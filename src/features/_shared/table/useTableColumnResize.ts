import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";

export interface SizedColumn {
  key: string;
  width: number;
  minWidth?: number;
  resizable?: boolean;
}

function readWidths(key?: string): Record<string, number> {
  if (!key) return {};
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, width]) => typeof width === "number" && Number.isFinite(width) && width > 0));
  } catch { return {}; }
}

/** Presentation-only resizing: columns and persistence namespaces belong to each caller. */
export function useTableColumnResize(columns: SizedColumn[], storageKey?: string) {
  const [widths, setWidths] = useState<Record<string, number>>(() => readWidths(storageKey));
  const cleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanupRef.current?.(), []);
  useEffect(() => {
    if (!storageKey) return;
    try { localStorage.setItem(storageKey, JSON.stringify(widths)); } catch { /* browser storage can be disabled */ }
  }, [storageKey, widths]);

  const widthFor = (key: string) => {
    const col = columns.find((c) => c.key === key);
    if (!col) return 0;
    return col.resizable === false ? col.width : Math.max(col.minWidth ?? 40, widths[key] ?? col.width);
  };
  const resize = useCallback((key: string, width: number) => {
    const col = columns.find((c) => c.key === key);
    if (!col || col.resizable === false) return;
    setWidths((previous) => ({ ...previous, [key]: Math.max(col.minWidth ?? 40, width) }));
  }, [columns]);
  const onResizeStart = (key: string) => (event: ReactMouseEvent) => {
    const col = columns.find((c) => c.key === key);
    if (!col || col.resizable === false) return;
    event.preventDefault();
    event.stopPropagation();
    cleanupRef.current?.();
    const startX = event.clientX;
    const startWidth = widthFor(key);
    const previousCursor = document.body.style.cursor;
    const previousSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const move = (next: MouseEvent) => resize(key, startWidth + next.clientX - startX);
    const cleanup = () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousSelect;
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", cleanup);
      cleanupRef.current = null;
    };
    cleanupRef.current = cleanup;
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", cleanup);
  };
  return { widths, widthFor, onResizeStart, resize, totalWidth: columns.reduce((sum, col) => sum + widthFor(col.key), 0) };
}