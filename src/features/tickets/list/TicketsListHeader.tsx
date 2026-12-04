import { cn } from "@/lib/utils";
import { COLS, ColKey, SORTABLE, SortState } from "./columns";
import type { ExtraColumn } from "./extraColumns";
import { DataTableColumnHead, DataTableHead } from "@/features/_shared/table/DataTable";

export function TicketsListHeader({
  visibleCols,
  selectionEnabled,
  ids,
  selectedIds,
  onToggleSelectAll,
  sort,
  toggleSort,
  onResizeStart,
  trailing = false,
  extra,
  widthFor,
  onResize,
}: {
  visibleCols: ColKey[];
  selectionEnabled: boolean;
  ids: string[];
  selectedIds?: Set<string>;
  onToggleSelectAll?: (ids: string[], select: boolean) => void;
  sort: SortState | null;
  toggleSort: (k: ColKey) => void;
  onResizeStart: (key: ColKey) => (e: React.MouseEvent) => void;
  trailing?: boolean;
  extra?: ExtraColumn[];
  widthFor?: (key: string) => number;
  onResize?: (key: string, width: number) => void;
}) {
  return (
    <thead className="text-left text-xs text-dimmer uppercase tracking-wider">
      <tr className="border-b border-border/40">
        {selectionEnabled && (() => {
          const allChecked = ids.length > 0 && ids.every((id) => selectedIds?.has(id));
          const someChecked = !allChecked && ids.some((id) => selectedIds?.has(id));
          return (
            <DataTableHead
              className="px-4 py-2.5 font-normal cursor-pointer hover:bg-accent/10"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelectAll?.(ids, !allChecked);
              }}
            >
              <input
                type="checkbox"
                aria-label="Select all in group"
                checked={allChecked}
                ref={(el) => {
                  if (el) el.indeterminate = someChecked;
                }}
                onChange={(e) => {
                  e.stopPropagation();
                  onToggleSelectAll?.(ids, e.target.checked);
                }}
                onClick={(e) => e.stopPropagation()}
                className="h-4 w-4 rounded border-border bg-transparent accent-accent cursor-pointer align-middle"
              />
            </DataTableHead>
          );
        })()}
        {visibleCols.map((k) => {
          const c = COLS[k];
          const sortable = SORTABLE[k];
          const active = sort?.key === k;
          return (
            <DataTableColumnHead
              key={k}
              column={{ key: k, header: c.label, label: c.label, width: c.default, minWidth: c.min,
                align: c.align, headerClassName: k === "labels" ? "px-2" : undefined,
                onSort: sortable ? () => toggleSort(k) : undefined,
                sortDirection: active ? sort?.dir : undefined }}
              onResizeStart={() => onResizeStart(k)} width={widthFor?.(k)} onResize={onResize}
            />
          );
        })}
        {extra?.map((c) => (
          <DataTableHead key={c.key} className={cn("px-1 py-2.5 text-center align-bottom", c.headerClassName)}>{c.header}</DataTableHead>
        ))}
        {trailing && <DataTableHead aria-label="Actions" />}
      </tr>
    </thead>
  );
}
