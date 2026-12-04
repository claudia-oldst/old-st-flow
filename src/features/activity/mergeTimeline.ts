import type { CommentThreadNode } from "@/features/comments/types";
import type { ActivityRow } from "./types";

export type TimelineEntry =
  | { type: "thread"; at: string; thread: CommentThreadNode }
  | { type: "activity"; at: string; activity: ActivityRow };

/**
 * One Discussion feed: a thread sits at the time of its first message (replies
 * stay underneath it and never move it); activity sits between threads at the
 * time it happened.
 */
export function mergeTimeline(threads: CommentThreadNode[], activities: ActivityRow[]): TimelineEntry[] {
  const entries: TimelineEntry[] = [
    ...threads.map((thread) => ({ type: "thread" as const, at: thread.created_at, thread })),
    ...activities.map((activity) => ({ type: "activity" as const, at: activity.created_at, activity })),
  ];
  const time = (iso: string) => new Date(iso).getTime() || 0;
  // Array.prototype.sort is stable, so equal times keep messages before activity.
  return entries.sort((a, b) => time(a.at) - time(b.at));
}
