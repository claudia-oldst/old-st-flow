import { activeRows, isActiveMember } from "@/lib/activeMembers";
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { hasPmbaRights, type ProjectMember, type TeamMember } from "@/lib/types";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { SlotPicker } from "./assign/SlotPicker";
import { MemberSearchInput } from "./assign/MemberSearchInput";
import { GithubRepoPrompt } from "@/features/github/GithubRepoPrompt";
import { useProjectRole } from "@/features/team/useProjectRole";
import { useRoadmapMutations } from "@/features/sprints/roadmap/useRoadmapMutations";
import { useClosedSprintConfirm } from "@/features/sprints/roadmap/useClosedSprintConfirm";
import { isEmptyPlan } from "@/features/sprints/roadmap/cellRules";
import { SprintPlanPicker } from "./assign/SprintPlanPicker";
import { useAssignSprintPlans } from "./assign/useAssignSprintPlans";

type Slot = "FE" | "BE" | "Project";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  projectId: string;
  /** Type of the ticket — drives which slot pickers are shown. */
  ticketType?: "Standard" | "Bug" | "CR" | "Proj" | "Feedback";
  current: Array<{ user_id: string; slot: Slot }>;
  onSaved: () => void;
  /** Working-sprint load per person and slot, shown on chips (Roadmap). */
  loadFor?: (userId: string, slot: "FE" | "BE", selected: boolean) => { label: string; over: boolean } | null;
}

