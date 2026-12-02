import { activeRows } from "@/lib/activeMembers";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ProjectMember, TeamMember } from "@/lib/types";
import { toast } from "sonner";
import {
  applyAssignmentDiff,
  buildAssignmentDiff,
  emptySlotMaps,
  loadBulkAssignState,
  resetUnassignedDisciplineStatuses,
  type Slot,
  type SlotJob,
  type SlotMaps,
} from "./bulkAssignOps";

export function useBulkAssign({
  open,
  projectId,
  ticketIds,
  onSaved,
  onClose,
}: {
  open: boolean;
  projectId: string;
  ticketIds: string[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const [members, setMembers] = useState<(ProjectMember & { member: TeamMember })[]>([]);
  const [choices, setChoices] = useState<Record<Slot, Map<string, "all" | "none">>>({
    FE: new Map(), BE: new Map(), OtherStd: new Map(), Proj: new Map(),
  });
  const [busy, setBusy] = useState(false);
  const [projTicketIds, setProjTicketIds] = useState<Set<string>>(new Set());
  const [standardTicketIds, setStandardTicketIds] = useState<Set<string>>(new Set());
  // Sprint commitments only apply to non-Proj tickets.
  const hasProjTickets = projTicketIds.size > 0;
  const hasStandardTickets = standardTicketIds.size > 0;
  const listsVisible = true;




  // existing[slot][userId] = Set of ticketIds the user is currently assigned on
  const [existing, setExisting] = useState<SlotMaps>(emptySlotMaps());

  useEffect(() => {
    if (!open) return;
    setChoices({ FE: new Map(), BE: new Map(), OtherStd: new Map(), Proj: new Map() });
    setExisting(emptySlotMaps());
    setProjTicketIds(new Set());
    setStandardTicketIds(new Set());

    supabase
      .from("project_members")
      .select("*, member:team_members(*)")
      .eq("project_id", projectId)
      .then(({ data }) =>
        setMembers(activeRows(data as never) as unknown as (ProjectMember & { member: TeamMember })[]),
      );

    if (!ticketIds.length) {
      setProjTicketIds(new Set());
      setStandardTicketIds(new Set());
      return;
    }

    (async () => {
      const { proj, std, existing: next } = await loadBulkAssignState(ticketIds);
      setProjTicketIds(proj);
      setStandardTicketIds(std);
      setExisting(next);
    })();
  }, [open, projectId, ticketIds]);

  const feEligible = members.filter((m) => m.role === "Frontend" || m.role === "Fullstack");
  const beEligible = members.filter((m) => m.role === "Backend" || m.role === "Fullstack");
  // Proj tickets: anyone on the project. Project-contributor slot: non-dev roles only.
  const otherEligible = members;
  const contributorEligible = members.filter(
    (m) => m.role !== "Frontend" && m.role !== "Backend" && m.role !== "Fullstack",
  );

  const hasProj = hasProjTickets;
  const hasStandard = hasStandardTickets;

  const initialPartial = useMemo(() => {
    const result: Record<Slot, Set<string>> = {
      FE: new Set(), BE: new Set(), OtherStd: new Set(), Proj: new Set(),
    };
    for (const slot of Object.keys(result) as Slot[]) {
      const size = slot === "Proj" ? projTicketIds.size : standardTicketIds.size;
      existing[slot].forEach((tickets, id) => {
        if (tickets.size > 0 && tickets.size < size) result[slot].add(id);
      });
    }
    return result;
  }, [existing, projTicketIds, standardTicketIds]);

  const toggle = (slot: Slot, id: string) => {
    setChoices((current) => {
      const next = new Map(current[slot]);
      const choice = next.get(id);
      if (initialPartial[slot].has(id)) {
        // Partial → all → none → original partial coverage.
        if (choice === "none") next.delete(id);
        else next.set(id, choice === "all" ? "none" : "all");
      } else {
        const originallyAssigned = existing[slot].has(id);
        const assigned = choice ? choice === "all" : originallyAssigned;
        const nextAssigned = !assigned;
        if (nextAssigned === originallyAssigned) next.delete(id);
        else next.set(id, nextAssigned ? "all" : "none");
      }
      return { ...current, [slot]: next };
    });
  };

  const slotJobs = useMemo<SlotJob[]>(() =>
    (["FE", "BE", "OtherStd", "Proj"] as Slot[]).map((slot) => {
      const selected = new Set(existing[slot].keys());
      const preserved = new Set(initialPartial[slot]);
      choices[slot].forEach((choice, id) => {
        preserved.delete(id);
        if (choice === "all") selected.add(id);
        else selected.delete(id);
      });
      return { slot, selected, preserved, applicable: slot === "Proj" ? projTicketIds : standardTicketIds };
    }), [existing, initialPartial, choices, projTicketIds, standardTicketIds]);

  const partial = {
    FE: slotJobs[0].preserved,
    BE: slotJobs[1].preserved,
    OtherStd: slotJobs[2].preserved,
    Proj: slotJobs[3].preserved,
  };

  const diff = useMemo(() => {
    const { inserts, deletes } = buildAssignmentDiff(slotJobs, existing);
    return { added: inserts.length, removed: deletes.reduce((n, d) => n + d.ticket_ids.length, 0) };
  }, [slotJobs, existing]);

  const handleSave = async () => {
    if (ticketIds.length === 0) return;
    if (diff.added === 0 && diff.removed === 0) return toast.info("No changes to save");
    setBusy(true);

    const { inserts, deletes } = buildAssignmentDiff(slotJobs, existing);
    const error = await applyAssignmentDiff(inserts, deletes);
    if (error) {
      toast.error(error);
      setBusy(false);
      return;
    }

    const changedTicketIds = [...new Set([
      ...inserts.map((row) => row.ticket_id),
      ...deletes.flatMap((row) => row.ticket_ids),
    ])];
    await resetUnassignedDisciplineStatuses(
      changedTicketIds,
      new Set(changedTicketIds.filter((id) => standardTicketIds.has(id))),
    );


    setBusy(false);
    toast.success(
      `Updated assignees on ${ticketIds.length} ticket${ticketIds.length === 1 ? "" : "s"}`,
    );
    onSaved();
    onClose();
  };

  return {
    feEligible,
    beEligible,
    otherEligible,
    contributorEligible,
    feUserIds: slotJobs[0].selected,
    beUserIds: slotJobs[1].selected,
    otherUserIds: slotJobs[2].selected,
    projectUserIds: slotJobs[3].selected,
    toggle,
    busy,
    hasProj,
    hasStandard,
    listsVisible,
    partial,
    diff,
    handleSave,
  };
}
