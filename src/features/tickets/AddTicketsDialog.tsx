import { useMemo } from "react";
import { DraftDialog } from "@/features/_shared/draft-dialog/DraftDialog";
import { useStatuses } from "@/features/statuses/useStatuses";
import type { TicketType } from "@/lib/types";
import { DraftRow } from "./add-dialog/DraftRow";
import { useDraftRows } from "./add-dialog/useDraftRows";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onCreated: () => void | Promise<void>;
  defaultType?: TicketType;
  initialTitles?: string[];
  /** Lock every draft to defaultType (used for Feedback). */
  lockType?: boolean;
  /** Pre-link every draft to this parent (child ticket creation). */
  defaultParent?: { id: string; title: string; epicId: number | null };
}

export function AddTicketsDialog({ open, onOpenChange, projectId, onCreated, defaultType = "Standard", initialTitles, lockType = false, defaultParent }: Props) {
  const { statuses } = useStatuses();
  const defaultStatusId = useMemo(
    () => statuses.find((s) => s.category === "backlog")?.id ?? statuses[0]?.id ?? null,
    [statuses]
  );

  const { drafts, members, busy, validDrafts, update, remove, addAnother, submit } = useDraftRows({
    open,
    projectId,
    defaultType,
    defaultParent,
    defaultStatusId,
    initialTitles,
    onCreated,
    onClose: () => onOpenChange(false),
  });

  return (
    <DraftDialog
      open={open}
      onOpenChange={onOpenChange}
      title={lockType ? `Add ${defaultType.toLowerCase()} tickets` : "Add tickets"}
      description="Add one or more tickets. Use “Add another ticket” to queue more before saving."
      addLabel="Add another ticket"
      onAdd={addAnother}
      submitLabel={`Create ${validDrafts.length} ticket${validDrafts.length === 1 ? "" : "s"}`}
      submitDisabled={validDrafts.length === 0}
      onSubmit={submit}
      busy={busy}
    >
      {drafts.map((d, idx) => (
        <DraftRow
          key={d.key}
          draft={d}
          idx={idx}
          statuses={statuses}
          members={members}
          projectId={projectId}
          canDelete={drafts.length > 1}
          isLast={idx === drafts.length - 1}
          onChange={(patch) => update(d.key, patch)}
          onRemove={() => remove(d.key)}
          onEnterAtLast={addAnother}
          lockType={lockType}
        />
      ))}
    </DraftDialog>
  );
}