export function AssignDialog({ open, onOpenChange, ticketId, projectId, ticketType = "Standard", current, onSaved, loadFor }: Props) {
  const isProj = ticketType === "Proj";
  const [members, setMembers] = useState<(ProjectMember & { member: TeamMember })[]>([]);
  const [feUserIds, setFeUserIds] = useState<Set<string>>(new Set());
  const [beUserIds, setBeUserIds] = useState<Set<string>>(new Set());
  const [projectUserIds, setProjectUserIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [repoPromptOpen, setRepoPromptOpen] = useState(false);
  const [projectRepoUrl, setProjectRepoUrl] = useState<string | null>(null);
  const role = useProjectRole(projectId);
  const canPlanSprints = !isProj && hasPmbaRights(role);
  const sprintPlans = useAssignSprintPlans({ open, ticketId, projectId, enabled: canPlanSprints });
  const { apply: applySprintPlans } = useRoadmapMutations(projectId);
  const closedSprint = useClosedSprintConfirm();
  const chosen = true;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setFeUserIds(new Set(current.filter((c) => c.slot === "FE").map((c) => c.user_id)));
    setBeUserIds(new Set(current.filter((c) => c.slot === "BE").map((c) => c.user_id)));
    setProjectUserIds(new Set(current.filter((c) => c.slot === "Project").map((c) => c.user_id)));
    supabase
      .from("project_members")
      .select("*, member:team_members(*)")
      .eq("project_id", projectId)
      .then(({ data }) => setMembers((activeRows(data as never) as unknown) as (ProjectMember & { member: TeamMember })[]));
    supabase
      .from("projects")
      .select("github_repo_url")
      .eq("id", projectId)
      .maybeSingle()
      .then(({ data }) => setProjectRepoUrl((data as { github_repo_url: string | null } | null)?.github_repo_url ?? null));
  }, [open, projectId, current]);

  const feEligible = members.filter((m) => m.role === "Frontend" || m.role === "Fullstack");
  const beEligible = members.filter((m) => m.role === "Backend" || m.role === "Fullstack");
  // Proj tickets: any project member. Project contributors slot: non-dev roles only.
  const projectEligible = members;
  const contributorEligible = members.filter(
    (m) => m.role !== "Frontend" && m.role !== "Backend" && m.role !== "Fullstack",
  );

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  };

  const performSave = async () => {
    setBusy(true);
    if (sprintPlans.canApply) {
      for (const sprint of sprintPlans.closedSprints) {
        if (!(await closedSprint.ask(sprint))) {
          setBusy(false);
          return;
        }
      }
    }
    // Save a minimal diff — untouched rows must stay in place so existing
    // assignees don't get re-notified (the Slack trigger fires on insert).
    const desired: { user_id: string; slot: Slot }[] = [];
    if (isProj) {
      projectUserIds.forEach((uid) => desired.push({ user_id: uid, slot: "Project" }));
    } else {
      feUserIds.forEach((uid) => desired.push({ user_id: uid, slot: "FE" }));
      beUserIds.forEach((uid) => desired.push({ user_id: uid, slot: "BE" }));
      projectUserIds.forEach((uid) => desired.push({ user_id: uid, slot: "Project" }));
    }
    const key = (r: { user_id: string; slot: Slot }) => `${r.slot}:${r.user_id}`;
    const currentKeys = new Set(current.map(key));
    const desiredKeys = new Set(desired.map(key));

    const toRemove = current.filter((c) => !desiredKeys.has(key(c)));
    const toAdd = desired.filter((d) => !currentKeys.has(key(d)));

    for (const r of toRemove) {
      const { error } = await supabase
        .from("ticket_assignees")
        .delete()
        .eq("ticket_id", ticketId)
        .eq("user_id", r.user_id)
        .eq("slot", r.slot);
      if (error) {
        toast.error(error.message);
        setBusy(false);
        return;
      }
    }
    if (toAdd.length) {
      const { error } = await supabase
        .from("ticket_assignees")
        .insert(toAdd.map((r) => ({ ticket_id: ticketId, user_id: r.user_id, slot: r.slot })));
      if (error) {
        toast.error(error.message);
        setBusy(false);
        return;
      }
    }


    if (!isProj) {
      // If a slot lost its last assignee in this save, reset that slot's status to "todo"
      // so an unassigned slot can't keep influencing the auto-derived project status.
      const hadFE = current.some((c) => c.slot === "FE");
      const hadBE = current.some((c) => c.slot === "BE");
      const patch: { fe_status?: "todo"; be_status?: "todo" } = {};
      if (hadFE && feUserIds.size === 0) patch.fe_status = "todo";
      if (hadBE && beUserIds.size === 0) patch.be_status = "todo";
      if (Object.keys(patch).length) {
        await supabase.from("tickets").update(patch).eq("id", ticketId);
      }
    }

    if (sprintPlans.canApply) {
      const changed = sprintPlans.plans.filter((p) => !isEmptyPlan(p.plan));
      if (changed.length) {
        const saved = await applySprintPlans(
          changed,
          `${changed.map((p) => p.discipline).join(" + ")} sprint plan${changed.length > 1 ? "s" : ""} updated`,
        );
        if (!saved) {
          setBusy(false);
          onSaved();
          return;
        }
        await sprintPlans.invalidate();
      }
    }
    setBusy(false);
    toast.success("Assignees updated");
    onSaved();
    onOpenChange(false);

    // Fire-and-forget GitHub sync (skipped server-side if no repo)
  };

  const handleSave = async () => {
    // If assigning a dev (FE/BE) and the project has no repo, prompt first.
    const assigningDev = !isProj && (feUserIds.size > 0 || beUserIds.size > 0);
    if (assigningDev && !projectRepoUrl) {
      setRepoPromptOpen(true);
      return;
    }
    await performSave();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-4 w-4" /> Assign people
          </DialogTitle>
        </DialogHeader>


        <div className="space-y-6 pt-2 max-h-[60vh] overflow-y-auto">
          {sprintPlans.error && <div className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">{sprintPlans.error}</div>}
          {chosen && <MemberSearchInput value={query} onChange={setQuery} />}
          {!chosen ? null : isProj ? (
            <SlotPicker
                query={query}
              label="Team members"
              description="Anyone assigned can log time to this ticket's shared project estimate."
              members={projectEligible}
              selected={projectUserIds}
              onToggle={(id) => toggle(projectUserIds, setProjectUserIds, id)}
              showRole
            />
          ) : (
            <>
              <SlotPicker
                query={query}
                label="Frontend"
                loadFor={loadFor && ((u, sel) => loadFor(u, "FE", sel))}
                description="Drives FE estimates, status & timer."
                members={feEligible}
                selected={feUserIds}
                onToggle={(id) => toggle(feUserIds, setFeUserIds, id)}
                beforeMembers={canPlanSprints && (
                  <SprintPlanPicker
                    discipline="FE"
                    sprints={sprintPlans.sprints}
                    value={sprintPlans.selections.FE}
                    allowNone={sprintPlans.allowNone.FE}
                    disabled={sprintPlans.loading || !!sprintPlans.error || busy}
                    onChange={(value) => sprintPlans.setSelection("FE", value)}
                  />
                )}
              />
              <SlotPicker
                query={query}
                label="Backend"
                loadFor={loadFor && ((u, sel) => loadFor(u, "BE", sel))}
                description="Drives BE estimates, status & timer."
                members={beEligible}
                selected={beUserIds}
                onToggle={(id) => toggle(beUserIds, setBeUserIds, id)}
                beforeMembers={canPlanSprints && (
                  <SprintPlanPicker
                    discipline="BE"
                    sprints={sprintPlans.sprints}
                    value={sprintPlans.selections.BE}
                    allowNone={sprintPlans.allowNone.BE}
                    disabled={sprintPlans.loading || !!sprintPlans.error || busy}
                    onChange={(value) => sprintPlans.setSelection("BE", value)}
                  />
                )}
              />
              <SlotPicker
                query={query}
                label="Project contributors"
                description="QA, PMBA, Design — anyone else on the ticket. Time logged here goes to the ticket's shared Project bucket."
                members={contributorEligible}
                selected={projectUserIds}
                onToggle={(id) => toggle(projectUserIds, setProjectUserIds, id)}
                showRole
              />
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={busy || !chosen || sprintPlans.loading}>Save</Button>
        </DialogFooter>
      </DialogContent>
      {closedSprint.dialog}
      <GithubRepoPrompt
        open={repoPromptOpen}
        projectId={projectId}
        onOpenChange={setRepoPromptOpen}
        onSaved={(url) => {
          setProjectRepoUrl(url);
          void performSave();
        }}
        onSkip={() => {
          setRepoPromptOpen(false);
          void performSave();
        }}
      />
    </Dialog>
  );
}

