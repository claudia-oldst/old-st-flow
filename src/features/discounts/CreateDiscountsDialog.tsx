import { useEffect, useMemo, useState } from "react";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { DraftCard, DraftDialog } from "@/features/_shared/draft-dialog/DraftDialog";
import { MultiSelectFilter } from "@/features/_shared/filters/MultiSelectFilter";
import { EpicSelect } from "@/features/epics/EpicSelect";
import type { TicketRow } from "@/features/tickets/useProjectTickets";
import { useEpicDiscounts } from "./useEpicDiscounts";
import type { EpicDiscount } from "./applyDiscounts";
import {
  HOURS_FIELDS,
  MAX_REASON_LENGTH,
  draftFromDiscount,
  draftRows,
  editPatch,
  newDiscountDraft,
  withEpic,
  withHours,
  withTickets,
  type DiscountDraft,
} from "./discountDraft";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  projectId: string;
  /** The project's tickets; optional links and their actual hours come from here. */
  tickets?: TicketRow[];
  /** An existing discount line to edit instead of creating new ones. */
  editing?: EpicDiscount | null;
}

const NO_TICKETS: TicketRow[] = [];

export function CreateDiscountsDialog({ open, onOpenChange, projectId, tickets = NO_TICKETS, editing = null }: Props) {
  const { createMany, update, busy } = useEpicDiscounts(projectId);
  const [drafts, setDrafts] = useState<DiscountDraft[]>([newDiscountDraft()]);

  useEffect(() => {
    if (open) setDrafts([editing ? draftFromDiscount(editing) : newDiscountDraft()]);
    // Reset only when the window opens, not when the list refreshes behind it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  const linkable = useMemo(
    () => tickets.filter((t) => t.ticket_type !== "Feedback").sort((a, b) => a.ticket_number - b.ticket_number),
    [tickets],
  );

  const change = (key: string, fn: (d: DiscountDraft) => DiscountDraft) =>
    setDrafts((prev) => prev.map((d) => (d.key === key ? fn(d) : d)));
  const remove = (key: string) =>
    setDrafts((prev) => (prev.length === 1 ? prev : prev.filter((d) => d.key !== key)));
  const addAnother = () => setDrafts((prev) => [...prev, newDiscountDraft()]);

  const rows = useMemo(() => drafts.flatMap(draftRows), [drafts]);

  const patch = editing && drafts[0] ? editPatch(drafts[0], editing) : null;
  const hoursFields = editing ? HOURS_FIELDS.filter((f) => f.discipline === editing.discipline) : HOURS_FIELDS;

  const submit = async () => {
    if (busy) return;
    if (editing) {
      if (!patch) return;
      await update({ id: editing.id, patch });
    } else {
      if (rows.length === 0) return;
      await createMany(rows);
    }
    onOpenChange(false);
  };

  return (
    <DraftDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit discount" : "Create discounts"}
      description={editing
        ? "Change this discount line. The “as of” date decides which reporting period the client sees it in."
        : "Discounts reduce billable hours for an epic and leave estimates and actuals untouched. Each hours field you fill becomes its own discount line. The “as of” date decides which reporting period the client sees it in."}
      addLabel={editing ? undefined : "Add another discount"}
      onAdd={editing ? undefined : addAnother}
      submitLabel={editing ? "Save discount" : `Create ${rows.length} discount${rows.length === 1 ? "" : "s"}`}
      submitDisabled={editing ? !patch : rows.length === 0}
      onSubmit={submit}
      busy={busy}
    >
      {drafts.map((d, idx) => {
        const started = !!d.reason.trim();
        const options = d.epicId === null ? [] : linkable
          .filter((t) => t.epic_id === d.epicId)
          .map((t) => ({ value: t.id, label: `${t.formatted_id} ${t.title}` }));
        const noHours = started && d.epicId !== null && (editing ? !patch : draftRows(d).length === 0);
        return (
          <DraftCard
            key={d.key}
            idx={idx}
            title={d.reason}
            onTitleChange={(reason) => change(d.key, (x) => ({ ...x, reason }))}
            titlePlaceholder="Discount reason…"
            titleMaxLength={MAX_REASON_LENGTH}
            dimmed={!started && idx > 0}
            canDelete={drafts.length > 1}
            onRemove={() => remove(d.key)}
            removeLabel="Remove discount"
          >
            <div className="md:col-span-3">
              <EpicSelect
                projectId={projectId}
                value={d.epicId}
                onChange={(id) => change(d.key, (x) => withEpic(x, id, linkable))}
                size="sm"
                className={cn(started && d.epicId === null && "ring-1 ring-primary/60")}
              />
              {started && d.epicId === null && (
                <div className="text-[10px] text-primary mt-1">Epic required</div>
              )}
            </div>

            <div className="md:col-span-3 [&>button]:w-full [&>button]:justify-between">
              {d.epicId === null ? (
                <Button variant="outline" size="sm" disabled className="gap-2 text-xs h-8 text-dimmer">
                  Tickets: pick an epic first
                </Button>
              ) : (
                <MultiSelectFilter
                  label="Tickets"
                  options={options}
                  // Links to tickets deleted since are left out of the selection.
                  selected={d.ticketIds.filter((id) => options.some((o) => o.value === id))}
                  onChange={(ids) => change(d.key, (x) => withTickets(x, ids, linkable))}
                  searchable
                />
              )}
            </div>

            <div className={cn("col-span-2 md:col-span-4 grid gap-2", editing ? "grid-cols-1" : "grid-cols-3")}>
              {hoursFields.map(({ field, label }) => (
                <div key={field} className="relative">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-wider text-dimmer">
                    {label.replace(" hours", "").replace("Project", "Proj")}
                  </span>
                  <Input
                    value={d[field]}
                    onChange={(e) => change(d.key, (x) => withHours(x, field, e.target.value))}
                    placeholder="0"
                    aria-label={label}
                    title={label}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.25"
                    className="h-8 pl-10 pr-2 text-xs font-mono text-right"
                  />
                </div>
              ))}
            </div>

            <div className="col-span-2 md:col-span-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="As of date"
                    className="h-8 w-full justify-start gap-1.5 px-2 text-xs font-normal overflow-hidden"
                  >
                    <CalendarIcon className="h-3.5 w-3.5" />
                    <span className="text-dimmer">As of</span>
                    {format(d.appliedAt, "d MMM yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="single"
                    selected={d.appliedAt}
                    onSelect={(date) => date && change(d.key, (x) => ({ ...x, appliedAt: date }))}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {noHours && (
              <div className="col-span-2 md:col-span-12 text-[10px] text-primary">
                {editing ? "Enter the hours for this discount" : "Enter hours for FE, BE or Project"}
              </div>
            )}
          </DraftCard>
        );
      })}
    </DraftDialog>
  );
}
