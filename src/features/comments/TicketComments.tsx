import { useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/store/currentUser";
import { MessageSquare } from "lucide-react";
import type { Json } from "@/integrations/supabase/types";
import { useTicketComments } from "./useTicketComments";
import { CommentComposer } from "./CommentComposer";
import { CommentThread } from "./CommentThread";
import { useTicketActivity } from "@/features/activity/useTicketActivity";
import { mergeTimeline } from "@/features/activity/mergeTimeline";
import { ActivityItem } from "@/features/activity/ActivityItem";

interface Props {
  ticketId: string;
  projectId: string;
}

export function TicketComments({ ticketId, projectId }: Props) {
  const user = useCurrentUser((s) => s.user);
  const { threads, count, loading, reload } = useTicketComments(ticketId);
  const { activities } = useTicketActivity(ticketId);
  const timeline = useMemo(() => mergeTimeline(threads, activities), [threads, activities]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastSigRef = useRef<string>("");

  useEffect(() => {
    const sig = timeline
      .flatMap((e) => (e.type === "thread" ? [e.thread.id, ...e.thread.replies.map((r) => r.id)] : [e.activity.id]))
      .join(",");
    if (sig !== lastSigRef.current) {
      lastSigRef.current = sig;
      // jump to latest on new message (own or received)
      requestAnimationFrame(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      });
    }
  }, [timeline]);

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full">
      <div className="sticky top-0 z-10 flex items-center gap-2 pb-2 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70 border-b border-white/10">
        <MessageSquare className="h-4 w-4 text-dimmer" />
        <h3 className="text-sm font-semibold font-display">Discussion</h3>
        <span className="text-xs text-dimmer">{count}</span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto py-3 flex flex-col">
        {loading ? (
          <div className="text-xs text-dimmer py-4 text-center m-auto">Loading…</div>
        ) : timeline.length === 0 ? (
          <div className="text-xs text-dimmer py-6 text-center m-auto">Start the conversation</div>
        ) : (
          <div className="space-y-3 mt-auto">
            {timeline.map((e) =>
              e.type === "thread" ? (
                <CommentThread key={e.thread.id} thread={e.thread} projectId={projectId} ticketId={ticketId} onChanged={reload} />
              ) : (
                <ActivityItem key={e.activity.id} activity={e.activity} />
              ),
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-white/10 bg-background/95">
        <CommentComposer
          ticketId={ticketId}
          projectId={projectId}
          placeholder={user ? "Write a comment…" : "Select a user in the top bar to comment"}
          disabled={!user}
          disabledReason={!user ? "Select a user to comment" : undefined}
          onSubmit={async (body, attachments) => {
            if (!user) return;
            const { error } = await supabase.from("ticket_comments").insert({
              ticket_id: ticketId,
              user_id: user.id,
              parent_id: null,
              body,
              attachments: attachments as unknown as Json,
            });
            if (error) throw error;
            reload();
          }}
        />
      </div>
    </div>
  );
}
