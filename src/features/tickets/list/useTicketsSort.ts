import { useCallback, useEffect, useMemo, useState } from "react";
import type { TicketRow } from "@/features/tickets/useProjectTickets";
import { ColKey, DISC_ORDER, SORTABLE, SORT_STORAGE_KEY, SortState, loadSort } from "./columns";
import type { Status } from "@/lib/types";
import type { PoolData } from "./poolData";
import { compareByLatestMention, latestMentionAt } from "@/features/mentions/mentionUtils";

/** `mentionSortIds`: people picked in the Mentions filter; the Mentions sort uses their latest mention. */
export function useTicketsSort(statuses: Status[], poolData?: PoolData, mentionSortIds?: string[]) {

  const [sort, setSort] = useState<SortState | null>(() => loadSort());

  useEffect(() => {
    try {
      if (sort) localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(sort));
      else localStorage.removeItem(SORT_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, [sort]);

  const toggleSort = useCallback((key: ColKey) => {
    if (!SORTABLE[key]) return;
    setSort((prev) => {
      // Mentions starts with the newest mention first; every other column starts ascending.
      const first = key === "mentions" ? "desc" : "asc";
      if (!prev || prev.key !== key) return { key, dir: first };
      if (prev.dir === first) return { key, dir: first === "asc" ? "desc" : "asc" };
      return null;
    });
  }, []);

  const statusOrder = useMemo(() => {
    const m = new Map<string, number>();
    statuses.forEach((s, i) => m.set(s.id, i));
    return m;
  }, [statuses]);

  const sortTickets = useCallback(
    (arr: TicketRow[]): TicketRow[] => {
      if (!sort) return arr;
      if (sort.key === "mentions") {
        return [...arr].sort((a, b) =>
          compareByLatestMention(
            latestMentionAt(a.mention_last_at, mentionSortIds),
            latestMentionAt(b.mention_last_at, mentionSortIds),
            sort.dir,
          ),
        );
      }
      const dir = sort.dir === "asc" ? 1 : -1;
      const cmpStr = (a: string, b: string) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
      const valFor = (t: TicketRow): string | number => {
        switch (sort.key) {
          case "id":
            return t.formatted_id ?? "";
          case "title":
            return (t.title ?? "").toLowerCase();
          case "epic":
            return (t.epic_name ?? "").toLowerCase();
          case "version":
            return t.version ?? "";
          case "status":
            return statusOrder.get(t.status_id ?? "") ?? Number.MAX_SAFE_INTEGER;
          case "dev_status": {
            const hasFE = t.assignees.some((a) => a.slot === "FE");
            const hasBE = t.assignees.some((a) => a.slot === "BE");
            const fe = hasFE ? DISC_ORDER[t.fe_status] : 99;
            const be = hasBE ? DISC_ORDER[t.be_status] : 99;
            return fe * 100 + be;
          }
          case "created_at":
            return t.created_at ? Date.parse(t.created_at) : 0;
          case "updated_at":
            return t.updated_at ? Date.parse(t.updated_at) : 0;
          case "fe":
            return Number(t.actual_frontend_hours ?? 0);
          case "be":
            return Number(t.actual_backend_hours ?? 0);
          case "assignees":
            return (t.assignees[0]?.member.name ?? "~").toLowerCase();
          case "fe_pool": {
            const active = poolData?.activeByTicket.get(t.id)?.fe ?? [];
            if (active.length > 0) return Math.min(...active);
            const sid = poolData?.byTicket.get(t.id)?.fe ?? null;
            const n = sid ? poolData?.sprintsById.get(sid)?.sprint_number : undefined;
            return n ?? Number.MAX_SAFE_INTEGER;
          }
          case "be_pool": {
            const active = poolData?.activeByTicket.get(t.id)?.be ?? [];
            if (active.length > 0) return Math.min(...active);
            const sid = poolData?.byTicket.get(t.id)?.be ?? null;
            const n = sid ? poolData?.sprintsById.get(sid)?.sprint_number : undefined;
            return n ?? Number.MAX_SAFE_INTEGER;
          }
        }
      };
      return [...arr].sort((a, b) => {
        const va = valFor(a);
        const vb = valFor(b);
        if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
        return cmpStr(String(va), String(vb)) * dir;
      });
    },
    [sort, statusOrder, poolData, mentionSortIds]
  );


  return { sort, toggleSort, sortTickets };
}
