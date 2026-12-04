import { createContext, Fragment, useContext, type ComponentProps, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useTableColumnResize, type SizedColumn } from "./useTableColumnResize";

export interface DataTableColumn extends SizedColumn {
  header: ReactNode;
  label?: string;
  align?: "left" | "right" | "center";
  headerClassName?: string;
  cellClassName?: string;
  sortDirection?: "asc" | "desc";
  onSort?: () => void;
}

const VisibleColumns = createContext<Set<string> | null>(null);

export function DataTableRow({ className, ...props }: ComponentProps<typeof TableRow>) {
  return <TableRow className={cn("group/row border-border last:border-b-0 hover:bg-table-row-hover transition-colors", className)} {...props} />;
}

export function DataTableCell({ className, columnKey, ...props }: ComponentProps<typeof TableCell> & { columnKey?: string }) {
  const visible = useContext(VisibleColumns);
  if (columnKey && visible && !visible.has(columnKey)) return null;
  return <TableCell className={cn("px-4 py-3 align-middle overflow-hidden", className)} {...props} />;
}

export function DataTableHead({ className, ...props }: ComponentProps<typeof TableHead>) {
  return <TableHead className={cn("h-auto px-4 py-2.5 font-normal text-xs text-dimmer uppercase tracking-wider relative select-none", className)} {...props} />;
}

export function DataTableColumnHead({ column, onResizeStart, width, onResize }: {
  column: DataTableColumn;
  onResizeStart?: (key: string) => (event: React.MouseEvent) => void;
  width?: number;
  onResize?: (key: string, width: number) => void;
}) {
  const SortIcon = column.sortDirection === "asc" ? ArrowUp : column.sortDirection === "desc" ? ArrowDown : ChevronsUpDown;
  return <DataTableHead aria-sort={column.sortDirection ? (column.sortDirection === "asc" ? "ascending" : "descending") : undefined} className={cn(column.align === "right" && "text-right", column.align === "center" && "text-center", column.headerClassName)}>
    {column.onSort ? <Button type="button" variant="ghost" size="sm"
      className={cn("h-auto p-0 rounded-none text-xs text-inherit font-normal uppercase hover:bg-transparent gap-1 max-w-full [&_svg]:size-3", column.align === "right" && "ml-auto", column.sortDirection && "text-foreground")}
      onClick={column.onSort} aria-label={`Sort by ${column.label ?? column.key}${column.sortDirection ? ` (${column.sortDirection})` : ""}`}>
      <span className="truncate">{column.header}</span><SortIcon className={cn("h-3 w-3 shrink-0", !column.sortDirection && "opacity-40")} />
    </Button> : column.header}
    {column.resizable !== false && onResizeStart && <span role="separator" aria-orientation="vertical" aria-label={`Resize ${column.label ?? column.key} column`}
      tabIndex={onResize ? 0 : undefined} aria-valuenow={width} aria-valuemin={column.minWidth ?? 40}
      onMouseDown={onResizeStart(column.key)} onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (!onResize || width === undefined || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault(); onResize(column.key, width + (event.key === "ArrowRight" ? 10 : -10));
      }} className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize group flex items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
      <span className="h-4 w-px bg-border group-hover:bg-accent transition" />
    </span>}
  </DataTableHead>;
}

type Sizing = ReturnType<typeof useTableColumnResize>;

/** One table presentation; callers retain their data, grouping, sorting and mutations. */
export function DataTable<T>({ columns, items, rowKey, renderRow, renderCell, onRowClick, empty, storageKey, sizing, renderHeader }: {
  columns: DataTableColumn[];
  items: T[];
  rowKey: (item: T) => string;
  renderRow?: (item: T) => ReactNode;
  renderCell?: (item: T, columnKey: string) => ReactNode;
  onRowClick?: (item: T) => void;
  empty?: ReactNode;
  storageKey?: string;
  sizing?: Sizing;
  renderHeader?: (sizing: Sizing) => ReactNode;
}) {
  const ownSizing = useTableColumnResize(columns, sizing ? undefined : storageKey);
  const sizes = sizing ?? ownSizing;
  return <Table className="table-fixed text-sm" style={{ width: sizes.totalWidth, minWidth: "100%" }}>
    <colgroup>{columns.map((column) => <col key={column.key} style={{ width: sizes.widthFor(column.key) }} />)}</colgroup>
    {renderHeader ? renderHeader(sizes) : <TableHeader><TableRow className="border-border hover:bg-transparent">
      {columns.map((column) => <DataTableColumnHead key={column.key} column={column} width={sizes.widthFor(column.key)} onResizeStart={sizes.onResizeStart} onResize={sizes.resize} />)}
    </TableRow></TableHeader>}
    <VisibleColumns.Provider value={new Set(columns.map((column) => column.key))}><TableBody>
      {items.length === 0 && empty}
      {items.map((item) => <Fragment key={rowKey(item)}>{renderRow ? renderRow(item) : <DataTableRow onClick={onRowClick ? () => onRowClick(item) : undefined} className={onRowClick ? "cursor-pointer" : undefined}>
        {columns.map((column) => <DataTableCell key={column.key} className={cn(column.align === "right" && "text-right", column.align === "center" && "text-center", column.cellClassName)}>{renderCell?.(item, column.key)}</DataTableCell>)}
      </DataTableRow>}</Fragment>)}
    </TableBody></VisibleColumns.Provider>
  </Table>;
}