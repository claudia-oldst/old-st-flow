import { useMemo, useState, type ReactNode } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useStatuses } from "@/features/statuses/useStatuses";
import type { TicketRow } from "@/features/tickets/useProjectTickets";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { COLS, ColKey, GroupBy, STORAGE_KEY } from "./list/columns";
import type { ColumnDisplayPrefs } from "./useColumnDisplayPrefs";
import { useTicketsSort } from "./list/useTicketsSort";
import { DataTable, type DataTableColumn } from "@/features/_shared/table/DataTable";
import { useTableColumnResize } from "@/features/_shared/table/useTableColumnResize";
import { Button } from "@/components/ui/button";
import { useTicketsGrouping } from "./list/useTicketsGrouping";
import { TicketsListHeader } from "./list/TicketsListHeader";
import { TicketsGroupHeader } from "./list/TicketsGroupHeader";
import { TicketsListRow } from "./list/TicketsListRow";
import type { PoolData } from "./list/poolData";
import { useEpicGroupDrag } from "./list/useEpicGroupDrag";
import type { ExtraColumn } from "./list/extraColumns";

export type { ExtraColumn } from "./list/extraColumns";

export type { GroupBy } from "./list/columns";
export type { PoolData } from "./list/poolData";

export function TicketsList({
  tickets,
  groupBy,
  onOpen,
  onOpenDiscussion,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  showQuickStart = false,
  currentUserId,
  extraCols,
  poolData,
  columnPrefs,
  canEditEpics = false,
  projectId,
  columns,
  rowAction,
  loadingMore = false,
  extraColumns,
  ticketHoverPreview = false,
  mentionSortIds,
}: {
  /** People picked in the Mentions filter; the Mentions header sorts by their latest mention. */
  mentionSortIds?: string[];
  ticketHoverPreview?: boolean;
  loadingMore?: boolean;
  tickets: TicketRow[];
  groupBy: GroupBy;
  onOpen: (t: TicketRow) => void;
  /** Opens the ticket on its Discussion tab (Mentions cell); falls back to onOpen. */
  onOpenDiscussion?: (t: TicketRow) => void;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string, shiftKey: boolean) => void;
  onToggleSelectAll?: (ids: string[], select: boolean) => void;
  showQuickStart?: boolean;
  currentUserId?: string;
  extraCols?: ColKey[];
  poolData?: PoolData;
  columnPrefs?: ColumnDisplayPrefs;
  canEditEpics?: boolean;
  projectId?: string;
  /** Fixed column set (grouped column is dropped); overrides the default layout. */
  columns?: ColKey[];
  /** Optional trailing cell per row (e.g. a Convert button). */
  rowAction?: (t: TicketRow) => ReactNode;
  /** Extra non-sortable columns appended after the ticket columns (e.g. sprint cells). */
  extraColumns?: ExtraColumn[];
}) {

  const selectionEnabled = !!selectedIds && !!onToggleSelect;
  const { statuses } = useStatuses();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const { sort, toggleSort, sortTickets } = useTicketsSort(statuses, poolData, mentionSortIds);

  const visibleCols: ColKey[] = useMemo(() => {
    if (columns) {
      const base = [...columns, "created_at", "updated_at"].filter(
        (c, i, a) => c !== groupBy && a.indexOf(c) === i,
      ) as ColKey[];
      return columnPrefs
        ? base.filter((c) => c === "title" || columnPrefs[c] !== false)
        : base.filter((c) => !["created_at", "updated_at"].includes(c));
    }
    const out: ColKey[] = ["id", "title", "labels"];
    if (groupBy !== "epic") out.push("epic");
    if (groupBy !== "version") out.push("version");
    if (groupBy !== "status") out.push("status");
    out.push("dev_status", "fe", "be");
    if (extraCols?.includes("fe_pool")) out.push("fe_pool");
    if (extraCols?.includes("be_pool")) out.push("be_pool");
    if (groupBy !== "assignee") out.push("assignees");
    out.push("mentions");
    out.push("created_at", "updated_at");
    extraCols?.forEach((c) => {
      if (!out.includes(c)) out.push(c);
    });
    if (columnPrefs) {
      // `title` is always visible; everything else respects user prefs.
      return out.filter((c) => c === "title" || columnPrefs[c] !== false);
    }
    return out;
  }, [groupBy, extraCols, columnPrefs, columns]);


  const tableColumns: DataTableColumn[] = [
    ...(selectionEnabled ? [{ key: "selection", header: null, width: 48, resizable: false }] : []),
    ...visibleCols.map((key) => ({ key, header: COLS[key].label, width: COLS[key].default, minWidth: COLS[key].min })),
    ...(extraColumns ?? []).map((column) => ({ key: column.key, header: column.header, width: column.width, resizable: false })),
    ...(rowAction ? [{ key: "actions", header: null, width: 120, resizable: false }] : []),
  ];
  const sizing = useTableColumnResize(tableColumns, STORAGE_KEY);

  const drag = useEpicGroupDrag(groupBy === "epic" ? projectId : undefined, canEditEpics);
  const groups = useTicketsGrouping({ tickets, statuses, groupBy, epicOrder: drag.epicOrder });

  if (tickets.length === 0) return null;

  const allCollapsed = groups.length > 0 && groups.every((g) => (collapsed[g.key] ?? true));
  const toggleAll = () =>
    setCollapsed(allCollapsed ? Object.fromEntries(groups.map((g) => [g.key, false])) : {});

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-3">
        {groupBy !== "none" && groups.length > 1 && (
          <div className="flex justify-end -mb-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon"
                  onClick={toggleAll}
                  className="h-7 w-7 text-dimmer hover:bg-surface-2 transition"
                  aria-label={allCollapsed ? "Expand all groups" : "Collapse all groups"}
                >
                  {allCollapsed ? (
                    <ChevronsUpDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronsDownUp className="h-3.5 w-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{allCollapsed ? "Expand all groups" : "Collapse all groups"}</TooltipContent>
            </Tooltip>
          </div>
        )}
        {groups.map((rawGroup) => {
          const g = { ...rawGroup, tickets: sortTickets(rawGroup.tickets) };
          const isCollapsed = groupBy === "none" ? false : (collapsed[g.key] ?? true);
          const ids = g.tickets.map((t) => t.id);
          return (
            <div
              key={g.key}
              className={`glass rounded-2xl overflow-hidden transition ${drag.overKey === g.key ? "ring-1 ring-primary" : ""} ${drag.dragKey === g.key ? "opacity-50" : ""}`}
              {...drag.dropProps(g.key)}
            >
              {groupBy !== "none" && (
                <TicketsGroupHeader
                  label={g.label}
                  count={g.tickets.length}
                  loadingMore={loadingMore}
                  color={g.color}
                  isCollapsed={isCollapsed}
                  onToggle={() =>
                    setCollapsed((c) => ({ ...c, [g.key]: !(c[g.key] ?? true) }))
                  }
                  epicId={
                    canEditEpics && groupBy === "epic" && /^\d+$/.test(g.key)
                      ? Number(g.key)
                      : null
                  }
                  projectId={projectId}
                  dragHandleProps={drag.handleProps(g.key)}
                />
              )}
              {!isCollapsed && (
                <DataTable columns={tableColumns} items={g.tickets} rowKey={(ticket) => ticket.id} sizing={sizing}
                  renderHeader={() => <TicketsListHeader
                      visibleCols={visibleCols}
                      selectionEnabled={selectionEnabled}
                      ids={ids}
                      selectedIds={selectedIds}
                      onToggleSelectAll={onToggleSelectAll}
                      sort={sort}
                      toggleSort={toggleSort}
                      onResizeStart={sizing.onResizeStart}
                      widthFor={sizing.widthFor}
                      onResize={sizing.resize}
                      trailing={!!rowAction}
                      extra={extraColumns}
                    />}
                  renderRow={(t) => (
                        <TicketsListRow
                          key={`${g.key}-${t.id}`}
                          t={t}
                          visibleCols={visibleCols}
                          selectionEnabled={selectionEnabled}
                          selected={selectionEnabled && !!selectedIds?.has(t.id)}
                          onOpen={onOpen}
                          onOpenDiscussion={onOpenDiscussion}
                          onToggleSelect={onToggleSelect}
                          showQuickStart={showQuickStart}
                          currentUserId={currentUserId}
                          statuses={statuses}
                          groupKey={g.key}
                          poolData={poolData}
                          action={rowAction?.(t)}
                          extra={extraColumns}
                          ticketHoverPreview={ticketHoverPreview}
                        />

                      )}
                />
              )}
            </div>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
