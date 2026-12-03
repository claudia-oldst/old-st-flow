import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, Edit3, Copy, Check, Info } from "lucide-react";
import type { ProjectRole } from "@/lib/types";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { MarkdownView } from "./MarkdownView";
import { MarkdownToolbar } from "@/features/_shared/markdown/MarkdownToolbar";
import { useMarkdownEditor } from "@/features/_shared/markdown/useMarkdownEditor";

export function AcceptanceCriteria({
  ticketId,
  ticketTitle,
  epicName,
  role,
  value,
  canEdit,
  onSaved,
  loading = false,
  error,
  onRetry,
}: {
  ticketId: string;
  ticketTitle: string;
  epicName: string | null;
  role: ProjectRole | null;
  value: string | null | undefined;
  canEdit: boolean;
  onSaved: () => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}) {
  const qc = useQueryClient();
  const ready = !loading && !error && value !== undefined;
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [localValue, setLocalValue] = useState<string | null | undefined>(value);
  const [draft, setDraft] = useState(value ?? "");
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const markdown = useMarkdownEditor(textareaRef, draft, (change) => setDraft(change.value));

  useEffect(() => {
    setLocalValue(value);
    setDraft(value ?? "");
    setEditing(false);
    setPreview(false);
  }, [value, ticketId]);

  const generate = async () => {
    if (!ready || !canEdit) return;
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-acceptance-criteria", {
        body: { ticket_id: ticketId },
      });
      if (error) throw error;
      const next = (data as any)?.draft?.trim();
      if (!next) {
        toast.error("AI returned no content. Try again.");
        return;
      }
      setDraft(next);
      setPreview(false);
      toast.success("Draft generated — review and Save");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to generate");
    } finally {
      setGenerating(false);
    }
  };

  const startGenerate = async () => {
    if (!ready || !canEdit) return;
    if (draft.trim() && !window.confirm("Replace current acceptance criteria with an AI-generated draft?")) return;
    setEditing(true);
    await generate();
  };

  const save = async () => {
    if (!ready || !canEdit) return;
    setSaving(true);
    const next = draft.trim() ? draft : null;
    // optimistic: show immediately
    setLocalValue(next);
    setEditing(false);
    setPreview(false);
    const { error } = await supabase
      .from("tickets")
      .update({ acceptance_criteria: next })
      .eq("id", ticketId);
    setSaving(false);
    if (error) {
      // rollback
      setLocalValue(value);
      return toast.error(error.message);
    }
    qc.setQueryData(["ticketAC", ticketId], next);
    // Keep list rows' "has criteria" flag in sync so filters react without a reload.
    const has = (next ?? "").trim() !== "";
    qc.setQueriesData<unknown>({ queryKey: ["projectTickets"] }, (old) =>
      Array.isArray(old)
        ? old.map((t) => (t && (t as { id?: string }).id === ticketId ? { ...t, has_acceptance_criteria: has } : t))
        : old,
    );
    void qc.invalidateQueries({ queryKey: ["ticketAC", ticketId] });
    toast.success("Acceptance criteria saved");
    onSaved();
  };

  const hasContent = !!(localValue && localValue.trim());
  const [criteriaCopied, setCriteriaCopied] = useState(false);

  const copyAiPrompt = async () => {
    const roleStr = role ?? "team member";
    const epic = (epicName ?? "").trim();
    const intro = epic
      ? `I am a ${roleStr}, looking to understand the following ticket in context of the wider ${epic} feature and project.`
      : `I am a ${roleStr}, looking to understand the following ticket in context of the wider project.`;
    const epicLine = epic ? `\nEpic: ${epic}` : "";
    const prompt = `${intro}

Ticket: ${ticketTitle}${epicLine}

1. Who are the users impacted by this ticket?
2. How does this ticket influence other related features or parts of the project?
3. What are the specific business rules discussed for related to this ticket?
4. What is a simple summary of the expected outcome of this ticket?`;
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success("AI prompt copied");
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const copyCriteria = async () => {
    try {
      await navigator.clipboard.writeText(localValue ?? "");
      setCriteriaCopied(true);
      window.setTimeout(() => setCriteriaCopied(false), 1500);
      toast.success("Acceptance criteria copied");
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const copyButton = (
    <Button
      variant="ghost"
      size="icon"
      onClick={copyAiPrompt}
      className="h-7 w-7"
      title="Copy AI prompt for NotebookLM / ChatGPT"
      aria-label="Copy AI prompt for NotebookLM / ChatGPT"
    >
      <Info className="h-3.5 w-3.5" />
    </Button>
  );

  if (!ready) {
    return error ? (
      <div role="alert" className="space-y-3 text-sm text-destructive">
        <p>Acceptance criteria could not load: {error}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>Retry</Button>
      </div>
    ) : (
      <div role="status" aria-label="Loading acceptance criteria" className="space-y-3">
        <Skeleton className="h-5 w-40" /><Skeleton className="h-24 w-full" /><Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (!editing) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-dimmer">Acceptance criteria</div>
          <div className="flex items-center gap-1">
            {copyButton}
            {canEdit && (
              <>
              <Button
                variant="ghost"
                size="sm"
                onClick={startGenerate}
                disabled={generating}
                className="gap-1 text-xs"
                title="Generate with AI based on project context"
              >
                <Sparkles className="h-3 w-3" /> {generating ? "Generating…" : hasContent ? "Regenerate" : "Generate"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)} className="gap-1 text-xs">
                <Edit3 className="h-3 w-3" /> {hasContent ? "Edit" : "Add"}
              </Button>
              </>
            )}
          </div>
        </div>

        {hasContent ? (
          <div className="relative rounded-lg bg-white/[0.02] hairline p-4 pr-12">
            <Button
              variant="ghost"
              size="icon"
              onClick={copyCriteria}
              className="absolute right-2 top-2 h-7 w-7"
              title="Copy acceptance criteria"
              aria-label="Copy acceptance criteria"
            >
              {criteriaCopied ? <Check className="h-3.5 w-3.5 text-health-good" /> : <Copy className="h-3.5 w-3.5" />}
            </Button>
            <MarkdownView source={localValue ?? ""} />
          </div>
        ) : (
          <div className="text-sm text-dim p-4 rounded-lg bg-white/[0.02] hairline">
            No acceptance criteria yet.
            {canEdit && " Click Add to write some — markdown is supported."}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-dimmer">Acceptance criteria</div>
        <div className="flex items-center gap-1">
          {copyButton}
          <Button
            variant="ghost"
            size="sm"
            onClick={generate}
            disabled={generating}
            className="gap-1 text-xs"
            title="Generate with AI based on project context"
          >
            <Sparkles className="h-3 w-3" /> {generating ? "Generating…" : "Generate"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPreview((v) => !v)}
            className="text-xs"
          >
            {preview ? "Edit" : "Preview"}
          </Button>
        </div>
      </div>
      {preview ? (
        <div className="min-h-[320px] rounded-lg bg-white/[0.02] hairline p-4">
          {draft.trim() ? (
            <MarkdownView source={draft} />
          ) : (
            <div className="text-sm text-dimmer">Nothing to preview.</div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg hairline bg-white/[0.02]">
          <MarkdownToolbar
            onFormat={markdown.applyFormat}
            className="border-b border-border/60 bg-muted/20 px-2 py-1"
          />
          <Textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={markdown.handleKeyDown}
            placeholder={"Markdown supported.\n\n- Given …\n- When …\n- Then …"}
            className="min-h-[320px] rounded-none border-0 bg-transparent font-mono text-sm focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setDraft(localValue ?? "");
            setEditing(false);
            setPreview(false);
          }}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
