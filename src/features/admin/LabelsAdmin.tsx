import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label as FieldLabel } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLabels } from "@/features/labels/useLabels";
import { LabelPill } from "@/features/labels/LabelPill";
import { LabelColorPicker } from "@/features/labels/LabelColorPicker";
import {
  LABEL_NAME_MAX, isHexColor, nextLabelColor, normalizeLabelName, type Label,
} from "@/features/labels/labelUtils";

interface LabelUsage {
  label_id: string;
  ticket_count: number;
  projects: { id: string; name: string; acronym: string; ticket_count: number }[];
}

const USAGE_KEY = ["labelUsage"] as const;

function useLabelUsage() {
  return useQuery({
    queryKey: USAGE_KEY,
    queryFn: async (): Promise<Map<string, LabelUsage>> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("get_label_usage");
      if (error) throw new Error(error.message);
      return new Map(((data ?? []) as LabelUsage[]).map((u) => [u.label_id, u]));
    },
  });
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Lists the projects using a label so they can be tidied up before a change. */
function UsageWarning({ usage, action }: { usage: LabelUsage; action: "edit" | "delete" }) {
  return (
    <div className="rounded-lg border border-brand-gold/30 bg-brand-gold/10 p-3 space-y-2 text-sm">
      <div className="flex items-start gap-2 text-brand-gold">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          This label is on {plural(usage.ticket_count, "ticket")} in {plural(usage.projects.length, "project")}.{" "}
          {action === "delete"
            ? "Deleting it removes it from all of them."
            : "Changes show on all of them."}{" "}
          You can remove it from these projects first.
        </span>
      </div>
      <ul className="space-y-1 pl-6">
        {usage.projects.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 text-xs">
            <Link to={`/projects/${p.id}`} className="truncate hover:underline">
              <span className="font-mono text-dimmer mr-1.5">{p.acronym}</span>{p.name}
            </Link>
            <span className="text-dimmer shrink-0">{plural(p.ticket_count, "ticket")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LabelsAdmin() {
  const qc = useQueryClient();
  const { labels, loading, createLabel, updateLabel, deleteLabel } = useLabels();
  const usageQuery = useLabelUsage();
  const usage = usageQuery.data ?? new Map<string, LabelUsage>();

  const [editing, setEditing] = useState<Label | "new" | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#60A5FA");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Label | null>(null);

  const usedColors = useMemo(
    () => labels.filter((l) => editing === "new" || l.id !== (editing as Label | null)?.id).map((l) => l.color),
    [labels, editing],
  );

  const refreshUsage = () => qc.invalidateQueries({ queryKey: USAGE_KEY });

  const openNew = () => {
    setEditing("new"); setName(""); setColor(nextLabelColor(labels.map((l) => l.color)));
  };
  const openEdit = (l: Label) => {
    refreshUsage();
    setEditing(l); setName(l.name); setColor(l.color);
  };
  const openDelete = (l: Label) => {
    refreshUsage();
    setDeleting(l);
  };

  const save = async () => {
    const clean = normalizeLabelName(name);
    if (!clean) return toast.error("Name required");
    if (clean.length > LABEL_NAME_MAX) return toast.error(`Labels can be at most ${LABEL_NAME_MAX} characters`);
    if (!isHexColor(color)) return toast.error("Pick a colour");
    setSaving(true);
    try {
      if (editing === "new") {
        const exists = labels.some((l) => l.name.toLowerCase() === clean.toLowerCase());
        if (exists) throw new Error("A label with that name already exists");
        await createLabel(clean, color);
      } else if (editing) {
        await updateLabel(editing.id, { name: clean, color });
      }
      toast.success("Label saved");
      setEditing(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save label");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteLabel(deleting.id);
      toast.success(`Deleted #${deleting.name}`);
      refreshUsage();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete label");
    } finally {
      setDeleting(null);
    }
  };

  const editingUsage = editing && editing !== "new" ? usage.get(editing.id) : undefined;
  const deletingUsage = deleting ? usage.get(deleting.id) : undefined;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="text-dim text-sm">Global labels — anyone can add them to tickets in any project.</div>
        <Button size="sm" className="gap-2" onClick={openNew}><Plus className="h-4 w-4" />Add label</Button>
      </div>

      <div className="glass rounded-2xl overflow-hidden">
        {loading ? (
          <div className="px-4 py-6 text-sm text-dimmer">Loading labels…</div>
        ) : labels.length === 0 ? (
          <div className="px-4 py-10 text-sm text-dim text-center">
            No labels yet. Create one here or from any ticket's label picker.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {labels.map((l) => {
              const u = usage.get(l.id);
              return (
                <div key={l.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.02] transition">
                  <div className="flex-1 min-w-0"><LabelPill label={l} /></div>
                  <div className="text-xs text-dim w-56 text-right truncate">
                    {usageQuery.isPending ? "…" : u
                      ? `${plural(u.ticket_count, "ticket")} · ${plural(u.projects.length, "project")}`
                      : <span className="text-dimmer">Not used</span>}
                  </div>
                  <span className="font-mono text-[11px] text-dimmer w-16">{l.color}</span>
                  <Button variant="ghost" size="icon" className="text-dimmer" aria-label={`Edit #${l.name}`} onClick={() => openEdit(l)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="text-dimmer hover:text-destructive" aria-label={`Delete #${l.name}`} onClick={() => openDelete(l)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="glass-strong max-w-md">
          <DialogHeader><DialogTitle>{editing === "new" ? "New label" : "Edit label"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-1">
            {editingUsage && <UsageWarning usage={editingUsage} action="edit" />}
            <div className="space-y-2">
              <FieldLabel htmlFor="label-name">Name</FieldLabel>
              <Input id="label-name" value={name} maxLength={LABEL_NAME_MAX + 1} onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} />
            </div>
            <div className="space-y-2">
              <FieldLabel>Colour</FieldLabel>
              <LabelColorPicker value={color} onChange={setColor} taken={usedColors} />
            </div>
            {normalizeLabelName(name) && isHexColor(color) && (
              <div className="flex items-center gap-2 text-xs text-dimmer">
                Preview <LabelPill label={{ id: "preview", name: normalizeLabelName(name), color }} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{editingUsage ? "Save anyway" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting ? `#${deleting.name}` : "label"}?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingUsage ? "This label is still in use." : "No tickets use this label."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deletingUsage && <UsageWarning usage={deletingUsage} action="delete" />}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deletingUsage ? "Delete anyway" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
