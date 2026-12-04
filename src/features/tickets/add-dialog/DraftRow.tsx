import { DraftCard } from "@/features/_shared/draft-dialog/DraftDialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EpicSelect } from "@/features/epics/EpicSelect";
import { ParentTicketSelect } from "@/features/tickets/ParentTicketSelect";
import { parentTypesFor } from "@/features/tickets/linkRules";
import { cn } from "@/lib/utils";
import type { ProjectMember, TeamMember, TicketType } from "@/lib/types";
import type { Draft } from "./types";
import { AssignPopover } from "./AssignPopover";

export function DraftRow({
  draft,
  idx,
  statuses,
  members,
  projectId,
  canDelete,
  isLast,
  onChange,
  onRemove,
  onEnterAtLast,
  lockType = false,
}: {
  draft: Draft;
  idx: number;
  statuses: { id: string; name: string; color: string; category: string }[];
  members: (ProjectMember & { member: TeamMember })[];
  projectId: string;
  canDelete: boolean;
  isLast: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onRemove: () => void;
  onEnterAtLast: () => void;
  /** Fixed ticket type (Feedback): hides type, parent, status and assignees. */
  lockType?: boolean;
}) {
  const isProj = draft.type === "Proj";
  const titleEmpty = !draft.title.trim();

  const assigneeCount =
    draft.assignees.fe.size + draft.assignees.be.size + draft.assignees.project.size;

  return (
    <DraftCard
      idx={idx}
      title={draft.title}
      onTitleChange={(title) => onChange({ title })}
      titlePlaceholder="Ticket title…"
      dimmed={titleEmpty && idx > 0}
      canDelete={canDelete}
      onRemove={onRemove}
      removeLabel="Remove ticket"
      onTitleEnter={() => {
        if (!isLast || !draft.title.trim()) return false;
        onEnterAtLast();
        return true;
      }}
    >
        {!lockType && <div className="md:col-span-2">
          <Select
            value={draft.type}
            onValueChange={(v) => {
              const nt = v as TicketType;
              if (nt === "Proj") {
                onChange({ type: nt, parentTicketId: null, parentTitle: null });
              } else {
                onChange({ type: nt });
              }
            }}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Standard">Standard</SelectItem>
              <SelectItem value="Bug">Bug</SelectItem>
              <SelectItem value="CR">CR</SelectItem>
              <SelectItem value="Proj">Proj</SelectItem>
            </SelectContent>
          </Select>
        </div>}

        {(
          <div className="md:col-span-3">
            <EpicSelect
              projectId={projectId}
              value={draft.epicId}
              onChange={(id) => onChange(
                id !== draft.epicId && draft.parentTicketId && id !== null
                  ? { epicId: id, parentTicketId: null, parentTitle: null }
                  : { epicId: id },
              )}
              size="sm"
              className={cn(draft.title.trim() && draft.epicId === null && "ring-1 ring-primary/60")}
            />
            {draft.title.trim() && draft.epicId === null && (
              <div className="text-[10px] text-primary mt-1">Epic required</div>
            )}
          </div>
        )}

        {!lockType && draft.type !== "Proj" ? (
          <div className="md:col-span-3">
            <ParentTicketSelect
              projectId={projectId}
              value={draft.parentTicketId}
              types={parentTypesFor(draft.type)}
              epicId={draft.epicId}
              size="sm"
              placeholder="Parent ticket (optional)…"
              onChange={(id, parent) => {
                const titleIsEmptyOrInherited =
                  !draft.title.trim() ||
                  (draft.parentTitle !== null && draft.title.trim() === draft.parentTitle.trim());
                onChange({
                  parentTicketId: id,
                  parentTitle: parent?.title ?? null,
                  title:
                    parent && titleIsEmptyOrInherited
                      ? parent.title
                      : !parent && titleIsEmptyOrInherited
                        ? ""
                        : draft.title,
                  epicId: parent?.epic_id != null ? parent.epic_id : draft.epicId,
                });
              }}
            />
          </div>
        ) : null}

        {!lockType && <div className="md:col-span-3">
          <Select
            value={draft.statusId ?? undefined}
            onValueChange={(v) => onChange({ statusId: v })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {statuses.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>}

        {isProj ? (
          <div className="md:col-span-2">
            <Input
              value={draft.proj}
              onChange={(e) => onChange({ proj: e.target.value })}
              placeholder="Proj hrs"
              type="number"
              step="0.5"
              className="h-8 text-xs"
            />
          </div>
        ) : (
          <>
            <div className="md:col-span-1">
              <Input
                value={draft.fe}
                onChange={(e) => onChange({ fe: e.target.value })}
                placeholder="FE"
                type="number"
                step="0.5"
                className="h-8 text-xs"
              />
            </div>
            <div className="md:col-span-1">
              <Input
                value={draft.be}
                onChange={(e) => onChange({ be: e.target.value })}
                placeholder="BE"
                type="number"
                step="0.5"
                className="h-8 text-xs"
              />
            </div>
          </>
        )}

        <div className="md:col-span-2">
          <Input
            value={draft.version}
            onChange={(e) => onChange({ version: e.target.value })}
            placeholder="Version"
            maxLength={50}
            className="h-8 text-xs"
          />
        </div>

        {!lockType && <div className={cn("md:col-span-2", isProj && "md:col-span-2")}>
          <AssignPopover
            members={members}
            type={draft.type}
            assignees={draft.assignees}
            onChange={(a) => onChange({ assignees: a })}
            count={assigneeCount}
          />
        </div>}
    </DraftCard>
  );
}
