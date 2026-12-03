import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Paperclip, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { CommentAttachment } from "./types";
import { commentInputSchema } from "@/lib/schemas/comment";
import { cn } from "@/lib/utils";
import { MentionList } from "./MentionList";
import { useMentionCandidates } from "./useMentionCandidates";
import { useCommentAttachments, filesFromClipboard } from "./useCommentAttachments";
import { AttachmentChips } from "./AttachmentChips";
import { RichMarkdownEditor } from "@/features/_shared/markdown/RichMarkdownEditor";

interface Props {
  ticketId: string;
  projectId?: string;
  initialBody?: string;
  initialAttachments?: CommentAttachment[];
  placeholder?: string;
  compact?: boolean;
  autoFocus?: boolean;
  submitLabel?: string;
  disabled?: boolean;
  disabledReason?: string;
  onSubmit: (body: string, attachments: CommentAttachment[]) => Promise<void> | void;
  onCancel?: () => void;
}

export function CommentComposer({
  ticketId,
  projectId,
  initialBody = "",
  initialAttachments = [],
  placeholder = "Write a comment…",
  compact = false,
  autoFocus = false,
  submitLabel = "Comment",
  disabled = false,
  disabledReason,
  onSubmit,
  onCancel,
}: Props) {
  const [body, setBody] = useState(initialBody);
  const [sending, setSending] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const att = useCommentAttachments(ticketId, initialAttachments);
  const mentionCandidates = useMentionCandidates(projectId);

  const canSend =
    !disabled &&
    !sending &&
    att.uploading === 0 &&
    (body.trim().length > 0 || att.attachments.length > 0);

  const submit = async () => {
    if (!canSend) return;
    const parsed = commentInputSchema.safeParse({
      body: body.trim(),
      attachments: att.attachments,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid comment");
      return;
    }
    setSending(true);
    try {
      await onSubmit(parsed.data.body, att.attachments);
      setBody("");
      att.setAttachments([]);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to send");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      data-comment-composer
      className={cn(
        "relative rounded-lg hairline bg-muted/20 p-2 transition-colors",
        dragOver && "ring-2 ring-primary/40 bg-primary/5",
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (disabled) return;
        if (e.dataTransfer.files?.length) att.handleFiles(e.dataTransfer.files);
      }}
    >
      <RichMarkdownEditor
        value={body}
        onChange={setBody}
        placeholder={disabled ? (disabledReason ?? placeholder) : placeholder}
        disabled={disabled || sending}
        autoFocus={autoFocus}
        compact={compact}
        discussion
        onSubmit={() => void submit()}
        mentionCandidates={mentionCandidates}
        renderMentions={({ items, activeIndex, onPick }) => (
          <MentionList items={items.map((item) => ({ ...item, avatar_color: mentionCandidates.find((person) => person.id === item.id)?.avatar_color ?? "" }))}
            activeIndex={activeIndex} onPick={onPick} />
        )}
        onPasteFiles={(clipboard) => {
          if (disabled || sending) return false;
          const files = filesFromClipboard(clipboard.items);
          if (files.length > 0) {
            att.handleFiles(files);
            return true;
          }
          return false;
        }}
      />

      <AttachmentChips attachments={att.attachments} onRemove={att.remove} />

      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1">
          <input
            ref={fileInput}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) att.handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            disabled={disabled}
            onClick={() => fileInput.current?.click()}
            title="Attach files"
          >
            <Paperclip className="h-4 w-4" />
          </Button>
          {att.uploading > 0 && (
            <span className="text-xs text-dimmer flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" /> Uploading {att.uploading}…
            </span>
          )}
          {disabled && disabledReason && (
            <span className="text-xs text-dimmer">{disabledReason}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="button" size="sm" onClick={submit} disabled={!canSend}>
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
