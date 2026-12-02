import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useLabels } from "./useLabels";
import { LabelDot, LabelPill } from "./LabelPill";
import { LabelColorPicker } from "./LabelColorPicker";
import { LABEL_NAME_MAX, nextLabelColor, normalizeLabelName, sameLabelName } from "./labelUtils";

/**
 * Search, tick or create global labels — same feel as the epic picker, but
 * multi-select: the popover stays open so several labels can be toggled.
 */
export function LabelSelectPopover({ selectedIds, onToggle, children, align = "start", partialIds = [], disabled = false, onOpenChange, side, statusMessage }: {
  selectedIds: string[];
  onToggle: (labelId: string, on: boolean) => void | Promise<void>;
  children: ReactNode;
  align?: "start" | "center" | "end";
  partialIds?: string[];
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: "top" | "bottom";
  statusMessage?: string;
}) {
  const { labels, createLabel } = useLabels();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<{ name: string; color: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const name = normalizeLabelName(search);
  const exact = labels.find((l) => sameLabelName(l.name, name));
  const usedColors = useMemo(() => labels.map((l) => l.color), [labels]);
  const selected = new Set(selectedIds);

  const reset = () => { setSearch(""); setDraft(null); };

  const create = async () => {
    if (!draft || saving) return;
    setSaving(true);
    try {
      const label = await createLabel(draft.name, draft.color);
      await onToggle(label.id, true);
      reset();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create label");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); onOpenChange?.(o); if (!o) reset(); }}>
      <PopoverTrigger asChild onClick={(e) => e.stopPropagation()}>{children}</PopoverTrigger>
      <PopoverContent
        className="p-0 w-[250px]"
        align={align}
        side={side}
        // Portalled content still bubbles React events to the ticket row.
        onClick={(e) => e.stopPropagation()}
      >
        {draft ? (
          <div className="p-2.5 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Back to labels"
                onClick={() => setDraft(null)}
                className="h-6 w-6 rounded-md flex items-center justify-center text-dimmer hover:text-foreground hover:bg-white/[0.04]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <LabelPill label={{ id: "draft", name: draft.name, color: draft.color }} />
            </div>
            <LabelColorPicker value={draft.color} taken={usedColors} onChange={(color) => setDraft({ ...draft, color })} />
            <button
              type="button"
              onClick={create}
              disabled={saving || disabled}
              className="w-full h-7 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 disabled:opacity-60 transition"
            >
              {saving ? "Creating…" : "Create label"}
            </button>
          </div>
        ) : (
          <Command filter={(value, s) => (value.toLowerCase().includes(normalizeLabelName(s).toLowerCase()) ? 1 : 0)}>
            <CommandInput
              autoFocus
              placeholder="Search or create label…"
              value={search}
              maxLength={LABEL_NAME_MAX + 1}
              onValueChange={setSearch}
            />
            <CommandList>
              {statusMessage && <div role="status" className="px-3 py-2 text-xs text-dimmer">{statusMessage}</div>}
              <CommandEmpty>{labels.length ? "No matching labels." : "No labels yet."}</CommandEmpty>
              {labels.length > 0 && (
                <CommandGroup heading="Labels">
                  {labels.map((l) => {
                    const on = selected.has(l.id);
                    const partial = partialIds.includes(l.id);
                    const Indicator = partial ? Minus : Check;
                    return (
                      <CommandItem key={l.id} disabled={disabled || saving} value={`${l.name} ${l.id}`} onSelect={() => onToggle(l.id, !on)}>
                        <Indicator className={cn("mr-2 h-3.5 w-3.5 shrink-0", on || partial ? "opacity-100" : "opacity-0")} />
                        <LabelDot color={l.color} className="mr-2" />
                        <span className="truncate">#{l.name}</span>
                        {partial && <span className="ml-auto text-[10px] text-dimmer">Some tickets</span>}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
              {name && !exact && name.length <= LABEL_NAME_MAX && (
                <>
                  <CommandSeparator />
                  <CommandGroup>
                    <CommandItem
                      disabled={disabled || saving}
                      value={`__create_${name}`}
                      onSelect={() => setDraft({ name, color: nextLabelColor(usedColors) })}
                    >
                      <Plus className="mr-2 h-3.5 w-3.5" />
                      Create "#{name}"
                    </CommandItem>
                  </CommandGroup>
                </>
              )}
              {name.length > LABEL_NAME_MAX && (
                <div className="px-3 py-2 text-[11px] text-dimmer">Labels can be at most {LABEL_NAME_MAX} characters.</div>
              )}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
