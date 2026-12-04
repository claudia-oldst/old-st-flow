import { useEffect, useState } from "react";
import type { DataTableColumn } from "@/features/_shared/table/DataTable";

/** Per-tab hidden column keys, remembered in this browser. */
export function useHiddenColumns(storageKey: string) {
  const [hidden, setHidden] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? "[]"); } catch { return []; }
  });
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(hidden)); } catch { /* ignore */ }
  }, [storageKey, hidden]);
  return [hidden, setHidden] as const;
}

export interface ReviewColumn { key: string; label: string; align?: "left" | "right"; locked?: boolean; width?: number; minWidth?: number }

/** Compatibility with portal callers; resolve positions to stable IDs before rendering. */
export const hiddenPositions = (cols: ReviewColumn[], hidden: string[]) =>
  cols.map((c, i) => (!c.locked && hidden.includes(c.key) ? i + 1 : 0)).filter(Boolean);

export const reviewTableColumns = (cols: ReviewColumn[], hidden: number[] = []): DataTableColumn[] =>
  cols.filter((column, i) => column.locked || !hidden.includes(i + 1)).map((column) => ({
    key: column.key, label: column.label, header: column.label, align: column.align,
    width: column.width ?? 120, minWidth: column.minWidth ?? 80,
  }));
