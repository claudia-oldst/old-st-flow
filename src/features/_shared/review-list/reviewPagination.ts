import { PAGE_SIZES } from "@/lib/pagination";
import type { ReviewGroupBy } from "./reviewList";

/** Grouped lists show the full group; only flat lists page their rows. */
export function paginateReviewRows<T>(items: T[], groupBy: ReviewGroupBy, page: number) {
  const pageSize = PAGE_SIZES.ticketsList;
  const safePage = Math.min(Math.max(1, Math.floor(page)), Math.max(1, Math.ceil(items.length / pageSize)));
  const start = groupBy === "none" ? (safePage - 1) * pageSize : 0;
  return { items: groupBy === "none" ? items.slice(start, start + pageSize) : items, page: safePage, pageSize, start, total: items.length };
}