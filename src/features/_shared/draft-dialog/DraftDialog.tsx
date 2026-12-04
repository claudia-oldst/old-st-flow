import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface DraftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** "Add another" button, e.g. "Add another ticket"; omitted when a single item is edited. */
  addLabel?: string;
  onAdd?: () => void;
  /** Label of the primary button, e.g. "Create 2 tickets". */
  submitLabel: string;
  submitDisabled: boolean;
  onSubmit: () => void;
  busy: boolean;
  /** One DraftCard per queued item. */
  children: ReactNode;
}

/** The shared "queue several, then create" window used by Add tickets and Create discounts. */
export function DraftDialog({
  open, onOpenChange, title, description, addLabel, onAdd, submitLabel, submitDisabled, onSubmit, busy, children,
}: DraftDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="glass-strong max-w-5xl"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            onSubmit();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <div className="text-xs text-dim mt-1">{description}</div>
        </DialogHeader>

        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">{children}</div>

        <DialogFooter className="flex sm:justify-between sm:flex-row flex-col gap-2">
          {onAdd && (
            <Button variant="ghost" onClick={onAdd} type="button" className="gap-2 sm:mr-auto">
              <Plus className="h-4 w-4" /> {addLabel}
            </Button>
          )}
          <div className="flex gap-2 sm:ml-auto">
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={busy || submitDisabled}>
              {submitLabel}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DraftCardProps {
  idx: number;
  title: string;
  onTitleChange: (title: string) => void;
  titlePlaceholder: string;
  /** Dim a queued card that has no title yet. */
  dimmed?: boolean;
  canDelete: boolean;
  onRemove: () => void;
  removeLabel: string;
  /** Enter in the title line (callers decide whether it queues another card). */
  onTitleEnter?: () => boolean;
  titleMaxLength?: number;
  /** The fields under the title line, laid out on the shared 12-column grid. */
  children: ReactNode;
}

/** One numbered card: title line with a remove button, then the caller's fields. */
export function DraftCard({
  idx, title, onTitleChange, titlePlaceholder, dimmed, canDelete, onRemove, removeLabel, onTitleEnter, titleMaxLength, children,
}: DraftCardProps) {
  return (
    <div className={cn("rounded-xl hairline bg-white/[0.02] p-3 space-y-2", dimmed && "opacity-70")}>
      <div className="flex items-start gap-2">
        <span className="font-mono text-xs text-dimmer pt-2 w-6 shrink-0">{idx + 1}.</span>
        <Input
          autoFocus={idx === 0}
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && onTitleEnter?.()) e.preventDefault();
          }}
          placeholder={titlePlaceholder}
          aria-label={titlePlaceholder}
          maxLength={titleMaxLength}
          className="h-9 text-sm flex-1"
        />
        <Button
          variant="ghost"
          size="icon"
          onClick={onRemove}
          disabled={!canDelete}
          aria-label={removeLabel}
          className="shrink-0"
          type="button"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-12 gap-2 pl-8">{children}</div>
    </div>
  );
}
