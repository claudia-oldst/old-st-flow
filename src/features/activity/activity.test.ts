import { describe, expect, it } from "vitest";
import type { CommentThreadNode } from "@/features/comments/types";
import { mergeTimeline } from "./mergeTimeline";
import { activityLines, activitySummary } from "./activityText";
import type { ActivityRow } from "./types";

const thread = (id: string, at: string, replyAt?: string): CommentThreadNode => {
  const row = { id, ticket_id: "t", user_id: "u", parent_id: null, body: id, attachments: [], edited_at: null, created_at: at, author: null };
  return { ...row, replies: replyAt ? [{ ...row, id: `${id}-r`, parent_id: id, created_at: replyAt }] : [] };
};
const act = (id: string, at: string, over: Partial<ActivityRow> = {}): ActivityRow => ({
  id, ticket_id: "t", actor_id: "u", kind: "label_added", details: { name: "Backend" }, created_at: at,
  actor: { id: "u", name: "Gino" }, ...over,
});

describe("mergeTimeline", () => {
  it("orders threads by their first message and activity by its own time", () => {
    const out = mergeTimeline(
      [thread("c1", "2026-03-08T10:02:00Z"), thread("c2", "2026-03-08T12:00:00Z")],
      [act("a1", "2026-03-08T09:12:00Z"), act("a2", "2026-03-08T10:40:00Z")],
    );
    expect(out.map((e) => (e.type === "thread" ? e.thread.id : e.activity.id))).toEqual(["a1", "c1", "a2", "c2"]);
  });

  it("a late reply does not move its thread below later activity", () => {
    const out = mergeTimeline(
      [thread("c1", "2026-03-08T10:02:00Z", "2026-03-08T11:20:00Z")],
      [act("a1", "2026-03-08T10:40:00Z"), act("a2", "2026-03-08T11:05:00Z")],
    );
    expect(out.map((e) => (e.type === "thread" ? e.thread.id : e.activity.id))).toEqual(["c1", "a1", "a2"]);
    expect(out[0].type === "thread" && out[0].thread.replies).toHaveLength(1);
  });
});

describe("activity text", () => {
  it("shows a discipline change with the overall status it caused as one entry", () => {
    expect(activityLines({
      kind: "status_changed",
      details: { fe: { from: "todo", to: "in_progress" }, overall: { from: { name: "BACKLOG" }, to: { name: "IN PROGRESS" }, automatic: true } },
    })).toEqual(["changed FE status To-do → In progress", "Overall status BACKLOG → IN PROGRESS"]);
  });

  it("describes a manual overall status change", () => {
    expect(activityLines({
      kind: "status_changed",
      details: { overall: { from: { name: "TO DO" }, to: { name: "IN QA" }, automatic: false } },
    })).toEqual(["changed overall status TO DO → IN QA"]);
  });

  it("describes label changes, feedback conversion and logged children", () => {
    expect(activityLines({ kind: "label_added", details: { name: "Backend" } })).toEqual(["added label Backend"]);
    expect(activityLines({ kind: "label_removed", details: { name: "Backend" } })).toEqual(["removed label Backend"]);
    expect(activityLines({ kind: "feedback_converted", details: { from_id: "FB-14", to_id: "APP-042", to_type: "Bug" } }))
      .toEqual(["converted FB-14 to Bug APP-042"]);
    expect(activityLines({ kind: "child_logged", details: { type: "Bug", formatted_id: "APP-042:01", title: "Button fails" } }))
      .toEqual(["logged bug APP-042:01 — Button fails"]);
  });

  it("names the system when nobody is recorded", () => {
    expect(activitySummary({ kind: "label_added", details: { name: "Backend" }, actor: null })).toBe("System added label Backend");
  });
});
