import { useQueryClient } from "@tanstack/react-query";
import { bumpCapacityCaches } from "@/features/timelog/useTicketCapacity";
import { useEffect, useId, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { hoursMinutesToDecimal } from "@/features/timelog/utils";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/store/currentUser";
import { useProjectRole, isPMBA } from "@/features/team/useProjectRole";
import { formatHours } from "@/lib/utils";
import { toast } from "sonner";

export type AdjustSlot = "FE" | "BE" | "Proj";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  ticketId: string;
  projectId: string;
  currentFE: number;
  currentBE: number;
  actualFE: number;
  actualBE: number;
  /** Optional Proj discipline values, required when allowedSlots includes "Proj". */
  currentProj?: number;
  actualProj?: number;
  /** Disciplines the user is allowed to request changes for. */
  allowedSlots: AdjustSlot[];
  defaultSlot?: AdjustSlot;
  /** Optional contextual blurb shown at the top (e.g. "Used X of Yh — add more to log"). */
  helperText?: string;
  onSaved: (info: { slot: AdjustSlot; delta: number; approved: boolean }) => void;
}

export function RequestMoreTimeDialog({
  open,
  onOpenChange,
  ticketId,
  projectId,
  currentFE,
  currentBE,
  actualFE,
  actualBE,
  currentProj = 0,
  actualProj = 0,
  allowedSlots,
  defaultSlot,
  helperText,
  onSaved,
}: Props) {
  const user = useCurrentUser((s) => s.user);
  const role = useProjectRole(projectId);
  const canAutoApprove = isPMBA(role);
  const [slot, setSlot] = useState<AdjustSlot>(
    defaultSlot ?? allowedSlots[0] ?? "FE"
  );
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [direction, setDirection] = useState<"add" | "reduce">("add");
  const inputId = useId();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    setSlot(defaultSlot ?? allowedSlots[0] ?? "FE");
    setHours("");
    setMinutes("");
    setDirection("add");
    setReason("");
  }, [open, defaultSlot, allowedSlots]);

  const hoursValue = Number(hours);
  const minutesValue = Number(minutes);
  const validAdjustment = Number.isInteger(hoursValue) && hoursValue >= 0
    && Number.isInteger(minutesValue) && minutesValue >= 0 && minutesValue <= 59;
  const additional = validAdjustment
    ? hoursMinutesToDecimal(hours, minutes) * (direction === "reduce" ? -1 : 1)
    : 0;
  const previous =
    slot === "FE" ? currentFE : slot === "BE" ? currentBE : currentProj;
  const used =
    slot === "FE" ? actualFE : slot === "BE" ? actualBE : actualProj;
  const next = previous + additional;

  const submit = async () => {
    if (!user) return toast.error("Sign in first");
    if (!validAdjustment) return toast.error("Enter whole hours and minutes between 0 and 59");
    if (additional === 0) return toast.error("Enter a non-zero adjustment");
    if (next < 0) return toast.error("New estimate cannot be negative");
    if (!reason.trim()) return toast.error("Reason is required");
    setBusy(true);

    const dbDiscipline = slot === "Proj" ? "Project" : slot;
    const { error: logErr } = await supabase
      .from("ticket_estimate_changes")
      .insert({
        ticket_id: ticketId,
        user_id: user.id,
        discipline: dbDiscipline,
        previous_hours: previous,
        new_hours: next,
        reason: reason.trim(),
        status: canAutoApprove ? "approved" : "pending",
        ...(canAutoApprove
          ? { decided_by: user.id, decided_at: new Date().toISOString() }
          : {}),
      });
    if (logErr) {
      setBusy(false);
      return toast.error(logErr.message);
    }

    if (canAutoApprove) {
      const patch =
        slot === "FE"
          ? { current_fe_estimate: next }
          : slot === "BE"
          ? { current_be_estimate: next }
          : { current_project_estimate: next };
      const { error: tErr } = await supabase
        .from("tickets")
        .update(patch)
        .eq("id", ticketId);
      setBusy(false);
      if (tErr) return toast.error(tErr.message);
      toast.success(`Estimate updated: ${formatHours(previous)} → ${formatHours(next)}`);
    } else {
      setBusy(false);
      toast.success("Estimate revision submitted for PMBA approval");
    }
    // Reflect the new time immediately in any open capacity views so the
    // caller can log straight away without waiting for a reload.
    bumpCapacityCaches(queryClient, ticketId, slot, additional);
    onOpenChange(false);
    onSaved({ slot, delta: additional, approved: canAutoApprove });
  };

  const slotLabel = (s: AdjustSlot) =>
    s === "FE" ? "Frontend" : s === "BE" ? "Backend" : "Project";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong max-w-md">
        <DialogHeader>
          <DialogTitle>{canAutoApprove ? "Adjust estimate" : "Request estimate change"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {helperText && (
            <div className="text-xs text-primary px-3 py-2 rounded-lg bg-primary/10 hairline">
              {helperText}
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Discipline</Label>
            <Select
              value={slot}
              onValueChange={(v) => setSlot(v as AdjustSlot)}
              disabled={allowedSlots.length === 1}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {allowedSlots.map((s) => (
                  <SelectItem key={s} value={s}>
                    {slotLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs">Adjustment</span>
              <ToggleGroup
                type="single"
                value={direction}
                onValueChange={(value) => {
                  if (value === "add" || value === "reduce") setDirection(value);
                }}
                variant="outline"
                size="sm"
                aria-label="Adjustment direction"
              >
                <ToggleGroupItem value="add" aria-label="Add time" className="gap-1">
                  <Plus className="h-3.5 w-3.5" /> Add
                </ToggleGroupItem>
                <ToggleGroupItem value="reduce" aria-label="Reduce time" className="gap-1">
                  <Minus className="h-3.5 w-3.5" /> Reduce
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor={`${inputId}-hours`} className="text-xs">Hours</Label>
                <Input
                  id={`${inputId}-hours`}
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${inputId}-minutes`} className="text-xs">Minutes</Label>
                <Input
                  id={`${inputId}-minutes`}
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="59"
                  step="1"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-dim">
              <span>
                {formatHours(previous)} →{" "}
                <span className={canAutoApprove ? "text-foreground font-mono" : "text-dim font-mono italic"}>
                  {formatHours(next)}{canAutoApprove ? "" : " (pending)"}
                </span>
              </span>
              <span className="text-dimmer">
                Used so far:{" "}
                <span className="text-foreground font-mono">{formatHours(used)}</span>
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Reason</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is more time needed?"
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            {canAutoApprove ? "Submit" : "Submit for approval"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
